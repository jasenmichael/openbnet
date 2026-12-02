// "Change Password": openbnet's POST /api/password.
import type { App } from '../app.ts';
import { marble } from '../app.ts';
import { h } from '../dom.ts';
import { button, errorLine, field, input, panel } from '../widgets.ts';
import { apiBase, changePassword } from '../../api/http.ts';
import { forgetPassword } from '../../store/credentials.ts';
import { loginScreen } from './login.ts';

export function changePasswordScreen(app: App, typedName: string): { element: HTMLElement; focus?: HTMLElement | null } {
  const gateway = app.gateway!;
  const cancel = button('Cancel', () => app.show(loginScreen(app, typedName ? { name: typedName } : {})));
  if (gateway.kind !== 'openbnet') {
    const body = panel(
      'Change Password',
      { class: 'wide' },
      h('div', { class: 'inset textbox' }, `On ${gateway.name}, change your password in the game.`),
      h('div', { class: 'actions' }, cancel),
    );
    return { element: marble(app, body), focus: cancel };
  }
  const name = field('Name:', input('text', { autocomplete: 'username', maxlength: 64 }), 'n');
  name.input.value = typedName;
  const old = field('Old Password:', input('password', { autocomplete: 'current-password', maxlength: 64 }), 'o');
  const fresh = field('New Password:', input('password', { autocomplete: 'new-password', maxlength: 64 }), 'w');
  const repeat = field('Repeat Password:', input('password', { autocomplete: 'new-password', maxlength: 64 }), 'r');
  const error = errorLine();
  const ok = button('Ok', null, { type: 'submit', disabled: true, id: 'change-ok' });
  const check = () => {
    ok.disabled = !name.input.value.trim() || !old.input.value || !fresh.input.value || fresh.input.value !== repeat.input.value;
    error.textContent = repeat.input.value && fresh.input.value !== repeat.input.value ? "The new passwords don't match." : '';
  };
  for (const f of [name, old, fresh, repeat]) f.input.addEventListener('input', check);
  check();

  async function submit(event: Event) {
    event.preventDefault();
    check();
    if (ok.disabled) return;
    ok.disabled = true;
    const result = await changePassword(apiBase(gateway.url, location.href), name.input.value.trim(), old.input.value, fresh.input.value);
    if (result.ok) {
      forgetPassword(gateway.id, name.input.value.trim());
      return app.show(loginScreen(app, { name: name.input.value.trim(), message: 'Password changed. Log in with the new one.' }));
    }
    error.textContent = result.message;
    ok.disabled = false;
  }

  const form = h(
    'form',
    { class: 'login-grid', on: { submit: (e) => void submit(e) }, attrs: { novalidate: true } },
    h('div', { class: 'login-fields' }, name.row, old.row, fresh.row, repeat.row, error),
    h('div', { class: 'inset textbox notice-box' }, h('p', null, `Changes your password on ${gateway.name}, for chat and the game.`)),
    h('div', { class: 'actions login-actions' }, ok, cancel),
  );
  return { element: marble(app, panel('Change Password', { class: 'wide' }, form)), focus: name.input.value ? old.input : name.input };
}
