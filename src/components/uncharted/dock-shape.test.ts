import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

// Her dock is drawn in the shape of Admiral's and styled by the deck's own
// sheets: it carries the deck's class names and no copy of their rules. When
// main renames or drops one of them, her page loses its look without a word.
// These tests say the word: the next merge of main fails here, and her frame
// is brought in line with the new dock before anybody sees it broken.

const ship = join(__dirname, '../ship');
const read = (path: string) => readFileSync(path, 'utf8');
const frame = read(join(__dirname, 'Frame.tsx'));
const dock = read(join(ship, 'AdmiralDock.tsx'));
const deckStyles = readdirSync(ship)
  .filter((name) => name.endsWith('.css'))
  .map((name) => read(join(ship, name)))
  .join('\n');
const ownStyles = readdirSync(__dirname)
  .filter((name) => name.endsWith('.css'))
  .map((name) => read(join(__dirname, name)))
  .join('\n');

/** The class names of the deck that a source file's markup carries. */
const borrowed = (source: string) =>
  [...new Set([...source.matchAll(/class="([^"]+)"/g)].flatMap((found) => found[1].split(/\s+/)).filter((name) => /^(am|sb|bs)-/.test(name)))].sort();

it('carries only class names the deck still styles', () => {
  const names = borrowed(frame);
  expect(names).toEqual(
    expect.arrayContaining(['am-tools', 'am-fleet', 'am-shortcuts', 'am-dock', 'am-ship', 'am-gauges', 'am-fan', 'am-bridge', 'sb-hud', 'sb-track', 'bs-tabs']),
  );
  const gone = names.filter((name) => !deckStyles.includes('.' + name));
  expect(gone, 'the deck no longer styles these: bring her frame in line with AdmiralDock').toEqual([]);
});

it('stands in every place where Admiral’s dock stands', () => {
  const places = borrowed(dock);
  expect(places.length).toBeGreaterThan(5);
  const missing = places.filter((name) => !frame.includes(name));
  expect(missing, 'Admiral’s dock has a part hers has not').toEqual([]);
});

it('keeps no copy of the deck’s dock rules', () => {
  expect(ownStyles).not.toMatch(/\.(am-dock|am-ship|am-fan|am-tools|am-fleet|am-shortcuts)\b/);
  expect(frame).not.toMatch(/uc-dock|uc-strip|uc-chip|uc-helm/);
});

it('has four stations and the ship in the fan, as the deck lays five out', () => {
  // The deck places the first four keys of the fan by their order, and the fifth above them.
  const stations = frame.slice(frame.indexOf('const stations'), frame.indexOf('];', frame.indexOf('const stations')));
  expect(stations.match(/^\s+\['/gm)?.length).toBe(4);
  expect(deckStyles).toMatch(/\.am-fan button:nth-child\(4\)/);
  expect(deckStyles).not.toMatch(/\.am-fan button:nth-child\(5\)/);
});
