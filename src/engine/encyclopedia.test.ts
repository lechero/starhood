import { expect, it } from 'vitest';
import { livingSol } from '../lib/world/system';
import { shipSite } from '../lib/flight/ship-belt';
import { capitals, craft } from './capitals';
import { encyclopedia, categories, searchEntries } from './encyclopedia';
import { facilitiesFor } from './facilities';
import { inspectionLabel, inspectionViews } from './fleet-inspection';
import { isArmed } from './fleet-arsenal';
import { sites } from './outposts/catalog';
import { workboats } from './mining-shift';

it('gives each model a unique shareable entry, including every port and outpost', () => {
  const ids = new Set(encyclopedia.map((e) => e.id));
  expect(ids.size).toBe(encyclopedia.length);
  const counts = categories.map((category) => searchEntries('', category).length);
  expect(counts).toEqual([
    capitals.length + 1,
    craft.length + 1 + Object.keys(workboats).length,
    2,
    livingSol.bodies.filter(shipSite).flatMap((b) => facilitiesFor(b.id)).length,
    sites.length,
    livingSol.bodies.length,
  ]);
  for (const id of ['aurora', 'petrel', 'missile', 'torpedo', 'earth', 'sun']) expect(ids.has(id)).toBe(true);
});

it('matches search terms in any order, including class, aliases, and world', () => {
  expect(searchEntries('   CAPITAL   takaran ', 'Ships').map((e) => e.id)).toEqual(['avendahl']);
  expect(searchEntries('talon', 'Ships').map((e) => e.id)).toEqual(['vigil']);
  expect(searchEntries('earth Meridian 07', 'Stations').map((e) => e.name)).toEqual(['Meridian 07']);
  expect(searchEntries('earth', 'Ordnance')).toEqual([]);
});

it('offers the correct inspector controls on every fleet and fighter model', () => {
  for (const ship of [...capitals, ...craft]) {
    const record = encyclopedia.find((item) => item.id === ship.hull);
    expect(record?.source).toEqual({ capital: ship });
    const views = inspectionViews(ship);
    expect(views.includes('Weapons')).toBe(isArmed(ship.hull));
    expect(views.includes('Section')).toBe(ship.hull === 'karuzara');
    for (const key of views) expect(inspectionLabel(ship, key)).toBeTruthy();
  }
});

it('says so where a length is inferred', () => {
  const label = (id: string) => encyclopedia.find((e) => e.id === id)!.sizeLabel;
  expect(encyclopedia.find((e) => e.id === 'ev-01')).toMatchObject({ name: 'Aurora EV-01', size: '490 m' });
  expect(label('ev-01')).toBe('Inferred length');
  expect(label('battleship')).toBe('Inferred length');
  expect(label('defender')).toBe('Length');
});
