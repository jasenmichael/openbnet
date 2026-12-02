// The name is always remembered per gateway. The password only when the player ticks "Save password", only in this
// browser, never for an unencrypted gateway, and only for the exact address it was typed for.
import { load, remove, save } from '../storage.ts';
import { isCleartext, socketUrl, type Gateway } from './servers.ts';

export interface Remembered {
  name: string;
  password: string | null;
}

interface SavedPassword {
  url: string;
  password: string;
}

const nameKey = (gateway: string) => `name:${gateway}`;
const passwordKey = (gateway: string, name: string) => `password:${gateway}:${name.toLowerCase()}`;
const indexKey = (gateway: string) => `passwords:${gateway}`;

function where(gateway: Gateway, pageUrl: string): string {
  try {
    return socketUrl(gateway.url, pageUrl);
  } catch {
    return '';
  }
}

/** Passwords may be saved only for encrypted gateways (or one on this machine). */
export function canSavePassword(gateway: Gateway, pageUrl: string): boolean {
  return where(gateway, pageUrl) !== '' && !isCleartext(gateway.url, pageUrl);
}

export function remembered(gateway: Gateway, pageUrl: string): Remembered {
  const name = load<string>(nameKey(gateway.id), '');
  if (!name) return { name: '', password: null };
  const saved = load<SavedPassword | null>(passwordKey(gateway.id, name), null);
  if (!saved || typeof saved !== 'object' || typeof saved.password !== 'string') return { name, password: null };
  if (saved.url !== where(gateway, pageUrl) || !canSavePassword(gateway, pageUrl)) {
    // The gateway now points somewhere else: never hand the password to the new address.
    forgetPassword(gateway.id, name);
    return { name, password: null };
  }
  return { name, password: saved.password };
}

/** After a successful login. Returns whether the password was saved. */
export function rememberLogin(gateway: Gateway, pageUrl: string, name: string, password: string, savePassword: boolean): boolean {
  save(nameKey(gateway.id), name);
  if (!savePassword || !canSavePassword(gateway, pageUrl)) {
    forgetPassword(gateway.id, name);
    return false;
  }
  save(passwordKey(gateway.id, name), { url: where(gateway, pageUrl), password } satisfies SavedPassword);
  const names = new Set(load<string[]>(indexKey(gateway.id), []));
  names.add(name.toLowerCase());
  save(indexKey(gateway.id), [...names]);
  return true;
}

/** After a wrong password, or when the player asks. */
export function forgetPassword(gateway: string, name: string): void {
  remove(passwordKey(gateway, name));
}

/** When a gateway is removed or its address changes. */
export function forgetAllPasswords(gateway: string): void {
  for (const name of load<string[]>(indexKey(gateway), [])) remove(passwordKey(gateway, name));
  remove(indexKey(gateway));
}

export function termsAgreed(gateway: string, terms: string): boolean {
  return load<string | null>(`terms:${gateway}`, null) === terms;
}

export function agreeToTerms(gateway: string, terms: string): void {
  save(`terms:${gateway}`, terms);
}
