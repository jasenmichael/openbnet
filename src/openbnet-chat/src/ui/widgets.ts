// Building blocks styled by the theme: framed panels, bevelled buttons, inset fields, modal dialogs.
import { h, type Child } from './dom.ts';

/** A label with one letter underlined, as the game's buttons have (the letter is also the access key). */
export function hotkeyLabel(label: string, key?: string): Child[] {
  if (!key) return [label];
  const at = label.toLowerCase().indexOf(key.toLowerCase());
  if (at < 0) return [label];
  return [label.slice(0, at), h('span', { class: 'hk' }, label.slice(at, at + 1)), label.slice(at + 1)];
}

export interface ButtonOptions {
  key?: string;
  variant?: 'blue' | 'red';
  disabled?: boolean;
  id?: string;
  class?: string;
  type?: 'button' | 'submit';
  label?: string;
}

export function button(text: string, onClick: (() => void) | null, options: ButtonOptions = {}): HTMLButtonElement {
  return h(
    'button',
    {
      class: ['btn', options.variant === 'red' ? 'btn-red' : 'btn-blue', options.class],
      attrs: { accesskey: options.key?.toLowerCase(), id: options.id, 'aria-label': options.label },
      props: { type: options.type ?? 'button', disabled: options.disabled ?? false },
      on: onClick ? { click: () => onClick() } : {},
    },
    h('span', { class: 'btn-face' }, hotkeyLabel(text, options.key)),
  );
}

let fieldCount = 0;

export function field(
  label: string,
  input: HTMLInputElement,
  key?: string,
): { row: HTMLElement; input: HTMLInputElement } {
  input.id ||= `f${++fieldCount}`;
  input.classList.add('inset', 'input');
  if (key) input.accessKey = key.toLowerCase();
  const row = h('div', { class: 'field' }, h('label', { attrs: { for: input.id } }, hotkeyLabel(label, key)), input);
  return { row, input };
}

export function input(type: 'text' | 'password', attrs: Record<string, string | number | boolean> = {}): HTMLInputElement {
  return h('input', {
    props: { type },
    attrs: { autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', ...attrs },
  });
}

/** A framed marble panel with a title bar. */
export function panel(title: string | null, options: { class?: string; id?: string } = {}, ...body: Child[]): HTMLElement {
  const titleId = title ? `t${++fieldCount}` : undefined;
  return h(
    'section',
    { class: ['panel', 'frame', options.class], attrs: { id: options.id, 'aria-labelledby': titleId } },
    title ? h('header', { class: 'panel-title frame-bar' }, h('h1', { attrs: { id: titleId } }, title)) : null,
    h('div', { class: 'panel-body' }, body),
  );
}

export function errorLine(): HTMLElement {
  return h('p', { class: 'form-error', attrs: { role: 'alert', 'aria-live': 'assertive' } });
}

export interface Modal {
  element: HTMLElement;
  close(): void;
}

/**
 * A modal dialog over the current screen. Escape and the cancel action close it; focus is kept inside and returns
 * to where it was.
 */
export function modal(title: string, body: Child[], actions: HTMLButtonElement[], onCancel?: () => void): Modal {
  const before = document.activeElement as HTMLElement | null;
  const box = panel(title, { class: 'dialog' }, ...body, h('div', { class: 'actions' }, actions));
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  const overlay = h('div', { class: 'overlay' }, box);
  const close = () => {
    overlay.remove();
    document.removeEventListener('keydown', keys, true);
    before?.focus?.();
  };
  const keys = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && onCancel) {
      event.preventDefault();
      close();
      onCancel();
    } else if (event.key === 'Tab') {
      const focusable = [...box.querySelectorAll<HTMLElement>('button:not(:disabled), input, [tabindex="0"], a[href]')];
      const first = focusable[0];
      const last = focusable.at(-1);
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  };
  document.addEventListener('keydown', keys, true);
  document.body.appendChild(overlay);
  queueMicrotask(() => (box.querySelector<HTMLElement>('input, button:not(:disabled)') ?? box).focus());
  return { element: overlay, close };
}
