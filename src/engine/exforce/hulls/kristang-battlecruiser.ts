import type { Vec3 } from '../../../lib/astro/kepler';
import type { Halo, ShipModel } from '../model';
import { gauge } from '../docking';
import { at, ball, both, finish, type HullBuilder, placed, tube, U, type P2 } from '../parts';
import {
  airlock,
  all,
  bare,
  beast,
  brand,
  bulkhead,
  bundle,
  cabins,
  clad,
  clan,
  claw,
  cut,
  dock,
  eye,
  faceOf,
  furnace,
  gate,
  ground,
  guts,
  hide,
  housing,
  hull,
  iron,
  keep,
  leaf,
  lid,
  moss,
  on,
  pipe,
  railgun,
  rust,
  scale,
  scute,
  shifted,
  skull,
  slit,
  slits,
  soot,
  spitter,
  steel,
  stinger,
  thorn,
  tile,
  vent,
  worn,
  yard,
} from '../kit-kristang';

// The Kristang battlecruiser: speed first, armor second. A long narrow hull
// with a split bow, one heavy railgun along the inside of each prong, and four
// big drives thrown out on pylons. On the back stands a tall crest in the dark
// red of the clan, because she is a flagship and her commander wants to be seen.
// The lower drives sit high and wide, so that her belly stays free for a clamp.
const metres = 560;

const body = beast([
  [310, 30, 30, 26, 60, 6, 54, -26, 36, -40, -42],
  [390, 54, 34, 48, 80, 16, 70, -36, 46, -56, -58],
  [500, 80, 40, 72, 96, 26, 80, -42, 52, -68, -70],
  [620, 86, 42, 78, 98, 28, 82, -42, 54, -68, -70],
  [750, 72, 38, 64, 84, 22, 72, -36, 48, -58, -60],
  [880, 52, 32, 46, 64, 14, 56, -28, 38, -44, -46],
  [948, 40, 26, 34, 52, 8, 46, -22, 32, -34, -36],
]);
const prong = (side: number) =>
  beast(
    [
      [22, -5, 2, -6, 5, -8, 5, -12, 2, -14, -15],
      [70, 22, 13, 18, 27, 2, 25, -20, 15, -31, -32],
      [180, 38, 20, 33, 42, 8, 38, -30, 23, -45, -47],
      [320, 48, 24, 42, 50, 12, 46, -36, 28, -54, -56],
      [440, 50, 24, 44, 46, 12, 42, -36, 26, -54, -56],
      [490, 34, 18, 28, 26, 6, 24, -26, 16, -38, -40],
    ],
    side * 84,
    2,
  );

// One drive, drawn upright about its own axis. The crown is the outer side.
const nacelle = beast([
  [612, 3, 4, 2, 7, 0, 6, -4, 4, -6, -7],
  [664, 36, 24, 32, 45, 5, 38, -28, 22, -38, -40],
  [750, 50, 31, 45, 58, 8, 50, -36, 30, -48, -50],
  [890, 49, 31, 44, 57, 8, 49, -36, 30, -47, -49],
  [936, 43, 28, 38, 50, 6, 44, -32, 26, -42, -44],
]);
function drive(b: HullBuilder, paint: number, tall: number) {
  yard(metres, { b, grain: 14, busy: 0.7 });
  hull(b, nacelle, hide, { step: 60 });
  lid(b, nacelle, 612, iron);
  lid(b, nacelle, 936, soot);
  furnace(b, 1000, 0, 0, cut(94, 84, 0.3), 78, { bars: 3 });
  for (const [s0, s1, tone] of [
    [630, 730, scale],
    [706, 822, paint],
    [798, 934, scale],
  ])
    scute(b, nacelle, s0, s1, [-1.92, 1.92], tone, { rise: [3, 14], spike: 34, sharp: 1.5, kick: 7, thick: 4 });
  for (const side of [-1, 1]) {
    scute(b, nacelle, 660, 790, [side * 2.05, side * 2.94], scale, { rise: [3, 10], spike: 18, thick: 4 });
    scute(b, nacelle, 776, 928, [side * 2.05, side * 2.94], moss, { rise: [3, 10], spike: 18, thick: 4 });
    vent(b, nacelle, 820, 900, side * 3.3, side * 3.9, 6);
  }
  thorn(b, on(nacelle, 742, 0, 10), on(nacelle, 806, 0, 16), [884, 0, tall - 8], 12, iron, { bend: 9 });
  thorn(b, on(nacelle, 850, 0, 10), on(nacelle, 916, 0, 16), [1000, 0, tall], 12, iron, { bend: 9 });
}
// Where they sit, the roll of each on the port side, and how far its thorns reach.
const drives = [
  { y: 162, z: 98, roll: 0.72, tall: 112 },
  { y: 178, z: -40, roll: 1.62, tall: 82 },
];

// The crest: levels of a tower with a sharp front edge, each [z, s0, s1, width].
// Gives back the port and the starboard wall, with u aft and v up.
function tower(b: HullBuilder, levels: number[][], paint: number, cap = paint, busy = 0.5) {
  const rings = levels.map(([z, s0, s1, w]) => {
    const l = s1 - s0;
    return [
      [s0, 0],
      [s0 + l * 0.3, w / 2],
      [s1 - l * 0.16, w / 2],
      [s1, w * 0.2],
      [s1, -w * 0.2],
      [s1 - l * 0.16, -w / 2],
      [s0 + l * 0.3, -w / 2],
      [s0, 0],
    ].map(([s, y]): Vec3 => [at(s), y * U, z * U]);
  });
  b.loft(rings, paint, cap);
  const face = (i: number, k: number, out: Vec3) => faceOf(b, [i, k].map((n) => rings.map((r) => r[n])), out);
  const list = [
    face(1, 2, [0, 1, 0]),
    face(6, 5, [0, -1, 0]),
    face(0, 1, [1, 1, 0]),
    face(7, 6, [1, -1, 0]),
    face(2, 3, [-1, 1, 0]),
    face(5, 4, [-1, -1, 0]),
    face(3, 4, [-1, 0, 0]),
  ];
  // Port and starboard get the same dice, so she is the same on both sides.
  if (busy) for (const [i, f] of list.entries()) clad(b, f, paint, { busy, grain: 0.7, seed: levels[0][0] + (i >> 1), creases: f.v.slice(1, -1).map((v) => [v, 0.4]) }, all(f, 0.5));
  return list;
}
function crest(b: HullBuilder) {
  const [z0, z1] = [64, 240],
    frame = tower(b, [[z0, 508, 772, 76], [z1, 590, 744, 44]], iron, iron, 0);
  // Three collars of red armor. The frame shows between them, with a row of
  // cabins on each level.
  tower(b, [[76, 496, 780, 92], [84, 498, 784, 94], [124, 524, 778, 76], [128, 530, 770, 68]], clan, iron);
  tower(b, [[137, 530, 772, 78], [142, 532, 776, 80], [178, 556, 768, 64], [182, 562, 760, 56]], clan, iron);
  tower(b, [[191, 560, 760, 66], [196, 562, 764, 68], [226, 582, 760, 56], [230, 588, 752, 50]], clan, iron);
  for (const f of frame.slice(0, 6))
    for (const z of [132.5, 186.5, 235]) {
      const [, u, , v] = all(f),
        c = (v * (z - z0)) / (z1 - z0);
      cabins(b, shifted(f, -0.4), [u * 0.06, u * 0.94, c - 1, c + 1], 1, { seed: z, tint: 0xffd9a0, size: 0.9 });
    }
  // The bridge at the top, wider than the neck that carries it, with one long
  // window along the brow on each side.
  const bridge = tower(b, [[232, 590, 750, 50], [246, 560, 764, 74], [252, 558, 766, 78], [270, 564, 766, 74], [284, 598, 750, 48]], scale, iron, 0.2);
  for (const [i, f] of bridge.entries()) {
    if (i > 3) continue;
    const [, u, , v] = all(f);
    if (i > 1) leaf(b, f, [u * 0.05, u * 0.96, v * 0.47, v * 0.6], 1, soot);
    if (i > 1) for (let k = 0; k < 4; k++) leaf(b, f, [u * (0.07 + k * 0.225), u * (0.265 + k * 0.225), v * 0.49, v * 0.58], 1.3, eye, { glow: 1.4, flat: true });
    else cabins(b, f, [2, u - 2, v * 0.4, v * 0.7], 2, { seed: 3, tint: 0xffd9a0 });
  }
  // A mast table on the roof, with the eyes of the ship on it.
  keep(b, [[283, 626, 736, 17], [291, 634, 728, 13]], iron, { cut: 5, plain: true });
  both((side) => {
    thorn(b, [610, side * 30, 276], [680, side * 26, 280], [800, side * 72, 352], 12, iron, { bend: 14 });
    thorn(b, [664, side * 38, 120], [768, side * 34, 120], [850, side * 96, 268], 10, clan, { bend: 16 });
    thorn(b, [676, side * 40, 118], [752, side * 37, 118], [812, side * 76, 214], 15, soot, { bend: 12 });
    ball(b, 652, side * 7, 296, 6, steel, { n: 12 });
    // Buttresses tie the foot of the crest to the hull.
    for (let i = 0; i < 5; i++) {
      const s = 566 + i * 44;
      claw(b, [[s, side * (44 - i), 112], [s, side * 58, 98], [s + 2, side * 72, 82], [s + 3, side * 80, 66]], [[8, 8], [8, 11], [9, 12], [6, 6]], i % 2 ? iron : clan, { up: [1, 0, 0] });
    }
  });
  thorn(b, [700, 0, 276], [752, 0, 276], [818, 0, 330], 9, iron, { bend: 8 });
  for (const y of [-10, 10]) tube(b, [[690, y, 280], [698, y, 344], [716, y, 380]], [1.6, 0.4], steel, { n: 5 });
}

function geometry() {
  const b = yard(metres, { grain: 13, busy: 0.75 });
  const muzzles: Vec3[] = [];
  hull(b, body, hide, { step: 50 });
  lid(b, body, 310, soot);
  lid(b, body, 948, soot);
  crest(b);

  // The throat between the prongs: three masers over a grated intake.
  housing(b, [[330, 50, 64, 0, -4], [300, 40, 50, 0, -4]], iron, { cap: soot });
  for (const y of [-11, 0, 11]) muzzles.push(...bundle(b, 304, y, 8, 5, 40, [[0, 0]]));
  for (let i = 0; i < 4; i++) b.box(at(299), 0, (-10 - i * 5) * U, 2 * U, 34 * U, 2 * U, i % 2 ? steel : scale);

  both((side) => {
    const q = (a: number, c: number): P2 => [side * a, side * c];
    // ---- The prongs, each a jaw with its gun on the inner side.
    const p = prong(side);
    hull(b, p, hide, { step: 50 });
    lid(b, p, 22, iron);
    lid(b, p, 490, hide);
    muzzles.push(railgun(b, 430, side * 34, -8, 44, 430, { paint: scale, clamps: 6 }));
    for (const s of [150, 262]) housing(b, [[s, 40, 20, side * 56, -8], [s + 22, 40, 20, side * 56, -8]], iron);
    for (const [s0, s1, paint] of [
      [34, 152, moss],
      [126, 262, scale],
      [232, 372, hide],
      [342, 480, scale],
    ])
      scute(b, p, s0, s1, [side * -1.5, side * 1.94], paint, { rise: [3, 14], spike: 34, tip: 0.64, sharp: 1.4, kick: 7, thick: 5 });
    for (const [s0, s1, paint] of [
      [48, 176, scale],
      [160, 298, scale],
      [282, 430, side > 0 ? scale : bare],
    ]) {
      scute(b, p, s0, s1, q(2.04, 2.95), paint, { rise: [3, 11], spike: 26, sharp: 1.3, thick: 5 });
      scute(b, p, s0 + 6, s1, [side * 3.05, side * 4.95], scale, { rise: [3, 9], spike: 14, thick: 4 });
    }
    slits(b, p, 190, 276, side * 2.4, 3);
    slits(b, p, 316, 410, side * 2.4, 3, { lit: 0.6 });
    // The gun rests in a trench full of coils and coolers.
    guts(b, p, 176, 430, side * -2.05, side * -2.95, 23);
    brand(b, p, 96, side * 1.3, 11);
    // Fangs at the tip, above and below the muzzle.
    claw(b, [[120, side * 80, 26], [70, side * 74, 18], [30, side * 64, 8], [8, side * 56, 2]], [[22, 14], [20, 16], [12, 12], [2, 3]], iron);
    claw(b, [[130, side * 82, -40], [74, side * 74, -36], [30, side * 62, -30], [6, side * 54, -25]], [[24, 16], [22, 18], [13, 13], [2, 3]], iron);
    thorn(b, on(p, 230, side * 2, 10), on(p, 296, side * 2, 14), [388, side * 184, 34], 11, iron, { bend: 9 });

    // ---- The hull: long low scales, swept back.
    for (const [s0, s1, paint] of [
      [316, 460, moss],
      [424, 580, scale],
      [544, 700, hide],
      [662, 806, scale],
      [772, 900, moss],
    ])
      scute(b, body, s0, s1, q(0.06, 1.9), paint, { rise: [3, 14], spike: 44, tip: 0.72, sharp: 1.5, kick: 6, thick: 5 });
    for (const [s0, s1, paint] of [
      [452, 594, scale],
      [566, 712, side > 0 ? rust : scale],
      [684, 820, scale],
      [798, 924, scale],
    ]) {
      scute(b, body, s0, s1, q(2.04, 2.95), paint, { rise: [3, 10], spike: 28, sharp: 1.3, thick: 5 });
      scute(b, body, s0 - 20, s1 - 10, q(3.06, 4.94), scale, { rise: [3, 8], spike: 18, thick: 4 });
    }
    slits(b, body, 470, 552, side * 2.4, 5);
    slits(b, body, 720, 800, side * 2.4, 3);
    // A shut hangar for the landing craft, with a sill to land on.
    const door = ground(b, body, 596, 652, side * 2.24, side * 2.76, { over: true });
    gate(b, door, all(door, 1.4), moss, 5);
    tile(b, body, 588, 660, side * 2.79, side * 2.9, 22, iron, { bevel: 2 });
    airlock(b, 688, side * 106, -4, [side, 0]);
    thorn(b, on(body, 470, side * 1.98, 9), on(body, 540, side * 1.98, 13), [636, side * 158, 58], 13, iron, { bend: 10 });

    // ---- The pylons and the drives they carry.
    for (const [i, d] of drives.entries()) {
      const v = i ? -1 : 1;
      // From the flank, across the gap, to the inner side of the drive.
      const root = [46, i ? -16 : 24],
        path = [0, 0.5, 0.84].map((t) => [root[0] + (d.y - root[0]) * t, root[1] + (d.z - root[1]) * t]);
      const slab = ([y, z]: number[], s0: number, s1: number, thick: number): Vec3[] =>
        [
          [s0, 0],
          [s0 + (s1 - s0) * 0.3, thick],
          [s1, thick * 0.4],
          [s1, -thick * 0.4],
          [s0 + (s1 - s0) * 0.3, -thick],
        ].map(([s, u]) => [at(s), side * (y - u * 0.4 * v) * U, (z + u) * U]);
      b.loft([slab(path[0], 646, 862, 17), slab(path[1], 690, 880, 13), slab(path[2], 724, 900, 13)], hide);
      const mid = (t: number) => [root[0] + (d.y - root[0]) * t, root[1] + (d.z - root[1]) * t];
      const plate = [slab(mid(0.16), 672, 800, 20), slab(mid(0.62), 722, 820, 17)];
      b.loft(plate, i ? moss : scale);
      for (const [a, c, up] of [[0, 1, 1], [1, 2, 1], [0, 4, -1], [4, 3, -1]]) {
        const f = faceOf(b, [plate.map((r) => r[a]), plate.map((r) => r[c])], [0, 0, up]);
        clad(b, f, i ? moss : scale, { grain: 0.6, seed: 9 + a + c, busy: 0.6 }, all(f, 0.5));
      }
      for (const [k, s] of [812, 832, 852].entries()) {
        const p = (t: number): P2 => [mid(t)[0] * side, mid(t)[1] + 15];
        tube(b, [[s, ...p(0.06)], [s + 6, ...p(0.5)], [s + 8, ...p(0.86)]], 5 - k, [rust, steel, worn][k], { n: 6 });
      }
      placed(b, (inner) => drive(inner, i ? hide : moss, d.tall), [500, side * d.y, d.z], { roll: -side * d.roll });
    }
    guts(b, body, 846, 940, side * 2.1, side * 3.9, 41 + side);
    pipe(b, body, 800, 944, side * 1.96, 5, steel);
    stinger(b, body, 440, side * 1.4);
    stinger(b, body, 860, side * 1.3);
    stinger(b, body, 520, side * 3.5);
    spitter(b, 966, side * 22, 6, 14, 30);
  });
  // Heavy maser mounts: one ahead of the crest and one under the keel, far enough
  // aft that its barrels end behind the docking collar.
  muzzles.push(...skull(b, 428, 0, 72, 38, { reach: 2.8, paint: scale, trim: moss }));
  muzzles.push(...skull(b, 676, 0, -79, 33, { flip: true, reach: 2.6, paint: scale, trim: moss }));
  dock(b, 440, -75, gauge(metres), -1);
  thorn(b, [800, 0, -54], [880, 0, -46], [952, 0, -88], 12, iron, { bend: 8 });
  bulkhead(b, 949.5, [-30, 30, -30, 24], -1, { seed: 4 });
  // The stern lamp and a hatch between the four drives.
  housing(b, [[946, 60, 44, 0, 4], [958, 52, 36, 0, 4]], iron, { cap: soot });
  b.box(at(959), 0, 26 * U, 2 * U, 40 * U, 4 * U, slit, 1.5);
  tube(b, [[384, 0, 50], [388, 0, 74]], 2, worn, { n: 5 });
  return finish(b, muzzles);
}

export const model: ShipModel = {
  geometry,
  skin: { seams: 1, plates: [5.4, 2.5], gloss: 0.8, sheen: 0x6f8f5a },
  glow: 0xff3018,
  drives: [
    ...drives.map(({ y, z }): Halo => [y * U, z * U, 34, -194]),
    [22 * U, 6 * U, 9, -186],
  ],
  close: [
    { label: 'Split bow', pose: [140, 0, 0, 0.95, 1.1, 200] },
    { label: 'Crest', pose: [-52, 0, 78, 0.75, 1.15, 200] },
  ],
  guns: { name: 'Two heavy railguns', bolt: 'rail', color: 0xff8a50 },
};
