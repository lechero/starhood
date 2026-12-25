import { HullBuilder } from '../aurora/mesh';
import { sides } from '../hull-kit';
import { spec } from './drazzan-fighter.data';
import { bark, blend, bronze, claw, egg, ember, horn, lay, leaf, type Husk, type Knot } from './drazzan-kit';

// The fighter, 23 m, in metres. Two scythes of horn grow out of a small ringed
// body and reach past its beak. Nobody can look out of her: there is no
// window, and no human could sit where the pilot does.
const k = 400 / 23;
export const form: Husk = {
  k,
  cuts: [
    [5.6, 0, -0.75, -0.75, -0.75],
    [6.1, 0.2, -0.22, -0.8, -0.52],
    [7.4, 0.5, 0.36, -0.82, -0.25],
    [9.4, 0.92, 0.98, -0.95, -0.05],
    [11.8, 1.42, 1.55, -1.15, 0.05],
    [14.4, 1.82, 1.86, -1.28, 0.1],
    [17, 1.86, 1.72, -1.26, 0.1],
    [19.4, 1.5, 1.3, -1.08, 0.1],
    [21, 1.1, 0.95, -0.86, 0.06],
    [22, 0.62, 0.55, -0.48, 0.04],
    [22.4, 0.3, 0.28, -0.22, 0.03],
    [22.5, 0, 0.03, 0.03, 0.03],
  ],
  ridges: [
    [0, 0.12, 0.05],
    [0.3, 0.1, 0.045],
  ],
  lag: 1.1,
  rings: { pitch: 0.98, deep: 0.045, swell: 0.06, every: 4 },
};
// A pair of swellings behind the shoulders, and an engine deep in each.
const drives: Husk = {
  k,
  cuts: [
    [13.6, 2.3, 0.35, 0.35, 0.35],
    [14.4, 2.75, 0.8, -0.2, 0.3],
    [16, 3.2, 1.15, -0.75, 0.2],
    [18.4, 3.36, 1.24, -0.98, 0.13],
    [20.8, 3.24, 1.12, -0.88, 0.12],
    [22.4, 3.04, 0.95, -0.72, 0.12],
    [23, 2.9, 0.82, -0.59, 0.12],
  ],
  split: [
    [13.6, 2.3, 1],
    [14.4, 1.85, 1],
    [16, 1.32, 1],
    [18.4, 1.08, 1],
    [20.8, 1.12, 1],
    [22.4, 1.28, 1],
    [23, 1.42, 1],
  ],
  rings: { pitch: 1.05, deep: 0.04, swell: 0.05, every: 4 },
  stern: [
    [0, 0.94],
    [0.14, 0.88],
    [1.5, 0.84],
    [1.5, 0],
  ],
};
// The scythe: out from the shoulder, round, and forward to a point.
const blade: Knot[] = [
  [0, 16.6, 0.6, 0.2, 6.6, 1.9],
  [1, 16.3, 3, 0.75, 5.6, 1.3],
  [2, 14.6, 5.9, 1.05, 4.3, 0.95],
  [3, 11.2, 7.6, 0.75, 3.1, 0.7],
  [4, 6, 7.65, -0.55, 1.9, 0.48],
  [5, 0, 5.6, -2.35, 0, 0],
];

export function geometry() {
  const b = new HullBuilder();
  lay(b, form, { paint: bronze, leaks: 3, seed: 'drazzan fighter', n: 14 });
  lay(b, drives, { paint: blend(bronze, bark, 0.25), seed: 'drazzan fighter drives', n: 12 });
  for (const side of sides) {
    const flip = blade.map(([t, s, y, z, wide, thick]): Knot => [t, s, side * y, z, wide, thick]);
    claw(b, k, flip, [0, 0, 1], { paint: bronze, rings: 19, n: 10, veins: [0.23, 0.42, 0.58, 0.77] });
    // Dark pods sit where the scythe leaves the body.
    egg(b, [200 - 12.6 * k, side * 3 * k, -0.15 * k], [2.7 * k, 0.86 * k, 0.72 * k], horn, 0, 16);
    const [[y, z]] = spec.drives;
    ember(b, spec.lips, side * y, z, 0.62 * k, 0.6 * k, leaf, bark, 18);
  }
  return b.geometry();
}
