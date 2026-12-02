import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type net from 'node:net';
import { PvpgnBotTransport } from '../../src/protocol/pvpgn-bot.ts';
import type { ChatEvent } from '../../src/protocol/events.ts';
import { ChatError, type CloseReason } from '../../src/protocol/transport.ts';
import { LineSplitter } from '../../src/protocol/lines.ts';
import { Hub } from '../fakes/hub.ts';
import { createBotServer } from '../fakes/bot-server.ts';
import { close, listen } from '../fakes/listen.ts';
import { createBridge, type Bridge } from '../../bridge/bridge.ts';

let hub: Hub;
let bot: net.Server;
let bridge: Bridge;
let url: string;

async function start(options: { split?: boolean; botAccess?: string[] } = {}) {
  hub = new Hub({ accounts: { Jaina: 'secret', Thrall: 'horde' }, botAccess: options.botAccess ?? ['*'] });
  bot = createBotServer(hub, { splitWrites: options.split ?? false });
  const botPort = await listen(bot);
  bridge = createBridge({ origins: ['*'], targets: { test: `127.0.0.1:${botPort}` }, log: false });
  url = `ws://127.0.0.1:${await listen(bridge.server)}/bridge/test`;
}

beforeEach(() => start());
afterEach(async () => {
  await bridge.close();
  await close(bot);
});

const until = async (check: () => boolean) => {
  for (let i = 0; i < 300 && !check(); i++) await new Promise((r) => setTimeout(r, 5));
  expect(check()).toBe(true);
};

function collect(t: PvpgnBotTransport): ChatEvent[] {
  const events: ChatEvent[] = [];
  t.onEvent((e) => events.push(e));
  return events;
}

describe('LineSplitter', () => {
  it('joins lines split across frames and splits frames holding several lines', () => {
    const s = new LineSplitter();
    const enc = new TextEncoder();
    expect(s.push(enc.encode('1005 TALK a 0000 "h'))).toEqual([]);
    const lines = s.push(enc.encode('i"\r\n1018 INFO "x"\r\nUsername: '));
    expect(lines.map((l) => new TextDecoder().decode(l))).toEqual(['1005 TALK a 0000 "hi"', '1018 INFO "x"']);
    expect(s.pending).toBe('Username: ');
  });

  it('falls back to Windows-1252 for bytes that are not UTF-8', () => {
    const s = new LineSplitter();
    s.push(new Uint8Array([0x63, 0x61, 0x66, 0xe9]));
    expect(s.pending).toBe('café');
  });
});

describe('PvpgnBotTransport through the bridge', () => {
  it('logs in after the prompts, joins, talks and whispers', async () => {
    const jaina = new PvpgnBotTransport(url);
    const thrall = new PvpgnBotTransport(url);
    const je = collect(jaina);
    const te = collect(thrall);
    await jaina.connect();
    expect(await jaina.login('jaina', 'secret')).toBe('Jaina');
    await thrall.connect();
    expect(await thrall.login('Thrall', 'horde')).toBe('Thrall');
    jaina.join('War2BNE');
    await until(() => je.some((e) => e.type === 'channel' && e.channel === 'War2BNE-1'));
    thrall.join('War2BNE');
    await until(() => je.some((e) => e.type === 'join'));
    expect(je).toContainEqual({ type: 'join', name: 'Thrall', flags: 0, product: 'CHAT' });
    jaina.say('hello "friends"');
    expect(je).toContainEqual({ type: 'talk', name: 'Jaina', text: 'hello "friends"', self: true });
    await until(() => te.some((e) => e.type === 'talk'));
    expect(te).toContainEqual({ type: 'talk', name: 'Jaina', text: 'hello "friends"' });
    thrall.say('/w Jaina psst');
    await until(() => je.some((e) => e.type === 'whisper'));
    await until(() => te.some((e) => e.type === 'whisper_sent'));
    thrall.close();
    await until(() => je.some((e) => e.type === 'leave'));
    jaina.close();
  });

  it('copes with every write split across frames', async () => {
    await bridge.close();
    await close(bot);
    await start({ split: true });
    const t = new PvpgnBotTransport(url);
    await t.connect();
    expect(await t.login('Jaina', 'secret')).toBe('Jaina');
    t.close();
  });

  it('turns login refusals into typed errors and stays at the prompt', async () => {
    const t = new PvpgnBotTransport(url);
    await t.connect();
    await expect(t.login('Jaina', 'wrong')).rejects.toEqual(new ChatError('wrong_name_or_password'));
    expect(await t.login('Jaina', 'secret')).toBe('Jaina');
    t.close();
  });

  it('says when the account has no bot access', async () => {
    await bridge.close();
    await close(bot);
    await start({ botAccess: [] });
    const t = new PvpgnBotTransport(url);
    await t.connect();
    await expect(t.login('Jaina', 'secret')).rejects.toEqual(new ChatError('no_bot_access'));
    t.close();
  });

  it('reports a server-side close as server, not network', async () => {
    const reasons: CloseReason[] = [];
    const t = new PvpgnBotTransport(url);
    t.onClose((r) => reasons.push(r));
    await t.connect();
    await t.login('Jaina', 'secret');
    hub.online('Jaina')?.kick('test');
    await until(() => reasons.length === 1);
    expect(reasons[0]?.kind).toBe('server');
  });
});

describe('bridge close codes and input checks', () => {
  it('only a real server close is final', async () => {
    const { closeReasonFor } = await import('../../src/protocol/pvpgn-bot.ts');
    expect(closeReasonFor(4000, 'server closed', false).kind).toBe('server');
    for (const code of [4001, 4002, 4003, 4004, 1006, 1011, 1000])
      expect(closeReasonFor(code, '', false).kind, String(code)).toBe('network');
    expect(closeReasonFor(4000, '', true).kind).toBe('clean');
  });

  it('refuses a password or name with line breaks or control characters, or over 64 bytes', async () => {
    const t = new PvpgnBotTransport(url);
    await t.connect();
    await expect(t.login('Jaina', 'secret\r\n/join x')).rejects.toEqual(new ChatError('bad_input'));
    await expect(t.login('Jaina', 'x'.repeat(65))).rejects.toEqual(new ChatError('bad_input'));
    await expect(t.login('Ja\u0000ina', 'secret')).rejects.toEqual(new ChatError('bad_input'));
    expect(await t.login('Jaina', 'secret')).toBe('Jaina');
    t.close();
  });

  it('a server-side close mid-connect is final, not unreachable', async () => {
    const quick = (await import('node:net')).default.createServer((s) => s.end());
    const port = await listen(quick);
    const b = createBridge({ origins: ['*'], targets: { q: `127.0.0.1:${port}` }, log: false });
    const u = `ws://127.0.0.1:${await listen(b.server)}/bridge/q`;
    const t = new PvpgnBotTransport(u);
    await expect(t.connect()).rejects.toMatchObject({ code: 'server_closed' });
    const dead = createBridge({ origins: ['*'], targets: { d: '127.0.0.1:1' }, log: false });
    const t2 = new PvpgnBotTransport(`ws://127.0.0.1:${await listen(dead.server)}/bridge/d`);
    await expect(t2.connect()).rejects.toMatchObject({ code: 'unreachable' });
    await b.close();
    await dead.close();
    await close(quick);
  });
});
