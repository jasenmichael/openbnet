// Add, edit and remove the player's own gateways. The operator's (servers.json) can be overridden by id, not removed.
import type { App } from '../app.ts';
import { h } from '../dom.ts';
import { button, errorLine, field, input, modal } from '../widgets.ts';
import { checkGateway, saveUserGateways, socketUrl, uniqueId, userGateways, type Gateway } from '../../store/servers.ts';
import { forgetAllPasswords } from '../../store/credentials.ts';

export function gatewayEditor(app: App, done: () => void): void {
  const mine = userGateways(location.href);
  const list = h('ul', { class: 'inset gateway-edit-list', attrs: { 'aria-label': 'Your gateways' } });
  const render = () =>
    list.replaceChildren(
      ...(mine.length
        ? mine.map((g, i) =>
            h(
              'li',
              null,
              h('span', null, `${g.name} — ${g.kind === 'pvpgn-bot' ? 'PvPGN' : 'openbnet'} — ${g.url}`),
              button('Edit', () => form(g, i), { class: 'small' }),
              button('Remove', () => {
                forgetAllPasswords(g.id);
                mine.splice(i, 1);
                saveUserGateways(mine);
                render();
              }, { class: 'small' }),
            ),
          )
        : [h('li', { class: 'muted' }, 'None yet. Operators list theirs in servers.json.')]),
    );
  render();
  const closeAll = () => {
    dialog.close();
    app.refreshGateways();
    done();
  };
  const dialog = modal('Gateways', [list], [button('Add…', () => form(null, -1), { id: 'add-gateway' }), button('Done', closeAll, { id: 'gateways-done' })], closeAll);

  function form(existing: Gateway | null, index: number) {
    const name = field('Name:', input('text', { maxlength: 40, id: 'gw-name' }));
    const url = field('Address:', input('text', { maxlength: 500, id: 'gw-url', placeholder: 'wss://example.org/ws' }));
    const channel = field('Channel:', input('text', { maxlength: 31, id: 'gw-channel', placeholder: 'War2BNE' }));
    const kind = h(
      'select',
      { class: 'inset', attrs: { id: 'gw-kind' } },
      h('option', { props: { value: 'openbnet' } }, 'openbnet (WebSocket /ws)'),
      h('option', { props: { value: 'pvpgn-bot' } }, 'PvPGN (bot chat through a bridge)'),
    );
    name.input.value = existing?.name ?? '';
    url.input.value = existing?.url ?? '';
    channel.input.value = existing?.games[0]?.channel ?? '';
    kind.value = existing?.kind ?? 'openbnet';
    const error = errorLine();
    const warn = h('p', { class: 'notice', attrs: { role: 'status' } });
    let warned = '';
    const saveIt = () => {
      const checked = checkGateway(
        {
          id: existing?.id ?? uniqueId(name.input.value, [...app.gateways, ...mine].map((g) => g.id)),
          name: name.input.value,
          url: url.input.value,
          kind: kind.value,
          ...(channel.input.value.trim()
            ? { games: [{ product: 'CHAT', name: 'Chat', channel: channel.input.value.trim() }, ...(existing?.games.slice(1) ?? [])] }
            : {}),
        },
        location.href,
        'user',
      );
      if (!checked.ok) {
        error.textContent = checked.errors.join(' ');
        return;
      }
      const warning = checked.warnings.join(' ');
      if (warning && warned !== warning) {
        warned = warning;
        warn.textContent = `${warning} Press Save again to keep it anyway.`;
        return;
      }
      // A new address must not receive passwords saved for the old one.
      if (existing && socketUrl(existing.url, location.href) !== socketUrl(checked.gateway.url, location.href))
        forgetAllPasswords(existing.id);
      if (index >= 0) mine[index] = checked.gateway;
      else mine.push(checked.gateway);
      saveUserGateways(mine);
      render();
      edit.close();
    };
    const edit = modal(
      existing ? 'Edit Gateway' : 'Add Gateway',
      [name.row, h('div', { class: 'field' }, h('label', { attrs: { for: 'gw-kind' } }, 'Kind:'), kind), url.row, channel.row, error, warn],
      [button('Save', saveIt, { id: 'gw-save' }), button('Cancel', () => edit.close())],
      () => {},
    );
  }
}
