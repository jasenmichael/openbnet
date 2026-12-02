import { beforeEach, describe, expect, it } from 'vitest';
import {
  agreeToTerms,
  canSavePassword,
  forgetAllPasswords,
  forgetPassword,
  rememberLogin,
  remembered,
  termsAgreed,
} from '../../src/store/credentials.ts';
import { clearAll, load } from '../../src/storage.ts';
import type { Gateway } from '../../src/store/servers.ts';

const page = 'https://chat.example/';
const gw = (id: string, url: string): Gateway => ({ id, name: id, kind: 'openbnet', url, games: [], enabled: true, source: 'user' });
const a = gw('a', 'wss://a.example/ws');
const b = gw('b', '/ws');

beforeEach(() => clearAll());

describe('credentials', () => {
  it('stores the password only when asked', () => {
    rememberLogin(a, page, 'Jaina', 'pw', false);
    expect(remembered(a, page)).toEqual({ name: 'Jaina', password: null });
    rememberLogin(a, page, 'Jaina', 'pw', true);
    expect(remembered(a, page)).toEqual({ name: 'Jaina', password: 'pw' });
    rememberLogin(a, page, 'Jaina', 'pw', false);
    expect(load('password:a:jaina', null)).toBeNull();
  });

  it('keeps passwords per gateway and name, and forgets one after a wrong password', () => {
    rememberLogin(a, page, 'Jaina', 'one', true);
    rememberLogin(b, page, 'Jaina', 'two', true);
    expect(remembered(a, page).password).toBe('one');
    expect(remembered(b, page).password).toBe('two');
    rememberLogin(a, page, 'Thrall', 'three', false);
    expect(remembered(a, page)).toEqual({ name: 'Thrall', password: null });
    forgetPassword('b', 'jaina');
    expect(remembered(b, page).password).toBeNull();
  });

  it('drops a saved password when the gateway now points somewhere else', () => {
    rememberLogin(a, page, 'Jaina', 'pw', true);
    const moved = { ...a, url: 'wss://evil.example/ws' };
    expect(remembered(moved, page).password).toBeNull();
    expect(remembered(a, page).password).toBeNull();
  });

  it('forgets every saved password of a gateway', () => {
    rememberLogin(a, page, 'Jaina', 'one', true);
    rememberLogin(a, page, 'Thrall', 'two', true);
    forgetAllPasswords('a');
    expect(load('password:a:jaina', null)).toBeNull();
    expect(load('password:a:thrall', null)).toBeNull();
  });

  it('never saves a password for an unencrypted ws:// gateway, except on this machine', () => {
    const plain = gw('p', 'ws://bnet.example/ws');
    expect(canSavePassword(plain, page)).toBe(false);
    expect(rememberLogin(plain, page, 'Jaina', 'pw', true)).toBe(false);
    expect(remembered(plain, page).password).toBeNull();
    expect(canSavePassword(gw('l', 'ws://127.0.0.1:6180/ws'), page)).toBe(true);
    expect(canSavePassword(b, 'http://bnet.example/')).toBe(false);
    expect(canSavePassword(b, page)).toBe(true);
  });

  it('remembers agreement to the exact terms text', () => {
    expect(termsAgreed('a', 'v1')).toBe(false);
    agreeToTerms('a', 'v1');
    expect(termsAgreed('a', 'v1')).toBe(true);
    expect(termsAgreed('a', 'v2')).toBe(false);
  });
});
