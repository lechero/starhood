import { HullBuilder } from '../aurora/mesh';
import { at, sides, U } from '../hull-kit';
import { spec } from './drazzan-cruiser.data';
import { back, bark, blend, bronze, cold, egg, ember, hollow, lay, leaf, lid, nest, nests, olive, seats, spot, type Husk } from './drazzan-kit'; // prettier-ignore

// The raiding cruiser, 3,100 m, so a thousandth is 3.1 m. One closed almond,
// nearly half as wide as she is long and only 300 m high. Long soft ridges
// run from bow to stern, as on the skin of the nut, and her engines and her
// brakes lie deep in folds. From far away she looks like something good to eat.
export const form: Husk = {
  k: U,
  cuts: [
    [0, 0, -1, -1, -1],
    [10, 20, 4, -7, -1],
    [40, 54, 11, -14, -1],
    [100, 100, 20, -22, -1],
    [200, 157, 29, -31, 0],
    [320, 205, 35, -37, 0],
    [450, 232, 39, -41, 0],
    [560, 237, 41, -42, 0],
    [680, 226, 40, -41, 0],
    [790, 194, 37, -38, 0],
    [880, 146, 32, -33, 0],
    [950, 98, 26, -27, 0],
    [985, 69, 21, -23, 0],
    [1000, 56, 18, -20, 0],
  ],
  ridges: [
    [0, 3.2, 0.026],
    [0.095, 3.4, 0.024],
    [0.185, 3.4, 0.024],
    [0.272, 3.2, 0.022],
    [0.355, 2.8, 0.02],
    [0.66, 2.6, 0.022],
    [0.76, 2.6, 0.024],
    [0.86, 2.6, 0.026],
  ],
  lag: 46,
  rings: { pitch: 20, deep: 0.8, swell: 1.2, every: 5 },
  slits: [{ from: 320, to: 730, high: 7, deep: 90 }],
  stern: [
    [0, 0.93],
    [6, 0.87],
    [30, 0.83],
    [56, 0.78],
    [56, 0],
  ],
};

export function geometry() {
  const b = new HullBuilder(),
    guns = seats(spec.mounts, 3100);
  lay(b, form, { paint: olive, tail: blend(olive, bronze, 0.75), line: 0.6,
    leaks: 5, seed: 'drazzan cruiser', n: 36, seats: guns }); // prettier-ignore
  nests(b, guns, blend(olive, bronze, 0.3));

  for (const [y, z] of spec.drives)
    for (const side of y ? sides : [1]) ember(b, at(966), side * y, z, y ? 3.5 : 4.4, 8, cold, bark);

  for (const side of sides) {
    // Brake thrusters in folds about the bow, open to the front.
    for (const [s, turn] of [
      [96, 0.12],
      [120, 0.33],
      [120, 0.66],
      [96, 0.86],
    ]) {
      const place = back(form, s),
        fold = spot(form, place.s, turn, place.out + 0.2, side);
      nest(b, fold, [2.1, 2.1], { paint: olive, floor: blend(cold, hollow, 0.55), glow: 0.1, n: 14, high: 0.25 });
      lid(b, fold, 2.3, 2.1, blend(olive, bark, 0.15), 10);
    }
    // The hall behind the slit: fighters asleep in a row under small lamps.
    for (let i = 0; i < 14; i++) {
      const { o } = spot(form, 372 + i * 24, 0.5, 0, side);
      egg(b, [o[0], o[1] - side * 12, o[2] - 1.5], [1.5, 1.2, 0.3], blend(bronze, hollow, 0.3), 0, 7);
      if (i % 2) egg(b, [o[0], o[1] - side * 30, o[2] + 1.3], [1.6, 0.3, 0.22], leaf, 1.3, 6);
    }
    // Breathing holes in the valleys between the ridges, 20 m across.
    for (const [turn, from, n] of [
      [0.314, 200, 18],
      [0.228, 260, 14],
      [0.6, 180, 18],
    ])
      for (let i = 0; i < n; i++) {
        if ((i * 7) % 5 === 3) continue;
        const { s, out } = back(form, from + i * 34);
        const lit = i % 6 === 2,
          r = i % 3 ? 0.9 : 1.25;
        nest(b, spot(form, s, turn, out, side), [r, r * 0.75], {
          paint: blend(olive, bark, 0.25),
          floor: lit ? leaf : hollow,
          glow: lit ? 0.6 : 0,
          n: 7,
          high: 0.16,
          sink: 0.7,
        });
      }
  }
  return b.geometry();
}
