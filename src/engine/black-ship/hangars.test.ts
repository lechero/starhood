import { describe, expect, it } from 'vitest';
import type { BlackShipHull } from '../black-ship-fleet';
import { company } from './company';
import { hangarIssue, hangarNeed, hangars, mouthOf, wings, type Hangar } from './hangars';

// The flagship's mouth is part of her hull and was measured on the mesh: 142 m clear and 38 m high.
const FLAGSHIP = [142, 38] as const;

describe('what fits inside', () => {
  it('gives a Raptor about 440 square metres', () => {
    expect(hangarNeed('tbs-raptor', 1).floor).toBeCloseTo(436, 0);
    expect(hangarNeed('tbs-raptor', wings.wing).floor).toBeCloseTo(80 * 435.6, 0);
  });

  it.each(Object.entries(hangars) as [BlackShipHull, Hangar][])('%s holds the craft of the book', (hull, hangar) => {
    expect(hangarIssue(hull, hangar, hull === 'tbs-exalted-virtue' ? FLAGSHIP : mouthOf(hull))).toBe('');
  });

  it('says why something does not fit', () => {
    const corvus = hangars['tbs-corvus']!;
    expect(hangarIssue('tbs-corvus', { ...corvus, craft: [['tbs-raptor', 100]] })).toMatch(/^The craft need/);
    expect(hangarIssue('tbs-corvus', { ...corvus, craft: [['tbs-harrier', 1]] })).toMatch(/^A craft needs a door/);
    expect(hangarIssue('tbs-beak', corvus)).toMatch(/hull/);
  });

  it('lets the yacht and the garbage hauler into the flagship side by side', () => {
    const together = [hangarNeed('tbs-royal-favor', 1), hangarNeed('tbs-compost-hauler', 1)];
    expect(together.reduce((sum, { door }) => sum + door[0], 0)).toBeLessThan(FLAGSHIP[0]);
    expect(Math.max(...together.map(({ door }) => door[1]))).toBeLessThan(FLAGSHIP[1]);
  });

  it('shows five Raptors as one squadron', () => {
    const { copies } = company['tbs-raptor']!.guests[0];
    expect((copies as readonly unknown[]).length + 1).toBe(wings.squadron);
  });
});
