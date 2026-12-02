import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  checkGateway,
  LOCAL_GATEWAY,
  loadOperatorGateways,
  mergeGateways,
  saveUserGateways,
  socketUrl,
  userGateways,
} from '../../src/store/servers.ts';
import { clearAll } from '../../src/storage.ts';

const page = 'https://chat.example/app/';
beforeEach(() => clearAll());

describe('gateways', () => {
  it('resolves same-origin and absolute URLs', () => {
    expect(socketUrl('/ws', page)).toBe('wss://chat.example/ws');
    expect(socketUrl('/ws', 'http://localhost:5173/')).toBe('ws://localhost:5173/ws');
    expect(socketUrl('wss://war2.example/bridge/war2ru', page)).toBe('wss://war2.example/bridge/war2ru');
  });

  it('refuses bad URLs and warns about mixed content', () => {
    expect(checkGateway({ name: 'x', url: 'ftp://x' }, page, 'user').ok).toBe(false);
    expect(checkGateway({ name: 'x', url: 'javascript:alert(1)' }, page, 'user').ok).toBe(false);
    expect(checkGateway({ url: '/ws' }, page, 'user').ok).toBe(false);
    expect(checkGateway({ name: 'x', url: '/ws', kind: 'irc' }, page, 'user').ok).toBe(false);
    const mixed = checkGateway({ name: 'x', url: 'ws://other.example/ws' }, page, 'user');
    expect(mixed.ok && mixed.warnings[0]).toMatch(/wss/);
  });

  it('fills in games, and drops unsafe extras', () => {
    const checked = checkGateway(
      { name: 'War2', kind: 'pvpgn-bot', url: 'wss://b/bridge/w', channel: 'war2bne', ladder: 'javascript:x', theme: { background: 'https://img/x.png' } },
      page,
      'user',
    );
    expect(checked.ok).toBe(true);
    if (!checked.ok) return;
    expect(checked.gateway.games).toEqual([{ product: 'CHAT', name: 'Chat', channel: 'war2bne' }]);
    expect(checked.gateway.ladder).toBeUndefined();
    expect(checked.gateway.theme).toEqual({ background: 'https://img/x.png' });
  });

  it('loads servers.json, and falls back to Local', async () => {
    const ok = vi.fn(async () => new Response(JSON.stringify([{ id: 'a', name: 'A', url: '/ws' }, { bad: true }])));
    expect((await loadOperatorGateways(page, ok)).map((g) => g.id)).toEqual(['a']);
    const missing = vi.fn(async () => new Response('', { status: 404 }));
    expect(await loadOperatorGateways(page, missing)).toEqual([LOCAL_GATEWAY]);
  });

  it('keeps user gateways, which override the operator ones with the same id', () => {
    const mine = checkGateway({ id: 'local', name: 'My local', url: 'ws://127.0.0.1:6180/ws' }, 'http://localhost/', 'user');
    if (!mine.ok) throw new Error();
    saveUserGateways([LOCAL_GATEWAY, mine.gateway]);
    const loaded = userGateways('http://localhost/');
    expect(loaded.map((g) => g.name)).toEqual(['My local']);
    expect(mergeGateways([LOCAL_GATEWAY], loaded).map((g) => g.name)).toEqual(['My local']);
  });
});
