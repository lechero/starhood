import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { addressOf, placeOf, type Place } from '../components/encyclopedia/navigation';
import { factText, reverse, tierIn } from '../data/encyclopedia/page';
import { silhouettes } from '../data/encyclopedia/silhouettes';
import { factions } from '../data/new-species/org';
import { species as storyPeoples } from '../data/new-species/species';
import { aboutPage, covered, everything, finished, parseReading, settingOf, universeIds } from '../lib/encyclopedia/universes';
import { components } from '../lib/fitting/components';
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
import { find, searchEntries } from './encyclopedia-search';
import { exforceFleet } from './exforce-fleet';
import { facilitiesFor, facilityKey } from './facilities';
import { inspectionLabel, inspectionViews } from './fleet-inspection';
import { isArmed } from './fleet-armed';
import { sites } from './outposts/catalog';
import { workboats } from './mining-shift';
import { builtHulls } from './new-species/hulls';
import { newSpeciesCraft, newSpeciesHulls } from './new-species-fleet';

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
      'aurora', 'petrel', 'missile', 'torpedo',
      ...universeIds.map(aboutPage),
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
      ...newSpeciesHulls,
      ...storyPeoples.map((s) => 'species/tns-' + s.id),
      ...factions.map((f) => 'org/tns-' + f.id),
      ...components.map((part) => 'part/' + part.id),
    ];
    expect(wanted.filter((id) => !entryOf(id))).toEqual([]);
    expect(species.length).toBe(20);
    expect(exforceFleet.length).toBe(66);
    expect([storyPeoples.length, factions.length]).toEqual([14, 5]);
    expect([...builtHulls].sort()).toEqual([...newSpeciesHulls].sort());
  });

  it('keep the ships of the books out of the game', () => {
    // Everything that flies, trades or fights on a live screen comes from these lists.
    const live = new Set<string>([...[...capitals, ...craft].map((ship) => ship.hull), ...classes]);
    expect([...newSpeciesHulls, ...exforceFleet.map((s) => s.id)].filter((id) => live.has(id))).toEqual([]);
  });

  it('link every part with the ships that carry it, and every ship with her power and people', () => {
    const ties = (id: string, as: string) =>
      related(entryOf(id)!)
        .find((group) => group.as === as)
        ?.ties.map((tie) => tie.entry.id) ?? [];
    expect(encyclopedia.filter((e) => e.category === 'Parts').length).toBe(components.length);
    expect(ties('part/chain-gun', 'standard on')).toContain('tns-thanatos');
    expect(ties('tns-thanatos', 'fitted with')).toContain('part/chain-gun');
    for (const hull of newSpeciesHulls) {
      expect(ties(hull, 'operated by').length, hull).toBeGreaterThan(0);
      if (!ties(hull, 'operated by').includes('org/tns-omni-union') && !['tns-disruptor-buoy', 'tns-mac-platform'].includes(hull))
        expect(ties(hull, 'crewed by').length, hull).toBeGreaterThan(0);
    }
    for (const id of newSpeciesCraft) expect(entryOf(id)!.category).toBe('Small craft');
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
      expect(settingOf(e.universe).credit?.author, e.id).toBeTruthy();
      for (const fact of e.facts) {
        expect(String(fact.value), `${e.id}: ${fact.label}`).not.toMatch(/^unknown$/i);
        // The story of The New Species is heard, so a fact names the chapter and the time.
        if (fact.tier === 'stated' && e.category !== 'Ships') expect(fact.at, `${e.id}: ${fact.label}`).toBeTruthy();
      }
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

  it('say what the size under a name is, and how sure we are of it', () => {
    expect(entryOf('ev-01')).toMatchObject({ name: 'Aurora EV-01', size: '490 m', sizeLabel: 'Length', sizeTier: 'worked' });
    const sureness = (id: string) => entryOf(id)!.sizeTier;
    expect(['aurora', 'defender', 'battleship', 'jung', 'dutchman-1'].map(sureness)).toEqual(
      ['official', 'measured', 'worked', 'ours', 'ours'],
    );
    expect(sureness('tns-valor')).toBe('worked');
    expect(entryOf('tns-prime')!.sizeLabel).toBe('Diameter');
    // It is a fact of the page too, in the same words.
    for (const e of encyclopedia)
      if (e.size)
        expect(e.facts.map((f) => [f.label, factText(f), f.tier]), e.id).toContainEqual([e.sizeLabel, e.size, e.sizeTier]);
  });

  // A reader who goes from one series to another finds the same thing under the same words.
  it('use the same words in every universe', () => {
    const labels = new Set(encyclopedia.flatMap((e) => e.facts.map((f) => f.label)));
    for (const other of ['Guns', 'Guns on our model', 'Guns in the books', 'Average height', 'Sister ships', 'Known ships'])
      expect(labels.has(other), other).toBe(false);
    for (const e of encyclopedia) expect(e.type, e.id).toMatch(/^[^a-z]/);
    const titles = new Set(encyclopedia.flatMap((e) => [...e.sections, ...e.named].map((s) => s.title)));
    for (const other of ['How she is built', 'How it is built', 'Our design', 'Sisters', 'Ships by name'])
      expect(titles.has(other), other).toBe(false);
    for (const e of encyclopedia)
      for (const f of e.facts) if (f.label === 'Weapons on our model') expect(f.tier, e.id).toBe('ours');
  });

  it('use American spelling, and find a page under the British one', () => {
    const british = /\b(defence|armour|colour|favour|honour|rumour|labour|harbour|neighbour|centre|grey|organis|civilis|recognis|(kilo)?metres?\b)/i;
    for (const e of encyclopedia)
      for (const text of [e.type, e.description, ...e.facts.flatMap((f) => [f.label, factText(f)]), ...e.sections.flatMap((s) => [s.title, ...s.text])])
        expect(text, e.id).not.toMatch(british);
    const first = (query: string) => searchEntries(query).slice(0, 5).map((e) => e.id);
    expect(first('shackleton harbour')).toContain('port/shackleton');
    expect(first('point defence')).toEqual(first('point defense'));
    expect(first('point defence')).not.toEqual([]);
    expect(placeOf('?kind=Organisations').kind).toBe('Organizations');
  });

  it('introduce every universe under the same headings', () => {
    const headings = ['What it is about', 'Where to begin', 'Whose it is', 'What is ours', 'How sure we are', 'Reading without spoilers'];
    for (const universe of universeIds) {
      const page = entryOf(aboutPage(universe))!;
      const { credit, books } = settingOf(universe);
      const skipped = [...(credit ? [] : ['Whose it is', 'How sure we are']), ...(books ? [] : ['Reading without spoilers'])];
      expect(page.sections.map((s) => s.title), universe).toEqual(headings.filter((h) => !skipped.includes(h)));
      // A new reader may open every page that it sends them to.
      const first = related(page).find((group) => group.as === 'start with')!.ties.map((tie) => tie.entry);
      expect(first.length, universe).toBeGreaterThan(4);
      expect(first.filter((e) => e.universe !== universe || covered(e.book, universe, {})), universe).toEqual([]);
      if (!credit) continue;
      expect(page.sections.find((s) => s.title === 'Whose it is')!.text.join(' '), universe).toContain(credit.author);
      expect(page.sources.length, universe).toBeGreaterThan(1);
      const sure = page.sections.find((s) => s.title === 'How sure we are')!.text[0];
      for (const e of encyclopedia.filter((e) => e.universe === universe))
        for (const { tier } of [...e.facts, ...e.sections, ...e.named, ...e.sources])
          if (tier) expect(sure, e.id).toContain(tierIn(universe, tier).mark + ':');
    }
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
    for (const id of ['guide/tns-start', 'guide/tns-credits', 'guide/tbs-start', 'guide/tbs-credits'])
      expect(entryOf(placeOf('?object=' + id).object!)?.type, id).toBe('Book universe');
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
    ['   BATTLESHIP   takaran capital ', 'avendahl'],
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
    ['lalana', 'tns-lowelana'],
    ['omni union', 'org/tns-omni-union'],
    ['chain gun', 'part/chain-gun'],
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

  it('finds the other names of the peoples and ships of The New Species', () => {
    expect(ids('aurora')).toContain('tns-hss-aurora');
    expect(ids('uleena')).toContain('species/tns-urakari');
    expect(ids('gaunt')).toContain('species/tns-gont');
    expect(ids('omni', 'Organizations')).toContain('org/tns-omni-union');
    expect(find('carrier', { universe: 'new-species' }).map((f) => f.entry.id)).toEqual(
      expect.arrayContaining(['tns-thanatos', 'tns-leviathan', 'tns-omni-carrier', 'tns-hss-aurora']),
    );
  });

  it('gives nothing away from a book the reader has not reached', () => {
    const later = encyclopedia.filter((e) => covered(e.book, e.universe, {}));
    expect(later.length).toBeGreaterThan(10);
    expect(new Set(later.map((e) => e.universe))).toEqual(new Set(['exforce', 'new-species', 'black-ship']));
    for (const e of later) {
      expect(find(e.name, {}, {}).some((f) => f.entry === e), e.id).toBe(false);
      expect(find(e.name, {}, { [e.universe]: e.book }).some((f) => f.entry === e), e.id).toBe(true);
    }
  });

  it('keeps the reading of each series apart', () => {
    const prime = entryOf('tns-prime')!;
    expect(covered(prime.book, prime.universe, { exforce: everything })).toBe(true);
    expect(covered(prime.book, prime.universe, { 'new-species': 1 })).toBe(false);
    expect([finished('exforce', {}), finished('new-species', {})]).toEqual([1, 0]);
    expect(parseReading('{"exforce":8.5,"new-species":99}')).toEqual({ exforce: 8.5, 'new-species': 99 });
    // Nonsense, a book that is not there and a universe with no books are left out.
    for (const text of [null, '', 'null', '7', '{"exforce":2.25,"new-species":"1","starhood":1,"x":1}'])
      expect(parseReading(text), String(text)).toEqual({});
  });
});

it('names no covered subject on an open page', () => {
  const hidden = encyclopedia.filter((e) => covered(e.book, e.universe, {}));
  const leaks: string[] = [];
  for (const e of encyclopedia) {
    const start = finished(e.universe, {});
    const at = (...books: (number | undefined)[]) => Math.max(start, e.book ?? 0, ...books.map((b) => b ?? 0));
    const said: [book: number, text: string][] = [
      [at(), e.description],
      ...e.facts.map((f): [number, string] => [at(f.book), `${f.label} ${f.value}`]),
      ...e.sections.map((s): [number, string] => [at(s.book), [s.title, ...s.text].join(' ')]),
      ...e.links.map((l): [number, string] => [at(l.book, entryOf(l.to)?.book), l.note ?? '']),
      ...e.named.flatMap((group) =>
        group.list.map((n): [number, string] => [at(group.book, n.book), [n.name, n.note, ...(n.also ?? [])].join(' ')]),
      ),
    ];
    for (const c of hidden) {
      if (c === e || c.universe !== e.universe) continue;
      const name = new RegExp(`\\b${c.name.replace(/[^\w ]/g, '.')}\\b`);
      for (const [book, text] of said)
        if (c.book! > book && name.test(text)) leaks.push(`${e.id} names ${c.name}, which is in book ${c.book}`);
    }
  }
  // "Mavericks" is the title of a run of novels as well as the name of a unit.
  expect(leaks.filter((l) => !l.includes('names Mavericks'))).toEqual([]);
  // The ending of The New Species has other names than the title of its page.
  for (const e of encyclopedia) {
    if (e.universe !== 'new-species' || covered(e.book, e.universe, {})) continue;
    const said = [
      e.name, e.type, e.description, e.aliases,
      ...e.facts.flatMap((f) => [f.label, f.book ? '' : f.value]),
      ...e.sections.flatMap((s) => [s.title, ...(s.book ? [] : s.text)]),
    ].join(' ');
    expect(said, e.id).not.toMatch(/prime 29|mobile prime|\bprimes\b/i);
  }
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
