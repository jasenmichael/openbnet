// What the input box does with a line. Server commands go through unchanged; a few are handled here.

export type InputAction =
  | { kind: 'send'; text: string }
  | { kind: 'clear' }
  | { kind: 'help' }
  | { kind: 'error'; text: string }
  | { kind: 'none' };

export const LOCAL_HELP = [
  'Commands handled here: /r <text> replies to the last whisper; /clear empties this window; /help shows this.',
  'Everything else goes to the server: /w <name> <text>, /me <action>, /join <channel>, /whois <name>, /help for its own list…',
];

export function interpret(input: string, lastWhisperFrom: string | null): InputAction {
  const text = input.trim();
  if (text === '') return { kind: 'none' };
  const [first = '', ...rest] = text.split(/\s+/);
  const command = first.toLowerCase();
  if (command === '/clear') return { kind: 'clear' };
  if (command === '/help' && rest.length === 0) return { kind: 'help' };
  if (command === '/r' || command === '/reply') {
    if (!lastWhisperFrom) return { kind: 'error', text: 'Nobody has whispered to you yet.' };
    const message = text.slice(first.length).trim();
    if (message === '') return { kind: 'error', text: 'Usage: /r <text>' };
    return { kind: 'send', text: `/w ${lastWhisperFrom} ${message}` };
  }
  return { kind: 'send', text };
}

/** The Whisper button: send the input to the selected user. */
export function whisperTo(name: string, input: string): InputAction {
  const text = input.trim();
  if (!name) return { kind: 'error', text: 'Pick someone in the user list first.' };
  if (text === '') return { kind: 'error', text: `Type what to whisper to ${name}.` };
  return { kind: 'send', text: `/w ${name} ${text}` };
}
