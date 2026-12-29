import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Regression guard: the design tokens were once authored but never
 * imported, so every `var(--…)` resolved to nothing and the whole site
 * rendered as unstyled HTML. These tests fail loudly if a stylesheet stops
 * being imported, or if tokens load after the rules that depend on them.
 */
describe('stylesheets', () => {
  const root = process.cwd();
  const main = readFileSync(join(root, 'src/main.tsx'), 'utf8');
  const sheets = readdirSync(join(root, 'src/styles')).filter((file) => file.endsWith('.css'));

  it('has a stylesheet for every layer', () => {
    expect(sheets.length).toBeGreaterThanOrEqual(5);
  });

  it('imports every stylesheet from main.tsx', () => {
    const missing = sheets.filter((file) => !main.includes(`./styles/${file}`));
    expect(missing).toEqual([]);
  });

  it('loads tokens before the layers that consume them', () => {
    const tokens = main.indexOf('./styles/tokens.css');
    expect(tokens).toBeGreaterThan(-1);

    const consumers = ['base.css', 'components.css', 'pages.css', 'fx.css'].map((file) =>
      main.indexOf(`./styles/${file}`),
    );

    for (const index of consumers) {
      expect(index).toBeGreaterThan(tokens);
    }
  });

  it('defines every custom property it consumes', () => {
    const all = sheets.map((file) => readFileSync(join(root, 'src/styles', file), 'utf8')).join('\n');
    const defined = new Set([...all.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((match) => match[1]));
    const used = new Set([...all.matchAll(/var\((--[a-z0-9-]+)/g)].map((match) => match[1]));

    // Inline style hooks are supplied by components, not stylesheets.
    used.delete('--reveal-delay');

    expect([...used].filter((name) => !defined.has(name))).toEqual([]);
  });
});
