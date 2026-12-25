import type { Vec3 } from '../../lib/astro/kepler';
import { random } from '../../lib/world/random';
import { sides, type P2 } from '../hull-kit';
import { lid, panel, upon, upright, yard } from '../new-species/craft-kit';
import {
  belt,
  bridge,
  cayston,
  cutRooms,
  engines,
  foot,
  hull,
  lamp,
  lay,
  paint,
  plating,
  room,
  windows,
  type Area,
  type Coat,
  type Room,
} from './navy-kit';

// An old corvette of House Cayston, 800 m: a long brick that was ugly when she
// was new. Flat sides, square plates of three ages, slabs bolted on where she
// was hit, the mouth of a rail gun in the middle of her bow, and six engines
// in two rows with soot around them. Everything is in metres.

// Station, half width of the keel, keel, half beam, foot and head of the
// upright side, half width of the deck, and the deck.
const brick = [
  [7, 54, -46, 70, -34, 24, 52, 36],
  [22, 64, -57, 85, -42, 34, 66, 47],
  [70, 70, -62, 92, -46, 38, 74, 50],
  [640, 70, -62, 92, -46, 38, 74, 50],
  [700, 66, -58, 87, -43, 35, 70, 47],
  [748, 60, -52, 79, -38, 30, 62, 41],
];
const section = ([, foot, keel, half, low, high, deck, top]: number[]): P2[] => [
  [0, keel],
  [foot, keel],
  [half, low],
  [half, high],
  [deck, top],
  [0, top],
];
const BORE = { z: -5, r: 11, deep: 64 };
// Two broadside guns behind each flank, and the door of the shuttles.
const ports = [218, 468].flatMap((s) =>
  sides.map((side): Room => ({ s, y: 92, z: -16, side, w: 27, h: 23, deep: 62 })),
);
const doors = sides.map((side): Room => ({ s: 592, y: 92, z: -12, side, w: 42, h: 17, deep: 40 }));
const WINDOWS = [
  [92, 196],
  [246, 440],
  [500, 560],
];
// Point defense on the flanks at z 27.
const guns = [84, 376, 668];

export function geometry(coat: Coat = cayston) {
  const y = yard(800),
    { x, m } = y,
    [under, over, second, , , old] = coat.plates,
    soot = 0x1d1e1f;
  const skin = hull(y, brick, section, true);
  lay(skin, (s) => (s > 716 ? soot : under), { step: 60, bow: under, tail: soot });

  // Square plates that lap toward the stern, with two broad bands of the House.
  const deck = 4.02;
  const bare: Area[] = [
    ...WINDOWS.map(([s0, s1]) => belt(skin, s0, s1, 5.4, 14.6)),
    ...ports.map(({ s }): Area => [s - 17, s + 17, 2.18, 2.6]),
    ...doors.map(({ s }): Area => [s - 25, s + 25, 2.18, 2.6]),
  ];
  const laps = { gap: 1.3, lift: [0.5, 2.1] as [number, number], from: 9, to: 712, bands: [[120, 186], [612, 676]] as [number, number][] }; // prettier-ignore
  plating(skin, coat, { ...laps, seed: 'corvette side', courses: [[2.03, 2.2], [2.2, 2.55], [2.55, 2.75], [2.75, 2.97]], long: 44, bare }); // prettier-ignore
  plating(skin, coat, { ...laps, seed: 'corvette deck', courses: [[deck, 4.36], [4.36, 4.72], [4.72, 5.28]], long: 52 }); // prettier-ignore
  plating(skin, coat, { ...laps, seed: 'corvette shoulder', courses: [[3.05, 3.95]], long: 60 });
  plating(skin, { ...coat, plates: [under, second, old, under] }, { ...laps, seed: 'corvette keel', courses: [[-0.34, 0.34], [0.34, 0.97], [1.05, 1.95]], long: 64 }); // prettier-ignore
  // Behind them, plates that her own engines have burnt.
  plating(skin, { ...coat, plates: [soot, 0x2a2a29, under] }, { ...laps, seed: 'corvette soot', from: 714, to: 747, bands: [], courses: [[2.03, 2.5], [2.5, 2.97], [3.05, 3.95], [deck, 4.7], [4.7, 5.3], [-0.5, 0.5], [0.5, 0.97], [1.05, 1.95]], long: 30 }); // prettier-ignore

  // The bore of the spinal gun, the ports and the doors, cut through it all.
  m.cutBore(0, BORE.z, BORE.r, x(BORE.deep), x(0));
  cutRooms(y, [...ports, ...doors]);
  for (const port of ports) room(y, port, coat, { rim: 3.4, proud: 6 });
  for (const door of doors) room(y, door, coat, { rim: 3, proud: 5, field: true });
  // The floor of a gun port, with the cradle of the gun.
  for (const { s, side } of ports) panel(y, upright(y, s, side * 60, -25.4, [0, 0, 1]), 19, 58, [-1.6, 0], second);

  // The muzzle: a heavy collar, then a dark throat with the ends of the coils.
  const turn = (rows: [number, number][], tint: number, glow = 0) =>
    m.shell(rows.map(([r, s]) => circle(r, s)), tint, { glow }); // prettier-ignore
  const circle = (r: number, s: number) =>
    Array.from({ length: 24 }, (_, i): Vec3 => {
      const a = ((i + 0.5) * Math.PI) / 12;
      return [x(s), r * Math.cos(a), BORE.z + r * Math.sin(a)];
    });
  turn([[21, 12], [19.5, 3]], over); // prettier-ignore
  turn([[19.5, 3], [15, 0]], second); // prettier-ignore
  turn([[15, 0], [11, 0]], coat.trim); // prettier-ignore
  turn(
    [
      [11, 0],
      [10, BORE.deep],
    ],
    paint.recess,
  );
  for (const s of [9, 20, 31, 42]) turn([[10.7, s], [9.4, s + 0.6], [9.4, s + 2.4], [10.6, s + 3]], paint.engine, s > 25 ? 0.4 : 0.8); // prettier-ignore
  lid(m, circle(10, BORE.deep), soot);
  // Four straps hold the collar, and one is newer than the rest.
  for (const [i, [v, h]] of [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ].entries())
    // prettier-ignore
    panel(y, upon(y, 8, v * 22, BORE.z + h * 19, [1, 0, 0]), 13, 9, [-4, 3], i === 2 ? old : over, { bevel: 0.8 });
  // The blunt bow is patched like the rest of her.
  for (const [v, z, wide, high, tint] of [
    [-45, 9, 36, 38, coat.band],
    [44, 13, 38, 30, second],
    [-40, -29, 40, 24, 0x4d4f50],
    [42, -21, 36, 30, old],
    [0, 26, 40, 14, over],
    [2, -34, 34, 14, coat.band],
  ])
    panel(y, upon(y, 7, v, z, [1, 0, 0]), wide, high, [-0.5, 1.8 + (wide % 5) * 0.2], tint, { bevel: 0.5 });
  for (const [v, z] of [[-46, 24], [46, 24], [-54, -34], [54, -34]]) lamp(y, upon(y, 4.8, v, z, [1, 0, 0]), 3.4, paint.window, coat, v > 0 && z > 0 ? 2 : 0); // prettier-ignore

  for (const [s0, s1] of WINDOWS) windows(skin, coat, { s: [s0, s1], z: 8, decks: 2, wide: 2, pitch: 4, step: 60, lift: 0.5 }); // prettier-ignore

  // Slabs bolted over old hits, no two sides alike.
  const roll = random('corvette slabs');
  const slabs = [
    [46, -26, 1, 30, 26],
    [300, -24, 1, 58, 26],
    [396, 24, 1, 44, 17],
    [530, -30, 1, 38, 22],
    [668, -8, 1, 46, 34],
    [140, -30, -1, 66, 22],
    [350, -20, -1, 40, 32],
    [280, 25, -1, 36, 18],
    [520, 25, -1, 60, 17],
    [660, -24, -1, 34, 28],
  ];
  for (const [s, z, side, long, high] of slabs) {
    const thick = 3.4 + 2.2 * roll(),
      tint = [second, old, over, paint.pale, 0x5e4a40][Math.floor(roll() * 5)],
      wall = upright(y, s, side * (s < 60 ? 90 : 92), z, [0, side, 0]);
    panel(y, wall, long, high, [-3, thick], tint, { bevel: 0.6 });
    for (const f of sides)
      for (const l of sides)
        panel(y, upright(y, s + f * (long / 2 - 3), side * 92, z + l * (high / 2 - 3), [0, side, 0]), 1.7, 1.7, [0, thick + 0.7], under); // prettier-ignore
  }

  // The deck: feet for three heavy lasers, the bridge, a deckhouse and masts.
  for (const s of [134, 254, 604]) foot(y, upright(y, s, 0, 57, [0, 0, 1]), 'L', coat, 10);
  bridge(y, { s: 336, z: 50, long: 54, wide: 58, high: 25 }, coat);
  panel(y, upright(y, 446, 0, 61, [0, 0, 1]), 78, 46, [-13, 0], over, { bevel: 1.6 });
  panel(y, upright(y, 440, 6, 65.4, [0, 0, 1]), 34, 24, [-6, 0], old, { bevel: 1 });
  panel(y, upright(y, 474, 0, 63, [0, 0, 1]), 24, 20, [-3, 0], second, { bevel: 0.6 });
  // One tall group of masts, with crossed yards and a dish that has seen fire.
  for (const [s, v, top, wide, yards] of [
    [432, 6, 90, 3, 3],
    [446, 14, 82, 2.2, 2],
    [440, -7, 86, 2.2, 2],
    [451, 0, 76, 1.8, 1],
  ]) {
    m.box(x(s), v, (top + 60) / 2, wide, wide, top - 60, over);
    m.box(x(s), v, 68, wide * 2, wide * 2, 5, under);
    for (let i = 0; i < yards; i++) {
      const z = top - 3 - i * 6;
      m.box(x(s), v, z, i % 2 ? 20 - i * 2 : 1.4, i % 2 ? 1.4 : 26 - i * 5, 1.1, i === 1 ? old : second);
    }
    lamp(y, upright(y, s, v, top, [0, 0, 1]), 2, paint.warn, coat, top === 86 ? 2 : 0);
  }
  const dish = (r: number, back: number) =>
    Array.from({ length: 12 }, (_, i): Vec3 => {
      const a = (i * Math.PI) / 6;
      return [x(424 + back), 6 + r * Math.cos(a), 73 + r * Math.sin(a)];
    });
  m.shell([dish(7.4, 0), dish(5.6, 2), dish(1.6, 3.4)], paint.pale);
  m.shell([dish(7.4, 0), dish(5.8, 2.8), dish(2, 6)], old);

  for (const side of sides) {
    for (const s of guns) foot(y, upright(y, s, side * 96, 27, [0, side, 0]), 'S', coat, 5);
    foot(y, upright(y, 372, side * 46, -66, [0, 0, -1]), 'S', coat, 5);
    // Two beds of tubes for counter missiles beside the bridge, and a free one aft.
    panel(y, upright(y, 372, side * 56, 53.6, [0, 0, 1]), 48, 15, [-4, 0], second, { bevel: 0 });
    for (const l of sides)
      panel(y, upright(y, 372, side * 56 + l * 6.4, 53.6, [0, 0, 1]), 46, 1.2, [-1, 0.8], coat.trim);
    foot(y, upright(y, 686, side * 34, 53, [0, 0, 1]), 'M', coat, 6);
    // Pipes that were laid outside because nobody could reach the old ones.
    for (const [s0, s1, v, r] of side > 0
      ? [
          [96, 330, 68, 2.6],
          [404, 560, 66, 2],
          [430, 590, 60, 1.6],
        ]
      : [
          [190, 318, 66, 2.2],
          [410, 640, 68, 2.6],
        ]) {
      // prettier-ignore
      m.box(x((s0 + s1) / 2), side * v, 53.6, s1 - s0, r * 1.7, r * 1.7, v > 67 ? 0x5e4a40 : old);
      for (let s = s0; s <= s1; s += 26) m.box(x(s), side * v, 52.4, 3, r * 2.6, r * 2.9, under);
    }
    // A tank from some other ship, strapped under the quarter.
    if (side > 0) {
      const ring = (s: number, r: number) => Array.from({ length: 14 }, (_, i): Vec3 => [x(s), 74 + r * Math.cos((i * Math.PI) / 7), -52 + r * Math.sin((i * Math.PI) / 7)]); // prettier-ignore
      m.skin([ring(506, 5), ring(512, 11), ring(572, 11), ring(578, 5)], paint.pale);
      for (const s of [522, 542, 562]) m.skin([ring(s - 1.6, 12), ring(s + 1.6, 12)], under);
    }
    // Lamps along the shoulder. One in four is dark.
    for (let i = 0; i < 12; i++) lamp(y, upright(y, 60 + i * 54, side * 94.4, 35, [0, side, 0]), 2.6, paint.window, coat, i); // prettier-ignore
  }

  // Six engines in two rows on a burnt frame. The second came from another yard.
  panel(y, upon(y, 748, 0, -5, [-1, 0, 0]), 148, 88, [-4, 5], soot, { bevel: 2 });
  engines(y, [-1, 0, 1].flatMap((v) => [19, -29].map((z) => ({ s: 800, y: v * 48, z, r: 19, long: 62 }))), coat); // prettier-ignore
  return y.done();
}
