import { HullBuilder } from '../aurora/mesh';
import { sides } from '../hull-kit';
import { spec } from './drazzan-shuttle.data';
import { back, bark, blend, bronze, bud, claw, ember, hollow, horn, lay, leaf, nest, nests, seats, spot, type Husk, type Knot } from './drazzan-kit'; // prettier-ignore

// The shuttle, 30 m, in metres. She has the skin of the pod on the body of a
// beetle: a collar in front, a pair of wing cases with a furrow between them,
// and three pairs of legs to stand on. In front the bud opens and is the ramp.
const k = 400 / 30;
export const form: Husk = {
  k,
  cuts: [
    [3, 3.1, 1.75, -1.6, 0.05],
    [4.6, 4.3, 2.55, -2.05, 0.05],
    [6.6, 5.1, 3.25, -2.45, 0.05],
    [8.4, 5.2, 3.5, -2.6, 0],
    [9.6, 5.15, 3.5, -2.65, 0],
    [11, 5.9, 4.15, -2.9, 0],
    [14, 6.7, 4.85, -3.2, 0],
    [18, 6.85, 4.95, -3.3, 0],
    [22, 6.3, 4.5, -3.1, 0],
    [25.6, 5, 3.6, -2.6, 0],
    [28.4, 3.5, 2.55, -2, 0.05],
    [29.6, 2.75, 2, -1.65, 0.05],
    [30, 2.5, 1.8, -1.5, 0.05],
  ],
  // The first is the furrow, so it goes down.
  ridges: [
    [0, -0.42, 0.028],
    [0.1, 0.16, 0.05],
    [0.24, 0.16, 0.045],
    [0.37, 0.14, 0.04],
    [0.72, 0.12, 0.05],
  ],
  lag: 1.5,
  rings: { pitch: 1.15, deep: 0.05, swell: 0.07, every: 4 },
  stern: [
    [0, 0.94],
    [0.18, 0.87],
    [1.7, 0.8],
    [1.7, 0],
  ],
};
const skin = blend(bronze, horn, 0.38);

export function geometry() {
  const b = new HullBuilder(),
    guns = seats(spec.mounts, 30);
  lay(b, form, { paint: skin, leaks: 6, seed: 'drazzan shuttle', n: 18, seats: guns });
  nests(b, guns, skin);
  bud(
    b,
    k,
    [
      [0, 0, 0, -0.35],
      [0.3, 0.95, 0.5, -0.32],
      [1, 1.85, 0.95, -0.2],
      [2, 2.55, 1.32, -0.05],
      [3, 3, 1.6, 0.05],
      [3.7, 3.55, 1.88, 0.08],
    ],
    { petals: 6, twist: 0.5, deep: 0.05, paint: blend(skin, bronze, 0.4), light: leaf },
  );
  const [[y, z]] = spec.drives;
  for (const side of sides) {
    ember(b, spec.lips, side * y, z, 0.86 * k, 0.8 * k, leaf, bark, 20);
    // The legs are folded under her in flight.
    for (const [s, turn, reach] of [
      [9.4, 0.66, 1],
      [14, 0.68, 1.25],
      [19, 0.68, 1.25],
    ]) {
      const { o } = spot(form, s, turn, -0.3, side);
      const [x, ry, rz] = [(200 - o[0]) / k, o[1] / k, o[2] / k];
      const leg: Knot[] = [
        [0, x, ry, rz, 1.1, 0.8],
        [1, x + 0.7 * reach, ry + side * 0.55 * reach, rz - 0.5, 0.85, 0.62],
        [2, x + 2 * reach, ry + side * 0.4 * reach, rz - 0.95, 0.55, 0.42],
        [3, x + 3.6 * reach, ry - side * 0.7 * reach, rz - 1.1, 0, 0],
      ];
      claw(b, k, leg, [0, 0, 1], { paint: blend(skin, horn, 0.6), rings: 4, n: 7 });
    }
    for (let i = 0; i < 5; i++) {
      const { s, out } = back(form, 11 + i * 2.9);
      nest(b, spot(form, s, 0.56, out + 0.03, side), [0.26 * k, 0.2 * k], {
        paint: skin,
        floor: i % 2 ? hollow : leaf,
        glow: i % 2 ? 0 : 0.4,
        n: 10,
        high: 0.8,
      });
    }
  }
  return b.geometry();
}
