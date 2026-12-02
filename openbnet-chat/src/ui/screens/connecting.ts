// "Connecting to Battle.net…": opens the connection, then on to the terms (or straight to login).
import type { App } from '../app.ts';
import { marble } from '../app.ts';
import { h } from '../dom.ts';
import { button, panel } from '../widgets.ts';
import { ChatError } from '../../protocol/transport.ts';
import { failureText } from '../../store/session.ts';
import { DEFAULT_TERMS } from '../../store/servers.ts';
import { termsAgreed } from '../../store/credentials.ts';
import { gatewayScreen } from './gateway.ts';
import { termsScreen } from './terms.ts';
import { loginScreen } from './login.ts';

export function connectingScreen(app: App): { element: HTMLElement; focus?: HTMLElement | null } {
  const status = h('p', { class: 'status-line', attrs: { role: 'status' } }, 'Connecting');
  const cancel = button('Cancel', () => {
    cancelled = true;
    app.session.logout();
    app.show(gatewayScreen(app));
  });
  let cancelled = false;
  const box = panel(null, { class: 'dialog connecting' }, h('h1', { class: 'dialog-title', attrs: { tabindex: '-1' } }, 'Connecting to Battle.net...'), status, h('div', { class: 'actions center' }, cancel));
  const gateway = app.gateway!;

  void (async () => {
    status.textContent = `Connecting to ${gateway.name}`;
    try {
      await app.session.connect(gateway);
    } catch (error) {
      if (cancelled) return;
      const code = error instanceof ChatError ? error.code : 'unreachable';
      status.textContent = failureText(code, gateway);
      status.classList.add('bad');
      cancel.replaceChildren(h('span', { class: 'btn-face' }, 'Ok'));
      cancel.focus();
      return;
    }
    if (cancelled) return;
    const terms = gateway.terms ?? DEFAULT_TERMS;
    app.show(termsAgreed(gateway.id, terms) ? loginScreen(app) : termsScreen(app, terms));
  })();

  return { element: marble(app, h('div', { class: 'center-stage' }, box)), focus: cancel };
}
