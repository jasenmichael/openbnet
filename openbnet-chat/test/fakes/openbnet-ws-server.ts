// A fake openbnet-server /ws endpoint (and /api), backed by the test Hub.
import type { IncomingMessage, Server as HttpServer, ServerResponse } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import { Hub, type HubEvent, type Session } from './hub.ts';

export function attachOpenbnet(http: HttpServer, hub: Hub, path = '/ws'): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });
  http.on('upgrade', (request, socket, head) => {
    if (new URL(request.url ?? '/', 'http://x').pathname !== path) return;
    wss.handleUpgrade(request, socket, head, (ws) => serveWs(ws, hub));
  });
  return wss;
}

function serveWs(ws: WebSocket, hub: Hub): void {
  let loggedIn = false;
  const session: Session = {
    name: '',
    product: 'WEBC',
    channel: null,
    flags: 0,
    send(event: HubEvent) {
      if (event.type === 'problem') return ws.send(JSON.stringify({ type: 'problem', code: event.text }));
      ws.send(JSON.stringify(event));
    },
    kick(reason) {
      // openbnet today sends no reason (plan S1 proposes `logged_in_elsewhere`); the fake can do either.
      if (process.env.FAKE_S1 === '1') ws.send(JSON.stringify({ type: 'problem', code: reason }));
      ws.close(1000);
    },
  };
  const problem = (code: string) => ws.send(JSON.stringify({ type: 'problem', code }));
  ws.on('message', (data) => {
    let message: { type?: string; name?: string; password?: string; channel?: string; text?: string };
    try {
      message = JSON.parse(String(data));
    } catch {
      return problem('bad_request');
    }
    if (message.type === 'login') {
      if (loggedIn) return problem('already_logged_in');
      const result = hub.logIn(session, String(message.name ?? ''), String(message.password ?? ''));
      if (typeof result !== 'string') return problem(result.problem);
      loggedIn = true;
      return ws.send(JSON.stringify({ type: 'logged_in', name: result }));
    }
    if (!loggedIn) return problem('not_logged_in');
    if (message.type === 'join') {
      const channel = String(message.channel ?? '');
      if (channel === '' || channel.length > 31) return problem('bad_channel');
      return hub.join(session, channel);
    }
    if (message.type === 'say') {
      const text = String(message.text ?? '');
      if (text === '' || Buffer.byteLength(text) > 255) return problem('bad_text');
      return hub.say(session, text);
    }
    problem('bad_request');
  });
  ws.on('close', () => hub.logOut(session));
}

/** /api/channels, /api/accounts and /api/password, like openbnet-server's. Returns false if not an API path. */
export async function serveApi(hub: Hub, request: IncomingMessage, response: ServerResponse): Promise<boolean> {
  const path = new URL(request.url ?? '/', 'http://x').pathname;
  const reply = (status: number, body: unknown) => {
    response.writeHead(status, { 'content-type': 'application/json' });
    response.end(JSON.stringify(body));
  };
  if (path === '/api/channels' && request.method === 'GET') {
    reply(200, hub.channels());
    return true;
  }
  if (path === '/api/status' && request.method === 'GET') {
    reply(200, { name: 'Fake openbnet', version: 'test', users: hub.sessions.size, games: 0, uptime_secs: 1 });
    return true;
  }
  if ((path === '/api/accounts' || path === '/api/password') && request.method === 'POST') {
    let raw = '';
    for await (const chunk of request) raw += chunk;
    let body: { name?: string; password?: string; new_password?: string };
    try {
      body = JSON.parse(raw);
    } catch {
      reply(400, { error: 'bad json' });
      return true;
    }
    const password = path === '/api/accounts' ? body.password : body.new_password;
    if (!password || password.length > 64) {
      reply(400, { error: 'passwords are 1 to 64 bytes' });
      return true;
    }
    if (path === '/api/accounts') {
      if (hub.options.allowSignup === false) reply(403, { error: "new accounts aren't allowed" });
      else {
        const result = hub.addAccount(String(body.name ?? ''), password);
        if (result === 'ok') reply(201, { name: body.name });
        else if (result === 'taken') reply(409, { error: 'name taken' });
        else reply(400, { error: 'name not allowed' });
      }
    } else {
      const real = hub.check(String(body.name ?? ''), String(body.password ?? ''));
      if (!real) reply(401, { error: 'wrong name or password' });
      else {
        hub.accounts.set(real.toLowerCase(), { name: real, password: password.toLowerCase() });
        reply(200, { changed: true });
      }
    }
    return true;
  }
  return false;
}
