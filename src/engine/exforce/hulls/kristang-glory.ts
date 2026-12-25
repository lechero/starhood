import type { Vec3 } from '../../../lib/astro/kepler';
import type { Halo, ShipModel } from '../model';
import { gauge } from '../docking';
import { at, both, finish, tube, U, type P2 } from '../parts';
import {
  airlock,
  all,
  bare,
  beast,
  blades,
  brand,
  bulkhead,
  bundle,
  cabins,
  clad,
  claw,
  cover,
  cut,
  dock,
  eye,
  furnace,
  gate,
  ground,
  guts,
  hide,
  housing,
  hull,
  iron,
  lid,
  lifter,
  moss,
  olive,
  on,
  pipe,
  rust,
  scale,
  scute,
  slits,
  soot,
  spitter,
  steel,
  stinger,
  thorn,
  vent,
  wallAt,
  yard,
} from '../kit-kristang';

// The Glory class, the other Kristang frigate. Where the first is a wedge, this
// one is a fist: a short thick hull with knuckles over the bow, seven masers in
// one tight bundle inside a split collar, and a blunt crest on the back. Three
// round lift engines burn in the belly, and the docking collar sits between the
// first and the second.
const metres = 200;
// Where the lift engines stand, and the height of their lips.
const lifts = [256, 624, 752];
const lip = (s: number) => (s < 700 ? -141 : -134);

const body = beast([
  [118, 66, 50, 62, 104, 18, 96, -52, 58, -88, -90],
  [200, 92, 60, 86, 132, 24, 120, -60, 78, -106, -108],
  [330, 122, 64, 112, 160, 38, 142, -62, 94, -114, -116],
  [500, 142, 62, 131, 174, 50, 152, -58, 100, -116, -118],
  [680, 132, 60, 121, 168, 50, 148, -50, 98, -108, -110],
  [820, 106, 58, 96, 144, 44, 126, -36, 84, -84, -86],
  [930, 82, 54, 74, 116, 36, 102, -20, 70, -56, -58],
]);
// The collar round the masers, seen as a hull of its own.
const throat = -14;
const collar = beast(
  [
    [40, 62, 26, 60, 62, 26, 62, -26, 26, -60, -62],
    [240, 84, 36, 82, 84, 36, 84, -36, 36, -82, -84],
  ],
  0,
  throat,
);
// The crest stands on the back like the comb of a helmet.
const crest = beast([
  [330, 130, 10, 124, 20, 100, 24, 60, 24, 40, 40],
  [430, 176, 14, 168, 26, 130, 30, 60, 30, 40, 40],
  [560, 212, 18, 204, 30, 150, 34, 60, 34, 40, 40],
  [690, 222, 20, 214, 32, 160, 36, 60, 36, 40, 40],
  [722, 206, 18, 200, 30, 154, 34, 60, 34, 40, 40],
]);

function geometry() {
  const b = yard(metres, { grain: 7.8, busy: 0.85 });
  const muzzles: Vec3[] = [];
  hull(b, body, hide, { step: 40 });
  lid(b, body, 118, soot);
  bulkhead(b, 117.4, [-58, 58, -72, 44], 1, { seed: 3 });
  lid(b, body, 930, soot);

  // ---- The bow: seven barrels, and four leaves of armor round them.
  const ring = Array.from({ length: 6 }, (_, i): P2 => [27 * Math.cos((i * Math.PI) / 3), 27 * Math.sin((i * Math.PI) / 3)]);
  muzzles.push(...bundle(b, 150, 0, throat, 10, 150, [[0, 0]]));
  for (const spot of ring) muzzles.push(...bundle(b, 150, 0, throat, 9, 138, [spot]));
  for (const s of [66, 100]) {
    // Clamps hold the bundle together.
    const hex = (r: number, c: number): Vec3[] =>
      Array.from({ length: 12 }, (_, i): Vec3 => [at(c), r * Math.cos(((i + 0.5) * Math.PI) / 6) * U, (throat + r * Math.sin(((i + 0.5) * Math.PI) / 6)) * U]);
    b.loft([hex(40, s + 5), hex(40, s - 5)], iron, soot);
  }
  hull(b, collar, soot, { from: 96, step: 80 });
  both((side) => {
    const q = (a: number, c: number): P2 => [side * a, side * c];
    // Upper and lower leaves open towards the bow, split at the top and sides.
    scute(b, collar, 236, 44, q(0.14, 2.3), moss, { rise: [4, 17], spike: -20, tip: 0.55, thick: 9, band: 6, lead: 0 });
    scute(b, collar, 236, 52, q(2.72, 4.86), scale, { rise: [4, 17], spike: -20, tip: 0.45, thick: 9, band: 6, lead: 0 });
    scute(b, collar, 240, 120, q(0.3, 2.1), scale, { rise: [18, 24], spike: -16, tip: 0.55, thick: 4, lead: 0 });
    // The hinge blocks and rams in the gap between them.
    housing(b, [[232, 30, 20, side * 98, throat], [130, 24, 16, side * 88, throat], [96, 14, 10, side * 80, throat]], steel);
    tube(b, [[210, side * 112, throat + 14], [120, side * 92, throat + 16]], 4, steel, { n: 6 });
    tube(b, [[210, side * 112, throat - 14], [120, side * 92, throat - 16]], 4, steel, { n: 6 });
    scute(b, body, 126, 236, q(2.7, 4.9), scale, { rise: [3, 7], spike: 16, thick: 3 });
    scute(b, body, 122, 220, q(1.9, 2.64), moss, { rise: [3, 9], spike: 18, tip: 0.4, thick: 3 });

    // ---- The knuckles: four blunt blocks over the brow.
    for (const [y, z, lean] of [
      [34, 88, 0],
      [100, 66, 10],
    ]) {
      housing(
        b,
        [
          [112, 44, 28, side * (y + lean * 0.4), z - 4],
          [126, 58, 44, side * (y + lean * 0.5), z],
          [214, 62, 50, side * (y + lean), z + 12],
          [262, 50, 36, side * (y + lean), z + 14],
        ],
        y < 50 ? moss : scale,
        { cap: iron, cut: 11 },
      );
      housing(b, [[130, 36, 6, side * (y + lean * 0.5), z + 23], [206, 38, 6, side * (y + lean), z + 38]], y < 50 ? olive : moss, { cut: 2 });
      b.box(at(111), side * (y + lean * 0.4) * U, (z - 4) * U, 1.4 * U, 22 * U, 4 * U, eye, 1.4);
    }

    // ---- The back of the hand: broad scales up to the crest.
    for (const [s0, s1, paint] of [
      [246, 372, scale],
      [344, 470, hide],
      [440, 578, scale],
      [548, 690, hide],
      [660, 792, scale],
      [764, 884, hide],
    ])
      scute(b, body, s0, s1, q(0.3, 1.78), paint, { rise: [3, 17], spike: 26, tip: 0.62, sharp: 1.4, kick: 8, thick: 4 });
    for (const [s0, s1, paint] of [
      [214, 330, moss],
      [306, 440, moss],
      [412, 560, side > 0 ? rust : olive],
      [530, 676, moss],
      [648, 780, moss],
      [752, 890, scale],
    ]) {
      scute(b, body, s0, s1, q(1.72, 2.52), paint, { rise: [3, 14], spike: 34, tip: 0.4, sharp: 1.5, kick: 12, thick: 4 });
      thorn(b, on(body, s1 - 44, side * 2, 10), on(body, s1 + 2, side * 2, 14), [s1 + 54, side * (on(body, s1, 2)[1] + 42), on(body, s1, 2)[2] + 16], 10, iron, { bend: 5 });
    }
    // ---- The flank: two rows of heavy blocks with a trench between. In the
    // middle of the upper row is the door of the Dragon's hangar.
    for (const [s0, s1, paint] of [
      [220, 380, scale],
      [388, 540, side > 0 ? scale : bare],
      [548, 700, scale],
      [708, 860, side > 0 ? olive : scale],
    ]) {
      if (s0 < 380 || s0 > 700) scute(b, body, s0, s1, q(2.56, 2.94), paint, { rise: [5, 7], spike: 8, thick: 4 });
      scute(b, body, s0 + 14, s1 - 8, q(3.12, 3.9), scale, { rise: [4, 6], spike: 8, thick: 3 });
    }
    const door = ground(b, body, 438, 668, side * 2.44, side * 2.96, { lift: 7 });
    gate(b, door, all(door, 1.2), moss, 5);
    for (const [s0, s1] of [[396, 428], [678, 702]]) cover(b, body, s0, s1, side * 2.56, side * 2.94, scale, { seed: 2 });
    slits(b, body, 236, 370, side * 2.75, 2);
    slits(b, body, 724, 800, side * 2.72, 2, { lit: 0.6 });
    vent(b, body, 414, 516, side * 3.3, side * 3.7, 8);
    airlock(b, 398, side * 168, -28, [side, -0.18]);
    brand(b, body, 172, side * 2.25, 6);
    pipe(b, body, 210, 900, side * 2.99, 3.4);
    pipe(b, body, 260, 900, side * 3.06, 2.4, steel);
    guts(b, body, 862, 926, side * 2.3, side * 3.8, 5 + side);

    // ---- The crest, and its rear face with the watch lamps.
    for (const [s0, s1, paint] of [
      [344, 446, moss],
      [424, 548, scale],
      [522, 720, moss],
    ])
      scute(b, crest, s0, s1, q(0.06, 1.9), paint, { rise: [2, 9], spike: 10, tip: 0.1, thick: 3.4 });
    slits(b, crest, 574, 706, side * 2.42, 6, { seed: 2 });
    slits(b, crest, 500, 566, side * 2.5, 3);

    // ---- The belly and the stern.
    cover(b, body, 128, 920, side * 4.05, side * 4.97, hide, { seed: 3, busy: 0.7 });
    cover(b, body, 236, 860, side * 3.92, side * 4.02, iron, { seed: 4, busy: 0 });
    claw(b, [[760, side * 118, -50], [860, side * 122, -62], [972, side * 104, -74]], [[30, 40], [30, 40], [8, 12]], moss, { bands: 3, trim: scale });
    claw(b, [[720, side * 158, 62], [850, side * 152, 64], [990, side * 118, 58]], [[26, 50], [30, 56], [8, 14]], scale, { bands: 3, trim: moss });
    spitter(b, 952, side * 84, 22, 15, 30);
    stinger(b, body, 300, side * 1.2);
    stinger(b, body, 720, side * 3.5);
    stinger(b, body, 560, side * 1.1);
    stinger(b, body, 840, side * 0.75);
    tube(b, [[676, side * 16, 214], [690, side * 18, 262], [716, side * 19, 286]], [2, 0.5], steel, { n: 5 });
  });
  hull(b, crest, hide, { step: 60 });
  lid(b, crest, 330, scale);
  lid(b, crest, 722, iron);
  const watch = wallAt(b, 722.6, [-28, 28, 124, 200]);
  clad(b, watch, scale, { grain: 0.5, busy: 0.5, seed: 9 });
  cabins(b, watch, all(watch, 0.6), 4, { seed: 6, tint: 0xffd9a0 });
  // The after deck: two plates, and a bed of coolers between them.
  scute(b, body, 726, 806, [-0.92, 0.92], moss, { rise: [2, 12], spike: 12, thick: 4 });
  const bed = ground(b, body, 820, 858, -0.72, 0.72);
  blades(b, bed, all(bed, 0.6), 7, 1.8);

  // Three lift engines down the keel with the docking place between them, and
  // one broad furnace at the stern.
  for (const s of lifts) lifter(b, s, 0, lip(s), 56, 30);
  dock(b, 440, -122, gauge(metres), -1, { long: 2.2, wide: 1.9 });
  bulkhead(b, 930.6, [-62, 62, -52, -27], -1, { seed: 5 });
  bulkhead(b, 930.6, [-54, 54, 54, 73], -1, { seed: 6 });
  furnace(b, 1000, 0, 14, cut(150, 74, 0.34), 76, { bars: 5 });
  scute(b, body, 860, 934, [-1.8, 1.8], scale, { rise: [3, 14], spike: 26, thick: 4 });
  return finish(b, muzzles);
}

export const model: ShipModel = {
  geometry,
  skin: { seams: 0.9, plates: [10, 5], gloss: 0.7, sheen: 0x6f8f5a },
  glow: 0xff3018,
  drives: [
    [0, 14 * U, 40, -194],
    ...lifts.map((s): Halo => [0, (lip(s) + 19) * U, 26, at(s)]),
  ],
  close: [
    { label: 'Maser bundle', pose: [172, 0, -2, 0.92, 1.18, 150] },
    { label: 'Lift engines', pose: [-24, 0, -44, 0.5, 2.25, 230] },
  ],
  guns: { name: 'Maser bundle', bolt: 'pulse', color: 0xd4ff4e },
};
