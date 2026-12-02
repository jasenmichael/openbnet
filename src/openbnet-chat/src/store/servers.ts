// Gateways: the operator's (servers.json next to index.html) plus the player's own.
import type { TransportKind } from '../protocol/transport.ts';
import { load, save } from '../storage.ts';

export interface Game {
  /** W2BN, STAR, SEXP, DRTL… */
  product: string;
  name: string;
  /** Joined after login. */
  channel: string;
}

export interface Gateway {
  id: string;
  name: string;
  kind: TransportKind;
  /** `/ws` (same origin), `wss://host/ws`, or a bridge URL `wss://host/bridge/<target>`. */
  url: string;
  games: Game[];
  /** Shown on the Terms of Use screen. */
  terms?: string;
  /** A ladder web page, opened by the Ladder button. */
  ladder?: string;
  /** A line under the gateway list. */
  note?: string;
  /** False shows the gateway greyed out, with its note (e.g. "needs a bridge"). */
  enabled: boolean;
  /** Operator-supplied images, loaded at runtime. Never committed. */
  theme?: { background?: string; banner?: string };
  source: 'operator' | 'user';
}

export const DEFAULT_GAMES: Game[] = [
  { product: 'W2BN', name: 'Warcraft II BNE', channel: 'War2BNE' },
  { product: 'STAR', name: 'StarCraft', channel: 'StarCraft' },
  { product: 'SEXP', name: 'Brood War', channel: 'Brood War' },
  { product: 'DRTL', name: 'Diablo', channel: 'Diablo Retail' },
  { product: 'CHAT', name: 'Chat', channel: 'Chat' },
];

export const DEFAULT_TERMS =
  'This server is run by its operator, who may change or end it, and remove accounts, at any time.\n' +
  'Be kind to other players.';

/** The built-in gateway: openbnet-server on the same origin as this page. */
export const LOCAL_GATEWAY: Gateway = {
  id: 'local',
  name: 'Local',
  kind: 'openbnet',
  url: '/ws',
  games: DEFAULT_GAMES,
  enabled: true,
  source: 'operator',
};

export type Checked = { ok: true; gateway: Gateway; warnings: string[] } | { ok: false; errors: string[] };

/** Turns `/ws`, `ws://…`, `wss://…`, `http(s)://…` into the WebSocket URL to open. */
export function socketUrl(url: string, pageUrl: string): string {
  const resolved = new URL(url, pageUrl);
  if (resolved.protocol === 'http:') resolved.protocol = 'ws:';
  if (resolved.protocol === 'https:') resolved.protocol = 'wss:';
  return resolved.toString();
}

const THIS_MACHINE = new Set(['localhost', '127.0.0.1', '[::1]']);

/** True when the gateway's socket is unencrypted (ws://) and leaves this machine: passwords would be readable. */
export function isCleartext(url: string, pageUrl: string): boolean {
  try {
    const resolved = new URL(socketUrl(url, pageUrl));
    return resolved.protocol === 'ws:' && !THIS_MACHINE.has(resolved.hostname);
  } catch {
    return false;
  }
}

/** An id for a new user gateway that no other gateway has. */
export function uniqueId(name: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  const base = `user-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'gateway'}`;
  if (!used.has(base)) return base;
  for (let n = 2; ; n++) if (!used.has(`${base}-${n}`)) return `${base}-${n}`;
}

function text(value: unknown, max: number): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value.trim().slice(0, max) : undefined;
}

/** Checks one gateway from servers.json or the editor. */
export function checkGateway(input: unknown, pageUrl: string, source: Gateway['source']): Checked {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (typeof input !== 'object' || input === null) return { ok: false, errors: ['Not a gateway.'] };
  const raw = input as Record<string, unknown>;
  const name = text(raw.name, 40);
  if (!name) errors.push('Give the gateway a name.');
  const kind = raw.kind === 'pvpgn-bot' ? 'pvpgn-bot' : raw.kind === 'openbnet' || raw.kind === undefined ? 'openbnet' : null;
  if (!kind) errors.push('Kind must be "openbnet" or "pvpgn-bot".');
  const url = text(raw.url, 500) ?? '';
  let resolved: URL | null = null;
  try {
    resolved = new URL(socketUrl(url, pageUrl));
  } catch {
    /* below */
  }
  if (!url || !resolved || !['ws:', 'wss:'].includes(resolved.protocol))
    errors.push('The address must be a WebSocket URL, such as wss://example.org/ws or /ws.');
  else if (isCleartext(url, pageUrl)) {
    warnings.push('Unencrypted (ws://): your password and chat cross the network where anyone on the way can read them. Use wss://.');
    if (new URL(pageUrl).protocol === 'https:') warnings.push('This page is https, so the browser will block a ws:// address.');
  }
  const games: Game[] = [];
  if (Array.isArray(raw.games))
    for (const g of raw.games as Record<string, unknown>[]) {
      const product = text(g?.product, 4);
      const gameName = text(g?.name, 40);
      const channel = text(g?.channel, 31);
      if (product && gameName && channel) games.push({ product, name: gameName, channel });
    }
  const channel = text(raw.channel, 31);
  if (games.length === 0) games.push(...(channel ? [{ product: 'CHAT', name: 'Chat', channel }] : DEFAULT_GAMES));
  const http = (value: unknown) => {
    const v = text(value, 500);
    try {
      return v && ['http:', 'https:'].includes(new URL(v, pageUrl).protocol) ? v : undefined;
    } catch {
      return undefined;
    }
  };
  if (errors.length) return { ok: false, errors };
  const id = text(raw.id, 40) ?? `${source}-${name!.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  const gateway: Gateway = { id, name: name!, kind: kind!, url, games, enabled: raw.enabled !== false, source };
  const terms = text(raw.terms, 8000);
  if (terms) gateway.terms = terms;
  const ladder = http(raw.ladder);
  if (ladder) gateway.ladder = ladder;
  const note = text(raw.note, 300);
  if (note) gateway.note = note;
  if (typeof raw.theme === 'object' && raw.theme !== null) {
    const theme = raw.theme as Record<string, unknown>;
    const background = http(theme.background);
    const banner = http(theme.banner);
    if (background || banner) gateway.theme = { ...(background ? { background } : {}), ...(banner ? { banner } : {}) };
  }
  return { ok: true, gateway, warnings };
}

/** The operator's list from servers.json, or just Local if it is missing or broken. */
export async function loadOperatorGateways(pageUrl: string, fetcher: typeof fetch = fetch): Promise<Gateway[]> {
  try {
    const response = await fetcher(new URL('servers.json', pageUrl).toString(), { cache: 'no-cache' });
    if (!response.ok) return [LOCAL_GATEWAY];
    const body: unknown = await response.json();
    const list = Array.isArray(body) ? body : (body as { gateways?: unknown })?.gateways;
    if (!Array.isArray(list)) return [LOCAL_GATEWAY];
    const gateways = list.flatMap((entry) => {
      const checked = checkGateway(entry, pageUrl, 'operator');
      return checked.ok ? [checked.gateway] : [];
    });
    return gateways.length ? gateways : [LOCAL_GATEWAY];
  } catch {
    return [LOCAL_GATEWAY];
  }
}

const USER_KEY = 'gateways';

export function userGateways(pageUrl: string): Gateway[] {
  const saved = load<unknown[]>(USER_KEY, []);
  return (Array.isArray(saved) ? saved : []).flatMap((entry) => {
    const checked = checkGateway(entry, pageUrl, 'user');
    return checked.ok ? [checked.gateway] : [];
  });
}

export function saveUserGateways(gateways: Gateway[]): void {
  save(
    USER_KEY,
    gateways.filter((g) => g.source === 'user'),
  );
}

function firstOfEachId(list: Gateway[]): Gateway[] {
  const seen = new Set<string>();
  return list.filter((g) => !seen.has(g.id) && Boolean(seen.add(g.id)));
}

/**
 * Operator gateways first, then the player's. Within each list the first of an id wins. A player's gateway with an
 * operator's id replaces it; saved passwords are keyed by URL too (credentials.ts), so they don't carry over.
 */
export function mergeGateways(operator: Gateway[], user: Gateway[]): Gateway[] {
  const mine = firstOfEachId(user);
  const ids = new Set(mine.map((g) => g.id));
  return [...firstOfEachId(operator).filter((g) => !ids.has(g.id)), ...mine];
}
