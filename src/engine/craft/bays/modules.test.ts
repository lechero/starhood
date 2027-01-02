import { describe, expect, it } from 'vitest';
import { battleOf } from '../../../lib/fitting/battle';
import { figuresOf } from '../../../lib/fitting/bench';
import { classShip } from '../../../lib/fitting/class-frames';
import { family, loose, partById } from '../../../lib/fitting/components';
import { craftBays } from '../../../lib/fitting/components/craft-bays';
import { duel } from '../../../lib/fitting/duel';
import { faults, frameOf } from '../../../lib/fitting/hardpoints';
import { forSale } from '../../../lib/fitting/recipes';
import { craftRows } from '../../fitting/fleet-frames';
import { craftModules } from '../../fitting/parts/craft-bays';
import { bedBays, bedPlan } from './test-bed';

const ids = [
  'bay-rack',
  'bay-swarm',
  'bay-railpod',
  'bay-decoy',
  'bay-recon',
  'bay-rotary',
  'bay-torpedo',
  'bay-lance',
];
/** A craft with one bay, empty as built. */
function craftWith(size: 'XS' | 'S') {
  const bay = { ...bedBays.find((b) => b.size === size)!, module: undefined };
  const ship = frameOf('Craft', bedPlan.metres, craftRows({ ...bedPlan, bays: [bay] }), partById);
  return { ship, worn: (id: string) => ({ fit: { ...ship.standard.fit, [bay.id]: id } }), bay };
}

describe('the modules of the weapons bays', () => {
  it('are eight, our own, for sale, and only for a bay', () => {
    expect(craftBays.map((p) => p.id)).toEqual(ids);
    expect(Object.keys(craftModules)).toEqual(ids);
    for (const part of craftBays) {
      expect(part.basis.level, part.id).toBe('ours');
      expect(part.mounts, part.id).toEqual(['bay']);
      expect(forSale(part.id), part.id).toBe(true);
      // Every one says what it does, beside the power it draws.
      expect(figuresOf(part)[0], part.id).not.toMatch(/power|heat/);
    }
  });

  it('go in every bay of their size, whichever one she carries as built', () => {
    for (const size of ['XS', 'S'] as const)
      for (const built of [undefined, ...craftBays.filter((p) => p.size === size).map((p) => p.id)]) {
        const bays = bedBays.map((b) => ({ ...b, module: b.size === size ? built : undefined }));
        const ship = frameOf('Craft', bedPlan.metres, craftRows({ ...bedPlan, bays }), partById);
        for (const part of craftBays.filter((p) => p.size === size)) {
          const fit = { ...ship.standard.fit };
          for (const b of bays) if (b.size === size) fit[b.id] = part.id;
          expect(faults(ship.frame, { fit }, partById), `${part.id} in place of ${built}`).toEqual([]);
        }
      }
  });

  it('look to the bow from a belly and from a flank', () => {
    const { frame } = frameOf('Craft', bedPlan.metres, craftRows(bedPlan), partById);
    for (const point of frame.hardpoints.filter((p) => p.indoors)) {
      expect(point.facing[0], point.id).toBeCloseTo(1);
      expect(
        point.facing.reduce((n, v, k) => n + v * point.up[k], 0),
        point.id,
      ).toBeCloseTo(0);
    }
  });

  const score = (size: 'XS' | 'S', id: string, foe: string) => {
    const { ship, worn } = craftWith(size);
    let wins = 0;
    for (let n = 0; n < 60; n++)
      wins += +(
        duel(
          [
            { ship, loadout: worn(id) },
            { ship, loadout: worn(foe) },
          ],
          10_000,
          `bay:${n}`,
        ).winner === 0
      );
    return wins;
  };
  // Each against the same craft with an empty bay, or with what it is made to answer.
  it.each([
    ['bay-rack', 'XS', ''],
    ['bay-swarm', 'XS', ''],
    ['bay-railpod', 'XS', ''],
    ['bay-recon', 'XS', ''],
    ['bay-decoy', 'XS', 'bay-rack'],
    ['bay-rotary', 'S', ''],
    ['bay-lance', 'S', ''],
  ] as const)('%s wins fights that an empty bay loses', (id, size, foe) => {
    expect(score(size, id, foe)).toBeGreaterThan(score(size, '', foe) + 6);
  });

  it('bay-torpedo takes more out of a warship than an empty bay does', () => {
    const { ship, worn } = craftWith('S'),
      frigate = classShip('Frigate');
    const left = (id: string) => {
      let sum = 0;
      for (let n = 0; n < 60; n++)
        sum += duel([{ ship, loadout: worn(id) }, { ship: frigate }], 10_000, `t:${n}`).left[1];
      return sum / 60;
    };
    expect(left('bay-torpedo')).toBeLessThan(left('') - 0.05);
  });

  it('brings its figures into a battle', () => {
    const small = craftWith('XS'),
      large = craftWith('S');
    const of = (id: string) => {
      const { ship, worn } = partById(id)!.size === 'XS' ? small : large;
      return battleOf(ship, worn(id));
    };
    expect(of('bay-decoy')).toMatchObject({ decoys: 2, jams: 0.25 });
    expect(of('bay-recon').lays).toBe(0.2);
    expect(of('bay-swarm').launchers[0].reach).toBe(2000);
    expect(of('bay-torpedo').launchers[0].seen).toBe(0.5);
    const [gun] = of('bay-lance').guns.filter((g) => g.part === 'bay-lance');
    expect(gun.facing[0]).toBeCloseTo(1);
    expect(gun.charge).toBeGreaterThan(0);
  });

  it('leaves the larger launchers a reason to be', () => {
    // A box of four goes off at once. The drum is smaller, and lets go of two.
    const volley = (id: string) => {
      const { effect } = partById(id)!;
      return effect.kind === 'launcher' ? effect.tubes : 0;
    };
    expect(volley('rack-s')).toBeGreaterThan(volley('bay-rotary'));
    expect(
      family('launcher').filter((p) => loose.includes(p) && p.size === 'S' && p.mounts.includes('bay')).length,
    ).toBeGreaterThan(2);
  });
});
