// Starts a locally built openbnet-server in a throwaway data directory. Never touches openbnet-server/data/.
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export interface LocalServer {
  http: number;
  game: number;
  stop(): Promise<void>;
}

export function serverBinary(): string | undefined {
  return process.env.OPENBNET_BIN || undefined;
}

async function freePort(): Promise<number> {
  const server = net.createServer();
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as net.AddressInfo).port;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

export async function startServer(binary: string, template: string): Promise<LocalServer> {
  const data = mkdtempSync(join(tmpdir(), 'openbnet-chat-it-'));
  const http = await freePort();
  const game = await freePort();
  const settings = readFileSync(template, 'utf8')
    .replace(/^listen = "0\.0\.0\.0:6112"/m, `listen = "127.0.0.1:${game}"`)
    .replace(/^listen = "127\.0\.0\.1:6180"/m, `listen = "127.0.0.1:${http}"`)
    .replace(/\[bots\][^\n]*\nenabled = false\naccounts = \[\]/, '[bots]\nenabled = true\naccounts = ["*"]')
    .replace(/^max_signups = 5/m, 'max_signups = 0')
    .replace(/^flood_lines = 5/m, 'flood_lines = 50')
    .replace(/^flood_disconnect_lines = 10/m, 'flood_disconnect_lines = 100');
  writeFileSync(join(data, 'openbnet.toml'), settings);
  const child: ChildProcess = spawn(binary, ['--data', data, 'serve'], { stdio: ['ignore', 'pipe', 'pipe'] });
  let output = '';
  child.stdout?.on('data', (d) => (output += d));
  child.stderr?.on('data', (d) => (output += d));
  for (let i = 0; i < 200; i++) {
    try {
      const response = await fetch(`http://127.0.0.1:${http}/api/health`);
      if (response.ok) break;
    } catch {
      /* not up yet */
    }
    if (child.exitCode !== null) throw new Error(`openbnet exited:\n${output}`);
    await new Promise((r) => setTimeout(r, 50));
  }
  return {
    http,
    game,
    async stop() {
      if (child.exitCode === null && child.pid) {
        process.kill(child.pid, 'SIGTERM');
        await new Promise((resolve) => {
          const timer = setTimeout(() => child.pid && process.kill(child.pid, 'SIGKILL'), 10_000);
          child.once('exit', () => resolve(clearTimeout(timer)));
        });
      }
      rmSync(data, { recursive: true, force: true });
    },
  };
}
