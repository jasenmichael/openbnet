// The chat room: Channel/Create/Join/Ladder/Quit on the left, the log and input in the middle, the channel and its
// users on the right, Send and Whisper under them. On phones the side panels become drawers.
import type { App } from '../app.ts';
import { marble } from '../app.ts';
import { append, h } from '../dom.ts';
import { button, input, modal } from '../widgets.ts';
import { chatLog } from '../chat-log.ts';
import { Flags } from '../../protocol/events.ts';
import { apiBase, listChannels } from '../../api/http.ts';
import { load, save } from '../../storage.ts';
import type { User } from '../../store/chat.ts';
import { gatewayScreen } from './gateway.ts';
import { loginScreen } from './login.ts';
import { playScreen } from './play.ts';

function badge(user: User): HTMLElement {
  if (user.flags & Flags.admin) return h('span', { class: 'badge badge-admin', attrs: { title: 'Administrator' } }, 'ADM');
  if (user.flags & (Flags.operator | Flags.moderator))
    return h('span', { class: 'badge badge-op', attrs: { title: 'Channel operator' } }, 'OP');
  return h('span', { class: ['badge', `badge-${user.product.toLowerCase() || 'none'}`], attrs: { title: user.product || 'Unknown' } }, user.product || '?');
}

export function chatScreen(app: App): { element: HTMLElement; cleanup: () => void; focus?: HTMLElement | null } {
  const { session } = app;
  const chat = session.chat;
  const gateway = app.gateway!;
  let selected = '';

  const logView = chatLog(chat);
  const text = input('text', { maxlength: 255, 'aria-label': 'Message', id: 'chat-input', enterkeyhint: 'send', autocomplete: 'off' });
  text.classList.add('inset', 'chat-input');
  const send = button('Send', null, { key: 's', type: 'submit', id: 'send' });
  const whisper = button('Whisper', () => {
    session.whisper(selected, text.value);
    if (selected && text.value.trim()) text.value = '';
    text.focus();
  }, { key: 'w', id: 'whisper' });
  const compose = h(
    'form',
    {
      class: 'compose',
      on: {
        submit: (event) => {
          event.preventDefault();
          session.say(text.value);
          text.value = '';
          text.focus();
        },
      },
    },
    h('div', { class: 'compose-input' }, text),
    h('div', { class: 'compose-buttons' }, send, whisper),
  );

  const channelTitle = h('h2', { class: 'channel-title inset', attrs: { id: 'channel-title', 'aria-live': 'polite' } });
  const mobileTitle = h('span', { class: 'topbar-title' });
  const userList = h('ul', { class: 'user-list', attrs: { 'aria-labelledby': 'channel-title' } });
  const status = h('div', { class: 'status-bar', attrs: { role: 'status' }, props: { hidden: true } });

  function renderUsers() {
    const users = chat.sortedUsers();
    const title = `${chat.channel || '…'} (${users.length})`;
    channelTitle.textContent = title;
    mobileTitle.textContent = title;
    if (selected && !chat.users.has(selected.toLowerCase())) selected = '';
    userList.replaceChildren(
      ...users.map((user) =>
        h(
          'li',
          null,
          h(
            'button',
            {
              class: ['user', user.name === chat.self && 'user-self', user.name === selected && 'user-selected'],
              props: { type: 'button' },
              attrs: { 'aria-pressed': String(user.name === selected), title: `Select ${user.name} to whisper` },
              on: {
                click: () => {
                  selected = selected === user.name ? '' : user.name;
                  whisper.title = selected ? `Whisper to ${selected}` : '';
                  renderUsers();
                },
              },
            },
            badge(user),
            h('span', { class: 'user-name' }, user.name),
          ),
        ),
      ),
    );
  }

  // Drawers (phones). On wide screens they are ordinary side panels.
  const menu = h('nav', { class: 'side-buttons drawer drawer-left', attrs: { id: 'menu-drawer', 'aria-label': 'Chat menu' } });
  const users = h('aside', { class: 'users drawer drawer-right', attrs: { id: 'users-drawer', 'aria-label': 'Users in channel' } }, channelTitle, h('div', { class: 'inset user-box' }, userList));
  const scrim = h('div', { class: 'scrim', props: { hidden: true }, on: { click: () => closeDrawers() } });
  let opener: HTMLElement | null = null;
  function openDrawer(drawer: HTMLElement, from: HTMLElement) {
    closeDrawers(false);
    opener = from;
    drawer.classList.add('open');
    from.setAttribute('aria-expanded', 'true');
    scrim.hidden = false;
    drawer.querySelector<HTMLElement>('button')?.focus();
  }
  function closeDrawers(returnFocus = true) {
    for (const d of [menu, users]) d.classList.remove('open');
    for (const b of [menuButton, usersButton]) b.setAttribute('aria-expanded', 'false');
    scrim.hidden = true;
    if (returnFocus && opener) opener.focus();
    opener = null;
  }
  const menuButton = h('button', { class: 'btn btn-blue icon-btn', props: { type: 'button' }, attrs: { 'aria-controls': 'menu-drawer', 'aria-expanded': 'false', 'aria-label': 'Menu' }, on: { click: () => openDrawer(menu, menuButton) } }, h('span', { class: 'btn-face' }, '☰'));
  const usersButton = h('button', { class: 'btn btn-blue icon-btn', props: { type: 'button' }, attrs: { 'aria-controls': 'users-drawer', 'aria-expanded': 'false', 'aria-label': 'Users' }, on: { click: () => openDrawer(users, usersButton) } }, h('span', { class: 'btn-face' }, '👥'));
  const topbar = h('div', { class: 'topbar' }, menuButton, mobileTitle, usersButton);
  // A tap on a user in the drawer selects them and goes back to typing.
  userList.addEventListener('click', () => {
    if (users.classList.contains('open')) {
      closeDrawers(false);
      text.focus();
    }
  });

  const recentKey = `recent:${gateway.id}`;
  const join = (channel: string) => {
    const name = channel.trim();
    if (!name) return;
    session.join(name);
    const recent = [name, ...load<string[]>(recentKey, []).filter((c) => c.toLowerCase() !== name.toLowerCase())];
    save(recentKey, recent.slice(0, 8));
  };

  function askChannel(title: string) {
    const name = input('text', { maxlength: 31, 'aria-label': 'Channel name', id: 'channel-name' });
    name.classList.add('inset', 'input');
    const go = () => {
      if (!name.value.trim()) return name.focus();
      dialog.close();
      join(name.value);
      text.focus();
    };
    name.addEventListener('keydown', (e) => e.key === 'Enter' && (e.preventDefault(), go()));
    const dialog = modal(title, [h('label', { class: 'label', attrs: { for: 'channel-name' } }, 'Channel name:'), name], [button('Ok', go, { id: 'channel-ok' }), button('Cancel', () => dialog.close())], () => {});
  }

  async function channelList() {
    const list = h('ul', { class: 'inset channel-list', attrs: { 'aria-label': 'Channels' } }, h('li', { class: 'muted' }, 'Loading…'));
    const pick = (name: string) => {
      dialog.close();
      join(name);
      text.focus();
    };
    const dialog = modal('Channels', [list], [button('Other…', () => (dialog.close(), askChannel('Join Channel'))), button('Cancel', () => dialog.close())], () => {});
    const fromServer = gateway.kind === 'openbnet' ? await listChannels(apiBase(gateway.url, location.href)) : null;
    const items = fromServer
      ? fromServer.map((c) => ({ name: c.name, label: `${c.name} (${c.users})` }))
      : load<string[]>(recentKey, []).map((c) => ({ name: c, label: c }));
    if (app.game && !items.some((i) => i.name.toLowerCase() === app.game!.channel.toLowerCase()))
      items.unshift({ name: app.game.channel, label: app.game.channel });
    list.replaceChildren(
      ...items.map((item) => h('li', null, h('button', { class: 'channel-pick', props: { type: 'button' }, on: { click: () => pick(item.name) } }, item.label))),
    );
    list.querySelector<HTMLElement>('button')?.focus();
  }

  function quit() {
    const dialog = modal(
      'Quit',
      [h('p', null, 'Leave chat? To play, log out here first: one account can be online only once.')],
      [
        button('Quit', () => {
          dialog.close();
          session.logout();
          app.show(gatewayScreen(app));
        }, { key: 'q', id: 'quit-ok' }),
        button('Log out to play', () => {
          dialog.close();
          const name = session.name;
          session.logout();
          app.show(playScreen(app, name));
        }, { key: 'l', id: 'play' }),
        button('Cancel', () => dialog.close()),
      ],
      () => {},
    );
  }

  append(menu, [
    button('Channel', () => (closeDrawers(false), void channelList()), { key: 'h', id: 'btn-channel' }),
    button('Create', () => (closeDrawers(false), askChannel('Create Channel')), { key: 'c', id: 'btn-create' }),
    button('Join', () => (closeDrawers(false), askChannel('Join Channel')), { key: 'j', id: 'btn-join' }),
    gateway.ladder
      ? button('Ladder', () => window.open(gateway.ladder, '_blank', 'noopener,noreferrer'), { key: 'l', id: 'btn-ladder' })
      : null,
    button('Quit', () => (closeDrawers(false), quit()), { key: 'q', id: 'btn-quit' }),
  ]);

  let ended: { close(): void } | null = null;
  const offStatus = session.onStatus((s) => {
    status.hidden = s.phase === 'chatting';
    status.textContent = s.message ?? '';
    if (s.phase !== 'ended' || ended) return;
    const actions = [
      s.canRetry ? button('Try again', () => (ended?.close(), (ended = null), session.retry()), { id: 'retry' }) : null,
      button('Log in again', () => (ended?.close(), app.show(loginScreen(app)))),
      button('Gateways', () => (ended?.close(), session.logout(), app.show(gatewayScreen(app)))),
    ].filter((b): b is HTMLButtonElement => b !== null);
    ended = modal('Disconnected', [h('p', null, s.message ?? 'Disconnected.')], actions);
  });
  const offChat = chat.subscribe((change) => {
    if (change.kind === 'users' || change.kind === 'channel') renderUsers();
    if (change.kind === 'channel') app.rememberChannel(chat.channel);
  });
  const keys = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && (menu.classList.contains('open') || users.classList.contains('open'))) closeDrawers();
  };
  document.addEventListener('keydown', keys);

  // Keep the input above the on-screen keyboard.
  const viewport = window.visualViewport;
  const fit = () => {
    if (viewport) document.documentElement.style.setProperty('--app-height', `${Math.round(viewport.height)}px`);
    if (document.activeElement === text) logView.scrollToEnd();
  };
  viewport?.addEventListener('resize', fit);
  fit();

  renderUsers();
  const room = h('div', { class: 'chat-room' }, topbar, menu, logView.element, users, status, compose, scrim);
  const element = marble(app, room);
  element.classList.add('in-chat');
  return {
    element,
    focus: text,
    cleanup: () => {
      logView.destroy();
      offStatus();
      offChat();
      ended?.close();
      document.removeEventListener('keydown', keys);
      viewport?.removeEventListener('resize', fit);
      document.documentElement.style.removeProperty('--app-height');
    },
  };
}
