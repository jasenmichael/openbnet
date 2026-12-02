// openbnet-chat bridge: WebSocket ↔ TCP, so a browser can reach a PvPGN server's bot (0x03) chat.
//
//   wss://host/bridge/<target>  →  the host:port named <target> in the config. Nothing else is reachable.
//
// Run: node bridge/bridge.ts bridge/bridge.json   (Node 22.18+; see docs/BRIDGE.md)
// Licensed GPL-3.0-or-later.
import http from 'node:http';
import net from 'node:net';
import { readFileSync } from 'node:fs';
import { WebSocketServer, type WebSocket } from 'ws';

export interface BridgeConfig {
  /** host:port to listen on. Default 127.0.0.1:6190. */
  listen?: string;
  /** URL prefix. Default /bridge/. */
  path?: string;
  /** Page origins allowed to connect, e.g. "https://chat.example.org". "*" allows any. */
  origins: string[];
  /** Target name → host:port. Only these are reachable. */
  targets: Record<string, string>;
  /** Open connections per client address. Default 4. */
  maxPerAddress?: number;
  /** Open connections in all. Default 500. */
  maxTotal?: number;
  /** Close after this many seconds with no traffic either way. Default 900. */
  idleSeconds?: number;
  /** Bytes per second a client may send, averaged over 10 s. Default 512. */
  clientBytesPerSecond?: number;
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

  const refuse = (socket: import('node:stream').Duplex, status: number, why: string) => {
    socket.end(`HTTP/1.1 ${status} ${why}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
  };

  server.on('upgrade', (request, socket, head) => {
    const address = clientAddress(request, config.behindProxy ?? false);
    const url = new URL(request.url ?? '/', 'http://bridge');
    if (!url.pathname.startsWith(prefix)) return refuse(socket, 404, 'Not Found');
    const name = decodeURIComponent(url.pathname.slice(prefix.length));
    const target = Object.hasOwn(config.targets, name) ? config.targets[name] : undefined;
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
  });

  function relay(ws: WebSocket, address: string, name: string, target: string): void {
    total++;
    perAddress.set(address, (perAddress.get(address) ?? 0) + 1);
    const [host = '', portText = ''] = splitHostPort(target);
    const tcp = net.connect({ host, port: Number(portText) });
    tcp.setNoDelay(true);
    const pending: Buffer[] = [];
    let connected = false;
    let ended = false;
    let idle: NodeJS.Timeout;
    const idleMs = (config.idleSeconds ?? 900) * 1000;
    const touch = () => {
      clearTimeout(idle);
      idle = setTimeout(() => end('idle'), idleMs);
    };
    const budget = (config.clientBytesPerSecond ?? 512) * 10;
    let spent = 0;
    const refill = setInterval(() => (spent = Math.max(0, spent - budget / 10)), 1000);
    touch();
    log(`${address} → ${name}`);

    function end(why: string): void {
      if (ended) return;
      ended = true;
      clearTimeout(idle);
      clearInterval(refill);
      total--;
      const left = (perAddress.get(address) ?? 1) - 1;
      if (left > 0) perAddress.set(address, left);
      else perAddress.delete(address);
      tcp.destroy();
      if (ws.readyState === ws.OPEN) ws.close(why === 'server closed' ? 1000 : 1011, why);
      else ws.terminate();
      log(`${address} ✕ ${name}: ${why}`);
    }

    tcp.on('connect', () => {
      connected = true;
      for (const chunk of pending.splice(0)) tcp.write(chunk);
    });
    tcp.on('data', (data) => {
      touch();
      if (ws.readyState === ws.OPEN) ws.send(data, { binary: true });
    });
    tcp.on('error', () => end('server unreachable'));
    tcp.on('close', () => end('server closed'));
    ws.on('message', (data: Buffer | ArrayBuffer | Buffer[]) => {
      const chunk = Array.isArray(data) ? Buffer.concat(data) : Buffer.from(data as ArrayBuffer);
      spent += chunk.length;
      if (spent > budget) return end('flood');
      touch();
      if (connected) tcp.write(chunk);
      else if (pending.length < 16) pending.push(chunk);
      else end('flood');
    });
    ws.on('close', () => end('client closed'));
    ws.on('error', () => end('client error'));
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
  const first = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(',').pop()?.trim();
  return first || direct;
}

function splitHostPort(target: string): [string, string] {
  const at = target.lastIndexOf(':');
  return [target.slice(0, at).replace(/^\[|\]$/g, ''), target.slice(at + 1)];
}

/** Checks a config read from a file, and fills in defaults. Throws with a readable message. */
export function checkConfig(value: unknown): BridgeConfig {
  if (typeof value !== 'object' || value === null) throw new Error('the config must be a JSON object');
  const config = value as BridgeConfig;
  if (!Array.isArray(config.origins) || config.origins.length === 0)
    throw new Error('"origins" must list the page origins allowed to connect (or "*")');
  if (typeof config.targets !== 'object' || config.targets === null || Object.keys(config.targets).length === 0)
    throw new Error('"targets" must map at least one name to host:port');
  for (const [name, target] of Object.entries(config.targets)) {
    const [host, port] = splitHostPort(String(target));
    if (!/^[A-Za-z0-9_-]{1,32}$/.test(name)) throw new Error(`target name ${JSON.stringify(name)} isn't allowed`);
    if (!host || !/^\d{1,5}$/.test(port) || Number(port) > 65535)
      throw new Error(`target ${name}: ${JSON.stringify(target)} isn't host:port`);
  }
  return config;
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
