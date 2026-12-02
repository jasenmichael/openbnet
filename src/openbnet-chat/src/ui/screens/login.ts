// "Battle.net Login": name and password, typed in as in the game, unless the player saved the password here.
import type { App } from '../app.ts';
import { marble } from '../app.ts';
import { h } from '../dom.ts';
import { button, errorLine, field, input, panel } from '../widgets.ts';
import { ChatError } from '../../protocol/transport.ts';
import { failureText } from '../../store/session.ts';
import { canSavePassword, forgetPassword, rememberLogin, remembered } from '../../store/credentials.ts';
import { gatewayScreen } from './gateway.ts';
import { chatScreen } from './chat.ts';
import { newAccountScreen } from './new-account.ts';
import { changePasswordScreen } from './change-password.ts';

export interface LoginOptions {
  name?: string;
  message?: string;
  /** Coming back from "Log out to play": warn that logging in may disconnect the game. */
  afterPlay?: boolean;
}

export function loginScreen(app: App, options: LoginOptions = {}): { element: HTMLElement; focus?: HTMLElement | null } {
  const gateway = app.gateway!;
  const saved = remembered(gateway, location.href);
  const savable = canSavePassword(gateway, location.href);
  const name = field('Name:', input('text', { autocomplete: 'username', maxlength: 64, name: 'name' }), 'n');
  const password = field('Password:', input('password', { autocomplete: 'current-password', maxlength: 64, name: 'password' }), 'p');
  name.input.value = options.name ?? saved.name;
  if (!options.name && saved.password) password.input.value = saved.password;
  const keep = h('input', {
    props: { type: 'checkbox', checked: savable && saved.password !== null && !options.name, disabled: !savable },
    attrs: { id: 'save-password', 'aria-describedby': savable ? null : 'save-password-why' },
  });
  const keepWhy = savable
    ? null
    : h('p', { class: 'notice small', attrs: { id: 'save-password-why' } }, "This gateway isn't encrypted (ws://), so the password can't be saved here.");
  const error = errorLine();
  if (options.message) error.textContent = options.message;
  const notice = h('p', { class: 'notice' });
  if (options.afterPlay && gateway.kind === 'openbnet')
    notice.textContent = `If your game is still logged in as this account, logging in here will disconnect it.`;

  const ok = button('Ok', null, { type: 'submit', id: 'login-ok' });
  const cancel = button('Cancel', () => {
    app.session.logout();
    app.show(gatewayScreen(app));
  });

  async function submit(event: Event) {
    event.preventDefault();
    const typed = name.input.value.trim();
    if (!typed || !password.input.value) {
      error.textContent = 'Type your name and password.';
      (typed ? password : name).input.focus();
      return;
    }
    ok.disabled = true;
    error.textContent = '';
    notice.textContent = 'Logging in…';
    try {
      await app.session.login(typed, password.input.value, app.channel());
      rememberLogin(gateway, location.href, app.session.name, password.input.value, keep.checked);
      app.show(chatScreen(app));
    } catch (failure) {
      const code = failure instanceof ChatError ? failure.code : 'unreachable';
      if (code === 'wrong_name_or_password') forgetPassword(gateway.id, typed);
      error.textContent = failureText(code, gateway);
      notice.textContent = '';
      ok.disabled = false;
      password.input.select();
      password.input.focus();
    }
  }

  const profile = h(
    'div',
    { class: 'profile' },
    h('h2', { class: 'label' }, 'Profile:'),
    h(
      'div',
      { class: 'inset profile-box' },
      h('div', { class: 'profile-name' }, gateway.name),
      h('div', { class: 'profile-card' }, h('div', { class: 'profile-bar' }, 'Ladder Games'), h('p', null, 'No information available')),
      h('div', { class: 'profile-card' }, h('div', { class: 'profile-bar' }, 'Normal Games'), h('p', null, gateway.kind === 'pvpgn-bot' ? 'Records show in the game.' : 'Records show in the game, or on the ladder page.')),
    ),
  );

  const form = h(
    'form',
    { class: 'login-grid', on: { submit: (e) => void submit(e) }, attrs: { novalidate: true } },
    h(
      'div',
      { class: 'login-fields' },
      name.row,
      password.row,
      h('label', { class: 'check' }, keep, ' Save password in this browser'),
      keepWhy,
      error,
      notice,
      h(
        'div',
        { class: 'stack account-buttons' },
        button('New Account', () => app.show(newAccountScreen(app)), { key: 'a', id: 'new-account' }),
        button('Change Password', () => app.show(changePasswordScreen(app, name.input.value.trim())), { key: 'h', id: 'change-password' }),
      ),
    ),
    profile,
    h('div', { class: 'actions login-actions' }, ok, cancel),
  );
  return {
    element: marble(app, panel('Battle.net Login', { class: 'wide' }, form)),
    focus: name.input.value ? password.input : name.input,
  };
}
