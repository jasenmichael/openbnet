import { describe, expect, it } from 'vitest';
import { parseBotLine } from '../../src/protocol/bot-parse.ts';

// Formats from openbnet-server/src/text.rs `bot_line` and PvPGN src/bnetd/message.cpp.
describe('parseBotLine', () => {
  it('parses users with flags and product', () => {
    expect(parseBotLine('1001 USER Jaina 0010 [W2BN]')).toEqual({
      kind: 'event',
      event: { type: 'user', name: 'Jaina', flags: 0x10, product: 'W2BN' },
    });
    expect(parseBotLine('1002 JOIN Thrall 0002 [STAR]')).toEqual({
      kind: 'event',
      event: { type: 'join', name: 'Thrall', flags: 2, product: 'STAR' },
    });
    expect(parseBotLine('1003 LEAVE Thrall 0000')).toEqual({
      kind: 'event',
      event: { type: 'leave', name: 'Thrall', flags: 0, product: '' },
    });
    expect(parseBotLine('1009 USER Jaina 0003')).toEqual({
      kind: 'event',
      event: { type: 'flags', name: 'Jaina', flags: 3, product: '' },
    });
  });

  it('parses quoted text, keeping quotes inside it', () => {
    expect(parseBotLine('1005 TALK Thrall 0000 "say "hi" to me"')).toEqual({
      kind: 'event',
      event: { type: 'talk', name: 'Thrall', text: 'say "hi" to me' },
    });
    expect(parseBotLine('1004 WHISPER Thrall 0000 "psst"')).toEqual({
      kind: 'event',
      event: { type: 'whisper', name: 'Thrall', text: 'psst' },
    });
    expect(parseBotLine('1010 WHISPER Thrall 0000 "back"')).toEqual({
      kind: 'event',
      event: { type: 'whisper_sent', name: 'Thrall', text: 'back' },
    });
    expect(parseBotLine('1023 EMOTE Jaina 0000 "waves"')).toEqual({
      kind: 'event',
      event: { type: 'emote', name: 'Jaina', text: 'waves' },
    });
    expect(parseBotLine('1010 WHISPER "your friends" 0000 "gg"')).toEqual({
      kind: 'event',
      event: { type: 'whisper_sent', name: 'your friends', text: 'gg' },
    });
  });

  it('parses server lines', () => {
    expect(parseBotLine('1006 _ "Server restarts soon"')).toEqual({
      kind: 'event',
      event: { type: 'broadcast', text: 'Server restarts soon' },
    });
    expect(parseBotLine('1006 BROADCAST "x"')).toEqual({ kind: 'event', event: { type: 'broadcast', text: 'x' } });
    expect(parseBotLine('1007 CHANNEL "War2BNE"')).toEqual({
      kind: 'event',
      event: { type: 'channel', channel: 'War2BNE' },
    });
    expect(parseBotLine('1018 INFO "Welcome"')).toEqual({ kind: 'event', event: { type: 'info', text: 'Welcome' } });
    expect(parseBotLine('1019 ERROR "That user is not logged on."')).toEqual({
      kind: 'event',
      event: { type: 'error', text: 'That user is not logged on.' },
    });
    expect(parseBotLine('1013 ')).toEqual({ kind: 'event', event: { type: 'error', text: 'That channel is full.' } });
  });

  it('recognises login lines and drops keepalives', () => {
    expect(parseBotLine('2010 NAME Jaina')).toEqual({ kind: 'name', name: 'Jaina' });
    expect(parseBotLine('2000 NULL')).toBeNull();
    expect(parseBotLine('Login failed.')).toEqual({ kind: 'login_failed' });
    expect(parseBotLine('Account has no bot access.')).toEqual({ kind: 'no_bot_access' });
    expect(parseBotLine('')).toBeNull();
  });

  it('never throws on malformed or hostile lines', () => {
    const nasty = [
      '1005',
      '1005 TALK',
      '1005 TALK x',
      '1005 TALK x zz "a"',
      '1001 USER x 0000 [',
      '9999 WHAT',
      '"',
      'x'.repeat(5000),
      '\u0000\u0001\u001b[31m',
    ];
    for (const line of nasty) expect(() => parseBotLine(line)).not.toThrow();
    expect(parseBotLine('hello there')).toEqual({ kind: 'text', text: 'hello there' });
  });

  it('strips control characters from text', () => {
    const parsed = parseBotLine('1005 TALK x 0000 "a\u001b[31mb\u0007"');
    expect(parsed).toEqual({ kind: 'event', event: { type: 'talk', name: 'x', text: 'a[31mb' } });
  });
});
