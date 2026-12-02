// The bot (0x03) chat protocol over a WebSocket ↔ TCP bridge (bridge/bridge.ts). Works with PvPGN and openbnet-server
// (when the account has bot access). Nothing is sent before the server asks for it.
import { parseBotLine } from './bot-parse.ts';
import type { ChatEvent } from './events.ts';
import { decode, LineSplitter } from './lines.ts';
import {
  ChatError,
  isCommand,
  isPlainCredential,
  Listeners,
  MAX_CHANNEL_BYTES,
  oneLine,
  type CloseReason,
  type Transport,
  type TransportState,
} from './transport.ts';
import type { WsOptions } from './openbnet-ws.ts';

const encoder = new TextEncoder();

/** The bridge's close codes (bridge/bridge.ts CLOSE). Only 4000, the game server closing cleanly, is final. */
export const BRIDGE_SERVER_CLOSED = 4000;

export function closeReasonFor(code: number, detail: string, onPurpose: boolean): CloseReason {
  if (onPurpose) return { kind: 'clean', code };
  if (code === BRIDGE_SERVER_CLOSED) return { kind: 'server', code, detail };
  // Unreachable (4001), idle (4002), flood (4003), slow (4004), a dropped socket (1006) or a bridge restart: retry.
  return { kind: 'network', code, detail };
}

export class PvpgnBotTransport implements Transport {
  readonly kind = 'pvpgn-bot' as const;
  state: TransportState = 'idle';
  private socket: WebSocket | null = null;
  private readonly lines = new LineSplitter();
  private readonly events = new Listeners<ChatEvent>();
  private readonly closes = new Listeners<CloseReason>();
  private readonly prompts = new Listeners<'username' | 'password'>();
  private readonly loginLines = new Listeners<{ ok: true; name: string } | { ok: false; error: ChatError }>();
  private atUsername = false;
  private self = '';
  private closedOnPurpose = false;
  private readonly url: string;
  private readonly options: WsOptions;

  constructor(url: string, options: WsOptions = {}) {
    this.url = url;
    this.options = options;
  }

  connect(): Promise<void> {
    this.state = 'connecting';
    return new Promise((resolve, reject) => {
      let socket: WebSocket;
      try {
        socket = this.options.createSocket ? this.options.createSocket(this.url) : new WebSocket(this.url);
      } catch {
        this.state = 'closed';
        reject(new ChatError('unreachable', `Can't open ${this.url}`));
        return;
      }
      socket.binaryType = 'arraybuffer';
      this.socket = socket;
      let settled = false;
      const settle = (error?: ChatError) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        stop();
        if (error) reject(error);
        else resolve();
      };
      const timer = setTimeout(() => {
        settle(new ChatError('timeout', 'The server did not ask for a name.'));
        socket.close();
      }, this.options.timeoutMs ?? 15_000);
      const stop = this.prompts.add((prompt) => {
        if (prompt === 'username') {
          this.state = 'connected';
          settle();
        }
      });
      socket.onopen = () => socket.send(new Uint8Array([0x03]));
      socket.onmessage = (message) => this.receive(message.data);
      socket.onclose = (close) => {
        this.state = 'closed';
        const reason = closeReasonFor(close.code, close.reason, this.closedOnPurpose);
        settle(
          reason.kind === 'server'
            ? new ChatError('server_closed', 'The server closed the connection.')
            : new ChatError('unreachable', close.reason || 'Could not reach the server through the bridge.'),
        );
        this.loginLines.emit({ ok: false, error: new ChatError('closed') });
        this.closes.emit(reason);
      };
    });
  }

  login(name: string, password: string): Promise<string> {
    if (!isPlainCredential(name) || !isPlainCredential(password) || name === '')
      return Promise.reject(new ChatError('bad_input'));
    if (!this.socket || this.state !== 'connected' || !this.atUsername) return Promise.reject(new ChatError('closed'));
    this.state = 'authenticating';
    this.atUsername = false;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => finish({ ok: false, error: new ChatError('timeout') }), this.options.timeoutMs ?? 15_000);
      const stopPrompt = this.prompts.add((prompt) => {
        if (prompt === 'password') this.sendLine(password);
      });
      const stopResult = this.loginLines.add((result) => finish(result));
      const finish = (result: { ok: true; name: string } | { ok: false; error: ChatError }) => {
        clearTimeout(timer);
        stopPrompt();
        stopResult();
        if (result.ok) {
          this.self = result.name;
          this.state = 'ready';
          resolve(result.name);
        } else {
          if (this.state === 'authenticating') this.state = 'connected';
          reject(result.error);
        }
      };
      this.sendLine(name);
    });
  }

  join(channel: string): void {
    this.sendLine(`/join ${oneLine(channel, MAX_CHANNEL_BYTES)}`);
  }

  say(text: string): void {
    const line = oneLine(text);
    if (line === '') return;
    this.sendLine(line);
    if (!isCommand(line)) this.events.emit({ type: 'talk', name: this.self, text: line, self: true });
  }

  close(): void {
    this.closedOnPurpose = true;
    if (this.socket && this.socket.readyState <= 1) this.socket.close(1000);
  }

  onEvent(listener: (event: ChatEvent) => void): () => void {
    return this.events.add(listener);
  }

  onClose(listener: (reason: CloseReason) => void): () => void {
    return this.closes.add(listener);
  }

  private sendLine(text: string): void {
    if (this.socket?.readyState !== 1) return;
    const bytes = encoder.encode(`${text}\r\n`);
    this.socket.send(bytes);
  }

  private receive(data: unknown): void {
    let bytes: Uint8Array;
    if (data instanceof ArrayBuffer) bytes = new Uint8Array(data);
    else if (typeof data === 'string') bytes = encoder.encode(data);
    else return;
    for (const raw of this.lines.push(bytes)) this.handleLine(decode(raw));
    const pending = this.lines.pending;
    if (pending.endsWith('Username: ')) {
      this.lines.clearPending();
      this.atUsername = true;
      this.prompts.emit('username');
    } else if (pending.endsWith('Password: ')) {
      this.lines.clearPending();
      this.prompts.emit('password');
    }
  }

  private handleLine(text: string): void {
    const line = parseBotLine(text);
    if (!line) return;
    if (this.state === 'authenticating') {
      if (line.kind === 'name') this.loginLines.emit({ ok: true, name: line.name });
      else if (line.kind === 'login_failed')
        // PvPGN says this for a wrong password and for an account that is already online.
        this.loginLines.emit({ ok: false, error: new ChatError('wrong_name_or_password') });
      else if (line.kind === 'no_bot_access') this.loginLines.emit({ ok: false, error: new ChatError('no_bot_access') });
      return;
    }
    if (line.kind === 'event') this.events.emit(line.event);
    else if (line.kind === 'text' && this.state === 'ready') this.events.emit({ type: 'info', text: line.text });
  }
}
