import { cometIds, cometOf, type CometId } from '../flight/comets';
import type { Grade } from './claims';
import { roll, type GoodsId } from './types';

// What a comet is when one gets there: how large, how fast it turns, and what
// is in it. It follows from the save and the comet, as a rock follows from its
// name, so the nucleus that is moored by Ceres is the one that fell.

export interface Nucleus {
  metres: number;
  spin: number;
  solid: boolean;
  /** Two lumps that stuck, as at Churyumov–Gerasimenko. */
  pair: boolean;
  ore: GoodsId;
  grade: Grade;
}
/** The three real ones are as they were measured. Hubble put the size of Bernardinelli–Bernstein at about 120 km. */
const measured: Partial<Record<CometId, Nucleus>> = {
  encke: { metres: 4_800, spin: 11.1, solid: false, pair: false, ore: 'tar', grade: 'C' },
  churyumov: { metres: 4_100, spin: 12.4, solid: true, pair: true, ore: 'tholin', grade: 'C' },
  bernardinelli: { metres: 119_000, spin: 15.6, solid: true, pair: false, ore: 'comet-ice', grade: 'A' },
};
/** A comet that was stopped is called by its number here and by how much of it was boiled away, in fifths: that is all its name has to say. */
const ROW = 20;
export const mooredNumber = (comet: CometId, lost: number) => cometIds.indexOf(comet) + 1 + ROW * Math.max(0, Math.min(4, Math.round(lost * 5)));
export const mooredAs = (n: number) => ({ comet: cometIds[(n - 1) % ROW] as CometId | undefined, lost: Math.floor((n - 1) / ROW) / 5 });
export function nucleus({ key, comet }: { key: string; comet: CometId }): Nucleus | undefined {
  if (!cometOf(comet)) return;
  const known = measured[comet];
  if (known) return known;
  const r = (what: string) => roll(key, comet, what);
  const metres = Math.round((1_200 + 10_800 * r('size') ** 2.2) / 100) * 100;
  const score = 0.55 * r('grade') + 0.45 * ((metres - 1_200) / 10_800);
  return {
    metres, spin: Math.round((5 + 22 * r('spin')) * 10) / 10, solid: r('solid') < 0.75, pair: r('pair') < 0.35,
    ore: 'comet-ice', grade: score > 0.52 ? 'A' : score > 0.24 ? 'B' : 'C',
  };
}
