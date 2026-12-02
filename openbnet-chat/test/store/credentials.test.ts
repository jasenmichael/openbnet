import { beforeEach, describe, expect, it } from 'vitest';
import { agreeToTerms, forgetPassword, rememberLogin, remembered, termsAgreed } from '../../src/store/credentials.ts';
import { clearAll, load } from '../../src/storage.ts';

beforeEach(() => clearAll());

describe('credentials', () => {
  it('stores the password only when asked', () => {
    rememberLogin('local', 'Jaina', 'pw', false);
    expect(remembered('local')).toEqual({ name: 'Jaina', password: null });
    rememberLogin('local', 'Jaina', 'pw', true);
    expect(remembered('local')).toEqual({ name: 'Jaina', password: 'pw' });
    rememberLogin('local', 'Jaina', 'pw', false);
    expect(load('password:local:jaina', null)).toBeNull();
  });

  it('keeps passwords per gateway and name, and forgets one after a wrong password', () => {
    rememberLogin('a', 'Jaina', 'one', true);
    rememberLogin('b', 'Jaina', 'two', true);
    expect(remembered('a').password).toBe('one');
    expect(remembered('b').password).toBe('two');
    rememberLogin('a', 'Thrall', 'three', false);
    expect(remembered('a')).toEqual({ name: 'Thrall', password: null });
    forgetPassword('b', 'jaina');
    expect(remembered('b').password).toBeNull();
  });

  it('remembers agreement to the exact terms text', () => {
    expect(termsAgreed('a', 'v1')).toBe(false);
    agreeToTerms('a', 'v1');
    expect(termsAgreed('a', 'v1')).toBe(true);
    expect(termsAgreed('a', 'v2')).toBe(false);
  });
});
