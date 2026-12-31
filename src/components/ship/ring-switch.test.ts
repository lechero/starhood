import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToString } from '@solidjs/web';
import { createComponent } from 'solid-js';
import { expect, it } from 'vitest';
import { admiralZoom } from '~/engine/admiral-zoom';
import { chartZoom } from '~/engine/ship-zoom';
import { AU_KM } from '~/lib/astro/constants';
import { AdmiralRuler } from './AdmiralRuler';
import { RingSwitch } from './RingSwitch';

const earth = { stations: 27121, system: 505000, limit: 12 * AU_KM };
const scale = admiralZoom(earth, 42000, 0, 0, 1, 0).read('navigation', chartZoom(earth, 42000), true);
const nothing = () => {};

/** The ruler as the shared deck draws it, or with the View key of /uncharted. */
const ruler = (view?: 'open' | 'closed') => renderToString(() => createComponent(AdmiralRuler, {
  scale, units: 'auto', changeUnits: nothing, vertical: true, canRoute: false, route: false,
  frame: nothing, fit: nothing, seek: nothing, step: nothing,
  camera: view && { open: view === 'open', perspective: 'top', orient: nothing, more: nothing },
}));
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

it('puts one switch before the controls of View and folds it away with them', () => {
  const open = ruler('open');
  expect(toggle(open)).toHaveLength(1);
  // A keyboard reaches the switch first, and both rings it names are there.
  expect(open.indexOf('uc-ring-toggle')).toBeLessThan(open.indexOf('Top down'));
  for (const id of ['ad-camera', 'ad-presets']) expect(open).toMatch(new RegExp(`id="?${id}\\b`));
  expect(open).not.toContain('inert');
  expect(ruler('closed').match(/<div[^>]*uc-rings[^>]*>/)?.[0]).toContain('inert');
});

it('leaves the ruler of every other deck as it was', () => {
  const html = ruler();
  expect(html).toContain('Distance units');
  // The deck stretches any span in its ruler, so a wrapped name would widen its key.
  for (const mark of ['uc-ring', 'ring-name', 'ad-camera', 'id="ad-presets"']) expect(html).not.toContain(mark);
});

it('gives the station and View one sweep to trade their rings in', () => {
  const sheets = ['berth-menu.css', 'chart-view.css']
    .map(name => readFileSync(join(__dirname, '../uncharted', name), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')).join('\n');
  expect(sheets).toMatch(/\[data-berthed\],\.ad-options \{--sweep:\.\d+s [^;}]+\}/);
  // Reduced motion may still stop it, but neither fan sets a time of its own.
  expect(sheets.match(/--sweep:\s*(?!0s)/g)).toHaveLength(1);
});
