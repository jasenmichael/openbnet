// Opt-in: OPENBNET_PVPGN_IMAGE=wc2bne-pvpgn-test npm run test:integration
// Runs PvPGN on an internal Docker network (no internet, tracking off), per openbnet-server's rule 10.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { PvpgnBotTransport } from '../../src/protocol/pvpgn-bot.ts';
import type { ChatEvent } from '../../src/protocol/events.ts';
import { ChatError } from '../../src/protocol/transport.ts';
import { createBridge, type Bridge } from '../../bridge/bridge.ts';
import { listen } from '../fakes/listen.ts';

const image = process.env.OPENBNET_PVPGN_IMAGE;
if (!image) console.warn('PvPGN integration skipped: set OPENBNET_PVPGN_IMAGE (see docs/TESTING.md)');

const docker = (...args: string[]) => execFileSync('docker', args, { encoding: 'utf8' }).trim();

// Jaina and Thrall may use bot chat; Arthas may not.
const SETUP = `
set -e
cd /opt/pvpgn/etc/pvpgn
sed -i -e "s/^track *=.*/track = 0/" -e "s/^motdfile.*/motdfile = none.txt/" -e "s/^quota *=.*/quota = no/" bnetd.conf
sed -i "s/^custom_icons.*/custom_icons = false/" icons.conf
: > bnissue.txt; : > topics.conf; rm -f i18n/*/bnmotd.txt i18n/bnmotd.txt
users=/opt/pvpgn/var/pvpgn/users; mkdir -p $users
n=0
for spec in Jaina:secret1:true Thrall:secret2:true Arthas:secret3:false; do
  n=$((n+1)); name=\${spec%%:*}; rest=\${spec#*:}; pass=\${rest%%:*}; bot=\${rest#*:}
  hash=$(echo "$pass" | /opt/pvpgn/bin/bnpass | sed 's/.*passhash1"="//; s/"$//')
  file=$users/$(printf %06d $n)
  printf '"BNET\\\\\\\\acct\\\\\\\\username"="%s"\\n"BNET\\\\\\\\acct\\\\\\\\userid"="%s"\\n"BNET\\\\\\\\acct\\\\\\\\passhash1"="%s"\\n"BNET\\\\\\\\auth\\\\\\\\botlogin"="%s"\\n' "$name" "$n" "$hash" "$bot" > $file
done
exec /opt/pvpgn/sbin/bnetd -f
`;

describe.skipIf(!image)('against a local PvPGN in Docker', () => {
  const tag = `openbnet-chat-it-${randomBytes(3).toString('hex')}`;
  let bridge: Bridge;
  let url: string;

  beforeAll(async () => {
    docker('network', 'create', '--internal', tag);
    docker('run', '-d', '--rm', '--name', tag, '--network', tag, '--entrypoint', 'sh', image!, '-c', SETUP);
    const ip = docker('inspect', '-f', '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}', tag);
    bridge = createBridge({ origins: ['*'], targets: { pvpgn: `${ip}:6112` }, log: false });
    url = `ws://127.0.0.1:${await listen(bridge.server)}/bridge/pvpgn`;
    for (let i = 0; i < 100; i++) {
      const t = new PvpgnBotTransport(url, { timeoutMs: 1000 });
      try {
        await t.connect();
        t.close();
        return;
      } catch {
        await new Promise((r) => setTimeout(r, 200));
      }
    }
    throw new Error(`PvPGN did not start:\n${docker('logs', tag)}`);
  });

  afterAll(async () => {
    await bridge?.close();
    try {
      docker('rm', '-f', tag);
    } catch {
      /* already gone */
    }
    docker('network', 'rm', tag);
  });

  const until = async (check: () => boolean, what: string) => {
    for (let i = 0; i < 400 && !check(); i++) await new Promise((r) => setTimeout(r, 10));
    if (!check()) throw new Error(`timed out waiting for ${what}`);
  };

  it('runs the same scenario as openbnet', async () => {
    const one = new PvpgnBotTransport(url);
    const two = new PvpgnBotTransport(url);
    const seen: ChatEvent[] = [];
    one.onEvent((e) => seen.push(e));
    await one.connect();
    await two.connect();
    // PvPGN answers with the name as typed; openbnet with the account's own.
    expect(await one.login('Jaina', 'secret1')).toBe('Jaina');
    expect(await two.login('Thrall', 'secret2')).toBe('Thrall');
    one.join('Openbnet Chat Test');
    await until(() => seen.some((e) => e.type === 'channel' && e.channel === 'Openbnet Chat Test'), 'channel');
    two.join('Openbnet Chat Test');
    await until(() => seen.some((e) => e.type === 'join' && e.name === 'Thrall'), 'join');
    two.say('hello from two');
    await until(() => seen.some((e) => e.type === 'talk' && e.text === 'hello from two'), 'talk');
    two.say('/w Jaina psst');
    await until(() => seen.some((e) => e.type === 'whisper' && e.text === 'psst'), 'whisper');
    two.close();
    await until(() => seen.some((e) => e.type === 'leave' && e.name === 'Thrall'), 'leave');
    const from = seen.findIndex((e) => e.type === 'channel' && e.channel === 'Openbnet Chat Test');
    const shape = seen
      .slice(from)
      .filter((e) => ['channel', 'join', 'talk', 'whisper', 'leave'].includes(e.type))
      .map((e) => e.type + ('text' in e ? `:${e.text}` : ''));
    expect(shape).toEqual(['channel', 'join', 'talk:hello from two', 'whisper:psst', 'leave']);

    // PvPGN refuses a second login of an online account with the same "Login failed." as a wrong password.
    const again = new PvpgnBotTransport(url);
    await again.connect();
    await expect(again.login('Jaina', 'secret1')).rejects.toEqual(new ChatError('wrong_name_or_password'));
    again.close();
    one.close();
  });

  it('says when the account has no bot access', async () => {
    const t = new PvpgnBotTransport(url);
    await t.connect();
    await expect(t.login('Arthas', 'secret3')).rejects.toEqual(new ChatError('no_bot_access'));
    await expect(t.login('Jaina', 'wrong')).rejects.toEqual(new ChatError('wrong_name_or_password'));
    t.close();
  });
});
