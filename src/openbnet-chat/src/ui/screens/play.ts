// After "Log out to play": chat is closed and stays closed until the player asks.
import type { App } from '../app.ts';
import { marble } from '../app.ts';
import { h } from '../dom.ts';
import { button, panel } from '../widgets.ts';
import { gatewayScreen } from './gateway.ts';
import { loginScreen } from './login.ts';

export function playScreen(app: App, name: string): { element: HTMLElement; focus?: HTMLElement | null } {
  const game = app.game?.name ?? 'your game';
  const back = button('Back to chat', () => app.show(loginScreen(app, { name, afterPlay: true })), { key: 'b', id: 'back-to-chat' });
  const body = panel(
    'Logged out to play',
    { class: 'dialog play' },
    h('p', null, `Start ${game}, choose the gateway ${app.gateway?.name ?? ''}, and log in as `, h('strong', null, name), '.'),
    h('p', { class: 'muted' }, 'Chat stays closed, so it never logs your game out. Come back when you are done.'),
    h('div', { class: 'actions center' }, back, button('Gateways', () => app.show(gatewayScreen(app)), { key: 'g' })),
  );
  return { element: marble(app, h('div', { class: 'center-stage' }, body)), focus: back };
}
