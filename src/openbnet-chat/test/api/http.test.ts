import { describe, expect, it, vi } from 'vitest';
import { apiBase, changePassword, listChannels, signUp } from '../../src/api/http.ts';

function fakeFetch(status: number, body: unknown) {
  return vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }));
}

describe('apiBase', () => {
  it('derives the HTTP base from a gateway URL', () => {
    expect(apiBase('/ws', 'https://chat.example/app/')).toBe('https://chat.example');
    expect(apiBase('wss://bnet.example/ws', 'https://chat.example/')).toBe('https://bnet.example');
    expect(apiBase('ws://127.0.0.1:6180/ws', 'http://localhost:5173/')).toBe('http://127.0.0.1:6180');
    expect(apiBase('wss://bnet.example/chat/ws', 'https://x/')).toBe('https://bnet.example/chat');
  });
});

describe('signUp', () => {
  it('maps each answer to its own code', async () => {
    expect(await signUp('', 'a', 'b', fakeFetch(201, { name: 'a' }))).toEqual({ ok: true });
    expect(await signUp('', 'a', 'b', fakeFetch(409, { error: 'name taken' }))).toMatchObject({ ok: false, code: 'taken' });
    expect(await signUp('', 'a', 'b', fakeFetch(403, { error: "new accounts aren't allowed" }))).toMatchObject({
      ok: false,
      code: 'not_allowed',
    });
    expect(await signUp('', 'a', 'b', fakeFetch(400, { error: 'name not allowed' }))).toMatchObject({
      ok: false,
      code: 'invalid_name',
    });
    expect(await signUp('', 'a', 'b', fakeFetch(400, { error: 'passwords are 1 to 64 bytes' }))).toMatchObject({
      ok: false,
      code: 'invalid_password',
    });
    const failing = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    expect(await signUp('', 'a', 'b', failing)).toMatchObject({ ok: false, code: 'unreachable' });
  });

  it('posts JSON to /api/accounts', async () => {
    const f = fakeFetch(201, {});
    await signUp('https://x', 'Jaina', 'pw', f);
    expect(f).toHaveBeenCalledWith('https://x/api/accounts', expect.objectContaining({ method: 'POST', body: '{"name":"Jaina","password":"pw"}' }));
  });
});

describe('changePassword', () => {
  it('maps 200 and 401', async () => {
    expect(await changePassword('', 'a', 'b', 'c', fakeFetch(200, { changed: true }))).toEqual({ ok: true });
    expect(await changePassword('', 'a', 'b', 'c', fakeFetch(401, { error: 'wrong name or password' }))).toMatchObject({
      ok: false,
      code: 'wrong_password',
    });
  });
});

describe('listChannels', () => {
  it('returns channels, or null when unreachable or malformed', async () => {
    expect(await listChannels('', fakeFetch(200, [{ name: 'War2BNE', users: 3 }, { bad: 1 }]))).toEqual([
      { name: 'War2BNE', users: 3 },
    ]);
    expect(await listChannels('', fakeFetch(200, [{ name: 'War\u202E2\u0007', users: 1 }, { name: '\u200B', users: 1 }]))).toEqual([
      { name: 'War2', users: 1 },
    ]);
    expect(await listChannels('', fakeFetch(500, {}))).toBeNull();
    expect(await listChannels('', fakeFetch(200, { not: 'a list' }))).toBeNull();
  });
});
