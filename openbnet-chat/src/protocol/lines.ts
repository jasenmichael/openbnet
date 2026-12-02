// Framing for the bot protocol: lines end in \r\n, but prompts (`Username: `) have no newline.

export const MAX_LINE_BYTES = 4096;

export class LineSplitter {
  private buffer = new Uint8Array(0);

  /** Adds bytes and returns the complete lines (without \r\n). */
  push(bytes: Uint8Array): Uint8Array[] {
    const joined = new Uint8Array(this.buffer.length + bytes.length);
    joined.set(this.buffer);
    joined.set(bytes, this.buffer.length);
    const lines: Uint8Array[] = [];
    let start = 0;
    for (let i = 0; i < joined.length; i++) {
      if (joined[i] === 0x0a) {
        let end = i;
        if (end > start && joined[end - 1] === 0x0d) end--;
        lines.push(joined.slice(start, end));
        start = i + 1;
      }
    }
    let rest = joined.slice(start);
    // A line that never ends is cut, so a server can't make us buffer forever.
    while (rest.length > MAX_LINE_BYTES) {
      lines.push(rest.slice(0, MAX_LINE_BYTES));
      rest = rest.slice(MAX_LINE_BYTES);
    }
    this.buffer = rest;
    return lines;
  }

  /** What has arrived after the last newline, such as a prompt. */
  get pending(): string {
    return decode(this.buffer);
  }

  clearPending(): void {
    this.buffer = new Uint8Array(0);
  }
}

const utf8 = new TextDecoder('utf-8', { fatal: true });
const cp1252 = new TextDecoder('windows-1252');

/** UTF-8 when it is valid, else Windows-1252, which is what old Battle.net clients send. */
export function decode(bytes: Uint8Array): string {
  try {
    return utf8.decode(bytes);
  } catch {
    return cp1252.decode(bytes);
  }
}
