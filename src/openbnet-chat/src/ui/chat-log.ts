// The chat window: appends lines as they come, drops the oldest, and only follows the bottom if the reader is there.
import type { ChatState, LogLine } from '../store/chat.ts';
import { h } from './dom.ts';

export function renderLine(line: LogLine): HTMLElement {
  // Names are isolated (<bdi>), so a right-to-left name can't reorder the brackets or the text after it.
  const who = (before: string, after: string) =>
    h('span', { class: 'msg-name' }, before, h('bdi', null, line.name ?? ''), after);
  const body = (text: string) => h('bdi', { class: 'msg-text' }, text);
  switch (line.kind) {
    case 'talk':
    case 'self':
      return h('div', { class: ['msg', `msg-${line.kind === 'self' ? 'self' : 'talk'}`] }, who('<', '>'), ' ', body(line.text));
    case 'emote':
      return h('div', { class: 'msg msg-emote' }, '<', h('bdi', null, line.name ?? ''), ' ', body(line.text), '>');
    case 'whisper-in':
      return h('div', { class: 'msg msg-whisper-in' }, who('<From: ', '>'), ' ', body(line.text));
    case 'whisper-out':
      return h('div', { class: 'msg msg-whisper-out' }, who('<To: ', '>'), ' ', body(line.text));
    case 'broadcast':
      return h('div', { class: 'msg msg-broadcast' }, `Broadcast: ${line.text}`);
    case 'channel':
      return h('div', { class: 'msg msg-channel' }, line.text);
    default:
      return h('div', { class: ['msg', `msg-${line.kind}`] }, line.text);
  }
}

export function chatLog(chat: ChatState): { element: HTMLElement; log: HTMLElement; destroy: () => void; scrollToEnd: () => void } {
  const log = h('div', {
    class: 'chat-log inset',
    attrs: { role: 'log', 'aria-live': 'polite', 'aria-label': 'Chat', tabindex: '0', id: 'chat-log' },
  });
  const more = h('button', { class: 'new-messages', props: { type: 'button', hidden: true }, on: { click: () => scrollToEnd() } }, 'New messages ↓');
  const atBottom = () => log.scrollHeight - log.scrollTop - log.clientHeight < 24;
  const scrollToEnd = () => {
    log.scrollTop = log.scrollHeight;
    more.hidden = true;
  };
  log.addEventListener('scroll', () => {
    if (atBottom()) more.hidden = true;
  });
  for (const line of chat.log) log.appendChild(renderLine(line));
  const off = chat.subscribe((change) => {
    if (change.kind === 'clear') return void log.replaceChildren();
    if (change.kind !== 'line') return;
    const follow = atBottom();
    for (let i = 0; i < change.dropped && log.firstChild; i++) log.removeChild(log.firstChild);
    log.appendChild(renderLine(change.line));
    if (follow || change.line.kind === 'self') scrollToEnd();
    else more.hidden = false;
  });
  return { element: h('div', { class: 'log-wrap' }, log, more), log, destroy: off, scrollToEnd };
}
