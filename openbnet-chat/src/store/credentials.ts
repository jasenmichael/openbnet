// The name is always remembered per gateway. The password only when the player ticks "Save password", and only
// in this browser.
import { load, remove, save } from '../storage.ts';

export interface Remembered {
  name: string;
  password: string | null;
}

const nameKey = (gateway: string) => `name:${gateway}`;
const passwordKey = (gateway: string, name: string) => `password:${gateway}:${name.toLowerCase()}`;

export function remembered(gateway: string): Remembered {
  const name = load<string>(nameKey(gateway), '');
  const password = name ? load<string | null>(passwordKey(gateway, name), null) : null;
  return { name, password: typeof password === 'string' ? password : null };
}

/** After a successful login. */
export function rememberLogin(gateway: string, name: string, password: string, savePassword: boolean): void {
  save(nameKey(gateway), name);
  if (savePassword) save(passwordKey(gateway, name), password);
  else remove(passwordKey(gateway, name));
}

/** After a wrong password, or when the player asks. */
export function forgetPassword(gateway: string, name: string): void {
  remove(passwordKey(gateway, name));
}

export function termsAgreed(gateway: string, terms: string): boolean {
  return load<string | null>(`terms:${gateway}`, null) === terms;
}

export function agreeToTerms(gateway: string, terms: string): void {
  save(`terms:${gateway}`, terms);
}
