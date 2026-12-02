// One chat session: connect, log in, chat, and the rules for reconnecting.
//
// Reconnect only after a network failure, at most MAX_RETRIES times, then ask. Never after a clean logout or a
// server-side close: on openbnet the newest login wins, so a reconnect would disconnect the player's running game.
import type { ChatEvent } from '../protocol/events.ts';
import { ChatError, type CloseReason, type FailureCode, type Transport } from '../protocol/transport.ts';
import { ChatState } from './chat.ts';
import { interpret, LOCAL_HELP, whisperTo } from './commands.ts';
import type { Gateway } from './servers.ts';

export const MAX_RETRIES = 3;

export type Phase = 'idle' | 'connecting' | 'connected' | 'logging_in' | 'chatting' | 'reconnecting' | 'ended';

export interface Status {
  phase: Phase;
  /** Shown in the status bar or the ended dialog. */
  message?: string;
  /** When ended: true if trying again is safe (a network failure), false if it would fight the game. */
  canRetry?: boolean;
  attempt?: number;
}

export interface Timers {
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

export interface SessionDeps {
  createTransport(gateway: Gateway): Transport;
  timers?: Timers;
  random?: () => number;
}

export const FAILURE_TEXT: Record<FailureCode, string> = {
  wrong_name_or_password: 'Wrong name or password.',
  locked: 'This account is locked.',
  no_bot_access:
    "This account can't use web chat on this server: it needs bot access. Ask the server's operator.",
  already_logged_in: 'This account is already logged in. Is your game running?',
  logged_in_elsewhere: 'You logged in elsewhere (your game?), so this chat was closed.',
  unreachable: "Can't reach the gateway.",
  server_closed: 'The server closed the connection.',
  bad_input: "Names and passwords can't contain line breaks or control characters, and are at most 64 bytes.",
  timeout: "The gateway didn't answer in time.",
  closed: 'The connection closed.',
  bad_request: 'The server did not understand the request.',
};

/** PvPGN can't tell a wrong password from an account that is already online. */
export function failureText(code: FailureCode, gateway: Gateway | null): string {
  if (code === 'wrong_name_or_password' && gateway?.kind === 'pvpgn-bot')
    return 'Wrong name or password, or the account is already logged in (is your game running?).';
  return FAILURE_TEXT[code];
}

/** 1 s, 2 s, 4 s… up to 30 s, each between half and all of that. */
export function backoff(attempt: number, random: () => number): number {
  const base = Math.min(30_000, 1000 * 2 ** (attempt - 1));
  return Math.round(base * (0.5 + random() / 2));
}

export class ChatSession {
  readonly chat = new ChatState();
  status: Status = { phase: 'idle' };
  gateway: Gateway | null = null;
  name = '';
  lastChannel = '';
  private password = '';
  private transport: Transport | null = null;
  private unbind: (() => void)[] = [];
  private retryTimer: unknown = null;
  private attempt = 0;
  /** A connect, login or reconnect is running; its promise reports failures, not the close handler. */
  private busy = false;
  private readonly listeners = new Set<(status: Status) => void>();
  private readonly deps: SessionDeps;
  private readonly timers: Timers;

  constructor(deps: SessionDeps) {
    this.deps = deps;
    this.timers = deps.timers ?? {
      setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
      clearTimeout: (h) => globalThis.clearTimeout(h as ReturnType<typeof setTimeout>),
    };
  }

  onStatus(listener: (status: Status) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private set(status: Status): void {
    this.status = status;
    for (const listener of [...this.listeners]) listener(status);
  }

  /** "Connecting to Battle.net…": opens the socket and waits until the server can take a login. */
  async connect(gateway: Gateway): Promise<void> {
    this.drop();
    this.gateway = gateway;
    this.set({ phase: 'connecting', message: 'Connecting' });
    const transport = this.deps.createTransport(gateway);
    this.attach(transport);
    this.busy = true;
    try {
      await transport.connect();
    } catch (error) {
      if (this.transport === transport) {
        this.drop();
        this.set({ phase: 'idle' });
      }
      throw error;
    } finally {
      this.busy = false;
    }
    if (this.transport !== transport) throw new ChatError('closed', 'Cancelled.');
    this.set({ phase: 'connected' });
  }

  /** Logs in and joins the channel. Reopens the connection if it timed out while the player was typing. */
  async login(name: string, password: string, channel: string): Promise<string> {
    if (!this.gateway) throw new ChatError('closed');
    if (!this.transport || this.transport.state !== 'connected') await this.connect(this.gateway);
    const transport = this.transport!;
    this.set({ phase: 'logging_in', message: 'Logging in' });
    this.busy = true;
    try {
      const real = await transport.login(name, password);
      this.name = real;
      this.password = password;
      this.chat.reset();
      this.chat.self = real;
      this.lastChannel = channel;
      this.attempt = 0;
      transport.join(channel);
      this.set({ phase: 'chatting' });
      return real;
    } catch (error) {
      if (this.transport === transport && transport.state === 'connected') this.set({ phase: 'connected' });
      else if (this.transport === transport) {
        this.drop();
        this.set({ phase: 'idle' });
      }
      throw error;
    } finally {
      this.busy = false;
    }
  }

  /** The input box. */
  say(input: string): void {
    this.act(interpret(input, this.chat.lastWhisperFrom));
  }

  /** The Whisper button. */
  whisper(to: string, input: string): void {
    this.act(whisperTo(to, input));
  }

  private act(action: ReturnType<typeof interpret>): void {
    switch (action.kind) {
      case 'send':
        if (this.status.phase !== 'chatting') return this.chat.add('error', 'Not connected.');
        return this.transport?.say(action.text);
      case 'clear':
        return this.chat.clearLog();
      case 'help':
        for (const line of LOCAL_HELP) this.chat.add('local', line);
        return;
      case 'error':
        return this.chat.add('error', action.text);
      case 'none':
        return;
    }
  }

  join(channel: string): void {
    const name = channel.trim();
    if (name && this.status.phase === 'chatting') this.transport?.join(name);
  }

  /** Quit, or log out to play: closes on purpose, forgets the password, stops all timers. Never reconnects. */
  logout(): void {
    this.drop();
    this.password = '';
    this.attempt = 0;
    this.set({ phase: 'idle' });
  }

  /** Back online or back in view: retry now instead of waiting. */
  nudge(): void {
    if (this.status.phase === 'reconnecting' && this.retryTimer !== null) {
      this.timers.clearTimeout(this.retryTimer);
      this.retryTimer = null;
      void this.reconnect();
    }
  }

  /** After MAX_RETRIES, the player asked to try again. */
  retry(): void {
    if (this.status.phase === 'ended' && this.status.canRetry && this.password) {
      this.attempt = 0;
      this.schedule();
    }
  }

  private attach(transport: Transport): void {
    this.transport = transport;
    this.unbind = [
      transport.onEvent((event) => this.receive(event)),
      transport.onClose((reason) => {
        if (this.transport === transport) this.closed(reason);
      }),
    ];
  }

  /** Closes the transport without reporting its close. */
  private drop(): void {
    if (this.retryTimer !== null) this.timers.clearTimeout(this.retryTimer);
    this.retryTimer = null;
    for (const off of this.unbind) off();
    this.unbind = [];
    this.transport?.close();
    this.transport = null;
  }

  private receive(event: ChatEvent): void {
    if (event.type === 'channel') this.lastChannel = event.channel;
    if (event.type === 'problem' && event.code === 'logged_in_elsewhere') return;
    this.chat.apply(event);
  }

  private closed(reason: CloseReason): void {
    if (this.busy) return;
    const wasChatting = this.status.phase === 'chatting';
    for (const off of this.unbind) off();
    this.unbind = [];
    this.transport = null;
    // Waiting on the terms or login screen: the server's login timer ran out. login() connects again.
    if (!wasChatting) return this.set({ phase: 'idle' });
    if (reason.kind === 'clean') return this.set({ phase: 'idle' });
    if (reason.kind === 'server') {
      this.password = '';
      const message =
        reason.detail === 'logged_in_elsewhere'
          ? FAILURE_TEXT.logged_in_elsewhere
          : this.gateway?.kind === 'openbnet'
            ? 'The server closed the chat. If you just logged in with your game, that is why: one account can be online once.'
            : 'The server closed the chat.';
      this.chat.add('error', message);
      return this.set({ phase: 'ended', message, canRetry: false });
    }
    this.chat.add('error', 'Lost the connection.');
    this.schedule();
  }

  private schedule(): void {
    this.attempt++;
    if (this.attempt > MAX_RETRIES) {
      const message = `Lost the connection. Tried ${MAX_RETRIES} times.`;
      return this.set({ phase: 'ended', message, canRetry: true });
    }
    const delay = backoff(this.attempt, this.deps.random ?? Math.random);
    this.set({
      phase: 'reconnecting',
      attempt: this.attempt,
      message: `Reconnecting in ${Math.ceil(delay / 1000)} s (try ${this.attempt} of ${MAX_RETRIES})`,
    });
    this.retryTimer = this.timers.setTimeout(() => {
      this.retryTimer = null;
      void this.reconnect();
    }, delay);
  }

  private async reconnect(): Promise<void> {
    if (!this.gateway || this.status.phase !== 'reconnecting') return;
    this.set({ ...this.status, message: `Reconnecting (try ${this.attempt} of ${MAX_RETRIES})` });
    const transport = this.deps.createTransport(this.gateway);
    this.attach(transport);
    this.busy = true;
    try {
      await transport.connect();
      const real = await transport.login(this.name, this.password);
      this.busy = false;
      this.name = real;
      this.chat.self = real;
      this.attempt = 0;
      transport.join(this.lastChannel);
      this.chat.add('info', 'Reconnected.');
      this.set({ phase: 'chatting' });
    } catch (error) {
      this.busy = false;
      if (this.transport !== transport) return;
      this.drop();
      const code = error instanceof ChatError ? error.code : 'unreachable';
      if (code === 'unreachable' || code === 'timeout' || code === 'closed') return this.schedule();
      // Refused: wrong password, already logged in (the game?), locked. Stop.
      this.password = '';
      const message = failureText(code, this.gateway);
      this.chat.add('error', message);
      this.set({ phase: 'ended', message, canRetry: false });
    }
  }
}
