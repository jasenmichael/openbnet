// Themes are CSS files keyed on <html data-theme>. Adding one: a CSS file in src/themes/ and a line here.
import { load, save } from '../storage.ts';

export const THEMES = [
  { id: 'wc2bne', name: 'Warcraft II BNE' },
  { id: 'plain', name: 'Plain (high contrast)' },
] as const;

export type ThemeId = (typeof THEMES)[number]['id'];

export function savedTheme(): ThemeId {
  const id = load<string>('theme', 'wc2bne');
  return THEMES.some((t) => t.id === id) ? (id as ThemeId) : 'wc2bne';
}

export function applyTheme(id: ThemeId): void {
  document.documentElement.dataset.theme = id;
  save('theme', id);
}
