// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { h, replace } from '../../src/ui/dom.ts';

describe('h', () => {
  it('turns strings into text, never markup', () => {
    const el = h('div', null, '<img src=x onerror=alert(1)>', ' %3Cscript%3E');
    expect(el.children).toHaveLength(0);
    expect(el.textContent).toBe('<img src=x onerror=alert(1)> %3Cscript%3E');
  });
  it('refuses event attributes and HTML properties', () => {
    expect(() => h('div', { attrs: { onclick: 'x()' } })).toThrow();
    expect(() => h('div', { props: { innerHTML: '<b>' } })).toThrow();
  });
  it('sets classes, attributes, properties and handlers', () => {
    let clicked = 0;
    const el = h('button', { class: ['a', false, 'b'], attrs: { 'aria-label': 'x', hidden: false }, props: { type: 'button' }, on: { click: () => clicked++ } }, 'Go');
    el.click();
    expect(el.className).toBe('a b');
    expect(el.hasAttribute('hidden')).toBe(false);
    expect(el.type).toBe('button');
    expect(clicked).toBe(1);
    replace(el, 'Stop');
    expect(el.textContent).toBe('Stop');
  });
});

describe('chat lines', () => {
  it('isolate names, so one name cannot reorder the line', async () => {
    const { renderLine } = await import('../../src/ui/chat-log.ts');
    const line = renderLine({ id: 1, kind: 'talk', name: 'مرحبا', text: 'hi' });
    expect(line.querySelector('bdi')?.textContent).toBe('مرحبا');
    expect(line.textContent).toBe('<مرحبا> hi');
    const emote = renderLine({ id: 2, kind: 'emote', name: 'x', text: 'waves' });
    expect(emote.querySelector('bdi')?.textContent).toBe('x');
    expect(emote.textContent).toBe('<x waves>');
    const whisper = renderLine({ id: 3, kind: 'whisper-in', name: 'x', text: 'psst' });
    expect(whisper.textContent).toBe('<From: x> psst');
    expect(whisper.querySelector('bdi')).not.toBeNull();
  });
});
