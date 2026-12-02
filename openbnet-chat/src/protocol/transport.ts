import type { ChatEvent } from './events.ts';

export type TransportKind = 'openbnet' | 'pvpgn-bot';

/** Why a login or connection failed. The UI shows its own message for each. */
export type FailureCode =
  | 'wrong_name_or_password'
  | 'locked'
  | 'no_bot_access'
  | 'already_logged_in'
  | 'logged_in_elsewhere'
  | 'unreachable'
  | 'server_closed'
  | 'bad_input'
  | 'timeout'
  | 'closed'
  | 'bad_request';

export class ChatError extends Error {
  readonly code: FailureCode;
  constructor(code: FailureCode, message?: string) {
    super(message ?? code);
    this.name = 'ChatError';
    this.code = code;
  }
}

/**
 * How a connection ended.
 * - `clean`: we closed it (logout, cancel). Never reconnect.
 * - `server`: the server closed it on purpose. Never reconnect: it may be your game logging in.
 * - `network`: it dropped (no close handshake, 1006). Reconnecting is allowed, within limits.
 */
export interface CloseReason {
  kind: 'clean' | 'server' | 'network';
  code?: number;
  detail?: string;
}

export type TransportState = 'idle' | 'connecting' | 'connected' | 'authenticating' | 'ready' | 'closed';

export interface Transport {
  readonly kind: TransportKind;
  readonly state: TransportState;
  /** Opens the socket. Resolves when the server can take a login. */
  connect(): Promise<void>;
  /** Logs in. Resolves with the name the server uses for you. Rejects with a ChatError. */
  login(name: string, password: string): Promise<string>;
  join(channel: string): void;
  /** Talk or a command. Your own talk is emitted back as a `talk` event with `self: true`. */
  say(text: string): void;
  /** Closes on purpose. Emits a `clean` close. */
  close(): void;
  onEvent(listener: (event: ChatEvent) => void): () => void;
  onClose(listener: (reason: CloseReason) => void): () => void;
}

/** Chat limits shared by openbnet and PvPGN. */
export const MAX_TEXT_BYTES = 255;
export const MAX_CHANNEL_BYTES = 31;

const encoder = new TextEncoder();

/** One line, at most `max` UTF-8 bytes, cut on a character boundary. */
export function oneLine(text: string, max = MAX_TEXT_BYTES): string {
  let line = text.replace(/[\r\n]+/g, ' ');
  line = line.replace(/[\u0000-\u001f\u007f]/g, '');
  if (encoder.encode(line).length <= max) return line;
  let out = '';
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > max) break;
    out += char;
    bytes += size;
  }
  return out;
}

/** Names and passwords: at most 64 bytes, no line breaks or control characters (they would end the line early). */
export const MAX_CREDENTIAL_BYTES = 64;
export function isPlainCredential(text: string): boolean {
  return !/[\u0000-\u001f\u007f-\u009f]/.test(text) && encoder.encode(text).length <= MAX_CREDENTIAL_BYTES;
}

/** Talk is echoed locally; commands (`/w`, `/me`…) are not, since the server answers them. */
export function isCommand(text: string): boolean {
  return text.startsWith('/');
}

/** A tiny typed listener set. */
export class Listeners<T> {
  private readonly set = new Set<(value: T) => void>();
  add(listener: (value: T) => void): () => void {
    this.set.add(listener);
    return () => this.set.delete(listener);
  }
  emit(value: T): void {
    for (const listener of [...this.set]) listener(value);
  }
}
