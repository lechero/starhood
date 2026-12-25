import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { silhouettes } from '~/data/encyclopedia/silhouettes';
import sizes from '~/data/encyclopedia/line-up.json';
import { mates, shipOf, ships, usualMate } from '~/engine/company';
import { encyclopedia, entryOf, related } from '~/engine/encyclopedia';
import * as page from '~/lib/encyclopedia/page';
import { fleetOf } from './FleetList';
import { standers } from './LineUp';
import { fileOf, standing } from './pictures';

// What every universe gets from its entries alone. These fail when a series
// falls out of something that the others are in.
const from = (list: { universe: string }[]) => [...new Set(list.map((e) => e.universe))].sort();
// The Black Ship has a name already, and gets her pages later.
const [serials, universeIds] = [page.serials, page.universeIds].map((ids) =>
  ids.filter((id) => !page.settingOf(id).waiting));

describe('the line-up of heights', () => {
  it('has every people with a figure, of every series', () => {
    const peoples = encyclopedia.filter((e) => 'species' in e.source || 'figure' in e.source);
    expect(peoples.filter((e) => !standers.includes(e)).map((e) => e.id)).toEqual([]);
    expect(peoples.filter((e) => !standing(e.id)).map((e) => e.id)).toEqual([]);
    expect(from(standers)).toEqual([...serials].sort());
  });

  it('has the true size of every picture, and no picture of a people that is gone', () => {
    const files = readdirSync('public/encyclopedia/line-up').map((f) => f.replace('.webp', ''));
    expect(files.sort()).toEqual(Object.keys(sizes).sort());
    expect(files.filter((f) => !standers.some((e) => fileOf(e.id) === f))).toEqual([]);
    for (const [name, size] of Object.entries(sizes)) {
      const file = readFileSync(`public/encyclopedia/line-up/${name}.webp`);
      expect([1 + file.readUIntLE(24, 3), 1 + file.readUIntLE(27, 3)], name).toEqual(size);
    }
  });

  it('shows everybody as tall as the page says', () => {
    for (const e of standers) {
      const picture = standing(e.id);
      if (!picture || !e.height) continue;
      expect(picture.high, e.id).toBeGreaterThan(e.height.metres - 0.06);
      // The antennas of a Jeraptha stand far over its head.
      expect(picture.high, e.id).toBeLessThan(e.height.metres + (e.id === 'species/jeraptha' ? 0.7 : 0.16));
    }
  });
});

describe('the fleet of a page', () => {
  it('has every ship that a power flies, in each series that has powers', () => {
    const powers = encyclopedia.filter((e) => e.category === 'Organisations');
    for (const power of powers) {
      const flies = related(power).find((group) => group.as === 'operates')?.ties.map((tie) => tie.entry) ?? [];
      const fleet = fleetOf(power);
      expect(flies.filter((s) => shipOf(s) && !fleet.includes(s)).map((s) => s.id), power.id).toEqual([]);
    }
    expect(from(powers.filter((p) => fleetOf(p).length > 1))).toEqual([...universeIds].sort());
  });

  it('can draw every ship', () => {
    expect(ships.filter((s) => !silhouettes[s.id]).map((s) => s.id)).toEqual([]);
  });
});

describe('ships side by side', () => {
  it('offers company from every universe, and offers it both ways', () => {
    expect(from(ships)).toEqual([...universeIds].sort());
    expect(from(mates(entryOf('aurora')!))).toEqual([...universeIds].sort());
    for (const ship of ships) for (const mate of mates(ship)) expect(mates(mate), `${mate.id} and ${ship.id}`).toContain(ship);
  });

  it('starts every ship of the books beside one that she can stand with', () => {
    for (const ship of ships) {
      // A world fills the view, and takes Earth instead.
      if (!serials.includes(ship.universe) || !mates(ship).length) continue;
      const mate = usualMate(ship);
      expect(mate && mates(ship).includes(mate), ship.id).toBe(true);
      expect(mate!.book, ship.id).toBeUndefined();
    }
  });
});

it('gives every organisation a sign', () => {
  for (const { id, category, emblem } of encyclopedia) {
    if (category !== 'Organisations') continue;
    expect(emblem?.length, id).toBeGreaterThan(0);
  }
});
