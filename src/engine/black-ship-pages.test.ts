import { expect, it, vi } from 'vitest';
import { battles } from '../data/black-ship/battles';
import { houses } from '../data/black-ship/houses';
import { sides } from '../data/black-ship/org';
import { places } from '../data/black-ship/places';
import { shipTexts } from '../data/black-ship/ships';
import { peoples } from '../data/black-ship/species';
import { technology } from '../data/black-ship/technology';
import { battlePage, peoplePage, placePage, sidePage, techPage } from '../data/black-ship/text';
import { aboutPage, covered, settingOf } from '../lib/encyclopedia/universes';
import { classes } from '../lib/flight/registry';
import { blackShipHulls, blackShipSize, isBlackShip } from './black-ship-fleet';
import { builtHulls } from './black-ship/hulls';
import { capitals, craft } from './capital-table';
import { canHide } from './library';
import { libraryHull } from './library-hulls';
import { encyclopedia, entryOf, related } from './encyclopedia';
import { find } from './encyclopedia-search';

const pages = encyclopedia.filter((entry) => entry.universe === 'black-ship');
/** Everything on a page that nobody has to ask for. */
const openText = (entry: (typeof pages)[number]) =>
  [
    entry.name,
    entry.type,
    entry.description,
    entry.aliases,
    ...entry.facts.flatMap((f) => (f.book ? [f.label] : [f.label, f.value])),
    ...entry.sections.flatMap((s) => (s.book ? [s.title] : [s.title, ...s.text])),
  ].join(' ');

it('has a page for every people, side, idea, battle, place and built ship', () => {
  const expected = [
    ...peoples.map((p) => peoplePage(p.id)),
    ...sides.map((s) => sidePage(s.id)),
    ...technology.map((t) => techPage(t.id)),
    ...battles.map((b) => battlePage(b.id)),
    ...places.map((p) => placePage(p.id)),
    ...builtHulls,
  ];
  for (const id of expected) expect(entryOf(id), id).toBeDefined();
  expect([peoples, sides, technology, battles, places].map((list) => list.length)).toEqual([3, 10, 7, 5, 4]);
  expect(blackShipHulls.filter((hull) => !shipTexts[hull])).toEqual([]);
});

it('keeps her ships out of the game', () => {
  const live = new Set<string>([...[...capitals, ...craft].map((ship) => ship.hull), ...classes]);
  expect(blackShipHulls.filter((hull) => live.has(hull))).toEqual([]);
});

it('gives each ship one side, and leads somewhere from every link', () => {
  for (const hull of builtHulls) {
    const side = related(entryOf(hull)!).filter((group) => group.as === 'operated by');
    expect(side.flatMap((group) => group.ties).length, hull).toBe(1);
  }
  for (const entry of pages)
    for (const { to } of entry.links) expect(entryOf(to), `${entry.id} to ${to}`).toBeDefined();
  for (const { page } of houses) if (page) expect(entryOf(page), page).toBeDefined();
});

it('credits the author and says how sure each fact is', () => {
  const { credit } = settingOf('black-ship');
  expect(credit?.author).toBe('u/EkhidnaWritez');
  expect(entryOf(aboutPage('black-ship'))).toBeDefined();
  for (const entry of pages)
    for (const fact of entry.facts) {
      const here = `${entry.id}: ${fact.label}`;
      if (fact.tier === 'stated' && !entry.id.startsWith('tbs-'))
        expect(fact.at, here).toBeTruthy();
      expect(String(fact.value), here).not.toMatch(/^unknown$/i);
    }
});

it('keeps later books and the turns of this one covered', () => {
  const shadow = entryOf('tbs-shadow')!;
  expect(covered(shadow.book, shadow.universe, {})).toBe(true);
  const regent = (book: number) => find('regent class', { universe: 'black-ship' }, { 'black-ship': book }).length > 0;
  expect([0, 1, 2, 3].map(regent)).toEqual([false, false, false, true]);
  // Each ship opens with the book that shows her, and the wiki's own ones with the last.
  const last = settingOf('black-ship').books!.at(-1)![0];
  expect(['shadow', 'mauler', 'regent', 'revenant'].map((name) => entryOf('tbs-' + name)!.book)).toEqual([2, 3, 3, last]); // prettier-ignore
  const secret = blackShipHulls.filter((hull) => blackShipSize(hull).spoiler);
  expect(secret.length).toBeGreaterThan(4);
  for (const entry of pages) {
    if (covered(entry.book, entry.universe, {})) continue;
    const open = openText(entry);
    expect(open, entry.id).not.toMatch(
      /\bRevenant\b|\bMauler\b(?! (Mark )?IV)|Regent class|Raptor Mark II\b|Ur Diviner/,
    );
    expect(open, entry.id).not.toMatch(/Anderson|traitor is/i);
  }
});

// What the captions of the video make of the names. Good for a search, and wrong on a page.
it('spells names as the author does', () => {
  const heard =
    /\b(Kon|Drazen|Drazan|Aster|Windfield|Kalin|Gimore|Finegan|Finnigan|Gintrax|Draymore|Kaston|Ishall|Icanti)\b/;
  for (const entry of pages)
    for (const { title, text } of entry.sections) expect([title, ...text].join(' '), entry.id).not.toMatch(heard);
});

it('names only what is on the map, and shows somebody in every step', () => {
  for (const { id, units, steps } of battles) {
    const known = new Set(units.map((unit) => unit.id));
    for (const [i, step] of steps.entries()) {
      const here = `${id}, step ${i + 1}`;
      const named = [
        ...Object.keys(step.at),
        ...(step.lost ?? []),
        ...(step.shots ?? []).flatMap((s) => s.slice(0, 2)),
      ];
      expect(
        named.filter((name) => !known.has(name)),
        here,
      ).toEqual([]);
      for (const [x, y] of Object.values(step.at)) expect(x > 0 && x < 1000 && y > 0 && y < 560, here).toBe(true);
      expect(Object.keys(step.at).length, here).toBeGreaterThan(1);
      for (const [from, to] of step.shots ?? []) expect(step.at[from] && step.at[to], here).toBeTruthy();
    }
  }
});

it('lets the ships with a stealth skin go dark, and shows two of them hurt', () => {
  const hiding = builtHulls.filter(canHide);
  expect(hiding).toEqual(expect.arrayContaining(['tbs-noir-navio', 'tbs-beak', 'tbs-corvus', 'tbs-impaler']));
  expect(hiding).not.toContain('tbs-navy-frigate');
  for (const hull of ['tbs-beak', 'tbs-impaler'])
    expect(libraryHull(hull)?.hurt?.wounds.length, hull).toBeGreaterThan(3);
});

it('shows a visitor nothing while the author has not said yes', async () => {
  vi.stubEnv('DEV', false);
  vi.resetModules();
  const visitor = await import('./encyclopedia'),
    bench = await import('./part-pages'),
    waits = !!settingOf('black-ship').waiting;
  const seen = visitor.encyclopedia.filter((entry) => entry.universe === 'black-ship');
  const ships = bench.refittable.filter((ship) => isBlackShip(ship.id));
  expect(seen.length > 0).toBe(!waits);
  expect(ships.length > 0).toBe(!waits);
  // A heading without a single page under it would give her away as well.
  for (const entry of visitor.encyclopedia)
    for (const { as, ties } of visitor.related(entry)) expect(ties.length, `${entry.id}: ${as}`).toBeTruthy();
  // Nor may a kind that has none but her pages, or an open page that leads to her.
  expect(visitor.listed.includes('Battles')).toBe(!waits);
  const ids = new Set(visitor.encyclopedia.map((entry) => entry.id));
  for (const entry of visitor.encyclopedia)
    for (const { to } of entry.links) expect(ids.has(to), `${entry.id} to ${to}`).toBe(true);
  vi.unstubAllEnvs();
  vi.resetModules();
});
