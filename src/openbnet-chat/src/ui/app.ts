// The app: which screen is showing, and what the screens share.
import { OpenbnetWsTransport } from '../protocol/openbnet-ws.ts';
import { PvpgnBotTransport } from '../protocol/pvpgn-bot.ts';
import { ChatSession } from '../store/session.ts';
import { load, save } from '../storage.ts';
import {
  loadOperatorGateways,
  mergeGateways,
  socketUrl,
  userGateways,
  type Game,
  type Gateway,
} from '../store/servers.ts';
import { h, replace, type Child } from './dom.ts';
import { applyTheme, savedTheme } from './theme.ts';

export class App {
  readonly root: HTMLElement;
  readonly session: ChatSession;
  operatorGateways: Gateway[] = [];
  gateways: Gateway[] = [];
  gateway: Gateway | null = null;
  game: Game | null = null;
  private cleanup: (() => void) | null = null;

  constructor(root: HTMLElement) {
    this.root = root;
    this.session = new ChatSession({
      createTransport: (gateway) => {
        const url = socketUrl(gateway.url, location.href);
        return gateway.kind === 'pvpgn-bot' ? new PvpgnBotTransport(url) : new OpenbnetWsTransport(url);
      },
    });
    applyTheme(savedTheme());
    // Android and phones drop sockets in the background; try again as soon as we are back.
    addEventListener('online', () => this.session.nudge());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') this.session.nudge();
    });
  }

  async start(): Promise<void> {
    this.operatorGateways = await loadOperatorGateways(location.href);
    this.refreshGateways();
    const { gatewayScreen } = await import('./screens/gateway.ts');
    this.show(gatewayScreen(this));
  }

  refreshGateways(): void {
    this.gateways = mergeGateways(this.operatorGateways, userGateways(location.href));
    const id = load<string>('gateway', '');
    this.gateway = this.gateways.find((g) => g.id === id && g.enabled) ?? this.gateways.find((g) => g.enabled) ?? null;
    const product = load<string>('game', '');
    this.game = this.gateway?.games.find((g) => g.product === product) ?? this.gateway?.games[0] ?? null;
  }

  choose(gateway: Gateway, game: Game | null): void {
    this.gateway = gateway;
    this.game = game ?? gateway.games[0] ?? null;
    save('gateway', gateway.id);
    if (this.game) save('game', this.game.product);
    this.applyOperatorImages();
  }

  /** The channel to join: the last one used on this gateway with this game, else the game's own. */
  channel(): string {
    const key = `channel:${this.gateway?.id}:${this.game?.product}`;
    return load<string>(key, '') || this.game?.channel || 'Chat';
  }

  rememberChannel(channel: string): void {
    if (channel) save(`channel:${this.gateway?.id}:${this.game?.product}`, channel);
  }

  /** Operator-supplied background and banner images, from servers.json. */
  applyOperatorImages(): void {
    const style = document.documentElement.style;
    const theme = this.gateway?.theme;
    const set = (name: string, url?: string) =>
      url ? style.setProperty(name, `url(${JSON.stringify(new URL(url, location.href).href)})`) : style.removeProperty(name);
    set('--operator-background', theme?.background);
    set('--operator-banner', theme?.banner);
  }

  /** Shows a screen. The returned cleanup runs when the next one replaces it. */
  show(screen: { element: HTMLElement; cleanup?: () => void; focus?: HTMLElement | null }): void {
    this.cleanup?.();
    this.cleanup = screen.cleanup ?? null;
    replace(this.root, screen.element);
    window.scrollTo(0, 0);
    (screen.focus ?? screen.element.querySelector<HTMLElement>('h1'))?.focus?.();
  }
}

/** The marble backdrop with the top banner, which every screen but the gateway screen uses. */
export function marble(app: App, ...content: Child[]): HTMLElement {
  return h(
    'div',
    { class: 'screen marble' },
    h(
      'header',
      { class: 'banner-row' },
      h('div', { class: 'brand', attrs: { 'aria-hidden': 'true' } }, h('span', { class: 'brand-top' }, 'openbnet'), h('span', { class: 'brand-bottom' }, 'chat')),
      h(
        'div',
        { class: ['banner', 'frame', app.gateway?.theme?.banner ? 'banner-image' : null] },
        h('span', { class: 'banner-text' }, app.gateway?.name ?? 'openbnet'),
        app.game ? h('span', { class: 'banner-sub' }, app.game.name) : null,
      ),
    ),
    h('main', { class: 'stage' }, content),
  );
}
