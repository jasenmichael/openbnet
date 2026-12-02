// A fake bot-protocol (0x03) TCP server, backed by the test Hub. Lines follow PvPGN's message.cpp.
import net from 'node:net';
import type { Hub, HubEvent, Session } from './hub.ts';

const CODES: Record<string, number> = {
  user: 1001,
  join: 1002,
  leave: 1003,
  whisper: 1004,
  talk: 1005,
  broadcast: 1006,
  channel: 1007,
  flags: 1009,
  whisper_sent: 1010,
  info: 1018,
  error: 1019,
  emote: 1023,
};

export function botLine(event: HubEvent): string {
  const code = CODES[event.type];
  const flags = (event.flags ?? 0).toString(16).padStart(4, '0');
  switch (event.type) {
    case 'user':
      return `${code} USER ${event.name} ${flags} [${event.product}]\r\n`;
    case 'join':
      return `${code} JOIN ${event.name} ${flags} [${event.product}]\r\n`;
    case 'leave':
      return `${code} LEAVE ${event.name} ${flags}\r\n`;
    case 'flags':
      return `${code} USER ${event.name} ${flags}\r\n`;
    case 'whisper':
    case 'whisper_sent':
      return `${code} WHISPER ${event.name} ${flags} "${event.text}"\r\n`;
    case 'talk':
      return `${code} TALK ${event.name} ${flags} "${event.text}"\r\n`;
    case 'emote':
      return `${code} EMOTE ${event.name} ${flags} "${event.text}"\r\n`;
    case 'broadcast':
      return `${code} _ "${event.text}"\r\n`;
    case 'channel':
      return `${code} CHANNEL "${event.channel}"\r\n`;
    case 'info':
      return `${code} INFO "${event.text}"\r\n`;
    case 'error':
      return `${code} ERROR "${event.text}"\r\n`;
    case 'problem':
      return `1019 ERROR "${event.text}"\r\n`;
    default:
      return '';
  }
}

export interface BotServerOptions {
  /** Split every write in two, to test framing. */
  splitWrites?: boolean;
}

export function createBotServer(hub: Hub, options: BotServerOptions = {}): net.Server {
  return net.createServer((socket) => {
    // With splitWrites, every write goes out as two TCP writes 5 ms apart, in order.
    const queue: string[] = [];
    let draining = false;
    const drain = () => {
      const next = queue.shift();
      if (next === undefined || socket.destroyed) return void (draining = false);
      socket.write(next);
      setTimeout(drain, 5);
    };
    const write = (text: string) => {
      if (socket.destroyed) return;
      if (!options.splitWrites || text.length < 2) return void socket.write(text);
      const half = Math.floor(text.length / 2);
      queue.push(text.slice(0, half), text.slice(half));
      if (!draining) {
        draining = true;
        drain();
      }
    };
    let stage: 'class' | 'name' | 'password' | 'chat' = 'class';
    let name = '';
    let buffer = '';
    const session: Session = {
      name: '',
      product: 'CHAT',
      channel: null,
      flags: 0,
      send: (event) => write(botLine(event)),
      kick: () => socket.end(),
    };
    socket.on('data', (chunk) => {
      let data = chunk.toString('latin1');
      if (stage === 'class') {
        if (data.charCodeAt(0) !== 0x03) return socket.destroy();
        stage = 'name';
        data = data.slice(1);
        write('Username: ');
      }
      buffer += data;
      let newline: number;
      while ((newline = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, newline).replace(/\r$/, '');
        buffer = buffer.slice(newline + 1);
        handle(Buffer.from(line, 'latin1').toString('utf8'));
      }
    });
    socket.on('close', () => hub.logOut(session));
    socket.on('error', () => {});

    function handle(line: string): void {
      if (stage === 'name') {
        if (line === '') return;
        name = line;
        stage = 'password';
        write(`${name}\r\nPassword: `);
      } else if (stage === 'password') {
        const access = hub.options.botAccess ?? ['*'];
        const allowed = access.includes('*') || access.some((a) => a.toLowerCase() === name.toLowerCase());
        if (!hub.check(name, line)) {
          stage = 'name';
          return write('\r\nLogin failed.\r\n\r\nUsername: ');
        }
        if (!allowed) {
          stage = 'name';
          return write('\r\nAccount has no bot access.\r\n\r\nUsername: ');
        }
        const result = hub.logIn(session, name, line);
        if (typeof result !== 'string') {
          // PvPGN says "Login failed." for an account that is already online, too.
          stage = 'name';
          return write('\r\nLogin failed.\r\n\r\nUsername: ');
        }
        stage = 'chat';
        write(`\r\n2010 NAME ${result}\r\n`);
        hub.join(session, 'Chat');
      } else if (stage === 'chat' && line !== '') {
        hub.say(session, line);
      }
    }
  });
}
