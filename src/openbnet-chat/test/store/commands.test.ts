import { describe, expect, it } from 'vitest';
import { interpret, whisperTo } from '../../src/store/commands.ts';

describe('interpret', () => {
  it('passes server commands and talk through unchanged', () => {
    for (const text of ['hello', '/w Thrall hi', '/m Thrall hi', '/msg Thrall hi', '/me waves', '/join Foo', '/whois x'])
      expect(interpret(text, null)).toEqual({ kind: 'send', text });
  });
  it('handles /r, /clear and /help here', () => {
    expect(interpret('/r hi there', 'Thrall')).toEqual({ kind: 'send', text: '/w Thrall hi there' });
    expect(interpret('/r hi', null)).toEqual({ kind: 'error', text: 'Nobody has whispered to you yet.' });
    expect(interpret('/r', 'Thrall').kind).toBe('error');
    expect(interpret('/clear', null)).toEqual({ kind: 'clear' });
    expect(interpret('/help', null)).toEqual({ kind: 'help' });
    expect(interpret('/help whisper', null)).toEqual({ kind: 'send', text: '/help whisper' });
    expect(interpret('   ', null)).toEqual({ kind: 'none' });
  });
  it('whispers to the selected user', () => {
    expect(whisperTo('Thrall', ' hi ')).toEqual({ kind: 'send', text: '/w Thrall hi' });
    expect(whisperTo('', 'hi').kind).toBe('error');
    expect(whisperTo('Thrall', '').kind).toBe('error');
  });
});
