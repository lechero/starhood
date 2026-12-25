import { HullBuilder } from '../aurora/mesh';
import { random } from '../../lib/world/random';
import { sides } from '../hull-kit';
import { spec } from './drazzan-pod.data';
import type { Vec3 } from '../../lib/astro/kepler';
import { back, bark, blend, bronze, bud, claw, egg, ember, hollow, horn, lay, leaf, nest, spot, type Husk } from './drazzan-kit'; // prettier-ignore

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
const FOAM = 0xcfc8ae;

/** Through the wall: six petals bent back over it, a dark mouth, and the foam that closed the hole. */
function opened(b: HullBuilder) {
  const petals = 6,
    around = (r: number, turn: number): [number, number] => [r * Math.sin(turn), r * Math.cos(turn)];
  const ring = (s: number, r: number): Vec3[] =>
    Array.from({ length: 24 }, (_, i) => {
      const [y, z] = around(r, (i * Math.PI) / 12);
      return [200 - s * k, y * k, z * k];
    });
  b.shell([ring(4.75, 2.6), ring(4.5, 2.44), ring(4.6, 2.2)], blend(skin, bark, 0.4));
  b.shell([ring(4.6, 2.2), ring(6.6, 1.9)], hollow);
  // A membrane at the back of the mouth, brighter toward the middle.
  b.shell([ring(6.6, 1.9), ring(6.8, 1.5), ring(6.95, 1), ring(7.05, 0.5), ring(7.1, 0.01)], (j) => blend(hollow, leaf, 0.25 + 0.2 * j), { glow: (j) => 0.05 + 0.14 * j }); // prettier-ignore
  for (let i = 0; i < petals; i++) {
    const turn = ((i + 0.5) * Math.PI * 2) / petals;
    const knot = (t: number, s: number, r: number, wide: number, thick: number) =>
      [t, s, ...around(r, turn), wide, thick] as [number, number, number, number, number, number];
    const out: Vec3 = [0, ...around(1, turn)];
    claw(b, k, [knot(0, 4.75, 2.3, 2, 0.34), knot(1, 3.7, 2.9, 2.3, 0.3), knot(2, 3.1, 4, 1.7, 0.2), knot(3, 3.3, 5.2, 0, 0)], out, { paint: blend(skin, bronze, 0.3), rings: 9, n: 12, veins: [0.5] }); // prettier-ignore
  }
  const roll = random('foam');
  for (let i = 0; i < 90; i++) {
    const size = 0.2 + 0.42 * roll() ** 2,
      [y, z] = around(3 + 0.45 * roll(), ((i + roll()) * Math.PI * 2) / 90);
    egg(b, [200 - (5 + 1.1 * roll()) * k, y * k, z * k], [size * k * 0.8, size * k, size * k], FOAM, 0, 7);
  }
}

/** Shut for the flight, or open in the hole she made. */
export function geometry(open = false) {
  const b = new HullBuilder();
  lay(b, form, { paint: skin, leaks: 5, seed: 'drazzan pod', n: 30 });
  if (open) opened(b);
  else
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
