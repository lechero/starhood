import { describe, expect, it } from 'vitest';
import { battleOf } from '../../lib/fitting/battle';
import { putOn } from '../../lib/fitting/bench';
import { cold, locksAt, seenAt } from '../../lib/fitting/heat';
import { silentRange } from '../../lib/flight/ranges';
import { libraryShip } from '../library-hulls';
import { veilOf } from './bench-view';
import { frameFor } from './fleet-frames';

describe('the look of a stealth skin', () => {
  it('leaves a ship that was born black in her own paint', () => {
    const navio = libraryShip('tbs-noir-navio')!;
    expect(veilOf(navio, navio.standard)).toEqual({ veil: 1, dyed: 0 });
  });

  it('turns a ship black that gets one in a yard, as far as it reaches', () => {
    const vigil = frameFor('vigil')!,
      aurora = frameFor('aurora')!;
    expect(veilOf(vigil, vigil.standard)).toEqual({ veil: 0, dyed: 0 });
    expect(veilOf(vigil, putOn(vigil.standard, ['belly'], 'skin-m'))).toEqual({ veil: 1, dyed: 1 });
    const half = veilOf(aurora, putOn(aurora.standard, ['belly'], 'skin-m'));
    expect(half.dyed).toBeCloseTo(850 / aurora.frame.length, 5);
    expect(half.veil).toBe(half.dyed);
  });
});

describe('a stealth skin on a small freighter', () => {
  const freighter = libraryShip('tbs-freighter')!,
    worn = putOn(freighter.standard, ['free-port'], 'skin-m'),
    [plain, black] = [freighter.standard, worn].map((loadout) => battleOf(freighter, loadout));

  it('hides her', () => {
    expect(seenAt(black.heat!, cold)).toBeLessThan(0.11 * silentRange(freighter.frame.length));
    expect(locksAt(black.heat!, cold)).toBe(2000);
  });

  it('makes her no faster and no stronger', () => {
    expect(black.pull).toBeLessThanOrEqual(plain.pull);
    expect(black.guns).toHaveLength(plain.guns.length);
    expect(black.shield.strength).toBe(plain.shield.strength);
    expect(black.cut).toBe(plain.cut);
  });
});
