// openbnet-server's HTTP API (openbnet-server/docs/API.md). Only for openbnet gateways; PvPGN has none.
import { clean } from '../protocol/events.ts';

type Fetch = typeof fetch;

/** The HTTP base for a gateway's WebSocket URL: `/ws` → this page's origin; `wss://h/x/ws` → `https://h/x`. */
export function apiBase(wsUrl: string, pageUrl: string): string {
  const url = new URL(wsUrl, pageUrl);
  const protocol = url.protocol === 'wss:' || url.protocol === 'https:' ? 'https:' : 'http:';
  const path = url.pathname.replace(/\/ws\/?$/, '');
  return `${protocol}//${url.host}${path}`;
}

export type SignUpResult =
  | { ok: true }
  | { ok: false; code: 'taken' | 'not_allowed' | 'invalid_name' | 'invalid_password' | 'banned' | 'unreachable' | 'error'; message: string };

export type PasswordResult =
  | { ok: true }
  | { ok: false; code: 'wrong_password' | 'invalid_password' | 'banned' | 'unreachable' | 'error'; message: string };

async function post(fetcher: Fetch, url: string, body: object): Promise<{ status: number; error: string } | null> {
  try {
    const response = await fetcher(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    let error = '';
    try {
      const json = (await response.json()) as { error?: unknown };
      if (typeof json.error === 'string') error = json.error;
    } catch {
      /* no body */
    }
    return { status: response.status, error };
  } catch {
    return null;
  }
}

export async function signUp(base: string, name: string, password: string, fetcher: Fetch = fetch): Promise<SignUpResult> {
  const answer = await post(fetcher, `${base}/api/accounts`, { name, password });
  if (!answer) return { ok: false, code: 'unreachable', message: "Can't reach the server to create the account." };
  switch (answer.status) {
    case 200:
    case 201:
      return { ok: true };
    case 409:
      return { ok: false, code: 'taken', message: 'That name is already taken.' };
    case 403:
      return /banned/i.test(answer.error)
        ? { ok: false, code: 'banned', message: 'This address may not create accounts.' }
        : { ok: false, code: 'not_allowed', message: "This server isn't accepting new accounts." };
    case 400:
      return /password/i.test(answer.error)
        ? { ok: false, code: 'invalid_password', message: 'Passwords are 1 to 64 characters.' }
        : { ok: false, code: 'invalid_name', message: "That name isn't allowed. Use letters, digits and - _ [ ]." };
    case 429:
      return { ok: false, code: 'not_allowed', message: 'Too many new accounts from this address. Try later.' };
    default:
      return { ok: false, code: 'error', message: `The server answered ${answer.status}.` };
  }
}

export async function changePassword(
  base: string,
  name: string,
  password: string,
  newPassword: string,
  fetcher: Fetch = fetch,
): Promise<PasswordResult> {
  const answer = await post(fetcher, `${base}/api/password`, { name, password, new_password: newPassword });
  if (!answer) return { ok: false, code: 'unreachable', message: "Can't reach the server to change the password." };
  switch (answer.status) {
    case 200:
      return { ok: true };
    case 401:
      return { ok: false, code: 'wrong_password', message: 'Wrong name or old password.' };
    case 400:
      return { ok: false, code: 'invalid_password', message: 'Passwords are 1 to 64 characters.' };
    case 403:
      return { ok: false, code: 'banned', message: 'This address may not change passwords.' };
    default:
      return { ok: false, code: 'error', message: `The server answered ${answer.status}.` };
  }
}

export interface ChannelInfo {
  name: string;
  users: number;
}

/** The server's channels, or null when it can't be asked (PvPGN, another origin without CORS, offline). */
export async function listChannels(base: string, fetcher: Fetch = fetch): Promise<ChannelInfo[] | null> {
  try {
    const response = await fetcher(`${base}/api/channels`);
    if (!response.ok) return null;
    const list: unknown = await response.json();
    if (!Array.isArray(list)) return null;
    return list
      .filter((c): c is ChannelInfo => typeof c?.name === 'string' && typeof c?.users === 'number')
      .map((c) => ({ name: clean(c.name).slice(0, 64), users: c.users }))
      .filter((c) => c.name !== '');
  } catch {
    return null;
  }
}
