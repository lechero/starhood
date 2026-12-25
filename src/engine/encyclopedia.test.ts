import { expect, it } from 'vitest';
import { livingSol } from '../lib/world/system';
import { shipSite } from '../lib/flight/ship-belt';
import { components } from '../lib/fitting/components';
import { covered, settingOf } from '../lib/encyclopedia/page';
import { species } from '../data/new-species/species';
import { factions } from '../data/new-species/org';
import { capitals, craft } from './capitals';
import { encyclopedia, entryById, relatedTo, searchEntries, titleOf } from './encyclopedia';
import { facilitiesFor } from './facilities';
import { inspectionLabel, inspectionViews } from './fleet-inspection';
import { isArmed } from './fleet-arsenal';
import { builtHulls } from './new-species/hulls';
import { newSpeciesCraft, newSpeciesHulls } from './new-species-fleet';
import { classEntry } from './part-pages';
import { sites } from './outposts/catalog';
import { workboats } from './mining-shift';
import { classes, registry } from '../lib/flight/registry';

const ours = encyclopedia.filter((e) => e.universe !== 'new-species');
const theirs = encyclopedia.filter((e) => e.universe === 'new-species');
const count = (list: typeof encyclopedia, kind: string) => list.filter((e) => e.kind === kind).length;

it('gives each model a unique shareable entry, including every port and outpost', () => {
  const ids = new Set(encyclopedia.map((e) => e.id));
  expect(ids.size).toBe(encyclopedia.length);
  expect(['ship', 'craft', 'ordnance', 'station', 'outpost', 'world'].map((kind) => count(ours, kind))).toEqual([
    capitals.length + 1 + classes.length,
    craft.length + 1 + Object.keys(workboats).length,
    2,
    livingSol.bodies.filter(shipSite).flatMap((b) => facilitiesFor(b.id)).length,
    sites.length,
    livingSol.bodies.length,
  ]);
  for (const id of ['aurora', 'petrel', 'missile', 'torpedo', 'earth', 'sun']) expect(ids.has(id)).toBe(true);
});

it('lists every registry class under Ships with its own link', () => {
  for (const hull of classes) {
    const entry = entryById(classEntry(hull));
    expect(entry).toMatchObject({ name: hull, kind: 'ship', source: { vessel: hull } });
    expect(searchEntries(registry[hull].code + ' ' + registry[hull].operator, { kind: 'ship' })).toContain(entry);
  }
  expect(classEntry('Bulk freighter')).toBe('class-bulk-freighter');
  // The Takaran cruiser keeps its own entry beside the Earth Navy class.
  expect(entryById('cruiser')?.name).toBe('Takaran cruiser');
});

it('matches search terms in any order, including class, aliases, and world', () => {
  expect(searchEntries('   CAPITAL   takaran ', { kind: 'ship' }).map((e) => e.id)).toEqual(['avendahl']);
  expect(searchEntries('talon', { kind: 'ship' }).map((e) => e.id)).toEqual(['vigil']);
  expect(searchEntries('earth Meridian 07', { kind: 'station' }).map((e) => e.name)).toEqual(['Meridian 07']);
  expect(searchEntries('earth', { kind: 'ordnance' })).toEqual([]);
});

it('offers the correct inspector controls on every fleet and fighter model', () => {
  for (const ship of [...capitals, ...craft]) {
    const record = entryById(ship.hull);
    expect(record?.source).toEqual({ capital: ship });
    const views = inspectionViews(ship);
    expect(views.includes('Weapons')).toBe(isArmed(ship.hull));
    expect(views.includes('Section')).toBe(ship.hull === 'karuzara');
    for (const key of views) expect(inspectionLabel(ship, key)).toBeTruthy();
  }
});

it('says so where a length is inferred', () => {
  const label = (id: string) => entryById(id)!.sizeLabel;
  expect(entryById('ev-01')).toMatchObject({ name: 'Aurora EV-01', size: '490 m' });
  expect(label('ev-01')).toBe('Inferred length');
  expect(label('battleship')).toBe('Inferred length');
  expect(label('defender')).toBe('Length');
  expect(label('tns-valor')).toBe('Inferred length');
  expect(label('tns-prime')).toBe('Diameter');
});

it('has a page for every part of the catalog, linked with the ships that carry it', () => {
  expect(count(encyclopedia, 'part')).toBe(components.length);
  const names = (id: string, heading: string) =>
    relatedTo(id)
      .find((group) => group.heading === heading)
      ?.entries.map((e) => e.id) ?? [];
  expect(names('part/chain-gun', 'Standard on')).toContain('tns-thanatos');
  expect(names('tns-thanatos', 'Weapons and parts')).toContain('part/chain-gun');
});

it('has every people, power and ship of The New Species, and none of her ships in the game', () => {
  expect([...builtHulls].sort()).toEqual([...newSpeciesHulls].sort());
  expect(['species', 'organization', 'craft', 'guide'].map((kind) => count(theirs, kind))).toEqual([
    species.length,
    factions.length,
    newSpeciesCraft.length,
    2,
  ]);
  expect([species.length, factions.length]).toEqual([14, 5]);
  expect(count(theirs, 'ship') + count(theirs, 'craft') + count(theirs, 'station')).toBe(newSpeciesHulls.length);
  // Everything that flies, trades or fights on a live screen comes from these lists.
  const live = new Set<string>([...[...capitals, ...craft].map((ship) => ship.hull), ...classes]);
  expect(newSpeciesHulls.filter((hull) => live.has(hull))).toEqual([]);
});

it('leads somewhere from every link, and from every ship to her people', () => {
  for (const entry of encyclopedia)
    for (const { to } of entry.links ?? [])
      // The ships of The Black Ship are built before they get their pages.
      if (!to.startsWith('tbs-')) expect(entryById(to), `${entry.id} to ${to}`).toBeDefined();
  for (const hull of newSpeciesHulls) {
    const headings = relatedTo(hull).map((group) => group.heading);
    expect(headings, hull).toContain('Faction');
    const union = relatedTo(hull).some((group) => group.entries.some((e) => e.id === 'org/tns-omni-union'));
    if (!union && !['tns-disruptor-buoy', 'tns-mac-platform'].includes(hull)) expect(headings, hull).toContain('Crew');
  }
});

it('credits the author on every borrowed page and says how sure each fact is', () => {
  for (const entry of theirs) {
    const { credit } = settingOf(entry.universe);
    expect(credit?.author).toBe('u/itsdirector');
    expect(credit!.links[0].url).toMatch(/^https:/);
    expect(entryById(credit!.page!)).toBeDefined();
    for (const fact of entry.facts ?? []) {
      if (fact.level === 'official' && entry.kind !== 'ship')
        expect(fact.at, `${entry.id}: ${fact.label}`).toBeTruthy();
      expect(String(fact.value), `${entry.id}: ${fact.label}`).not.toMatch(/^unknown$/i);
    }
  }
});

it('finds what a reader types, in the order one expects', () => {
  const first = (query: string) => searchEntries(query)[0]?.id;
  expect(first('aurora')).toBe('aurora');
  expect(searchEntries('aurora').map((e) => e.id)).toContain('tns-hss-aurora');
  expect(first('lalana')).toBe('tns-lowelana');
  expect(searchEntries('uleena').map((e) => e.id)).toContain('species/tns-urakari');
  expect(searchEntries('gaunt').map((e) => e.id)).toContain('species/tns-gont');
  expect(searchEntries('omni', { kind: 'organization' }).map((e) => e.id)).toEqual(['org/tns-omni-union']);
  expect(searchEntries('carrier', { universe: 'new-species' }).map((e) => e.id)).toEqual(
    expect.arrayContaining(['tns-thanatos', 'tns-leviathan', 'tns-omni-carrier', 'tns-hss-aurora']),
  );
});

it('keeps the end of a book covered until the reader has finished it', () => {
  const prime = entryById('tns-prime')!;
  expect(covered(prime.spoils, prime.universe, {})).toBe(true);
  expect(titleOf(prime, {})).toBe('A late discovery');
  expect(searchEntries('prime platform')).toEqual([]);
  const reading = { 'new-species': 1 };
  expect(titleOf(prime, reading)).toBe('Mobile Prime platform');
  expect(searchEntries('prime platform', { reading })).toEqual([prime]);
  // What nobody has to ask for must not name it.
  for (const entry of theirs) {
    if (covered(entry.spoils, entry.universe, {})) continue;
    const open = [
      entry.name,
      entry.type,
      entry.description,
      entry.aliases,
      ...(entry.facts ?? []).flatMap((f) => [f.label, f.spoils ? '' : f.value]),
      ...(entry.sections ?? []).flatMap((s) => [s.title, s.spoils ? '' : s.text]),
    ].join(' ');
    expect(open, entry.id).not.toMatch(/prime 29|mobile prime|\bprimes\b/i);
  }
});
