import { describe, expect, it } from 'vitest';
import { ChatState, MAX_LOG } from '../../src/store/chat.ts';

describe('ChatState', () => {
  it('builds the user list from user, join, flags and leave, and clears it on a new channel', () => {
    const chat = new ChatState();
    chat.apply({ type: 'channel', channel: 'War2BNE-1' });
    chat.apply({ type: 'user', name: 'Thrall', flags: 0, product: 'W2BN' });
    chat.apply({ type: 'user', name: 'Admin', flags: 1, product: 'WEBC' });
    chat.apply({ type: 'join', name: 'Jaina', flags: 0, product: 'STAR' });
    chat.apply({ type: 'flags', name: 'Jaina', flags: 2, product: '' });
    expect(chat.sortedUsers().map((u) => u.name)).toEqual(['Admin', 'Jaina', 'Thrall']);
    expect(chat.users.get('jaina')).toEqual({ name: 'Jaina', flags: 2, product: 'STAR' });
    chat.apply({ type: 'leave', name: 'THRALL', flags: 0, product: '' });
    expect(chat.users.size).toBe(2);
    chat.apply({ type: 'channel', channel: 'Other' });
    expect(chat.users.size).toBe(0);
    expect(chat.channel).toBe('Other');
  });

  it('gives each message kind its own line kind', () => {
    const chat = new ChatState();
    chat.apply({ type: 'channel', channel: 'War2BNE-1' });
    chat.apply({ type: 'talk', name: 'a', text: 't' });
    chat.apply({ type: 'talk', name: 'me', text: 't', self: true });
    chat.apply({ type: 'emote', name: 'a', text: 'waves' });
    chat.apply({ type: 'whisper', name: 'a', text: 'psst' });
    chat.apply({ type: 'whisper_sent', name: 'a', text: 'back' });
    chat.apply({ type: 'info', text: 'i' });
    chat.apply({ type: 'error', text: 'e' });
    chat.apply({ type: 'broadcast', text: 'b' });
    chat.apply({ type: 'problem', code: 'bad_channel' });
    expect(chat.log.map((l) => l.kind)).toEqual([
      'channel', 'talk', 'self', 'emote', 'whisper-in', 'whisper-out', 'info', 'error', 'broadcast', 'error',
    ]);
    expect(chat.log[0]?.text).toBe('Joining channel: War2BNE-1');
    expect(chat.lastWhisperFrom).toBe('a');
  });

  it('keeps at most MAX_LOG lines', () => {
    const chat = new ChatState();
    let dropped = 0;
    chat.subscribe((c) => {
      if (c.kind === 'line') dropped += c.dropped;
    });
    for (let i = 0; i < 5000; i++) chat.apply({ type: 'info', text: `line ${i}` });
    expect(chat.log).toHaveLength(MAX_LOG);
    expect(chat.log[0]?.text).toBe('line 4000');
    expect(dropped).toBe(4000);
  });

  it('keeps hostile text as text', () => {
    const chat = new ChatState();
    chat.apply({ type: 'talk', name: '<b>x</b>', text: '<img src=x onerror=alert(1)> %3Cscript%3E' });
    expect(chat.log[0]).toMatchObject({ name: '<b>x</b>', text: '<img src=x onerror=alert(1)> %3Cscript%3E' });
  });
});
