// "Battle.net Terms of Use Agreement": the gateway's terms, Agree or Disagree.
import type { App } from '../app.ts';
import { marble } from '../app.ts';
import { h } from '../dom.ts';
import { button, panel } from '../widgets.ts';
import { agreeToTerms } from '../../store/credentials.ts';
import { gatewayScreen } from './gateway.ts';
import { loginScreen } from './login.ts';

export function termsScreen(app: App, terms: string): { element: HTMLElement; focus?: HTMLElement | null } {
  const agree = button('Agree', () => {
    agreeToTerms(app.gateway!.id, terms);
    app.show(loginScreen(app));
  }, { id: 'agree' });
  const disagree = button('Disagree', () => {
    app.session.logout();
    app.show(gatewayScreen(app));
  }, { id: 'disagree' });
  const text = h('div', { class: 'inset textbox terms-text', attrs: { tabindex: '0', role: 'document', 'aria-label': 'Terms of use' } }, terms);
  const body = panel('Battle.net Terms of Use Agreement', { class: 'wide' }, text, h('div', { class: 'actions' }, agree, disagree));
  return { element: marble(app, body), focus: agree };
}
