import { sides } from '../hull-kit';
import { moved, panel, upon, upright, yard, type Yard } from '../new-species/craft-kit';
import {
  bed,
  engines,
  crest,
  flank,
  foot,
  hull,
  lamp,
  lay,
  navy,
  paint,
  plate,
  rounded,
  sail,
  spar,
  stripe,
  twin,
  type Coat,
} from './navy-kit';

// The Royal Favor, 140 m, the yacht of House Astor. A swan: a long neck that
// lifts at the bow, a full breast, and two wings held high. A garbage pilot
// knows her at one look. She is also the fastest ship in the Principality, so
// two engines that belong on a ship three times her size are faired into her
// flanks. Everything is in metres.

const WHITE = 0xe8e6de,
  SHELL = 0xd6d4cb,
  GOLD = 0xd9bd80;
/** White and pale gold over dark blue. */
const royal: Coat = { ...navy, plates: [SHELL, WHITE, WHITE, WHITE, SHELL, GOLD], band: GOLD, trim: GOLD };

// Station, half beam, crown, keel, the height of the widest line, how square.
const swan = [
  [0, 0.14, 4.3, 4, 4.15, 2],
  [5, 0.9, 4.7, 2.7, 3.7, 2],
  [18, 2, 4.1, -0.4, 2, 2],
  [34, 3.5, 4.2, -3.1, 0.6, 2.1],
  [52, 5.4, 5.1, -5, 0, 2.2],
  [74, 7.1, 6.1, -6, -0.2, 2.3],
  [98, 7.2, 6, -5.8, 0, 2.3],
  [118, 5.4, 4.6, -4, 0.3, 2.2],
  [131, 2.6, 2.6, -1.4, 0.6, 2],
];
// The promenade deck, a house of tall windows along her back.
const gallery = [
  [31, 0.5, 4.5, 3, 3.8, 2],
  [38, 2.4, 7, 3, 4.6, 2.3],
  [50, 3.9, 8.7, 3.4, 5.2, 2.7],
  [70, 4.6, 9.5, 4, 5.6, 2.9],
  [88, 4.2, 9.1, 4, 5.5, 2.7],
  [100, 2.6, 7.4, 4, 5.2, 2.3],
  [107, 0.6, 5.6, 4.2, 4.9, 2],
];
const OUT = 9;
const cowl = [
  [60, 0.3],
  [68, 2.6],
  [82, 4.9],
  [100, 5.75],
  [122.5, 5.75],
].map(([s, r]) => [s, r, r - 0.2, -r - 0.2, -0.2, 2]);
// Metres out, leading and trailing station, thickness and height.
const wing: [number, number, number, number, number][] = [
  [8, 63, 117, 2.8, 0.6],
  [14, 75, 120, 2, 1.1],
  [19, 88, 125, 1.4, 3.6],
  [23, 101, 130, 1, 8],
  [25.2, 113, 134.5, 0.7, 13.6],
  [26, 124, 139, 0.3, 19.2],
];

export function geometry(coat: Coat = royal) {
  const y = yard(140),
    body = hull(y, swan, rounded(14)),
    house = hull(y, gallery, rounded(12)),
    pods = twin(y, cowl, rounded(10), OUT),
    sheet = sail(y, wing, true);
  lay(body, (_, face) => (face < 6 ? paint.blue : WHITE), { step: 3, tail: paint.recess });
  lay(house, WHITE, { step: 3 });
  lay(pods, (_, face) => (face < 4 || face > 15 ? paint.blue : WHITE), { step: 3.5 });
  lay(sheet, (a, face) => (face > 2 ? paint.blue : a > 24.4 ? GOLD : WHITE), { step: 0.5 });

  // Gold runs from the beak along the breast, and up the front of each wing.
  stripe(body, [1, 129], 6, 0.36, 0.06, GOLD, { run: 5 });
  stripe(body, [3, 60], 9.4, 0.14, 0.05, GOLD, { run: 5 });
  stripe(sheet, [8.4, 25.5], 0.45, 0.5, 0.07, GOLD, { run: 1.2 });
  stripe(pods, [70, 122], 5, 0.3, 0.06, GOLD, { run: 5 });
  // Broad plates that hardly show, and feathers along the after edge of the wings.
  const thin = { corner: 0.6, step: 2.6 };
  const skin = (s0: number, s1: number, t0: number, t1: number, tint: number) =>
    plate(body, { a: [s0, s1], t: [t0, t1], lift: [0.06, 0.16], tint, ...thin });
  [6, 13, 21, 30, 40, 50].forEach((s, i, all) => {
    const end = all[i + 1] ?? 60;
    skin(s, end - 0.3, 6.35, 9.1, i % 3 === 1 ? SHELL : WHITE);
    skin(s, end - 0.3, 9.65, 12.4, i % 3 === 2 ? SHELL : WHITE);
    skin(s, end - 0.3, 2.2, 5.6, i % 2 ? 0x1d2b3e : paint.blue);
  });
  [60, 76, 92, 108].forEach((s, i) => skin(s, s + 15.7, 0.3, 3.8, i % 2 ? 0x1d2b3e : paint.blue));
  for (let i = 0; i < 15; i++) {
    const a = 9.4 + i * 1.08;
    plate(sheet, { a: [a, a + 1.3], t: [1.52, 2.98], lift: [0.05, 0.2], tint: i % 4 === 3 ? GOLD : i % 2 ? SHELL : WHITE, corner: 0.3, step: 0.7 }); // prettier-ignore
    plate(sheet, { a: [a, a + 1], t: [4.06, 5.3], lift: [0.05, 0.12], tint: i % 2 ? 0x1d2b3e : 0x2c4060, corner: 0.3, step: 0.7 }); // prettier-ignore
  }
  for (let i = 0; i < 4; i++) plate(sheet, { a: [9.6 + i * 3.6, 12.8 + i * 3.6], t: [1.04, 1.46], lift: [0.05, 0.13], tint: i % 2 ? SHELL : WHITE, corner: 0.5, step: 0.7 }); // prettier-ignore

  // Tall windows, one after the other, between two lines of gold.
  for (let s = 42; s < 97; s += 1.75) {
    const t: [number, number] = [house.level(s, 5.3), house.level(s, 7.5 + 0.9 * Math.sin(((s - 40) / 60) * Math.PI))];
    plate(house, { a: [s, s + 1.12], t, lift: [0.1, 0.1], tint: paint.window, corner: 0.25, step: 2, glow: 1.4 });
  }
  const line = (z: number) => {
    for (let s = 41; s < 97.5; s += 3) {
      const t = house.level(s + 1.5, z);
      stripe(house, [s, s + 3], t, 0.2, 0.16, GOLD, { run: 3 });
    }
  };
  line(4.85);
  // The bridge looks out over the neck, under a brow of gold.
  plate(house, { a: [34.6, 39.6], t: [7.2, 9.4], lift: [0.1, 0.14], tint: 0x17273d, step: 1.2, glow: 0.2 });
  plate(house, { a: [35, 39.2], t: [9.6, 14.4], lift: [0.1, 0.14], tint: 0x17273d, step: 1.2, glow: 0.2 });
  plate(house, { a: [39.8, 40.6], t: [6.6, 17.4], lift: [0.16, 0.2], tint: GOLD, step: 1 });
  for (let i = 0; i < 5; i++) plate(house, { a: [44 + i * 10.4, 53.8 + i * 10.4], t: [10.2, 13.8], lift: [0.06, 0.18], tint: i % 2 ? SHELL : WHITE, ...thin }); // prettier-ignore
  // A row of cabins under the promenade, along the neck.
  for (let s = 20; s < 55; s += 1.5) {
    const z = body.point(s, 7.6)[2];
    plate(body, { a: [s, s + 0.8], t: [body.level(s, z - 0.3), body.level(s, z + 0.4)], lift: [0.2, 0.2], tint: paint.window, glow: 1.3 }); // prettier-ignore
  }

  const two = sides.map((side) => ({ s: 140, y: side * OUT, z: -0.2, r: 5.3, long: 19 }));
  engines(y, two, coat, { ring: true });

  for (const side of sides) {
    door(y, side, coat);
    crest(y, flank(body, 45.5, 1.7, side, 0.24), 2.6, coat);
    // Guns that hide: a foot in the skin between two open leaves.
    port(y, pods.spot(98, 10, 0.25, side), coat);
    port(y, pods.spot(102, 0, 0.25, side), coat);
    bed(y, body.spot(57, 9.6, 0.5, side), 6.6, 3, 1, coat);
    bed(y, pods.spot(108, 2.6, 0.4, side), 7, 3.2, 1, coat);
    bed(y, sheet.spot(17.6, 1.4, 0.4, side), 7, 4, 0.8, coat);
    // The wings are lit from below at the root, and each tip has its lamp.
    for (let i = 0; i < 7; i++) lamp(y, sheet.spot(10 + i * 2, 5.7, 0.1, side), 0.5, paint.window);
    lamp(y, sheet.spot(25.8, 1.5, 0.1, side), 0.8, side > 0 ? paint.warn : 0x6fe39a);
  }
  port(y, body.spot(38, 0, 0.25), coat);
  port(y, body.spot(82, 0, 0.25), coat);
  bed(y, upright(y, 113, 0, 5.9, [0, 0, 1]), 19, 7.4, 2.4, coat);
  spar(y, [103.5, 0, 6], [106, 0, 12], 0.12, GOLD);
  lamp(y, upright(y, 0.9, 0, 4.42, [0.2, 0, 1]), 0.4, paint.engine);
  return y.done();
}
/** A foot for a small gun in the skin, with the two leaves that close over it. */
function port(y: Yard, p: ReturnType<typeof upright>, coat: Coat) {
  foot(y, p, 'S', coat, 1);
  for (const side of sides) {
    panel(y, moved(y, p, 0, side * 3.4), 6.4, 0.3, [-0.7, 0.75], coat.plates[1], { round: 0.1 });
    panel(y, moved(y, p, 0, side * 3.2), 6, 0.12, [-0.7, 0.6], coat.trim);
  }
}
/** The royal door: two leaves of blue in a frame of gold, and the ramp folded
 * up under it, as wide as a carpet, with its two rails. */
function door(y: Yard, side: number, coat: Coat) {
  const at = (s: number, z: number, out = 0) => upon(y, s, side * (5.42 + out), z, [0, side, 0]);
  panel(y, at(52.5, -0.4), 5.4, 5, [-1.6, 0.24], coat.plates[1], { round: 0.8, bevel: 0.1 });
  panel(y, at(52.5, 0), 4, 3.9, [0, 0.4], GOLD, { round: 1.4 });
  for (const v of sides) {
    panel(y, at(52.5 + v * 0.86, -0.1), 1.6, 3.3, [0, 0.5], paint.blue, { round: 0.7, bevel: 0.06 });
    panel(y, at(52.5 + v * 0.3, -0.3), 0.12, 0.7, [0, 0.62], GOLD);
    panel(y, at(52.5 + v * 2.35, 0.5), 0.3, 1, [0, 0.45], paint.window, { glow: 1.7 });
    panel(y, at(52.5 + v * 1.5, -2.55), 0.14, 0.9, [0, 0.62], GOLD);
  }
  panel(y, at(52.5, -2.55), 3.4, 0.8, [0, 0.5], 0x7c2434, { bevel: 0.06 });
}
