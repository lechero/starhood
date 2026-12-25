import { describe, expect, it } from 'vitest';

import { newSpeciesShip } from '~/engine/new-species/hulls';
import type { Vec3 } from '../astro/kepler';
import { classShip } from './class-frames';
import { duel, type Fighter } from './duel';

const SEEDS = Array.from({ length: 200 }, (_, i) => `duel-${i}`);
/** The share of the fights that the first one wins. */
const wins = (a: Fighter, b: Fighter, range: number) =>
  SEEDS.filter((seed) => duel([a, b], range, seed).winner === 0).length / SEEDS.length;

describe('one Liberty against one Omni Union battleship', () => {
  const liberty: Fighter = { ship: newSpeciesShip('tns-liberty')! };
  const omni: Fighter = { ship: newSpeciesShip('tns-omni-battleship')! };
  /** Below the stern, as the battleship sees it. */
  const below: Vec3 = [-0.7, 0, -0.7];

  it('jumps in below the stern and wins most times', () => {
    expect(wins(liberty, { ...omni, view: below }, 5)).toBeGreaterThan(0.6);
  });

  it('comes from the front and loses', () => {
    for (const range of [5, 500, 3000, 10_000]) expect(wins(liberty, omni, range), `${range} km`).toBeLessThan(0.45);
  });

  it('is over in minutes, not hours', () => {
    const { seconds } = duel([liberty, { ...omni, view: below }], 5, SEEDS[0]);
    expect(seconds).toBeGreaterThan(20);
    expect(seconds).toBeLessThan(600);
  });
});

describe('a duel', () => {
  const ship = classShip('Frigate');
  const fit = (parts: Record<string, string>): Fighter => ({
    ship,
    loadout: { fit: { ...ship.standard.fit, ...parts } },
  });

  it('is the same for the same seed', () => {
    const pair = [fit({ ring: 'chain-gun' }), fit({ belt: 'plating-light' })] as const;
    expect(duel(pair, 8000, 'again')).toEqual(duel(pair, 8000, 'again'));
  });

  it('is even between equals, whoever is named first', () => {
    expect(Math.abs(wins({ ship }, { ship }, 8000) - 0.5)).toBeLessThan(0.12);
  });

  it('goes better with a part in it than without', () => {
    const added: Record<string, string>[] = [{ ring: 'pdl' }, { spare: 'shield-m' }, { ring: 'mac-mini' }];
    for (const parts of added) expect(wins(fit(parts), { ship }, 8000), JSON.stringify(parts)).toBeGreaterThan(0.55);
  });
});
