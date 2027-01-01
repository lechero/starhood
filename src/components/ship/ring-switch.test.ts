import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToString } from '@solidjs/web';
import { createComponent } from 'solid-js';
import { expect, it } from 'vitest';
import { RingSwitch } from './RingSwitch';

const toggle = (html: string) => html.match(/<button[^>]*uc-ring-toggle[^>]*>/g) ?? [];

it('starts on the outer ring and announces which controls it enlarges', () => {
  const html = renderToString(() => createComponent(RingSwitch, {
    open: true, inner: 'ship controls', outer: 'departments', controls: 'uc-stations uc-keepers',
  }));
  expect(toggle(html)).toHaveLength(1);
  expect(html).toContain('aria-pressed="false"');
  expect(html).toContain('aria-label="Enlarge ship controls"');
  expect(html).toContain('aria-controls="uc-stations uc-keepers"');
  expect(html).not.toContain('inert');
});

it('folds away with the fan it divides', () => {
  const html = renderToString(() => createComponent(RingSwitch, { open: false, inner: 'ship controls', outer: 'departments', controls: 'uc-stations' }));
  expect(html.match(/<div[^>]*uc-rings[^>]*>/)?.[0]).toContain('inert');
});

it('gives the station one sweep to trade its rings in', () => {
  const sheet = readFileSync(join(__dirname, '../uncharted/berth-menu.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  // It is the pace of all that opens, which motion.css sets.
  expect(sheet).toContain('[data-berthed] {--sweep:var(--pace-open)}');
  // Reduced motion may still stop it, but no ring sets a time of its own.
  expect(sheet.match(/--sweep:\s*(?!0s)/g)).toHaveLength(1);
});
