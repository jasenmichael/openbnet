import { afterEach, describe, expect, it } from 'vitest';
import net from 'node:net';
import { checkConfig, createBridge, type Bridge } from '../bridge/bridge.ts';
import { close, listen } from './fakes/listen.ts';

let bridge: Bridge | undefined;
let echo: net.Server | undefined;
afterEach(async () => {
  await bridge?.close();
  if (echo) await close(echo);
});

async function setup(extra: Partial<Parameters<typeof createBridge>[0]> = {}) {
  echo = net.createServer((s) => s.pipe(s));
  const port = await listen(echo);
  bridge = createBridge({ origins: ['https://ok.example'], targets: { echo: `127.0.0.1:${port}` }, log: false, ...extra });
  return `ws://127.0.0.1:${await listen(bridge.server)}`;
}

function open(url: string, origin?: string): Promise<{ ws: import('ws').WebSocket; status?: number }> {
  return import('ws').then(
    ({ WebSocket }) =>
      new Promise((resolve) => {
        const ws = new WebSocket(url, origin ? { origin } : {});
        ws.on('open', () => resolve({ ws }));
        ws.on('unexpected-response', (_req, res) => resolve({ ws, status: res.statusCode }));
        ws.on('error', () => {});
      }),
  );
}

describe('bridge', () => {
  it('relays bytes both ways for an allowed target and origin', async () => {
    const base = await setup();
    const { ws } = await open(`${base}/bridge/echo`, 'https://ok.example');
    const reply = new Promise<Buffer>((resolve) => ws.once('message', (d) => resolve(d as Buffer)));
    ws.send(Buffer.from('hi\r\n'));
    expect(String(await reply)).toBe('hi\r\n');
    ws.close();
  });

  it('refuses unknown targets, other origins and too many connections', async () => {
    const base = await setup({ maxPerAddress: 1 });
    expect((await open(`${base}/bridge/elsewhere`, 'https://ok.example')).status).toBe(404);
    expect((await open(`${base}/bridge/__proto__`, 'https://ok.example')).status).toBe(404);
    expect((await open(`${base}/bridge/echo`, 'https://evil.example')).status).toBe(403);
    expect((await open(`${base}/bridge/echo`)).status).toBe(403);
    const first = await open(`${base}/bridge/echo`, 'https://ok.example');
    expect(first.status).toBeUndefined();
    expect((await open(`${base}/bridge/echo`, 'https://ok.example')).status).toBe(429);
    first.ws.close();
  });

  it('closes the browser side when the server closes', async () => {
    echo = net.createServer((s) => s.end());
    const port = await listen(echo);
    bridge = createBridge({ origins: ['*'], targets: { t: `127.0.0.1:${port}` }, log: false });
    const base = `ws://127.0.0.1:${await listen(bridge.server)}`;
    const { ws } = await open(`${base}/bridge/t`);
    const code = await new Promise<number>((resolve) => ws.on('close', (c) => resolve(c)));
    expect(code).toBe(1000);
    expect(bridge.open()).toBe(0);
  });

  it('checks its config', () => {
    expect(() => checkConfig({ origins: [], targets: { a: 'h:1' } })).toThrow(/origins/);
    expect(() => checkConfig({ origins: ['*'], targets: {} })).toThrow(/targets/);
    expect(() => checkConfig({ origins: ['*'], targets: { a: 'nohost' } })).toThrow(/host:port/);
    expect(() => checkConfig({ origins: ['*'], targets: { 'a/b': 'h:1' } })).toThrow(/name/);
    expect(checkConfig({ origins: ['*'], targets: { war2ru: 'example.org:6112' } }).targets.war2ru).toBe('example.org:6112');
  });
});
