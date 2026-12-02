// Opt-in: OPENBNET_BIN=../../build/openbnet-server/debug/openbnet npm run test:integration
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { OpenbnetWsTransport } from '../../src/protocol/openbnet-ws.ts';
import { PvpgnBotTransport } from '../../src/protocol/pvpgn-bot.ts';
import type { ChatEvent } from '../../src/protocol/events.ts';
import { ChatError, type Transport } from '../../src/protocol/transport.ts';
import { createBridge, type Bridge } from '../../bridge/bridge.ts';
import { signUp } from '../../src/api/http.ts';
import { listen } from '../fakes/listen.ts';
import { serverBinary, startServer, type LocalServer } from './server.ts';

const binary = serverBinary();
if (!binary) console.warn('openbnet integration skipped: set OPENBNET_BIN to a built openbnet binary');

describe.skipIf(!binary)('against a local openbnet-server', () => {
  let server: LocalServer;
  let bridge: Bridge;
  let bridgeUrl: string;
  let base: string;

  beforeAll(async () => {
    server = await startServer(binary!, resolve(__dirname, '../../../openbnet-server/assets/openbnet.toml'));
    base = `http://127.0.0.1:${server.http}`;
    bridge = createBridge({ origins: ['*'], targets: { local: `127.0.0.1:${server.game}` }, log: false });
    bridgeUrl = `ws://127.0.0.1:${await listen(bridge.server)}/bridge/local`;
    for (const [name, password] of [
      ['Jaina', 'secret1'],
      ['Thrall', 'secret2'],
      ['Arthas', 'secret3'],
      ['Uther', 'secret4'],
    ] as const)
      expect(await signUp(base, name, password)).toEqual({ ok: true });
  });

  afterAll(async () => {
    await bridge?.close();
    await server?.stop();
  });

  const until = async (check: () => boolean, what: string) => {
    for (let i = 0; i < 400 && !check(); i++) await new Promise((r) => setTimeout(r, 10));
    if (!check()) throw new Error(`timed out waiting for ${what}`);
  };

  /** The scenario both transports run: log in, join, talk between two clients, whisper, leave. */
  async function scenario(make: () => Transport, a: [string, string], b: [string, string]) {
    const one = make();
    const two = make();
    const seen: ChatEvent[] = [];
    one.onEvent((e) => seen.push(e));
    await one.connect();
    await two.connect();
    expect(await one.login(...a)).toBe(a[0]);
    expect(await two.login(...b)).toBe(b[0]);
    one.join('Openbnet Chat Test');
    await until(() => seen.some((e) => e.type === 'channel' && e.channel === 'Openbnet Chat Test'), 'channel');
    two.join('Openbnet Chat Test');
    await until(() => seen.some((e) => e.type === 'join' && e.name === b[0]), 'join');
    two.say('hello from two');
    await until(() => seen.some((e) => e.type === 'talk' && e.text === 'hello from two'), 'talk');
    two.say(`/w ${a[0]} psst`);
    await until(() => seen.some((e) => e.type === 'whisper' && e.text === 'psst'), 'whisper');
    two.close();
    await until(() => seen.some((e) => e.type === 'leave' && e.name === b[0]), 'leave');
    one.close();
    // The shape of what one saw, without names and products that differ between transports.
    // Bot logins start in "Chat" (as on PvPGN), so compare from the test channel on.
    const from = seen.findIndex((e) => e.type === 'channel' && e.channel === 'Openbnet Chat Test');
    return seen
      .slice(from)
      .filter((e) => ['channel', 'join', 'talk', 'whisper', 'leave'].includes(e.type))
      .map((e) => e.type + ('text' in e ? `:${e.text}` : ''));
  }

  it('runs the same scenario over /ws and over the bot protocol through the bridge', async () => {
    const ws = await scenario(() => new OpenbnetWsTransport(`ws://127.0.0.1:${server.http}/ws`), ['Jaina', 'secret1'], ['Thrall', 'secret2']);
    const bot = await scenario(() => new PvpgnBotTransport(bridgeUrl), ['Arthas', 'secret3'], ['Uther', 'secret4']);
    expect(ws).toEqual(['channel', 'join', 'talk:hello from two', 'whisper:psst', 'leave']);
    expect(bot).toEqual(ws);
  });

  it('refuses a wrong password on both', async () => {
    const ws = new OpenbnetWsTransport(`ws://127.0.0.1:${server.http}/ws`);
    await ws.connect();
    await expect(ws.login('Jaina', 'nope')).rejects.toEqual(new ChatError('wrong_name_or_password'));
    ws.close();
    const bot = new PvpgnBotTransport(bridgeUrl);
    await bot.connect();
    await expect(bot.login('Jaina', 'nope')).rejects.toEqual(new ChatError('wrong_name_or_password'));
    bot.close();
  });
});
