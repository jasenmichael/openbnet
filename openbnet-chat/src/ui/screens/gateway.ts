// The first screen: pick a game and a gateway, then Connect. Parchment with red rows, as in the game's
// connection screen.
import type { App } from '../app.ts';
import { h } from '../dom.ts';
import { button } from '../widgets.ts';
import { applyTheme, savedTheme, THEMES } from '../theme.ts';
import { connectingScreen } from './connecting.ts';
import { gatewayEditor } from './gateway-editor.ts';

export function gatewayScreen(app: App): { element: HTMLElement; focus?: HTMLElement | null } {
  const gameList = h('div', { class: 'rows', attrs: { role: 'radiogroup', 'aria-labelledby': 'game-title' } });
  const gatewayList = h('div', { class: 'rows', attrs: { role: 'radiogroup', 'aria-labelledby': 'gateway-title' } });
  const note = h('p', { class: 'gateway-note', attrs: { 'aria-live': 'polite' } });
  const connect = button('Connect', () => go(), { key: 'c', variant: 'red', id: 'connect' });

  function row(name: string, group: string, value: string, checked: boolean, disabled: boolean, onPick: () => void) {
    const radio = h('input', {
      props: { type: 'radio', name: group, value, checked, disabled },
      on: { change: onPick },
    });
    return h(
      'label',
      { class: ['row', disabled && 'row-disabled'], on: { dblclick: () => !disabled && go() } },
      radio,
      h('span', { class: 'row-text' }, name),
    );
  }

  function render() {
    gameList.replaceChildren(
      ...(app.gateway?.games ?? []).map((game) =>
        row(game.name, 'game', game.product, game.product === app.game?.product, false, () => {
          if (app.gateway) app.choose(app.gateway, game);
        }),
      ),
    );
    gatewayList.replaceChildren(
      ...app.gateways.map((gateway) =>
        row(gateway.name, 'gateway', gateway.id, gateway.id === app.gateway?.id, !gateway.enabled, () => {
          const same = gateway.games.find((g) => g.product === app.game?.product) ?? null;
          app.choose(gateway, same);
          render();
        }),
      ),
    );
    note.textContent =
      app.gateway?.note ??
      (app.gateway?.kind === 'pvpgn-bot'
        ? 'A PvPGN server, reached through a bridge. Your account needs bot access there.'
        : 'Pick the gateway you play on. Your account lives on that server.');
    connect.disabled = !app.gateway;
  }

  function go() {
    if (!app.gateway) return;
    app.choose(app.gateway, app.game);
    app.show(connectingScreen(app));
  }

  const themeSelect = h(
    'select',
    {
      class: 'inset',
      attrs: { id: 'theme', 'aria-label': 'Theme' },
      on: { change: (e) => applyTheme((e.target as HTMLSelectElement).value as never) },
    },
    THEMES.map((t) => h('option', { props: { value: t.id, selected: t.id === savedTheme() } }, t.name)),
  );

  render();
  const element = h(
    'div',
    { class: 'screen parchment' },
    h(
      'header',
      { class: 'parchment-head' },
      h('h1', { class: 'title-carved', attrs: { tabindex: '-1' } }, h('span', null, 'openbnet'), h('small', null, 'Battle.net chat')),
    ),
    h(
      'main',
      { class: 'gateway-grid' },
      h(
        'section',
        { class: 'gateway-games' },
        h('h2', { class: 'carved', attrs: { id: 'game-title' } }, 'Select game:'),
        h('div', { class: 'rows-frame' }, gameList),
      ),
      h(
        'section',
        { class: 'gateway-list' },
        h('h2', { class: 'carved', attrs: { id: 'gateway-title' } }, 'Select gateway:'),
        h('div', { class: 'rows-frame rows-gold' }, gatewayList),
        note,
        h(
          'div',
          { class: 'stack' },
          connect,
          button('Gateways…', () => gatewayEditor(app, () => render()), { key: 'g', variant: 'red', id: 'edit-gateways' }),
        ),
      ),
    ),
    h(
      'footer',
      { class: 'parchment-foot' },
      h('span', { class: 'carved small' }, `openbnet-chat v${__APP_VERSION__}`),
      h('label', { class: 'carved small' }, 'Theme ', themeSelect),
    ),
  );
  return { element };
}
