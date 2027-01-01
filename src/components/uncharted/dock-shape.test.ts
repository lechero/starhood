import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

// Her dock is drawn in the shape of Admiral's and styled by the deck's own
// sheets: it carries the deck's class names and no copy of their rules. The
// ship's key and the fan of stations are the deck's own parts, so those two
// change with Admiral's. The rest she draws herself: when main renames or
// drops one of those names, her page loses its look without a word. These
// tests say the word: the next merge of main fails here, and her frame is
// brought in line with the new dock before anybody sees it broken.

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
    expect.arrayContaining(['am-tools', 'am-fleet', 'am-shortcuts', 'am-dock', 'sb-hud', 'sb-track']),
  );
  const gone = names.filter((name) => !deckStyles.includes('.' + name));
  expect(gone, 'the deck no longer styles these: bring her frame in line with AdmiralDock').toEqual([]);
});

it('stands in every place where Admiral’s dock stands', () => {
  // The key and the fan are taken whole. Every other place she draws under the deck's name for it.
  const shared = ['ShipKey', 'StationFan'].map((part) => dock.slice(dock.indexOf('export function ' + part), dock.indexOf('\n}\n', dock.indexOf('export function ' + part))));
  for (const part of shared) expect(part.length).toBeGreaterThan(200);
  expect(borrowed(shared.join('\n'))).toEqual(expect.arrayContaining(['am-ship', 'am-gauges', 'am-fan']));
  expect(frame).toMatch(/<ShipKey\b/);
  expect(frame).toMatch(/<StationFan\b/);
  const places = borrowed(dock).filter((name) => !borrowed(shared.join('\n')).includes(name));
  expect(places.length).toBeGreaterThan(3);
  const missing = places.filter((name) => !frame.includes(name));
  expect(missing, 'Admiral’s dock has a part hers has not').toEqual([]);
});

it('keeps no copy of the deck’s dock rules', () => {
  expect(ownStyles).not.toMatch(/\.(am-dock|am-ship|am-fan|am-tools|am-fleet|am-shortcuts)\b/);
  expect(frame).not.toMatch(/uc-dock|uc-strip|uc-chip|uc-helm/);
});

it('keeps the flight camera fixed under the menus and port counters', () => {
  expect(read(join(__dirname, 'UnchartedDeck.tsx'))).toContain('panelLayout="overlay"');
  expect(ownStyles).not.toMatch(/--(?:chart-(?:left|bottom|inset)|frame-clearance)\s*:/);

  // The shared deck can reserve camera space only for panels that dock.
  const offsets = deckStyles.matchAll(/([^{}]+)\{[^{}]*--chart-(?:left|bottom)\s*:/g);
  for (const [, selector] of offsets) expect(selector).toContain('[data-hud=docked]');
});

it('moves the divider and both rings of a berth on one clock', () => {
  // Translate and scale run off the main thread. A width or a height would lag
  // behind them whenever the chart is busy, and the divider would cross an icon.
  const sheet = read(join(__dirname, 'berth-menu.css'));
  const rule = (head: string) => sheet.slice(sheet.indexOf('\n' + head), sheet.indexOf('\n}', sheet.indexOf('\n' + head)));
  const divider = rule('[data-berthed] .uc-ring-toggle {');
  expect(divider).toMatch(/transition:scale var\(--sweep\)/);
  expect(divider).not.toMatch(/transition:[^;]*\b(width|height)\b/);
  expect(rule('#uc-keepers[data-open] button {')).toMatch(/transition:translate var\(--sweep\),scale var\(--sweep\)/);
  expect(rule('.sd[data-hud] [data-berthed] #uc-stations {')).toMatch(/translate var\(--sweep\),scale var\(--sweep\)/);
});

it('lays the higher pod of a station on top, so no picture covers a name', () => {
  // The names hang under the pods. In the order of the page the right side would lie the wrong way round.
  const sheet = read(join(__dirname, 'berth-menu.css'));
  expect(sheet).toMatch(/\n#uc-keepers button \{[^}]*z-index:min\(var\(--seat\),var\(--seats\) - 1 - var\(--seat\)\)/);
  // Nor does the pod under the pointer come up over it.
  expect(sheet.match(/#uc-keepers[^{}]*:hover[^{}]*\{[^}]*\}/g)?.join('')).not.toMatch(/z-index/);
});

it('opens View over the flight view, without the layout of Admiral’s zoom tray', () => {
  // Under a name of its own, none of the deck's rules for that tray can move the rail or lay out its presets.
  expect(read(join(ship, 'ShipDeck.tsx'))).toMatch(/data-tray=\{[^}]*props\.frame && tray\(\) === 'zoom' \? 'view' : tray\(\)/);
  expect(ownStyles).not.toMatch(/(?<!:not\()\[data-tray=zoom\]/);

  // Everything else about the view is in the settings. The deck's own zoom sheet has no second copy of it.
  expect(ownStyles).not.toContain('[data-sheet=view]');

  // The strip that narrow phones keep beside the ship goes only for a docked sheet.
  const strips = [...deckStyles.matchAll(/([^{}]+)\{\s*right:52px;?\s*\}/g)].map((found) => found[1]);
  expect(strips).toHaveLength(1);
  expect(strips[0]).toContain('[data-hud=docked][data-sheet]');
});

it('has the ship’s own six desks in the fan, from the helm to the crew', () => {
  // The deck places each key of the fan along one arc by its number, so any count of them fits.
  const keys = (source: string, list: string) => {
    const from = source.indexOf('const ' + list);
    return [...source.slice(from, source.indexOf('];', from)).matchAll(/^\s+\{ key: '([^']+)'/gm)].map((found) => found[1]);
  };
  expect(keys(read(join(__dirname, 'CrewPods.tsx')), 'seats')).toEqual(['helm', 'navigation', 'tactical', 'engineer', 'operations', 'crew']);
  expect(frame).toMatch(/<StationFan[^>]*stations=\{seats\}/);
  expect(keys(dock, 'stations')).toHaveLength(5);
  expect(keys(dock, 'stations')[2]).toBe('Bridge');
  expect(deckStyles).toMatch(/\.am-fan button \{[^}]*--turn:calc\(\(var\(--i\)/);
  expect(deckStyles).not.toMatch(/\.am-fan button:nth-child/);
});

it('keeps three keys at the top right, and everything of Status on the two rings below', () => {
  const bar = frame.slice(frame.indexOf('<nav class="am-tools uc-bar"'), frame.indexOf('</nav>', frame.indexOf('<nav class="am-tools uc-bar"')));
  // The third, for the full view, is the deck's own.
  expect([...bar.matchAll(/data-tool="(\w+)"/g)].map((found) => found[1])).toEqual(['view', 'settings']);
  // Ashore it is the same bar: only a shuttle's watch and a ship alongside put it away.
  const shown = frame.lastIndexOf('<Show when=', frame.indexOf(bar));
  expect(frame.slice(shown, frame.indexOf('\n', shown))).not.toMatch(/ashore/);
  expect(frame).not.toMatch(/data-tool="port"|'Status'/);
  expect(frame).toMatch(/<NearBoard\b/);
  expect(frame).toMatch(/<OrbitPods\b/);
});
