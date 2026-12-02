// openbnet-server's browser chat API: JSON messages over /ws (openbnet-server/docs/API.md).
import { clean, type ChatEvent } from './events.ts';
import {
  ChatError,
  isCommand,
  isPlainCredential,
  Listeners,
  MAX_CHANNEL_BYTES,
  oneLine,
  type CloseReason,
  type FailureCode,
  type Transport,
  type TransportState,
} from './transport.ts';

const LOGIN_FAILURES: Record<string, FailureCode> = {
  wrong_name_or_password: 'wrong_name_or_password',
  locked: 'locked',
  already_logged_in: 'already_logged_in',
  logged_in_elsewhere: 'logged_in_elsewhere',
  bad_request: 'bad_request',
};

export interface WsOptions {
  /** Milliseconds to wait for the socket to open and for a login answer. */
  timeoutMs?: number;
  /** For tests and Capacitor: how to make a WebSocket. */
  createSocket?: (url: string) => WebSocket;
}

export class OpenbnetWsTransport implements Transport {
  readonly kind = 'openbnet' as const;
  state: TransportState = 'idle';
  private socket: WebSocket | null = null;
  private self = '';
  private pendingLogin: { resolve: (name: string) => void; reject: (error: ChatError) => void } | null = null;
  private readonly events = new Listeners<ChatEvent>();
  private readonly closes = new Listeners<CloseReason>();
  private closedOnPurpose = false;
  private lastProblem: string | null = null;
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
      this.socket = socket;
      const timer = setTimeout(() => {
        // Settle once: detach first, so the close that follows reports nothing.
        socket.onopen = socket.onmessage = socket.onclose = null;
        this.state = 'closed';
        socket.close();
        reject(new ChatError('timeout', 'The gateway did not answer.'));
      }, this.options.timeoutMs ?? 15_000);
      socket.onopen = () => {
        clearTimeout(timer);
        this.state = 'connected';
        resolve();
      };
      socket.onmessage = (message) => this.receive(message.data);
      socket.onclose = (close) => {
        clearTimeout(timer);
        const wasOpen = this.state !== 'connecting';
        this.state = 'closed';
        const reason: CloseReason = this.closedOnPurpose
          ? { kind: 'clean', code: close.code }
          : this.lastProblem === 'logged_in_elsewhere'
            ? { kind: 'server', code: close.code, detail: 'logged_in_elsewhere' }
            : close.wasClean
              ? { kind: 'server', code: close.code, detail: close.reason }
              : { kind: 'network', code: close.code };
        if (!wasOpen) reject(new ChatError('unreachable', 'Could not reach the gateway.'));
        this.failLogin(reason.detail === 'logged_in_elsewhere' ? 'logged_in_elsewhere' : 'closed');
        this.closes.emit(reason);
      };
    });
  }

  login(name: string, password: string): Promise<string> {
    if (!isPlainCredential(name) || !isPlainCredential(password) || name === '')
      return Promise.reject(new ChatError('bad_input'));
    if (!this.socket || this.state !== 'connected') return Promise.reject(new ChatError('closed'));
    this.state = 'authenticating';
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        // No answer: give up on this socket; a late logged_in must not log us in unseen.
        this.failLogin('timeout');
        this.state = 'closed';
        this.close();
      }, this.options.timeoutMs ?? 15_000);
      this.pendingLogin = {
        resolve: (value) => {
          clearTimeout(timer);
          resolve(value);
        },
        reject: (error) => {
          clearTimeout(timer);
          reject(error);
        },
      };
      this.send({ type: 'login', name, password });
    });
  }

  join(channel: string): void {
    this.send({ type: 'join', channel: oneLine(channel, MAX_CHANNEL_BYTES) });
  }

  say(text: string): void {
    const line = oneLine(text);
    if (line === '') return;
    this.send({ type: 'say', text: line });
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

  private send(message: object): void {
    if (this.socket?.readyState === 1) this.socket.send(JSON.stringify(message));
  }

  private failLogin(code: FailureCode): void {
    const pending = this.pendingLogin;
    this.pendingLogin = null;
    pending?.reject(new ChatError(code));
  }

  private receive(data: unknown): void {
    if (typeof data !== 'string') return;
    const event = toEvent(data);
    if (event.type === 'logged_in') {
      this.self = event.name;
      this.state = 'ready';
      const pending = this.pendingLogin;
      this.pendingLogin = null;
      pending?.resolve(event.name);
    } else if (event.type === 'problem') {
      this.lastProblem = event.code;
      if (this.pendingLogin) {
        this.state = 'connected';
        this.failLogin(LOGIN_FAILURES[event.code] ?? 'bad_request');
        return;
      }
    }
    this.events.emit(event);
  }
}

/** Turns one /ws message into a ChatEvent. Anything unexpected becomes `unknown`; never throws. */
export function toEvent(data: string): ChatEvent {
  let value: unknown;
  try {
    value = JSON.parse(data);
  } catch {
    return { type: 'unknown', raw: data.slice(0, 200) };
  }
  if (typeof value !== 'object' || value === null) return { type: 'unknown', raw: data.slice(0, 200) };
  const message = value as Record<string, unknown>;
  const str = (key: string) => (typeof message[key] === 'string' ? clean(message[key] as string) : '');
  const num = (key: string) => (typeof message[key] === 'number' ? (message[key] as number) : 0);
  switch (message.type) {
    case 'logged_in':
      return { type: 'logged_in', name: str('name') };
    case 'problem':
      return { type: 'problem', code: str('code') };
    case 'channel':
    case 'entered':
      return { type: message.type, channel: str('channel') };
    case 'user':
    case 'join':
    case 'leave':
    case 'flags':
      return { type: message.type, name: str('name'), flags: num('flags'), product: str('product') };
    case 'talk':
    case 'emote':
    case 'whisper':
    case 'whisper_sent':
      return { type: message.type, name: str('name'), text: str('text') };
    case 'info':
    case 'error':
    case 'broadcast':
      return { type: message.type, text: str('text') };
    default:
      return { type: 'unknown', raw: data.slice(0, 200) };
  }
}
