// Serves the build (build/openbnet-chat/ at the repo root) with a fake openbnet (/ws, /api) and the real bridge (/bridge/test) to a fake PvPGN bot server.
// For e2e tests, screenshots and trying the UI without a real server. Never a live server.
//   npm run build && npm run fakes        → http://127.0.0.1:4173
import http from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { Hub, type Session } from './hub.ts';
import { attachOpenbnet, serveApi } from './openbnet-ws-server.ts';
import { createBotServer } from './bot-server.ts';
import { listen } from './listen.ts';
import { createBridge } from '../../bridge/bridge.ts';

const port = Number(process.env.FAKE_PORT ?? 4173);
const root = resolve(import.meta.dirname, '../../../../build/openbnet-chat');
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.map': 'application/json',
};

const accounts = { Jaina: 'secret', Thrall: 'horde', Arthas: 'lich' };
const hub = new Hub({ accounts });
const pvpgn = new Hub({ accounts, refuseSecondLogin: true, botAccess: ['Jaina', 'Thrall'] });

// Some people to chat with, for screenshots.
function idle(h: Hub, name: string, product: string, flags = 0): Session {
  const s: Session = { name, product, channel: null, flags, send: () => {}, kick: () => {} };
  h.sessions.add(s);
  return s;
}
if (process.env.FAKE_CROWD === '1') {
  for (const [name, product, flags] of [
    ['Grom', 'W2BN', 0],
    ['Lothar', 'W2BN', 0],
    ['Khadgar', 'W2BN', 0],
    ['Kerrigan', 'STAR', 0],
    ['Zuljin', 'W2BN', 0],
    ['Admin', 'WEBC', 1],
  ] as const) {
    const s = idle(hub, name, product, flags);
    hub.join(s, 'War2BNE-1');
  }
}

const botServer = createBotServer(pvpgn);
const botPort = await listen(botServer);
const bridge = createBridge({ origins: ['*'], targets: { test: `127.0.0.1:${botPort}` }, log: false });

const server = http.createServer(async (request, response) => {
  if (await serveApi(hub, request, response)) return;
  const url = new URL(request.url ?? '/', 'http://x');
  if (url.pathname === '/servers.json') {
    response.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    response.end(
      JSON.stringify([
        {
          id: 'local',
          name: 'Local',
          kind: 'openbnet',
          url: '/ws',
          ladder: 'https://example.org/ladder',
          terms:
            'This server is run by its operator, who may change or end it, and remove accounts, at any time.\nBe kind to other players.',
        },
        {
          id: 'pvpgn-test',
          name: 'Test PvPGN',
          kind: 'pvpgn-bot',
          url: '/bridge/test',
          games: [
            { product: 'W2BN', name: 'Warcraft II BNE', channel: 'War2BNE' },
            { product: 'STAR', name: 'StarCraft', channel: 'StarCraft' },
          ],
        },
        { id: 'off', name: 'war2.ru (PvPGN)', kind: 'pvpgn-bot', url: 'wss://bridge.example.org/bridge/war2ru', enabled: false, note: 'Needs a bridge.' },
      ]),
    );
    return;
  }
  if (url.pathname === '/__fake/kick') {
    // Test hook: the server closes a session, like a game logging in on openbnet.
    hub.online(url.searchParams.get('name') ?? '')?.kick('logged_in_elsewhere');
    response.end('ok');
    return;
  }
  if (url.pathname === '/__fake/say') {
    // Test hook: someone else talks or whispers.
    const from = url.searchParams.get('from') ?? 'Thrall';
    const s = hub.online(from) ?? idle(hub, from, 'W2BN');
    if (!s.channel) hub.join(s, url.searchParams.get('channel') ?? 'War2BNE-1');
    hub.say(s, url.searchParams.get('text') ?? '');
    response.end('ok');
    return;
  }
  let path = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
  if (path.endsWith('/')) path += 'index.html';
  const file = join(root, path);
  if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) {
    response.writeHead(404);
    response.end('not found');
    return;
  }
  response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(response);
});
attachOpenbnet(server, hub);
server.on('upgrade', (request, socket, head) => {
  if (request.url?.startsWith('/bridge/')) bridge.server.emit('upgrade', request, socket, head);
});
await listen(server, port);
console.log(`fake servers on http://127.0.0.1:${port} (accounts: Jaina/secret, Thrall/horde, Arthas/lich)`);
