import { describe, expect, it } from 'vitest';
import { clean } from '../../src/protocol/events.ts';
import { toEvent } from '../../src/protocol/openbnet-ws.ts';
import { parseBotLine } from '../../src/protocol/bot-parse.ts';

describe('clean', () => {
  it('removes control, C1, bidi override and zero-width characters', () => {
    expect(clean('a\u0000b\u001bc\u007fd')).toBe('abcd');
    expect(clean('a\u0085b\u009bc')).toBe('abc');
    expect(clean('admin‮gnp.exe')).toBe('admingnp.exe');
    expect(clean('x‪‫‬‭⁦⁧⁨⁩y')).toBe('xy');
    expect(clean('Ja​ina‌‍‎‏﻿')).toBe('Jaina');
  });
  it('removes line and paragraph separators and the Arabic and Mongolian invisible marks', () => {
    expect(clean('a\u2028b\u2029c')).toBe('abc');
    expect(clean('x\u061cy\u180ez')).toBe('xyz');
  });
  it('keeps ordinary non-ASCII text', () => {
    expect(clean('café ñ Привет مرحبا 你好')).toBe('café ñ Привет مرحبا 你好');
  });
  it('is applied to every name and text from the wire', () => {
    expect(toEvent('{"type":"talk","name":"A\\u202Eb","text":"x\\u200By"}')).toEqual({ type: 'talk', name: 'Ab', text: 'xy' });
    expect(parseBotLine('1005 TALK A‮b 0000 "x⁦y"')).toEqual({ kind: 'event', event: { type: 'talk', name: 'Ab', text: 'xy' } });
  });
});
