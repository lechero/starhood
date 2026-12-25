import { describe, expect, it } from 'vitest';
import {
  blackShip,
  blackShipCraft,
  blackShipHulls,
  blackShipSize,
  blackShipStations,
  isBlackShip,
  principalityClasses,
} from './black-ship-fleet';
import { capitals } from './capitals';
import { isNewSpecies } from './new-species-fleet';

const metres = (hull: (typeof blackShipHulls)[number]) => blackShip[hull].metres;

describe('the sizes of The Black Ship', () => {
  it('names every hull in one way and keeps them off the live charts', () => {
    const live: string[] = capitals.map((ship) => ship.hull);
    for (const hull of blackShipHulls) {
      expect(hull).toMatch(/^tbs-[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(live).not.toContain(hull);
      expect(isNewSpecies(hull)).toBe(false);
    }
    expect(isBlackShip('toString')).toBe(false);
  });

  it('says for every size where it comes from', () => {
    for (const hull of blackShipHulls) {
      const { basis, why, at, evidence, beam, height, role } = blackShipSize(hull);
      expect(why, hull).toMatch(/\.$/);
      expect(role, hull).toMatch(/^[A-Z].*\.$/);
      expect(evidence.length, hull).toBeGreaterThan(0);
      if (at) expect(at, hull).toMatch(/^ch \d+, \d+:\d\d(:\d\d)?(; ch \d+, \d+:\d\d(:\d\d)?)*$/);
      if (basis === 'inferred') expect(why.length, hull).toBeGreaterThan(20);
      expect(Math.min(beam, height), hull).toBeGreaterThan(0);
    }
  });

  it('keeps the numbers of the printed sheets, to the metre', () => {
    const sheets = {
      'tbs-noir-navio': [1832, 1016, 442],
      'tbs-beak': [300, 85, 62],
    } as const;
    for (const [hull, [l, b, h]] of Object.entries(sheets))
      expect(blackShip[hull as keyof typeof sheets]).toMatchObject({ metres: l, beam: b, height: h });
  });

  it('puts every warship of the Principality inside its class', () => {
    const classes: Partial<Record<(typeof blackShipHulls)[number], keyof typeof principalityClasses>> = {
      'tbs-navy-frigate': 'frigate',
      'tbs-corvette-patrol': 'corvette',
      'tbs-corvette-escort': 'corvette',
      'tbs-corvette-heavy': 'corvette',
      'tbs-cayston-corvette': 'corvette',
      'tbs-light-destroyer': 'destroyer',
      'tbs-navy-destroyer': 'destroyer',
      'tbs-navy-cruiser': 'cruiser',
      'tbs-exalted-virtue': 'cruiser',
      'tbs-rightful-path': 'battlecruiser',
      'tbs-navy-battleship': 'battleship',
    };
    for (const [hull, kind] of Object.entries(classes)) {
      const [low, high] = principalityClasses[kind];
      expect(metres(hull as keyof typeof classes), hull).toBeGreaterThanOrEqual(low);
      expect(metres(hull as keyof typeof classes), hull).toBeLessThanOrEqual(high);
    }
    const ranges = Object.values(principalityClasses).flat();
    expect(ranges).toEqual([...ranges].sort((a, b) => a - b));
  });

  it('keeps the order of the black ships, from the pod to the battleship', () => {
    const line = ['hot-pod', 'beak', 'corvus', 'shadow', 'noir-navio', 'revenant', 'impaler', 'mauler', 'regent'];
    const sizes = line.map((name) => metres(('tbs-' + name) as (typeof blackShipHulls)[number]));
    expect(sizes).toEqual([...sizes].sort((a, b) => a - b));
  });

  it('gives a depth only to a hull that is not a ship from bow to stern', () => {
    for (const hull of blackShipHulls)
      if (blackShipSize(hull).deep) {
        expect(hull).toBe('tbs-ur-diviner');
        expect(blackShipSize(hull).deep).toBeLessThan(blackShipSize(hull).metres);
      }
  });

  it('covers what later books give away, and nothing of the first', () => {
    const covered = blackShipHulls.filter((hull) => blackShipSize(hull).spoiler).map((hull) => hull.slice(4));
    expect(covered.sort()).toEqual(
      ['longstride', 'mauler', 'raptor-2', 'regent', 'revenant', 'shadow', 'ur-diviner'].sort(),
    );
  });

  it('lists each hull as a ship, a small craft or a place, never as two of them', () => {
    for (const hull of blackShipCraft) expect(blackShipStations).not.toContain(hull);
    expect(blackShipCraft.every((hull) => metres(hull) < 100)).toBe(true);
  });
});
