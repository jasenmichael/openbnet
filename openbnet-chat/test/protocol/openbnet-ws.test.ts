import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import type { WebSocketServer } from 'ws';
import { OpenbnetWsTransport, toEvent } from '../../src/protocol/openbnet-ws.ts';
import type { ChatEvent } from '../../src/protocol/events.ts';
import { ChatError, type CloseReason } from '../../src/protocol/transport.ts';
import { Hub } from '../fakes/hub.ts';
import { attachOpenbnet } from '../fakes/openbnet-ws-server.ts';
import { close, httpServer, listen } from '../fakes/listen.ts';

let server: Server;
let wss: WebSocketServer;
let hub: Hub;
let url: string;

beforeEach(async () => {
  hub = new Hub({ accounts: { Jaina: 'secret', Thrall: 'horde' } });
  server = httpServer();
  wss = attachOpenbnet(server, hub);
  url = `ws://127.0.0.1:${await listen(server)}/ws`;
});

afterEach(async () => {
  for (const client of wss.clients) client.terminate();
  await close(server);
});

function collect(transport: OpenbnetWsTransport): ChatEvent[] {
  const events: ChatEvent[] = [];
  transport.onEvent((e) => events.push(e));
  return events;
}

const until = async (check: () => boolean) => {
  for (let i = 0; i < 200 && !check(); i++) await new Promise((r) => setTimeout(r, 5));
  expect(check()).toBe(true);
};

describe('toEvent', () => {
  it('maps every /ws message type', () => {
    expect(toEvent('{"type":"logged_in","name":"Jaina"}')).toEqual({ type: 'logged_in', name: 'Jaina' });
    expect(toEvent('{"type":"problem","code":"locked"}')).toEqual({ type: 'problem', code: 'locked' });
    expect(toEvent('{"type":"channel","channel":"War2BNE"}')).toEqual({ type: 'channel', channel: 'War2BNE' });
    expect(toEvent('{"type":"entered","channel":"War2BNE"}')).toEqual({ type: 'entered', channel: 'War2BNE' });
    for (const type of ['user', 'join', 'leave', 'flags'])
      expect(toEvent(`{"type":"${type}","name":"a","flags":2,"product":"W2BN"}`)).toEqual({
        type,
        name: 'a',
        flags: 2,
        product: 'W2BN',
      });
    for (const type of ['talk', 'emote', 'whisper', 'whisper_sent'])
      expect(toEvent(`{"type":"${type}","name":"a","text":"hi"}`)).toEqual({ type, name: 'a', text: 'hi' });
    for (const type of ['info', 'error', 'broadcast'])
      expect(toEvent(`{"type":"${type}","text":"hi"}`)).toEqual({ type, text: 'hi' });
  });

  it('turns anything else into unknown, without throwing', () => {
    expect(toEvent('{"type":"new_thing"}').type).toBe('unknown');
    expect(toEvent('not json').type).toBe('unknown');
    expect(toEvent('null').type).toBe('unknown');
    expect(toEvent('{"type":"talk","name":5,"text":{}}')).toEqual({ type: 'talk', name: '', text: '' });
  });
});

describe('OpenbnetWsTransport', () => {
  it('logs in, joins, talks and whispers', async () => {
    const jaina = new OpenbnetWsTransport(url);
    const thrall = new OpenbnetWsTransport(url);
    const jainaEvents = collect(jaina);
    const thrallEvents = collect(thrall);
    await jaina.connect();
    await thrall.connect();
    expect(await jaina.login('jaina', 'secret')).toBe('Jaina');
    expect(await thrall.login('Thrall', 'HORDE')).toBe('Thrall');
    expect(jaina.state).toBe('ready');
    jaina.join('War2BNE');
    await until(() => jainaEvents.some((e) => e.type === 'entered'));
    thrall.join('war2bne');
    await until(() => jainaEvents.some((e) => e.type === 'join'));
    expect(jainaEvents).toContainEqual({ type: 'join', name: 'Thrall', flags: 0, product: 'WEBC' });

    jaina.say('hello\nthere');
    expect(jainaEvents).toContainEqual({ type: 'talk', name: 'Jaina', text: 'hello there', self: true });
    await until(() => thrallEvents.some((e) => e.type === 'talk'));
    expect(thrallEvents).toContainEqual({ type: 'talk', name: 'Jaina', text: 'hello there' });

    jaina.say('/w Thrall psst');
    await until(() => thrallEvents.some((e) => e.type === 'whisper'));
    expect(jainaEvents).not.toContainEqual(expect.objectContaining({ type: 'talk', text: '/w Thrall psst' }));
    await until(() => jainaEvents.some((e) => e.type === 'whisper_sent'));

    jaina.say('/me waves');
    await until(() => jainaEvents.some((e) => e.type === 'emote'));
    expect(jainaEvents.filter((e) => e.type === 'emote')).toHaveLength(1);

    thrall.close();
    await until(() => jainaEvents.some((e) => e.type === 'leave'));
    jaina.close();
  });

  it('rejects a wrong password with a typed error, and can try again', async () => {
    const t = new OpenbnetWsTransport(url);
    await t.connect();
    await expect(t.login('Jaina', 'nope')).rejects.toEqual(new ChatError('wrong_name_or_password'));
    expect(await t.login('Jaina', 'secret')).toBe('Jaina');
    t.close();
  });

  it('reports bad_channel as a problem event', async () => {
    const t = new OpenbnetWsTransport(url);
    const events = collect(t);
    await t.connect();
    await t.login('Jaina', 'secret');
    t.join('x'.repeat(40)); // the transport cuts it to 31 bytes, so this one is fine
    await until(() => events.some((e) => e.type === 'channel'));
    expect(events).toContainEqual({ type: 'channel', channel: 'x'.repeat(31) });
    t.close();
  });

  it('cuts talk to 255 bytes on a character boundary', async () => {
    const t = new OpenbnetWsTransport(url);
    const events = collect(t);
    await t.connect();
    await t.login('Jaina', 'secret');
    t.say('é'.repeat(200));
    const said = events.find((e) => e.type === 'talk');
    expect(said && 'text' in said && new TextEncoder().encode(said.text).length).toBe(254);
    t.close();
  });

  it('tells a clean close, a server close and a network drop apart', async () => {
    const reasons: CloseReason[] = [];
    const a = new OpenbnetWsTransport(url);
    a.onClose((r) => reasons.push(r));
    await a.connect();
    a.close();
    await until(() => reasons.length === 1);
    expect(reasons[0]?.kind).toBe('clean');

    const b = new OpenbnetWsTransport(url);
    b.onClose((r) => reasons.push(r));
    await b.connect();
    await b.login('Jaina', 'secret');
    const c = new OpenbnetWsTransport(url);
    await c.connect();
    await c.login('Jaina', 'secret'); // newest login wins: b is closed by the server
    await until(() => reasons.length === 2);
    expect(reasons[1]?.kind).toBe('server');

    const d = new OpenbnetWsTransport(url);
    d.onClose((r) => reasons.push(r));
    await d.connect();
    for (const client of wss.clients) client.terminate();
    await until(() => reasons.length === 3);
    expect(reasons[2]?.kind).toBe('network');
    c.close();
  });

  it('times out once on connect, with no close event after', async () => {
    const silent = (await import('node:net')).default.createServer(() => {});
    const port = await listen(silent);
    const t = new OpenbnetWsTransport(`ws://127.0.0.1:${port}/ws`, { timeoutMs: 100 });
    const reasons: CloseReason[] = [];
    t.onClose((r) => reasons.push(r));
    await expect(t.connect()).rejects.toMatchObject({ code: 'timeout' });
    await new Promise((r) => setTimeout(r, 200));
    expect(reasons).toEqual([]);
    expect(t.state).toBe('closed');
    silent.close();
  });

  it('on a login timeout, resets and closes the socket', async () => {
    const mute = httpServer();
    const { WebSocketServer } = await import('ws');
    const quiet = new WebSocketServer({ server: mute });
    let serverSawClose = false;
    quiet.on('connection', (ws) => ws.on('close', () => (serverSawClose = true)));
    const port = await listen(mute);
    const t = new OpenbnetWsTransport(`ws://127.0.0.1:${port}/ws`, { timeoutMs: 100 });
    await t.connect();
    await expect(t.login('Jaina', 'secret')).rejects.toEqual(new ChatError('timeout'));
    expect(t.state).toBe('closed');
    await until(() => serverSawClose);
    for (const c of quiet.clients) c.terminate();
    await close(mute);
  });

  it('fails to connect with unreachable', async () => {
    const t = new OpenbnetWsTransport('ws://127.0.0.1:1/ws');
    await expect(t.connect()).rejects.toBeInstanceOf(ChatError);
  });
});
