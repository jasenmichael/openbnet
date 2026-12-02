// What the chat room shows: the channel, its users and the log. Pure state; the UI subscribes.
import { Flags, type ChatEvent } from '../protocol/events.ts';

export const MAX_LOG = 1000;

export type LineKind =
  | 'talk'
  | 'self'
  | 'emote'
  | 'whisper-in'
  | 'whisper-out'
  | 'info'
  | 'error'
  | 'broadcast'
  | 'channel'
  | 'local';

export interface LogLine {
  id: number;
  kind: LineKind;
  /** Who said it, for talk, emotes and whispers. */
  name?: string;
  text: string;
}

export interface User {
  name: string;
  flags: number;
  product: string;
}

export type Change = { kind: 'line'; line: LogLine; dropped: number } | { kind: 'users' } | { kind: 'channel' } | { kind: 'clear' };

const PROBLEM_TEXT: Record<string, string> = {
  bad_channel: "That channel name isn't allowed.",
  bad_text: "That message can't be sent.",
  not_logged_in: 'You are not logged in.',
  bad_request: 'The server did not understand that.',
};

export class ChatState {
  self = '';
  channel = '';
  readonly users = new Map<string, User>();
  readonly log: LogLine[] = [];
  lastWhisperFrom: string | null = null;
  private nextId = 1;
  private readonly listeners = new Set<(change: Change) => void>();

  subscribe(listener: (change: Change) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(change: Change): void {
    for (const listener of [...this.listeners]) listener(change);
  }

  add(kind: LineKind, text: string, name?: string): void {
    const line: LogLine = { id: this.nextId++, kind, text, ...(name === undefined ? {} : { name }) };
    this.log.push(line);
    const dropped = Math.max(0, this.log.length - MAX_LOG);
    if (dropped) this.log.splice(0, dropped);
    this.notify({ kind: 'line', line, dropped });
  }

  clearLog(): void {
    this.log.length = 0;
    this.notify({ kind: 'clear' });
  }

  /** Forget everything, for a new login. */
  reset(): void {
    this.self = '';
    this.channel = '';
    this.users.clear();
    this.lastWhisperFrom = null;
    this.clearLog();
    this.notify({ kind: 'users' });
    this.notify({ kind: 'channel' });
  }

  apply(event: ChatEvent): void {
    switch (event.type) {
      case 'logged_in':
        this.self = event.name;
        return;
      case 'channel':
        this.channel = event.channel;
        this.users.clear();
        this.add('channel', `Joining channel: ${event.channel}`);
        this.notify({ kind: 'channel' });
        this.notify({ kind: 'users' });
        return;
      case 'entered':
        return;
      case 'user':
      case 'join':
      case 'flags': {
        const known = this.users.get(event.name.toLowerCase());
        this.users.set(event.name.toLowerCase(), {
          name: event.name,
          flags: event.flags,
          product: event.product || known?.product || '',
        });
        this.notify({ kind: 'users' });
        return;
      }
      case 'leave':
        this.users.delete(event.name.toLowerCase());
        this.notify({ kind: 'users' });
        return;
      case 'talk':
        this.add(event.self ? 'self' : 'talk', event.text, event.name);
        return;
      case 'emote':
        this.add('emote', event.text, event.name);
        return;
      case 'whisper':
        this.lastWhisperFrom = event.name;
        this.add('whisper-in', event.text, event.name);
        return;
      case 'whisper_sent':
        this.add('whisper-out', event.text, event.name);
        return;
      case 'info':
      case 'error':
      case 'broadcast':
        this.add(event.type, event.text);
        return;
      case 'problem':
        this.add('error', PROBLEM_TEXT[event.code] ?? `The server refused that (${event.code}).`);
        return;
      case 'unknown':
        return;
    }
  }

  /** Operators and administrators first, then by name. */
  sortedUsers(): User[] {
    const rank = (u: User) => (u.flags & Flags.admin ? 0 : u.flags & (Flags.operator | Flags.moderator) ? 1 : 2);
    return [...this.users.values()].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  }
}
