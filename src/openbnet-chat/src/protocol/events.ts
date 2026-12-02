// The one event model the UI sees. Transports turn their wire format into these.
// Modelled on openbnet-server's /ws messages (openbnet-server/docs/API.md).

/** A person in a channel: `user` (already there), `join`, `flags` (changed) and `leave`. */
export interface UserEvent {
  type: 'user' | 'join' | 'flags' | 'leave';
  name: string;
  flags: number;
  /** W2BN, STAR, SEXP, CHAT, WEBC… Empty when the wire didn't say. */
  product: string;
}

export interface TextFromEvent {
  type: 'talk' | 'emote' | 'whisper' | 'whisper_sent';
  name: string;
  text: string;
  /** Added by the client for your own talk, which servers don't echo. */
  self?: boolean;
}

export interface ServerTextEvent {
  type: 'info' | 'error' | 'broadcast';
  text: string;
}

export interface ChannelEvent {
  /** `channel`: you are now in it, users follow. `entered`: the user list is complete. */
  type: 'channel' | 'entered';
  channel: string;
}

export interface LoggedInEvent {
  type: 'logged_in';
  name: string;
}

/** A refusal while logged in, such as a channel name that isn't allowed. */
export interface ProblemEvent {
  type: 'problem';
  code: string;
}

export interface UnknownEvent {
  type: 'unknown';
  raw: string;
}

export type ChatEvent =
  | UserEvent
  | TextFromEvent
  | ServerTextEvent
  | ChannelEvent
  | LoggedInEvent
  | ProblemEvent
  | UnknownEvent;

/** User flags, as openbnet and PvPGN send them. */
export const Flags = {
  admin: 0x01,
  operator: 0x02,
  speaker: 0x04,
  moderator: 0x08,
  noUdp: 0x10,
  squelched: 0x20,
} as const;

/**
 * Removes characters that are invisible or change how text around them reads: C0 and C1 controls, bidi overrides
 * and isolates (U+202A–202E, U+2066–2069), zero-width and direction marks (U+200B–200F) and U+FEFF. So server text
 * can't break lines, hide characters in a name, or reorder what follows it.
 */
export function clean(text: string): string {
  return text.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff\u2028\u2029\u061c\u180e]/g, '');
}
