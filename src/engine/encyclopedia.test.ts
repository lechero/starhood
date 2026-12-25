import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { addressOf, placeOf, type Place } from '../components/encyclopedia/navigation';
import { reverse } from '../data/encyclopedia/page';
import { silhouettes } from '../data/encyclopedia/silhouettes';
import { classes, registry } from '../lib/flight/registry';
import { shipSite } from '../lib/flight/ship-belt';
import { FACTION_IDS } from '../lib/world/factions';
import { SQUADRONS } from '../lib/world/forces';
import { PORT_IDS } from '../lib/world/ports';
import { livingSol } from '../lib/world/system';
import { capitals, craft, fleetRuns, squadrons } from './capital-table';
import { encyclopedia, entryOf, related, showcase } from './encyclopedia';
import { species } from './encyclopedia-exforce';
import { classPage, entryLink, forcePages, frontiersPage, portPage, powerPage } from './encyclopedia-links';
import { find, open, searchEntries } from './encyclopedia-search';
import { exforceFleet } from './exforce-fleet';
import { facilitiesFor, facilityKey } from './facilities';
import { inspectionLabel, inspectionViews } from './fleet-inspection';
import { isArmed } from './fleet-armed';
import { sites } from './outposts/catalog';
import { workboats } from './mining-shift';

const ids = (query: string, ...rest: Parameters<typeof searchEntries> extends [string, ...infer R] ? R : never) =>
  searchEntries(query, ...rest).map((e) => e.id);

describe('the pages', () => {
  it('have an id of their own, a summary and a colour', () => {
    expect(new Set(encyclopedia.map((e) => e.id)).size).toBe(encyclopedia.length);
    for (const e of encyclopedia) {
      expect(e.description.length, e.id).toBeGreaterThan(8);
      expect(e.description, e.id).not.toMatch(/^Nothing has been written/);
      expect(e.color, e.id).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  // A new ship, class, port, power or squadron needs a page. This fails until
  // it has one.
  it('cover everything the game and the books have', () => {
    const wanted = [
      'aurora', 'petrel', 'missile', 'torpedo', 'about/starhood', 'about/frontiers', 'about/exforce',
      ...[...capitals, ...craft].map((c) => c.hull),
      ...Object.values(workboats).map((b) => b.name.toLowerCase()),
      ...livingSol.bodies.map((b) => b.id),
      ...livingSol.bodies.filter(shipSite).flatMap((b) => facilitiesFor(b.id)).map(facilityKey),
      ...sites.map((s) => 'site/' + s.id),
      ...classes.map(classPage),
      ...PORT_IDS.map(portPage),
      ...FACTION_IDS.map(powerPage),
      ...exforceFleet.map((s) => s.id),
      ...species.map((s) => 'species/' + s.id),
    ];
    expect(wanted.filter((id) => !entryOf(id))).toEqual([]);
    expect(species.length).toBe(20);
    expect(exforceFleet.length).toBe(66);
  });

  it('name every ship of every squadron on the page of her force and of her class', () => {
    for (const squadron of SQUADRONS) {
      const force = entryOf(forcePages[squadron.force] ?? powerPage(squadron.faction));
      expect(force, squadron.force).toBeTruthy();
      for (const ship of squadron.ships)
        for (const page of [force!, entryOf(classPage(ship.hull))!])
          expect(page.named.some((n) => n.list.some((x) => x.name === ship.name)), ship.name + ' on ' + page.id).toBe(true);
    }
    for (const ship of [...squadrons, ...fleetRuns])
      expect(entryOf(ship.hull)!.named[0].list.map((n) => n.name)).toContain(ship.name);
  });

  it('lead only to pages that exist, and each link is shown at both ends', () => {
    for (const e of encyclopedia) {
      for (const link of e.links) {
        const there = entryOf(link.to);
        expect(there, `${e.id} to ${link.to}`).toBeTruthy();
        const back = related(there!).find((group) => group.as === reverse[link.as]);
        expect(back?.ties.some((tie) => tie.entry === e), `${link.to} back to ${e.id}`).toBe(true);
      }
      for (const { list } of e.named) for (const n of list) if (n.id) expect(entryOf(n.id), n.id).toBeTruthy();
    }
    expect(showcase.filter((id) => !entryOf(id))).toEqual([]);
  });

  it('say how sure each fact from a book is, and where it is from', () => {
    for (const e of encyclopedia) {
      if (e.universe === 'starhood') continue;
      for (const fact of e.facts) expect(fact.tier, `${e.id}: ${fact.label}`).toBeTruthy();
      if (e.facts.some((f) => f.tier !== 'ours' && f.tier !== 'measured')) expect(e.sources.length, e.id).toBeGreaterThan(0);
      for (const source of e.sources) expect(source.url, e.id).toMatch(/^https:\/\//);
    }
  });

  it('have an outline for every ship and every species with a body', () => {
    const drawn = encyclopedia.filter((e) => ['Ships', 'Small craft', 'Ordnance'].includes(e.category));
    expect(drawn.filter((e) => !silhouettes[e.id]).map((e) => e.id)).toEqual([]);
    expect(species.filter((s) => s.height && !silhouettes['species/' + s.id]).map((s) => s.id)).toEqual([]);
  });

  it('offer the correct inspector controls on every fleet and fighter model', () => {
    for (const ship of [...capitals, ...craft]) {
      expect(entryOf(ship.hull)?.source).toEqual({ capital: ship });
      const views = inspectionViews(ship);
      expect(views.includes('Weapons')).toBe(isArmed(ship.hull));
      expect(views.includes('Section')).toBe(ship.hull === 'karuzara');
      for (const key of views) expect(inspectionLabel(ship, key)).toBeTruthy();
    }
  });

  it('say so where a length is inferred', () => {
    expect(entryOf('ev-01')).toMatchObject({ name: 'Aurora EV-01', size: '490 m', sizeLabel: 'Inferred length' });
    expect(entryOf('battleship')!.sizeLabel).toBe('Inferred length');
    expect(entryOf('defender')!.sizeLabel).toBe('Length');
  });
});

describe('links from the game', () => {
  it('lead to pages', () => {
    for (const page of Object.values(forcePages)) expect(entryOf(page), page).toBeTruthy();
    for (const { faction } of [...capitals, ...craft]) {
      const page = frontiersPage(faction);
      if (faction !== 'Independent') expect(page && entryOf(page), faction).toBeTruthy();
    }
  });

  it('keep their old addresses', () => {
    expect(entryLink('avendahl')).toBe('/encyclopedia?object=avendahl');
    expect(placeOf('?object=avendahl').object).toBe('avendahl');
    expect(entryLink('class-carrier', 'EAS Concord')).toBe('/encyclopedia?object=class-carrier&at=EAS%20Concord');
  });

  it('name every ship class, which is also found by its code and its operator', () => {
    expect(classPage('Bulk freighter')).toBe('class-bulk-freighter');
    for (const hull of classes) {
      const entry = entryOf(classPage(hull));
      expect(entry, hull).toMatchObject({ name: hull, category: 'Ships', source: { sol: hull } });
      expect(searchEntries(registry[hull].code + ' ' + registry[hull].operator, 'Ships')).toContain(entry);
    }
    // The Takaran cruiser keeps her own page beside the Earth Navy class.
    expect(entryOf('cruiser')?.name).toBe('Takaran cruiser');
  });

  it('hold the search, the filters and the page', () => {
    const place = {
      object: 'org/halden', at: 'Rake', q: 'big ship & co', kind: 'Ships', universe: 'exforce', origin: 'Jeraptha', order: 'size',
    } as const;
    expect(placeOf(addressOf(place).slice('/encyclopedia'.length))).toEqual(place);
    // Nonsense in an address is left out.
    expect(placeOf('?kind=Pies&universe=toString&order=up')).toEqual({ q: '', order: 'kind' } satisfies Place);
  });
});

describe('search', () => {
  it.each([
    ['aurora', 'aurora'],
    ['   BATTLESHIP   capital ', 'avendahl'],
    ['talon', 'vigil'],
    ['earth Meridian 07', 'station/earth/6'],
    ['halden', 'org/halden'],
    ['Haldne', 'org/halden'],
    ['beetles', 'species/jeraptha'],
    ['jeraptah', 'species/jeraptha'],
    ['skippy', 'species/elder-ai'],
    ['beer can', 'species/elder-ai'],
    ['flying dutchman', 'dutchman-1'],
    ['valkyrie', 'valkyrie'],
    ['squids', 'species/wurgalan'],
    ['mars navy', 'org/mars-navy'],
    ['highport', 'port/highport'],
    ['EAS Concord', 'class-carrier'],
    ['big mac', 'ruhar-assault-carrier'],
    ['raiders', 'org/raiders'],
    ['black tree', 'org/clan-black-trees'],
    ['ton emora', 'ton-emora'],
    ['who serves whom', 'chart/patrons'],
    ['ceres', 'ceres'],
  ])('finds %s', (query, id) => {
    expect(ids(query)[0]).toBe(id);
  });

  it('keeps to the filters and finds nothing in nonsense', () => {
    expect(ids('   CAPITAL   takaran ', 'Ships')).toEqual(['avendahl']);
    expect(ids('earth', 'Ordnance')).toEqual([]);
    expect(ids('qqqq zzzz')).toEqual([]);
    expect(find('', { universe: 'exforce', category: 'Species' }).length).toBe(species.length);
    for (const { entry } of find('frigate', { origin: 'Kristang' })) expect(entry.origin).toBe('Kristang');
  });

  it('gives nothing away from a book the reader has not reached', () => {
    const later = encyclopedia.filter((e) => e.book && e.book > 1);
    expect(later.length).toBeGreaterThan(10);
    for (const e of later) expect(find(e.name, {}, 1).some((f) => f.entry === e), e.id).toBe(false);
  });
});

it('names no covered subject on an open page', () => {
  const covered = encyclopedia.filter((e) => e.book && e.book > 1);
  const leaks: string[] = [];
  for (const e of encyclopedia) {
    const at = (...books: (number | undefined)[]) => Math.max(1, e.book ?? 1, ...books.map((b) => b ?? 1));
    const said: [book: number, text: string][] = [
      [at(), e.description],
      ...e.facts.map((f): [number, string] => [at(f.book), `${f.label} ${f.value}`]),
      ...e.sections.map((s): [number, string] => [at(s.book), [s.title, ...s.text].join(' ')]),
      ...e.links.map((l): [number, string] => [at(l.book, entryOf(l.to)?.book), l.note ?? '']),
      ...e.named.flatMap((group) =>
        group.list.map((n): [number, string] => [at(group.book, n.book), [n.name, n.note, ...(n.also ?? [])].join(' ')]),
      ),
    ];
    for (const c of covered) {
      if (c === e || c.universe !== e.universe) continue;
      const name = new RegExp(`\\b${c.name.replace(/[^\w ]/g, '.')}\\b`);
      for (const [book, text] of said)
        if (!open(c, book) && name.test(text)) leaks.push(`${e.id} names ${c.name}, which is in book ${c.book}`);
    }
  }
  // "Mavericks" is the title of a run of novels as well as the name of a unit.
  expect(leaks.filter((l) => !l.includes('names Mavericks'))).toEqual([]);
});

// The words must be there at once, so nothing the page loads first may draw in
// 3D. This walks the imports as the bundler does.
it('loads its list and its words without any 3D code', () => {
  const root = resolve('src');
  const file = (path: string) =>
    ['', '.ts', '.tsx', '/index.ts', '/index.tsx'].map((end) => path + end).find((p) => /\.tsx?$/.test(p) && existsSync(p));
  const from = new Map<string, string>([[resolve('src/routes/encyclopedia.tsx'), '']]);
  const heavy: string[] = [];
  for (const [path] of from) {
    const code = readFileSync(path, 'utf8').replace(/(import|export) type[^;]*;/g, '');
    for (const [all, a, b] of code.matchAll(/(?:import|export)\s[^;'"]*?from\s*['"]([^'"]+)['"]|import\s*['"]([^'"]+)['"]/g)) {
      const name = a ?? b;
      if (/^import\s*\{\s*(type [^,}]+,?\s*)+\}/.test(all)) continue;
      if (/^three(\/|$)/.test(name)) heavy.push(path);
      const next = /^[.~]/.test(name) && file(name[0] === '~' ? root + name.slice(1) : resolve(dirname(path), name));
      if (next && !from.has(next)) from.set(next, path);
    }
  }
  // The outlines weigh as much as all the words, and come after them.
  expect([...from.keys()].filter((path) => path.endsWith('silhouettes.ts'))).toEqual([]);
  expect(from.size).toBeGreaterThan(40);
  expect(heavy).toEqual([]);
});
