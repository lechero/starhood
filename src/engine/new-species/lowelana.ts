import type { BufferGeometry } from 'three';
import type { MountRow } from '../../lib/fitting/hardpoints';
import { random } from '../../lib/world/random';
import type { P2 } from '../hull-kit';
import { sides } from '../hull-kit';
import { spec } from './lowelana.data';
import {
  band,
  bead,
  blister,
  body,
  bones,
  cap,
  collar,
  crews,
  fracture,
  fresh,
  glaze,
  inside,
  lamps,
  lump,
  old,
  patch,
  pen,
  pod,
  seats,
  shade,
  spouts,
  vents,
  type Spot,
  type Station,
} from './republic-kit';

// RSV Lowelana, and the corvette she was before her refit. The yard cut the
// corvette in two behind the bow gun, put a section of 20 m between the
// halves, and gave her longer engines, a taller bridge and a missile bay
// under the keel. So one builder makes both ships. Everything is in metres.
const CUT = 40,
  PLUG = 20;
// Station, half beam, crown, keel and widest line of the corvette. The keel
// rises to the bow and the stern sweeps up over the drives, like a boat.
const lines: Station[] = [
  [0, 5.6, 6, -2.6, 1.5],
  [12, 7.4, 6.1, -4.7, 0.9],
  [26, 9, 5.8, -6.3, 0],
  [CUT, 9.5, 5.6, -7, -0.6],
  [58, 9.1, 5.6, -7, -0.5],
  [74, 7.6, 6.1, -5.5, 0.5],
  [88, 5.4, 7.2, -2.7, 2.6],
  [97.6, 3.8, 8.6, 0.8, 4.9],
];
const form = (refit: boolean) =>
  body(
    lines.flatMap((row): Station[] => {
      const [s, ...rest] = row;
      if (!refit || s < CUT) return [row];
      return s === CUT ? [row, [CUT + PLUG, ...rest]] : [[s + PLUG, ...rest]];
    }),
    { nose: 17, tail: 15 },
  );

// Where the Gont found her open, on the hull and on the starboard pod, and
// where the new tiles are now.
const wounds: Spot[] = [
  { side: 1, s: 56.4, t: 0.49, rs: 3.9, rt: 0.1 },
  { side: 1, s: 36, t: 0.72, rs: 3, rt: 0.08 },
  { side: -1, s: 55.4, t: 0.75, rs: 3.7, rt: 0.09 },
  { side: -1, s: 30, t: 0.39, rs: 4.6, rt: 0.08 },
  { side: 1, s: 112, t: 0.68, rs: 3.2, rt: 0.13 },
];
const podWounds: Spot[] = [{ side: -1, s: 94, t: 0.6, rs: 4.6, rt: 0.17 }];
// Her frame broke right round, where the new section meets the old stern.
const crack: P2[] = [
  [60.4, 0],
  [59.2, 0.2],
  [62.2, 0.42],
  [59.6, 0.62],
  [61.6, 0.8],
  [60.6, 1],
];

/** As the Gont engineers found her, or as they sent her home. */
export type State = 'found' | 'repaired';
export function build(o: {
  metres: number;
  mounts: MountRow[];
  crew: number;
  brow: number;
  refit?: State;
}): BufferGeometry {
  const p = pen(o.metres),
    refit = !!o.refit,
    found = o.refit === 'found',
    hull = form(refit),
    aft = (s: number) => (refit ? s + PLUG : s),
    roll = random('lamps');
  const lit = () => !found || roll() < 0.2;

  glaze(p, hull, {
    seed: refit ? 'lowelana' : 'corvette',
    strakes: 15,
    pitch: 1.25,
    wear: found ? 0.24 : 0.08,
    gone: found ? wounds : [],
    paint: (s, t, side) =>
      !refit ? undefined : inside(wounds, s, t, side) ? fresh : s > CUT && s < CUT + PLUG ? old : undefined,
  });
  spouts(p, [{ form: hull, end: 38, half: 2.8, floor: 2.5 }]);
  cap(p, hull, 1.1, fresh, 'tail');
  if (refit) {
    if (found) bones(p, hull, wounds);
    for (const side of sides) fracture(p, hull, side, crack, { seed: `frame ${side}`, mended: !found });
  }
  // The band of the crew, and a rail along the widest line from stem to pods.
  const hoop = refit ? 42.4 : 44.8;
  band(p, hull, hoop, hoop + 2.2, o.crew);
  band(p, hull, hoop + 2.9, hoop + 3.3, o.crew);
  for (const side of sides) {
    bead(p, hull, side, [[5, 0.565], [aft(58), 0.565]], { paint: shade, width: 0.55, height: 0.36, taper: true }); // prettier-ignore
    collar(p, hull, side, refit ? 50 : 34, 0.47);
    // Two decks of lamps, 3.2 m apart.
    for (const [s, n, t] of [
      [14, 4, 0.63],
      [24, 5, 0.63],
      [21, 4, 0.5],
      ...(refit ? [[52.6, 4, 0.63], [66, 4, 0.72]] : [[47, 5, 0.63], [48, 4, 0.5]]), // prettier-ignore
    ])
      lamps(p, hull, side, [s, s + n * 1.5], t, n, { lit });
    vents(p, hull, side, aft(66), 6, [0.76, 0.86]);
  }
  if (refit)
    for (const [side, s0, s1, t0, t1] of [
      [1, 22, 28.5, 0.3, 0.42],
      [-1, 14.5, 19.5, 0.36, 0.45],
      [-1, 53, 58, 0.4, 0.5],
      [1, 96, 102, 0.8, 0.9],
      [-1, 104, 109, 0.72, 0.84],
    ])
      patch(p, hull, side, [s0, s1], [t0, t1], found ? shade : fresh);
  seats(p, o.mounts, { 'missile-bay': [13, 12], 'missile-rack': [12.8, 7.4], sensors: [18.6, 9.8, 3.4] });

  if (refit) {
    blister(p, { s: [64, 88], z: [4.6, 12.3], wide: 11, seed: 'bridge', panes: 13, brow: o.brow, lit });
    blister(p, { s: [70.5, 77.5], z: [11.6, 14], wide: 4.6, seed: 'lookout', panes: 7, arc: 2.4, fore: 0.45, lit });
    // The missile bay, in a belly of its own under the keel.
    const belly = body([[51, 7.2, -3, -9.9, -6], [93, 7.2, -3, -9.9, -6]], { nose: 12, tail: 18, square: 3.2 }); // prettier-ignore
    glaze(p, belly, { seed: 'belly', strakes: 9, pitch: 1.75, dip: 1, wear: 0.2 });
  } else blister(p, { s: [49, 67], z: [4.6, 10.6], wide: 9.8, seed: 'bridge', panes: 9, brow: o.brow, lit });

  const engine = refit ? { r: 3.9, y: 11, s: 65 } : { r: 2.95, y: 9, s: 57 };
  for (const side of sides) {
    const form = pod(p, {
      s: [engine.s, o.metres],
      y: side * engine.y,
      z: 0.2,
      r: engine.r,
      seed: `pod ${side}`,
      glaze: refit
        ? {
            wear: found ? 0.3 : 0.12,
            gone: found && side < 0 ? podWounds : [],
            paint: (s, t, half) => (side < 0 && inside(podWounds, s, t, half) ? fresh : undefined),
          }
        : {},
    });
    if (found && side < 0) bones(p, form, podWounds);
    band(p, form, o.metres - 13, o.metres - 11.6, o.crew);
    vents(p, form, side, engine.s + 12, 7, [0.42, 0.72]);
    // Saddles hold the pod close to the body.
    for (const s of [aft(70), aft(82)])
      lump(p, [s, s + 9], [side * engine.y * 0.62, engine.y * 0.6], [-0.9, 1.9], shade);
  }
  return p.b.geometry();
}

export const geometry = (state: State = 'repaired') =>
  build({ metres: 120, mounts: spec.mounts, crew: crews.urakari, brow: 0.3, refit: state });
