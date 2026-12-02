// The bot (0x03) chat protocol's numbered lines, as openbnet-server (src/text.rs) and PvPGN (message.cpp) send them.
import { clean, type ChatEvent } from './events.ts';

export type BotLine =
  | { kind: 'event'; event: ChatEvent }
  | { kind: 'name'; name: string }
  | { kind: 'login_failed' }
  | { kind: 'no_bot_access' }
  | { kind: 'text'; text: string };

const PERSON: Record<string, 'user' | 'join' | 'leave' | 'flags'> = {
  '1001': 'user',
  '1002': 'join',
  '1003': 'leave',
  '1009': 'flags',
};
const PERSON_TEXT: Record<string, 'whisper' | 'talk' | 'whisper_sent' | 'emote'> = {
  '1004': 'whisper',
  '1005': 'talk',
  '1010': 'whisper_sent',
  '1023': 'emote',
};
const SERVER_TEXT: Record<string, 'broadcast' | 'info' | 'error'> = {
  '1006': 'broadcast',
  '1018': 'info',
  '1019': 'error',
};
// PvPGN sends these with no text.
const CHANNEL_REFUSALS: Record<string, string> = {
  '1013': 'That channel is full.',
  '1014': 'That channel does not exist.',
  '1015': 'That channel is restricted.',
};

const MAX_PARSE = 1024;

/** Parses one line (without \r\n). Null for keepalives and blank lines. Never throws. */
export function parseBotLine(raw: string): BotLine | null {
  const line = raw.length > MAX_PARSE ? raw.slice(0, MAX_PARSE) : raw;
  if (line.trim() === '' || line === '2000 NULL') return null;
  if (line === 'Login failed.') return { kind: 'login_failed' };
  if (line === 'Account has no bot access.') return { kind: 'no_bot_access' };

  const match = /^(\d{4}) ?(.*)$/.exec(line);
  if (!match) return text(line);
  const [, code = '', rest = ''] = match;

  if (code === '2010') {
    const name = /^NAME (\S+)/.exec(rest)?.[1];
    return name ? { kind: 'name', name: clean(name) } : text(line);
  }
  const refusal = CHANNEL_REFUSALS[code];
  if (refusal) return event({ type: 'error', text: refusal });

  const person = PERSON[code];
  if (person) {
    const parsed = personFields(rest);
    if (!parsed) return text(line);
    const product = /^\s*\[([A-Za-z0-9]{1,4})\]/.exec(parsed.after)?.[1] ?? '';
    return event({ type: person, name: parsed.name, flags: parsed.flags, product });
  }

  const withText = PERSON_TEXT[code];
  if (withText) {
    const parsed = personFields(rest);
    const said = parsed && quoted(parsed.after);
    if (!parsed || said === null || said === undefined) return text(line);
    return event({ type: withText, name: parsed.name, text: said });
  }

  const server = SERVER_TEXT[code];
  if (server) {
    const said = quoted(rest.replace(/^\S+/, ''));
    return said === null ? text(line) : event({ type: server, text: said });
  }

  if (code === '1007') {
    const channel = quoted(rest.replace(/^CHANNEL/, ''));
    return channel === null ? text(line) : event({ type: 'channel', channel });
  }
  return text(line);
}

function event(value: ChatEvent): BotLine {
  return { kind: 'event', event: value };
}

function text(line: string): BotLine {
  return { kind: 'text', text: clean(line) };
}

/** `WORD name flags…` → name, flags, and what follows. The name may be quoted (`"your friends"`). */
function personFields(rest: string): { name: string; flags: number; after: string } | null {
  const word = /^[A-Z_]+ /.exec(rest);
  if (!word) return null;
  let tail = rest.slice(word[0].length);
  let name: string;
  if (tail.startsWith('"')) {
    const end = tail.indexOf('"', 1);
    if (end < 0) return null;
    name = tail.slice(1, end);
    tail = tail.slice(end + 1);
  } else {
    const space = tail.indexOf(' ');
    if (space < 0) return null;
    name = tail.slice(0, space);
    tail = tail.slice(space);
  }
  const flags = /^ ([0-9a-fA-F]{1,8})(?=\s|$)/.exec(tail);
  if (!flags?.[1] || name === '') return null;
  return { name: clean(name), flags: parseInt(flags[1], 16), after: tail.slice(flags[0].length) };
}

/** The text between the first quote and a closing quote at the end of the line. */
function quoted(rest: string): string | null {
  const start = rest.indexOf('"');
  if (start < 0 || !rest.endsWith('"') || rest.length - 1 <= start) return null;
  return clean(rest.slice(start + 1, -1));
}
