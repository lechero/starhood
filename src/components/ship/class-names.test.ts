import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

// Generic class names that EasyList, the list most ad blockers start from,
// hides on every site. An element that carries one disappears for anybody
// who runs a blocker, as the Tactical and Navigation switches did while they
// were classed "ad-overlay". The Admiral's own classes begin "ad-" as well,
// so a new one is checked against the names it might take.
const hidden = [
  'ad-overlay',
  'ad-wrapper',
  'ad-slot',
  'ad-unit',
  'ad-frame',
  'ad-label',
  'ad-block',
  'ad-content',
  'ad-header',
  'ad-footer',
  'ad-space',
  'ad-panel',
  'ad-bar',
  'ad-row',
  'ad-top',
  'ad-right',
  'ad-item',
  'ad-card',
  'ad-title',
  'ad-icon',
  'ad-button',
  'ad-link',
  'ad-tag',
  'ad-note',
  'ad-layer',
  'ad-cell',
  'ad-grid',
  'ad-group',
  'ad-body',
  'ad-head',
];

it('gives no element a class that ad blockers hide', () => {
  const root = fileURLToPath(new URL('../..', import.meta.url));
  const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter(
    (file) => /\.(css|tsx)$/.test(file) && !file.endsWith('.test.tsx'),
  );
  expect(files.length).toBeGreaterThan(40);
  const used = (text: string, name: string) => new RegExp('(^|[^a-z0-9-])' + name + '($|[^a-z0-9-])').test(text);
  expect(used('.sd .ad-overlay {color:red}', 'ad-overlay')).toBe(true);
  expect(used('.sd .ad-overlays, .road-row {color:red}', 'ad-overlay')).toBe(false);
  const found = files.flatMap((file) => {
    const text = readFileSync(join(root, file), 'utf8');
    return hidden.filter((name) => used(text, name)).map((name) => file + ': ' + name);
  });
  expect(found).toEqual([]);
});

it('keeps the trade exchange and Explorer zoom styles separate across route changes', () => {
  // Both stylesheets can stay loaded after a captain returns from Uncharted.
  // A shared .ex-track once shrank the entire zoom ruler to a 6px stock bar.
  const classes = (file: string) =>
    new Set(readFileSync(new URL(file, import.meta.url), 'utf8').match(/\.ex-[\w-]+/g));
  const exchange = classes('./exchange.css');
  const zoom = classes('../viewer/explorer-zoom.css');
  expect([...zoom].filter((name) => exchange.has(name))).toEqual([]);
});
