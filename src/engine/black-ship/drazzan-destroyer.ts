import { HullBuilder } from '../aurora/mesh';
import { at, sides, U } from '../hull-kit';
import { spec } from './drazzan-destroyer.data';
import {
  back,
  bark,
  blend,
  bronze,
  egg,
  ember,
  hollow,
  lay,
  leaf,
  nest,
  nests,
  seats,
  spot,
  type Husk,
} from './drazzan-kit';

// The raiding destroyer, 2,000 m, so a thousandth is two metres. One long
// shell bends down to the bow like a finger, and there it opens into two
// hooked points. She sets the look of the whole fleet: fine rings, a soft
// ridge, a slit for the hangar, and lids behind the guns.
export const form: Husk = {
  k: U,
  cuts: [
    [0, 36, -84, -84, -84],
    [18, 58, -62, -80, -72],
    [60, 90, -29, -62, -46],
    [120, 115, -2, -48, -25],
    [210, 133, 20, -43, -12],
    [300, 147, 39, -40, 0],
    [410, 172, 58, -37, 9],
    [530, 192, 70, -35, 16],
    [650, 195, 73, -34, 20],
    [770, 174, 71, -33, 20],
    [880, 132, 64, -32, 17],
    [950, 96, 57, -31, 14],
    [986, 74, 52, -29, 12],
    [1000, 62, 47, -26, 11],
  ],
  // The two points part at a fifth of her length, and the furrow between them runs on.
  split: [
    [0, 36, 1],
    [18, 42, 1],
    [60, 49, 1],
    [125, 42, 0.95],
    [190, 20, 0.7],
    [235, 0, 0.42],
    [320, 0, 0.16],
    [430, 0, 0],
    [1000, 0, 0],
  ],
  ridges: [
    [0.11, 3.4, 0.035],
    [0.23, 3.6, 0.03],
    [0.36, 4, 0.03],
    [0.8, 3, 0.03],
  ],
  lag: 34,
  rings: { pitch: 17.5, deep: 1.7, swell: 2.6, every: 6 },
  slits: [{ from: 420, to: 660, high: 8, deep: 60 }],
  stern: [
    [0, 0.94],
    [6, 0.89],
    [40, 0.84],
    [66, 0.78],
    [66, 0],
  ],
};

export function geometry() {
  const b = new HullBuilder();
  const guns = seats(spec.mounts, 2000);
  lay(b, form, { paint: bronze, leaks: 2, seed: 'drazzan destroyer', n: 24, seats: guns });
  nests(b, guns, bronze);

  // Two engines, one above the other, at the bottom of the hollow stern.
  for (const [y, z] of spec.drives) ember(b, at(962), y, z, 6.4, 9, leaf, bark);

  // Behind the slit: the hall that runs through her, with fighters asleep in it.
  for (const side of sides)
    for (let i = 0; i < 9; i++) {
      const { o } = spot(form, 456 + i * 21, 0.5, 0, side);
      egg(b, [o[0], o[1] - side * 13, o[2] - 1.6], [2.3, 1.6, 0.5], blend(bronze, hollow, 0.4), 0, 8);
      egg(b, [o[0] - 4.2, o[1] - side * 20, o[2] + 1.6], [1.5, 0.3, 0.3], leaf, 1.4, 6);
    }

  // Breathing holes along the flank, 14 m across. They are what shows her size.
  for (const side of sides)
    for (let i = 0; i < 20; i++) {
      const { s, out } = back(form, 240 + i * 36),
        r = i % 3 ? 1.1 : 1.5;
      if (i % 9 === 4) continue;
      nest(b, spot(form, s, 0.62, out, side), [r, r * 0.8], {
        paint: blend(bronze, bark, 0.3),
        floor: i % 4 === 1 ? leaf : hollow,
        glow: i % 4 === 1 ? 0.7 : 0,
        n: 8,
        high: 0.3,
        sink: 1.6,
      });
    }
  return b.geometry();
}
