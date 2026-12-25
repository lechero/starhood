import { HullBuilder } from '../aurora/mesh';
import { sides } from '../hull-kit';
import { spec } from './drazzan-gunship.data';
import { back, bark, blend, claw, ember, hollow, horn, lay, leaf, nest, nests, seats, spot, type Husk, type Knot } from './drazzan-kit'; // prettier-ignore

// The gunship, 56 m, in metres: a flat ray of black horn. She has the split
// bow of the destroyer and the engines of the fighter, and four hooked blades
// on each side that lie one behind the other, like the legs of a crab.
const k = 400 / 56;
export const form: Husk = {
  k,
  cuts: [
    [0, 1, -2.1, -2.1, -2.1],
    [1.6, 1.9, -1, -2.6, -1.9],
    [5, 3.1, 0.6, -2.7, -1.1],
    [10, 4.5, 1.9, -2.7, -0.5],
    [16, 6.9, 2.9, -2.8, -0.15],
    [23, 9.6, 3.5, -2.9, 0],
    [31, 10.4, 3.7, -2.9, 0],
    [39, 9.2, 3.5, -2.7, 0],
    [44.5, 6, 2.4, -2.3, 0],
    [48.5, 3.4, 1.4, -1.5, 0.1],
    [51, 1.4, 0.7, -0.6, 0.1],
    [52, 0, 0.1, 0.1, 0.1],
  ],
  split: [
    [0, 1, 1],
    [1.6, 1.05, 1],
    [5, 0.7, 0.95],
    [8.5, 0, 0.55],
    [14, 0, 0.2],
    [21, 0, 0],
    [52, 0, 0],
  ],
  ridges: [
    [0.14, 0.3, 0.045],
    [0.3, 0.3, 0.045],
    [0.72, 0.2, 0.05],
  ],
  lag: 3.4,
  rings: { pitch: 2.5, deep: 0.2, swell: 0.12, every: 3 },
};
// The engines lie side by side with no tail between them: apart, with a tail
// for a mouth, they looked like the eyes of a face.
const drives: Husk = {
  k,
  cuts: [
    [30, 4, 0.6, 0.6, 0.6],
    [33, 5.4, 1.9, -0.6, 0.8],
    [37, 6.7, 3.6, -1.7, 1],
    [43, 7, 3.95, -2.05, 0.95],
    [50, 6.7, 3.7, -1.8, 0.95],
    [54.4, 6.3, 3.2, -1.3, 0.95],
    [56, 6.05, 2.9, -1, 0.95],
  ],
  split: [
    [30, 4, 1],
    [33, 2, 1],
    [37, 0.8, 1],
    [43, 0.35, 1],
    [50, 0.6, 1],
    [54.4, 0.9, 1],
    [56, 1.15, 1],
  ],
  rings: { pitch: 2.6, deep: 0.14, swell: 0.1, every: 3 },
  stern: [
    [0, 0.94],
    [0.35, 0.87],
    [3.6, 0.82],
    [3.6, 0],
  ],
};
// The blades from the bow aft: out of the shoulder, round, and down to a hook.
const blades: Knot[][] = [
  [18.5, 4.4, 15.6, 12.5],
  [25.5, 6.4, 18.5, 12.3],
  [32.5, 6.8, 18.8, 11.3],
  [39.5, 6.2, 17.2, 9.7],
].map(([s, root, reach, hook]) => {
  const out = reach - root;
  return [
    [0, s, root, 0.4, 6.4, 1.5],
    [1, s - 0.8, root + 0.5 * out, 1.7, 5, 1.05],
    [2, s - 0.3 * hook, root + 0.86 * out, 1.4, 3.5, 0.75],
    [3, s - 0.62 * hook, reach, -0.7, 2, 0.5],
    [4, s - hook, reach - 1.2, -3.7, 0, 0],
  ];
});
// The fins stand in a fan, the highest in the middle. Two alone would be horns.
const fins = [
  [41.5, 0, 0, 9.7, 53.6],
  [41, 3, 1.9, 7.8, 53],
  [40.5, 6.2, 4.6, 5.6, 52],
].map(([s, root, out, top, tip]): Knot[] => [
  [0, s, root, 1.6, 7, 1.2],
  [1, s + 0.32 * (tip - s), root + 0.3 * out, 1.6 + 0.45 * (top - 1.6), 4.4, 0.85],
  [2, s + 0.64 * (tip - s), root + 0.66 * out, 1.6 + 0.8 * (top - 1.6), 2.3, 0.5],
  [3, tip, root + out, top, 0, 0],
]);

export function geometry() {
  const b = new HullBuilder(),
    guns = seats(spec.mounts, 56),
    pale = blend(horn, 0x77736a, 0.34);
  lay(b, form, { paint: pale, dark: hollow, leaks: 3, seed: 'drazzan gunship', n: 18, seats: guns });
  lay(b, drives, { paint: blend(pale, horn, 0.3), dark: hollow, seed: 'drazzan gunship drives', n: 12 });
  nests(b, guns, pale);
  const [[y, z]] = spec.drives;
  for (const side of sides) {
    const flip = (knots: Knot[]) => knots.map(([t, s, v, w, wide, thick]): Knot => [t, s, side * v, w, wide, thick]);
    for (const blade of blades)
      claw(b, k, flip(blade), [0, 0, 1], { paint: pale, dark: hollow, rings: 6, n: 9, veins: [0.3, 0.5, 0.7] });
    // The middle fin is on the middle line, so it is grown once.
    for (const fin of side > 0 ? fins : fins.slice(1))
      claw(b, k, flip(fin), [0, side, 0], { paint: pale, dark: hollow, rings: 5, n: 9, veins: [0.3, 0.7] });
    // Short claws hold each box of missiles, as an insect holds what it caught.
    const [, y0] = spec.mounts.find((mount) => mount.id === 'rack')!.at.map((v) => v / k);
    for (const s of [24.4, 29.6])
      claw(
        b,
        k,
        flip([
          [0, s, y0 + 3.3, -1.4, 1.5, 0.9],
          [1, s - 0.3, y0 + 4.1, -3.2, 1.1, 0.6],
          [2, s - 0.6, y0 + 3.4, -4.6, 0.7, 0.4],
          [3, s - 0.9, y0 + 1.4, -5, 0, 0],
        ]),
        [0, side, 0],
        { paint: horn, dark: hollow, rings: 4, n: 7 },
      );
    ember(b, spec.lips, side * y, z, 1.5 * k, 1.5 * k, leaf, bark, 22);
    // Five thin petals lie over each engine. They turn a round eye into a whorl.
    const lip = (200 - spec.lips) / k;
    for (let i = 0; i < 5; i++) {
      const petal = [
        [1.5, 0, 0.4],
        [1.05, 0.35, 0.34],
        [0.55, 0.85, 0.22],
        [0.06, 1.4, 0],
      ].map(([r, twist, wide], t): Knot => {
        const a = (i * Math.PI * 2) / 5 + twist;
        return [t, lip - 0.55, y / k + r * Math.cos(a), z / k + r * Math.sin(a), wide, 0.4 * wide];
      });
      claw(b, k, flip(petal), [1, 0, 0], { paint: bark, dark: hollow, rings: 3, n: 6 });
    }
    for (const s of [27, 33, 39]) {
      const at = back(form, s);
      nest(b, spot(form, at.s, 0.4, at.out + 0.05, side), [0.5 * k, 0.4 * k], {
        paint: horn,
        floor: leaf,
        glow: 0.3,
        n: 10,
        high: 0.8,
      });
    }
  }
  return b.geometry();
}
