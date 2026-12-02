import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '../../src');

function tokens(file: string): Record<string, string> {
  const css = readFileSync(join(root, 'themes', file), 'utf8');
  return Object.fromEntries([...css.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]!.trim()]));
}

function luminance(hex: string): number {
  const v = hex.replace('#', '');
  const full = v.length === 3 ? [...v].map((c) => c + c).join('') : v;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
}

describe('themes', () => {
  it('layout CSS has no literal colours or font families: only theme tokens', () => {
    const css = readFileSync(join(root, 'styles/base.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(css.match(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/gi)).toBeNull();
    expect(css.match(/font-family:/g)).toBeNull();
  });

  it('every theme defines the same tokens', () => {
    const files = readdirSync(join(root, 'themes')).filter((f) => f.endsWith('.css'));
    const sets = files.map((f) => Object.keys(tokens(f)).sort());
    for (const set of sets) expect(set).toEqual(sets[0]);
    const used = new Set(
      [...readFileSync(join(root, 'styles/base.css'), 'utf8').matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]!),
    );
    const optional = new Set(['--operator-background', '--operator-banner', '--app-height']);
    for (const name of used) if (!optional.has(name)) expect(sets[0], name).toContain(name);
  });

  for (const [file, background] of [
    ['wc2bne.css', '--inset-bg'],
    ['plain.css', '--inset-bg'],
  ] as const) {
    it(`${file}: chat text is at least 4.5:1 against the chat box`, () => {
      const t = tokens(file);
      for (const name of ['--msg-text', '--msg-name', '--msg-self', '--msg-whisper', '--msg-whisper-out', '--msg-channel', '--msg-info', '--msg-error', '--text'])
        expect(contrast(t[name]!, t[background]!), `${file} ${name}`).toBeGreaterThanOrEqual(4.5);
    });
  }
});
