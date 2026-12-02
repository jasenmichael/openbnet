// "New Account": made on the real server (openbnet's POST /api/accounts). PvPGN has no web sign-up.
import type { App } from '../app.ts';
import { marble } from '../app.ts';
import { h } from '../dom.ts';
import { button, errorLine, field, input, panel } from '../widgets.ts';
import { apiBase, signUp } from '../../api/http.ts';
import { loginScreen } from './login.ts';

export function newAccountScreen(app: App): { element: HTMLElement; focus?: HTMLElement | null } {
  const gateway = app.gateway!;
  const back = (name?: string, message?: string) =>
    app.show(loginScreen(app, { ...(name ? { name } : {}), ...(message ? { message } : {}) }));
  const cancel = button('Cancel', () => back());

  if (gateway.kind !== 'openbnet') {
    const body = panel(
      'New Account',
      { class: 'wide' },
      h('div', { class: 'inset textbox' }, `${gateway.name} is a PvPGN server. Accounts there are made in the game: start it, pick this gateway, and choose New Account. Then ask the server's operator for bot access, which web chat needs.`),
      h('div', { class: 'actions' }, cancel),
    );
    return { element: marble(app, body), focus: cancel };
  }

  const name = field('Name:', input('text', { autocomplete: 'username', maxlength: 15, name: 'name' }), 'n');
  const password = field('Password:', input('password', { autocomplete: 'new-password', maxlength: 64 }), 'p');
  const repeat = field('Repeat Password:', input('password', { autocomplete: 'new-password', maxlength: 64 }), 'r');
  const error = errorLine();
  const ok = button('Ok', null, { type: 'submit', disabled: true, id: 'new-account-ok' });
  const check = () => {
    ok.disabled = !name.input.value.trim() || !password.input.value || password.input.value !== repeat.input.value;
    error.textContent =
      repeat.input.value && password.input.value !== repeat.input.value ? "The passwords don't match." : '';
  };
  for (const f of [name, password, repeat]) f.input.addEventListener('input', check);

  async function submit(event: Event) {
    event.preventDefault();
    check();
    if (ok.disabled) return;
    ok.disabled = true;
    const result = await signUp(apiBase(gateway.url, location.href), name.input.value.trim(), password.input.value);
    if (result.ok) return back(name.input.value.trim(), 'Account created. Type your password to log in.');
    error.textContent = result.message;
    ok.disabled = false;
    (result.code === 'taken' || result.code === 'invalid_name' ? name : password).input.focus();
  }

  const form = h(
    'form',
    { class: 'login-grid', on: { submit: (e) => void submit(e) }, attrs: { novalidate: true } },
    h('div', { class: 'login-fields' }, name.row, password.row, repeat.row, error),
    h(
      'div',
      { class: 'inset textbox notice-box', attrs: { tabindex: '0', 'aria-label': 'About new accounts' } },
      h('p', null, 'Creating New Accounts:'),
      h('p', null, `The account is made on ${gateway.name}, and works there for both chat and the game. Names are up to 15 letters, digits or - _ [ ].`),
      h('p', null, "PLEASE WRITE DOWN YOUR PASSWORD. The server's operator may not be able to recover it."),
    ),
    h('div', { class: 'actions login-actions' }, ok, cancel),
  );
  return { element: marble(app, panel('New Account', { class: 'wide' }, form)), focus: name.input };
}
