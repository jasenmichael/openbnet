import { afterEach, describe, expect, it } from 'vitest';
import net from 'node:net';
import { CLOSE, addressKey, checkConfig, createBridge, type Bridge, type BridgeConfig } from '../bridge/bridge.ts';
import { close, listen } from './fakes/listen.ts';

let bridge: Bridge | undefined;
let target: net.Server | undefined;
const sockets = new Set<net.Socket>();
afterEach(async () => {
  await bridge?.close();
  for (const s of sockets) s.destroy();
  sockets.clear();
  if (target) await close(target);
  bridge = undefined;
  target = undefined;
});

async function setup(extra: Partial<BridgeConfig> = {}, handler: (s: net.Socket) => void = (s) => s.pipe(s)) {
  target = net.createServer((s) => {
    sockets.add(s);
    s.on('error', () => {});
    handler(s);
  });
  const port = await listen(target);
  bridge = createBridge({ origins: ['https://ok.example'], targets: { echo: `127.0.0.1:${port}` }, log: false, ...extra });
  return `ws://127.0.0.1:${await listen(bridge.server)}`;
}

type Opened = { ws: import('ws').WebSocket; status?: number };
function open(url: string, origin?: string): Promise<Opened> {
  return import('ws').then(
    ({ WebSocket }) =>
      new Promise((resolve) => {
        const ws = new WebSocket(url, origin ? { origin } : {});
        ws.on('open', () => resolve({ ws }));
        ws.on('unexpected-response', (_req, res) => resolve({ ws, status: res.statusCode }));
        ws.on('error', () => resolve({ ws, status: -1 }));
      }),
  );
}
const closed = (ws: import('ws').WebSocket) => new Promise<number>((resolve) => ws.on('close', (code) => resolve(code)));

/** A raw HTTP upgrade request, for paths a WebSocket client would refuse to send. */
function rawUpgrade(port: number, path: string): Promise<string> {
  return new Promise((resolve) => {
    const socket = net.connect(port, '127.0.0.1', () =>
      socket.write(
        `GET ${path} HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nOrigin: https://ok.example\r\n` +
          'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\n\r\n',
      ),
    );
    let reply = '';
    socket.on('data', (d) => (reply += d));
    socket.on('close', () => resolve(reply));
    socket.on('error', () => resolve(reply));
  });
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

  it('survives bad percent-encoding in the path', async () => {
    const base = await setup();
    const port = Number(new URL(base).port);
    expect(await rawUpgrade(port, '/bridge/%E0%A4')).toMatch(/^HTTP\/1.1 404/);
    expect(await rawUpgrade(port, '/bridge/%')).toMatch(/^HTTP\/1.1 404/);
    // Still serving.
    const { ws, status } = await open(`${base}/bridge/echo`, 'https://ok.example');
    expect(status).toBeUndefined();
    ws.close();
  });

  it('refuses unknown targets, other or missing origins', async () => {
    const base = await setup();
    expect((await open(`${base}/bridge/elsewhere`, 'https://ok.example')).status).toBe(404);
    expect((await open(`${base}/bridge/__proto__`, 'https://ok.example')).status).toBe(404);
    expect((await open(`${base}/bridge/echo`, 'https://evil.example')).status).toBe(403);
    expect((await open(`${base}/bridge/echo`)).status).toBe(403);
  });

  it('limits connections per address', async () => {
    const base = await setup({ maxPerAddress: 1 });
    const first = await open(`${base}/bridge/echo`, 'https://ok.example');
    expect(first.status).toBeUndefined();
    expect((await open(`${base}/bridge/echo`, 'https://ok.example')).status).toBe(429);
    first.ws.close();
  });

  it('counts IPv6 addresses by /64', () => {
    expect(addressKey('2001:db8:1:2:aaaa::1')).toBe(addressKey('2001:db8:1:2:bbbb::2'));
    expect(addressKey('2001:db8:1:2::1')).not.toBe(addressKey('2001:db8:1:3::1'));
    expect(addressKey('::ffff:192.0.2.7')).toBe('192.0.2.7');
    expect(addressKey('192.0.2.7')).toBe('192.0.2.7');
  });

  it('ignores an IPv6 zone id when grouping addresses', () => {
    expect(addressKey('fe80::1%eth0')).toBe(addressKey('fe80::1'));
    expect(addressKey('fe80::1%eth0')).toBe('fe80:0:0:0::/64');
  });

  it('closes with 4000 when the server closes', async () => {
    const base = await setup({}, (s) => s.end());
    const { ws } = await open(`${base}/bridge/echo`, 'https://ok.example');
    expect(await closed(ws)).toBe(CLOSE.serverClosed);
    expect(bridge!.open()).toBe(0);
  });

  it('closes with 4001, which clients retry, when the connection to the server breaks', async () => {
    const base = await setup({}, (s) => setTimeout(() => s.resetAndDestroy(), 50));
    const { ws } = await open(`${base}/bridge/echo`, 'https://ok.example');
    expect(await closed(ws)).toBe(CLOSE.unreachable);
    expect(bridge!.open()).toBe(0);
  });

  it('closes with 4001 when the server is unreachable', async () => {
    bridge = createBridge({ origins: ['*'], targets: { dead: '127.0.0.1:1' }, log: false });
    const base = `ws://127.0.0.1:${await listen(bridge.server)}`;
    const { ws } = await open(`${base}/bridge/dead`, 'https://x');
    expect(await closed(ws)).toBe(CLOSE.unreachable);
  });

  it('closes with 4002 when idle', async () => {
    const base = await setup({ idleSeconds: 0.2 } as Partial<BridgeConfig>, () => {});
    const { ws } = await open(`${base}/bridge/echo`, 'https://ok.example');
    expect(await closed(ws)).toBe(CLOSE.idle);
  });

  it('closes with 4003 on a flood', async () => {
    const base = await setup({ clientBytesPerSecond: 10 }, () => {});
    const { ws } = await open(`${base}/bridge/echo`, 'https://ok.example');
    const code = closed(ws);
    for (let i = 0; i < 5; i++) ws.send(Buffer.alloc(50, 0x41));
    expect(await code).toBe(CLOSE.flood);
  });

  it('closes a client that does not read (4004)', async () => {
    const big = Buffer.alloc(64 * 1024, 0x41);
    const base = await setup({ maxBufferedBytes: 1024, slowClientSeconds: 0.3 } as Partial<BridgeConfig>, (s) => {
      const pump = () => {
        while (!s.destroyed && s.write(big)) {
          /* keep writing */
        }
        if (!s.destroyed) s.once('drain', pump);
      };
      s.on('error', () => {});
      pump();
    });
    const { ws } = await open(`${base}/bridge/echo`, 'https://ok.example');
    (ws as unknown as { _socket: net.Socket })._socket.pause();
    const code = await new Promise<number>((resolve) => {
      ws.on('close', (c) => resolve(c));
      setTimeout(() => {
        (ws as unknown as { _socket: net.Socket })._socket.resume();
      }, 1500);
    });
    expect([CLOSE.slow, 1006]).toContain(code);
    expect(bridge!.open()).toBe(0);
  }, 15_000);

  it('checks its config', () => {
    const ok = { origins: ['https://a.example'], targets: { a: 'h:1' } };
    expect(() => checkConfig({ origins: [], targets: { a: 'h:1' } })).toThrow(/origins/);
    expect(() => checkConfig({ origins: [5], targets: { a: 'h:1' } })).toThrow(/origins/);
    expect(() => checkConfig({ origins: ['*'], targets: {} })).toThrow(/targets/);
    expect(() => checkConfig({ origins: ['*'], targets: { a: 'nohost' } })).toThrow(/host:port/);
    expect(() => checkConfig({ origins: ['*'], targets: { 'a/b': 'h:1' } })).toThrow(/name/);
    expect(() => checkConfig({ ...ok, listen: 6190 })).toThrow(/listen/);
    expect(() => checkConfig({ ...ok, path: 'bridge' })).toThrow(/path/);
    expect(() => checkConfig({ ...ok, maxPerAddress: '4' })).toThrow(/maxPerAddress/);
    expect(() => checkConfig({ ...ok, maxTotal: -1 })).toThrow(/maxTotal/);
    expect(() => checkConfig({ ...ok, idleSeconds: 60 })).toThrow(/idleSeconds/);
    expect(() => checkConfig({ ...ok, behindProxy: 'yes' })).toThrow(/behindProxy/);
    expect(checkConfig({ origins: ['*'], targets: { war2ru: 'example.org:6112' } }).targets.war2ru).toBe('example.org:6112');
  });

  it('warns about origins anyone can use', async () => {
    const { configWarnings } = await import('../bridge/bridge.ts');
    expect(configWarnings({ origins: ['*'], targets: { a: 'h:1' } }).join(' ')).toMatch(/any web page/);
    expect(configWarnings({ origins: ['https://localhost'], targets: { a: 'h:1' } }).join(' ')).toMatch(/Capacitor/);
    expect(configWarnings({ origins: ['https://chat.example'], targets: { a: 'h:1' } })).toEqual([]);
  });
});
