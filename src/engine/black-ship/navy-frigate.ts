import type { Vec3 } from '../../lib/astro/kepler';
import { sides, stops } from '../hull-kit';
import { moved, panel, upright, yard } from '../new-species/craft-kit';
import {
  belt,
  bridge,
  crest,
  cutRooms,
  engines,
  flank,
  foot,
  hull,
  lamp,
  launcher,
  lay,
  navy,
  paint,
  plate,
  plating,
  room,
  rounded,
  sail,
  windows,
  type Area,
  type Coat,
  type Room,
} from './navy-kit';

// The Navy frigate, 300 m, the smallest true warship of the Principality.
// She is hunched like an armadillo: hoops of plate over a round back, a
// pointed snout, short wings low on both sides and two square engines close
// together. One hull serves in four roles, and only the part on her belly
// changes. Everything is in metres.

// Station, half beam, crown, keel, the height of the widest line, and how square.
const shell = [
  [0, 1.2, -4.5, -9, -7, 2],
  [10, 9, 3, -15, -7, 2],
  [35, 23, 15, -22, -6, 2.1],
  [75, 37, 29, -27, -4, 2.2],
  [125, 46, 40, -30, -2, 2.3],
  [165, 49, 43, -31, -2, 2.3],
  [215, 45, 39, -29, -2, 2.3],
  [250, 36, 29, -23, -1, 2.5],
  [274, 28, 19, -16, 1, 3],
];
// Metres out, leading and trailing station, thickness and height.
const wing: [number, number, number, number, number][] = [
  [36, 118, 236, 13, -14],
  [56, 154, 240, 8.5, -16.5],
  [74, 192, 245, 3.6, -19],
  [80, 212, 245, 1.2, -20],
];
// A door in each side for a shuttle, and the wing below it is the apron.
const doors = sides.map((side): Room => ({ s: 178, y: 48.6, z: 1, side, w: 27, h: 13, deep: 24 }));
const WINDOWS = [
  [84, 158, 13.5],
  [198, 246, 13.5],
];
// Point defense: station, and how far round from the keel (0) to the crown (12).
const guns = [
  [52, 8.6],
  [212, 9.4],
  [96, 3],
  [222, 2.6],
];

export function geometry(coat: Coat = navy) {
  const y = yard(300),
    { x, m } = y,
    [under, over, , , , second] = coat.plates;
  const skin = hull(y, shell, rounded());
  lay(skin, (_, face) => (face < 6 ? paint.recess : under), { step: 5, tail: paint.recess });

  // Hoops over the back, each one out over the next, and long plates below.
  const hoops = stops([[14], [268]], 15.5);
  const bare: Area[] = [
    ...WINDOWS.map(([s0, s1, z]) => belt(skin, s0, s1, z - 2.4, z + 5.4)),
    belt(skin, 162, 194, -8.5, 10.5),
  ];
  const back = { lift: [0.7, 2] as [number, number], gap: 0.7, corner: 2.4, step: 8, from: 6, bands: [[204, 236]] as [number, number][] }; // prettier-ignore
  plating(skin, coat, { ...back, seed: 'frigate back', courses: [[10.35, 13.65], [8.4, 10.35]], long: hoops }); // prettier-ignore
  plating(skin, coat, { ...back, seed: 'frigate side', courses: [[6.9, 8.4], [6.05, 6.9], [5.2, 6.05]], long: hoops, bare }); // prettier-ignore
  plating(skin, { ...coat, plates: [under, under, over, second] }, { ...back, lift: [0.6, 1.3], seed: 'frigate keel', courses: [[-1.6, 1.6], [1.6, 3.4], [3.4, 5.2]], long: 34, bands: [] }); // prettier-ignore

  // The wings, with a line of lights along the leading edge.
  const sheet = sail(y, wing);
  lay(sheet, (_, face) => (face > 2 ? paint.recess : under));
  const laps = { gap: 0.6, corner: 1.8, from: 44, to: 79, lift: [0.15, 0.7] as [number, number] };
  plating(sheet, coat, { ...laps, seed: 'frigate wing', courses: [[1.02, 1.5], [1.5, 1.98], [2.04, 2.96]], long: 12, bands: [[69, 80]] }); // prettier-ignore
  plating(sheet, { ...coat, plates: [under, second] }, { ...laps, seed: 'frigate under wing', courses: [[4.04, 4.96], [5.02, 5.98]], long: 15 }); // prettier-ignore
  plating(sheet, coat, {
    ...laps,
    seed: 'frigate edge',
    courses: [
      [0.3, 0.97],
      [6.03, 6.7],
    ],
    long: 14,
  });
  for (const side of sides)
    for (let i = 0; i < 13; i++) lamp(y, sheet.spot(46 + i * 2.65, 0.24, 0.2, side), 1.3, paint.window, coat, i);

  // The shuttle doors go through the plates, so they come before the rest.
  cutRooms(y, doors);
  for (const door of doors) room(y, door, coat, { rim: 1.5, proud: 2.4, field: true });

  for (const [s0, s1, z] of WINDOWS) windows(skin, coat, { s: [s0, s1], z, decks: 2, step: 6, lift: 0.7 });
  for (const side of sides) {
    crest(y, flank(skin, 62, 1, side, 2.6), 13, coat);
    // Escape pods under the bow and the quarter, each behind a round hatch of 3 m.
    for (const [i, s] of [92, 99, 106, 113, 120, 127].entries()) {
      const hatch = skin.spot(s, 5.8, 1.5, side);
      panel(y, hatch, 3.8, 3.8, [-1.4, 0.2], over, { round: 1.6 });
      panel(y, hatch, 2.7, 2.7, [0, 0.45], i % 3 === 1 ? paint.pale : coat.trim, { round: 1.2, bevel: 0.2 });
    }
    // Thrusters to turn with, at the bow and on the quarter.
    for (const [s, t] of [
      [26, 6.2],
      [258, 7.6],
    ]) {
      const jets = skin.spot(s, t, 1.6, side);
      panel(y, jets, 8, 4.4, [-1.8, 0.3], over, { round: 0.8, bevel: 0.3 });
      for (const f of [-2.4, 0, 2.4]) panel(y, moved(y, jets, f, 0, 0.3), 1.5, 3, [0, 0.1], paint.engine, { glow: 0.9 }); // prettier-ignore
    }
  }

  // The bridge on the slope of the back, with two masts.
  bridge(y, { s: 90, z: 33, long: 30, wide: 27, high: 17 }, coat);
  for (const [v, high] of [
    [-3, 2.2],
    [3.4, 1.4],
  ]) {
    m.box(x(106), v, 49.6 + high / 2, 0.8, 0.8, high + 1, coat.trim);
    m.box(x(106), v, 49.8 + high, 0.7, 3.6, 0.4, over);
  }

  // Seats for the guns, and the two missile boxes with their red lamps.
  foot(y, upright(y, 64, 0, 31, [0, 0, 1]), 'M', coat, 7);
  for (const side of sides) {
    launcher(y, upright(y, 172, side * 15.5, 49, [0, 0, 1]), 42, 24, 12, coat);
    foot(y, upright(y, 192, side * 63, -11.4, [0, 0, 1]), 'M', coat, 5);
    for (const [s, t] of guns) foot(y, skin.spot(s, t, 2.4, side), 'S', coat, 3);
    panel(y, upright(y, 206, side * 56, -22.4, [0, 0, -1]), 9, 9, [-3.5, 0], over, { round: 1.5 });
  }
  // The bed on her belly for the part that makes the role.
  const bed = upright(y, 150, 0, -33.4, [0, 0, -1]);
  panel(y, bed, 32, 18, [-4, 0], over, { round: 3 });
  for (const side of sides) panel(y, moved(y, bed, 0, side * 8.4), 26, 0.7, [-0.2, 0.3], coat.trim);

  // The engine block: a square housing round each engine, under a shared roof.
  for (const side of sides) {
    const ring = (s: number, r: number): Vec3[] => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([v, h]) => [x(s), side * 13 + v * r, 1 + h * r]); // prettier-ignore
    m.loft([ring(258, 11), ring(268, 12.7), ring(280, 12.7), ring(282, 12)], over, paint.recess);
    for (const s of [271, 276.5]) m.box(x(s), side * 13, 1, 1.6, 26.2, 26.2, coat.trim === paint.brass ? second : under); // prettier-ignore
  }
  plate(skin, { a: [246, 273], t: [10, 14], lift: [1.8, 2.6], tint: second, corner: 3, step: 8 });
  engines(y, sides.map((side) => ({ s: 300, y: side * 13, z: 1, r: 11.4, long: 26 })), coat, { square: true }); // prettier-ignore
  return y.done();
}
