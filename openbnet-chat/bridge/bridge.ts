// openbnet-chat bridge: WebSocket ↔ TCP, so a browser can reach a PvPGN server's bot (0x03) chat.
//
//   wss://host/bridge/<target>  →  the host:port named <target> in the config. Nothing else is reachable.
//
// Run: node bridge/bridge.ts bridge/bridge.json   (Node 22.18+; see docs/BRIDGE.md)
// Licensed GPL-3.0-or-later.
import http from 'node:http';
import net from 'node:net';
import type { Duplex } from 'node:stream';
import { readFileSync } from 'node:fs';
import { WebSocketServer, type WebSocket } from 'ws';

/** Close codes the bridge sends, so the browser can tell why. The app retries all but serverClosed. */
export const CLOSE = {
  /** The game server closed the connection cleanly (a refusal, a kick, a second login). Final. */
  serverClosed: 4000,
  /** The game server could not be reached, or the connection to it broke (a reset, a restart). Clients retry. */
  unreachable: 4001,
  /** No traffic for idleSeconds. */
  idle: 4002,
  /** The client sent faster than clientBytesPerSecond. */
  flood: 4003,
  /** The client did not read fast enough. */
  slow: 4004,
} as const;

export interface BridgeConfig {
  /** host:port to listen on. Default 127.0.0.1:6190. */
  listen?: string;
  /** URL prefix, starting and ending with /. Default /bridge/. */
  path?: string;
  /** Page origins allowed to connect, e.g. "https://chat.example.org". "*" allows any. */
  origins: string[];
  /** Target name → host:port. Only these are reachable. */
  targets: Record<string, string>;
  /** Open connections per client address (IPv6: per /64). Default 4. */
  maxPerAddress?: number;
  /** Open connections in all. Default 500. */
  maxTotal?: number;
  /** Close after this many seconds with no traffic either way. Default 900. PvPGN and openbnet send a keepalive
   * every 120 s by default, so keep this well above that. */
  idleSeconds?: number;
  /** Bytes per second a client may send, averaged over 10 s. Default 512. */
  clientBytesPerSecond?: number;
  /** Bytes waiting to go to a client before the server side is paused; at 4 times this the client is closed.
   * Default 65536. */
  maxBufferedBytes?: number;
  /** Seconds a client may stay that far behind before it is closed. Default 30. */
  slowClientSeconds?: number;
  /** Trust X-Forwarded-For from a proxy on this machine. Default false. */
  behindProxy?: boolean;
  /** Log a line per connection. Default true. */
  log?: boolean;
}

export interface Bridge {
  server: http.Server;
  /** Open connections, for tests and health. */
  open(): number;
  close(): Promise<void>;
}

const NAME = /^[A-Za-z0-9_-]{1,32}$/;

/** The key per-address limits count by: an IPv4 address, or an IPv6 /64. */
export function addressKey(raw: string): string {
  // A link-local address may carry a zone id (fe80::1%eth0); it names an interface, not a different client.
  const address = raw.replace(/%.*$/, '');
  const v4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address)?.[1];
  if (v4) return v4;
  if (!address.includes(':')) return address;
  const [head = '', tail = ''] = address.split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const groups = address.includes('::') ? [...left, ...Array(8 - left.length - right.length).fill('0'), ...right] : left;
  return `${groups.slice(0, 4).map((g) => parseInt(g || '0', 16).toString(16)).join(':')}::/64`;
}

export function createBridge(config: BridgeConfig): Bridge {
  const prefix = config.path ?? '/bridge/';
  const perAddress = new Map<string, number>();
  let total = 0;
  const log = (message: string) => {
    if (config.log !== false) console.log(`${new Date().toISOString()} ${message}`);
  };

  const server = http.createServer((request, response) => {
    if (request.url === `${prefix}health`) {
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ ok: true, open: total }));
      return;
    }
    response.writeHead(404);
    response.end();
  });
  const wss = new WebSocketServer({ noServer: true, maxPayload: 4096, perMessageDeflate: false });

  const refuse = (socket: Duplex, status: number, why: string) => {
    socket.end(`HTTP/1.1 ${status} ${why}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
  };

  server.on('upgrade', (request, socket, head) => {
    socket.on('error', () => socket.destroy());
    try {
      upgrade(request, socket, head);
    } catch (error) {
      log(`upgrade failed: ${(error as Error).message}`);
      socket.destroy();
    }
  });

  function upgrade(request: http.IncomingMessage, socket: Duplex, head: Buffer): void {
    const address = addressKey(clientAddress(request, config.behindProxy ?? false));
    const path = (request.url ?? '/').split('?')[0] ?? '/';
    if (!path.startsWith(prefix)) return refuse(socket, 404, 'Not Found');
    // Names are [A-Za-z0-9_-], so the raw segment is compared, never decoded.
    const name = path.slice(prefix.length);
    const target = NAME.test(name) && Object.hasOwn(config.targets, name) ? config.targets[name] : undefined;
    if (!target) {
      log(`${address} refused: unknown target ${JSON.stringify(name.slice(0, 40))}`);
      return refuse(socket, 404, 'Not Found');
    }
    const origin = request.headers.origin ?? '';
    if (!config.origins.includes('*') && !config.origins.includes(origin)) {
      log(`${address} refused: origin ${JSON.stringify(origin.slice(0, 80))}`);
      return refuse(socket, 403, 'Forbidden');
    }
    if ((perAddress.get(address) ?? 0) >= (config.maxPerAddress ?? 4) || total >= (config.maxTotal ?? 500)) {
      log(`${address} refused: too many connections`);
      return refuse(socket, 429, 'Too Many Requests');
    }
    wss.handleUpgrade(request, socket, head, (ws) => relay(ws, address, name, target));
  }

  function relay(ws: WebSocket, address: string, name: string, target: string): void {
    total++;
    perAddress.set(address, (perAddress.get(address) ?? 0) + 1);
    const [host = '', portText = ''] = splitHostPort(target);
    const tcp = net.connect({ host, port: Number(portText) });
    tcp.setNoDelay(true);
    const pending: Buffer[] = [];
    let connected = false;
    let ended = false;
    let idle: NodeJS.Timeout | undefined;
    const idleMs = (config.idleSeconds ?? 900) * 1000;
    const touch = () => {
      clearTimeout(idle);
      idle = setTimeout(() => end(CLOSE.idle, 'idle'), idleMs);
    };
    const budget = (config.clientBytesPerSecond ?? 512) * 10;
    let spent = 0;
    const refill = setInterval(() => (spent = Math.max(0, spent - budget / 10)), 1000);
    const buffered = config.maxBufferedBytes ?? 65536;
    let stalled: NodeJS.Timeout | undefined;
    const pause = () => {
      if (tcp.isPaused()) return;
      tcp.pause();
      stalled = setTimeout(() => end(CLOSE.slow, 'client too slow'), (config.slowClientSeconds ?? 30) * 1000);
    };
    const resume = () => {
      if (!tcp.isPaused()) return;
      clearTimeout(stalled);
      tcp.resume();
    };
    touch();
    log(`${address} → ${name}`);

    function end(code: number, why: string): void {
      if (ended) return;
      ended = true;
      clearTimeout(idle);
      clearTimeout(stalled);
      clearInterval(refill);
      total--;
      const left = (perAddress.get(address) ?? 1) - 1;
      if (left > 0) perAddress.set(address, left);
      else perAddress.delete(address);
      tcp.destroy();
      if (ws.readyState === ws.OPEN) {
        ws.close(code, why);
        // A client that doesn't read won't take the close frame either.
        setTimeout(() => ws.terminate(), 2000).unref();
      } else ws.terminate();
      log(`${address} ✕ ${name}: ${why}`);
    }

    tcp.on('connect', () => {
      connected = true;
      for (const chunk of pending.splice(0)) tcp.write(chunk);
    });
    tcp.on('data', (data) => {
      touch();
      if (ws.readyState !== ws.OPEN) return;
      if (ws.bufferedAmount > buffered * 4) return end(CLOSE.slow, 'client too slow');
      ws.send(data, { binary: true }, () => {
        if (ws.bufferedAmount < buffered) resume();
      });
      if (ws.bufferedAmount > buffered) pause();
    });
    // Only a clean close from the server (its FIN) is final. A socket error without one (ECONNRESET when PvPGN
    // restarts) is retryable. Writing after the server's FIN can also fail; that is still the server closing.
    let finished = false;
    tcp.on('end', () => (finished = true));
    const final = (hadError: boolean) => connected && (finished || !hadError);
    const why = () => (!connected ? 'server unreachable' : finished ? 'server closed' : 'server connection broke');
    tcp.on('error', () => end(final(true) ? CLOSE.serverClosed : CLOSE.unreachable, why()));
    tcp.on('close', (hadError) => end(final(hadError) ? CLOSE.serverClosed : CLOSE.unreachable, why()));
    ws.on('message', (data: Buffer | ArrayBuffer | Buffer[]) => {
      const chunk = Array.isArray(data) ? Buffer.concat(data) : Buffer.from(data as ArrayBuffer);
      spent += chunk.length;
      if (spent > budget) return end(CLOSE.flood, 'flood');
      touch();
      if (connected) tcp.write(chunk);
      else if (pending.length < 16) pending.push(chunk);
      else end(CLOSE.flood, 'flood');
    });
    ws.on('close', () => end(1000, 'client closed'));
    ws.on('error', () => end(1011, 'client error'));
  }

  return {
    server,
    open: () => total,
    close: () =>
      new Promise((resolve) => {
        for (const client of wss.clients) client.terminate();
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}

function clientAddress(request: http.IncomingMessage, behindProxy: boolean): string {
  const direct = request.socket.remoteAddress ?? '?';
  if (!behindProxy || !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(direct)) return direct;
  const forwarded = request.headers['x-forwarded-for'];
  const last = (Array.isArray(forwarded) ? forwarded.join(',') : forwarded)?.split(',').pop()?.trim();
  return last || direct;
}

function splitHostPort(target: string): [string, string] {
  const at = target.lastIndexOf(':');
  return [target.slice(0, at).replace(/^\[|\]$/g, ''), target.slice(at + 1)];
}

/** Checks a config read from a file. Throws with a readable message. */
export function checkConfig(value: unknown): BridgeConfig {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error('the config must be a JSON object');
  const config = value as Record<string, unknown>;
  const origins = config.origins;
  if (!Array.isArray(origins) || origins.length === 0 || !origins.every((o) => typeof o === 'string'))
    throw new Error('"origins" must list the page origins allowed to connect (or "*")');
  const targets = config.targets;
  if (typeof targets !== 'object' || targets === null || Array.isArray(targets) || Object.keys(targets).length === 0)
    throw new Error('"targets" must map at least one name to host:port');
  for (const [name, target] of Object.entries(targets)) {
    if (!NAME.test(name)) throw new Error(`target name ${JSON.stringify(name)} isn't allowed: use A-Z a-z 0-9 _ -`);
    const [host, port] = splitHostPort(String(target));
    if (typeof target !== 'string' || !host || !/^\d{1,5}$/.test(port) || Number(port) > 65535)
      throw new Error(`target ${name}: ${JSON.stringify(target)} isn't host:port`);
  }
  if (config.listen !== undefined) {
    const [host, port] = typeof config.listen === 'string' ? splitHostPort(config.listen) : ['', ''];
    if (!host || !/^\d{1,5}$/.test(port) || Number(port) > 65535) throw new Error('"listen" must be "host:port"');
  }
  if (config.path !== undefined && (typeof config.path !== 'string' || !/^\/([A-Za-z0-9_-]+\/)*$/.test(config.path)))
    throw new Error('"path" must start and end with /, such as "/bridge/"');
  const counts: [string, number][] = [
    ['maxPerAddress', 1],
    ['maxTotal', 1],
    ['idleSeconds', 180],
    ['clientBytesPerSecond', 16],
    ['maxBufferedBytes', 1024],
    ['slowClientSeconds', 1],
  ];
  for (const [key, min] of counts) {
    const v = config[key];
    if (v !== undefined && (typeof v !== 'number' || !Number.isFinite(v) || v < min))
      throw new Error(`"${key}" must be a number of at least ${min}${key === 'idleSeconds' ? ' (keepalives come every 120 s)' : ''}`);
  }
  for (const key of ['behindProxy', 'log'])
    if (config[key] !== undefined && typeof config[key] !== 'boolean') throw new Error(`"${key}" must be true or false`);
  return config as unknown as BridgeConfig;
}

/** Settings that work but are weaker than they look. */
export function configWarnings(config: BridgeConfig): string[] {
  const warnings: string[] = [];
  if (config.origins.includes('*'))
    warnings.push('origins includes "*": any web page can use this bridge. List your chat page\'s origin instead.');
  if (config.origins.includes('https://localhost'))
    warnings.push(
      'origins includes https://localhost: every Capacitor app has that origin unless it sets server.hostname. ' +
        'Use the app\'s own hostname (https://chat.openbnet.app for openbnet-chat).',
    );
  return warnings;
}

if (import.meta.main) {
  const file = process.argv[2] ?? 'bridge/bridge.json';
  let config: BridgeConfig;
  try {
    config = checkConfig(JSON.parse(readFileSync(file, 'utf8')));
  } catch (error) {
    console.error(`bridge: ${file}: ${(error as Error).message}`);
    process.exit(2);
  }
  for (const warning of configWarnings(config)) console.warn(`bridge: warning: ${warning}`);
  const [host = '127.0.0.1', port = '6190'] = splitHostPort(config.listen ?? '127.0.0.1:6190');
  const bridge = createBridge(config);
  bridge.server.listen(Number(port), host, () => {
    console.log(`bridge listening on ${host}:${port}${config.path ?? '/bridge/'}<target>`);
    console.log(`targets: ${Object.keys(config.targets).join(', ')}`);
  });
  const stop = () => void bridge.close().then(() => process.exit(0));
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}
