import { HullBuilder } from '../aurora/mesh';
import { sides } from '../hull-kit';
import { spec } from './drazzan-pod.data';
import { back, bark, blend, bronze, bud, claw, ember, hollow, horn, lay, leaf, nest, spot, type Husk } from './drazzan-kit'; // prettier-ignore

// The boarding pod, 16 m, in metres: a seed with twenty raiders in it. The
// tip is a bud. It bores into a wall, foam closes the hole, and the bud opens.
const k = 400 / 16;
export const form: Husk = {
  k,
  cuts: [
    [4.7, 2.62, 2.62, -2.62, 0],
    [6.4, 3.12, 3.12, -3.12, 0],
    [8.8, 3.34, 3.34, -3.34, 0],
    [11.2, 3.1, 3.1, -3.1, 0],
    [13.4, 2.42, 2.42, -2.42, 0],
    [15, 1.68, 1.68, -1.68, 0],
    [15.75, 1.36, 1.36, -1.36, 0],
    [16, 1.2, 1.2, -1.2, 0],
  ],
  ridges: [0, 0.2, 0.4, 0.6, 0.8, 1].map((turn) => [turn, 0.11, 0.07]),
  rings: { pitch: 0.75, deep: 0.04, swell: 0.05, every: 4 },
  stern: [
    [0, 0.92],
    [0.12, 0.84],
    [1.3, 0.78],
    [1.3, 0],
  ],
};
const skin = blend(bronze, horn, 0.5);

export function geometry() {
  const b = new HullBuilder();
  lay(b, form, { paint: skin, leaks: 5, seed: 'drazzan pod', n: 30 });
  bud(
    b,
    k,
    [
      [0, 0, 0, 0],
      [0.35, 0.62, 0.62, 0],
      [1.3, 1.36, 1.36, 0],
      [2.9, 2.06, 2.06, 0],
      [4.7, 2.5, 2.5, 0],
      [5.3, 2.74, 2.74, 0],
    ],
    { petals: 6, twist: 0.9, deep: 0.05, paint: blend(skin, bronze, 0.3), light: leaf },
  );
  const [[y, z]] = spec.drives;
  ember(b, spec.lips, y, z, 0.8 * k, 0.6 * k, leaf, bark, 22);

  for (const side of sides) {
    // Barbs lie flat round the widest part. They hold her in the hole she made.
    for (const turn of [0.1, 0.3, 0.5, 0.7, 0.9]) {
      const root = spot(form, 7.6, turn, -0.25, side),
        [rise, tip] = [spot(form, 8.7, turn, 0.03, side), spot(form, 10.3, turn, 0.14, side)];
      const knot = (t: number, o: number[], wide: number, thick: number) =>
        [t, (200 - o[0]) / k, o[1] / k, o[2] / k, wide, thick] as const;
      claw(
        b,
        k,
        [[...knot(0, root.o, 0.75, 0.5)], [...knot(1, rise.o, 0.5, 0.36)], [...knot(2, tip.o, 0, 0)]],
        root.u,
        {
          paint: blend(skin, horn, 0.55),
          rings: 5,
          n: 10,
        },
      );
    }
    for (const turn of [0.2, 0.4, 0.6, 0.8]) {
      const { s, out } = back(form, 12.4);
      nest(b, spot(form, s, turn, out + 0.02, side), [0.2 * k, 0.17 * k], {
        paint: skin,
        floor: hollow,
        n: 14,
        high: 0.8,
      });
    }
  }
  return b.geometry();
}
