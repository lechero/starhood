import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { gauge } from '../docking';
import { at, barrel, both, finish, type HullBuilder, tube, turned, U, type P2 } from '../parts';
import {
  airlock,
  all,
  bare,
  beast,
  brand,
  bulkhead,
  bundle,
  clad,
  claw,
  cut,
  dock,
  eye,
  faceOf,
  furnace,
  guts,
  hide,
  housing,
  hull,
  iron,
  leaf,
  lid,
  moss,
  olive,
  on,
  pipe,
  railgun,
  rust,
  scale,
  scute,
  slits,
  soot,
  spitter,
  steel,
  stinger,
  thorn,
  tile,
  vent,
  works,
  worn,
  yard,
} from '../kit-kristang';

// The Kristang frigate, the class of the captured Flower. The shape is ours: a
// beast with its head down. The skull hangs low at the bow with two railguns
// for a lower jaw, the back rises to a hump over the hangar, and two furnaces
// sit high on the haunches. A star carrier takes her by the top of the hump.
const metres = 180;

// Marks: 1 crown edge, 2 shoulder, 3 chine, 4 keel edge, 5 keel.
const body = beast([
  [58, -26, 7, -28, 13, -36, 11, -43, 6, -48, -49],
  [110, -8, 16, -14, 34, -28, 30, -43, 18, -53, -54],
  [180, 14, 24, 6, 56, -13, 48, -41, 30, -59, -60],
  [240, 24, 28, 16, 68, -4, 59, -38, 40, -65, -66],
  [300, 48, 32, 38, 84, 8, 72, -36, 52, -72, -73],
  [400, 108, 40, 96, 112, 30, 92, -34, 68, -84, -85],
  [490, 150, 46, 136, 134, 48, 104, -30, 74, -90, -91],
  [600, 160, 48, 147, 142, 54, 106, -28, 74, -90, -91],
  [700, 148, 47, 136, 136, 52, 102, -25, 72, -88, -89],
  [790, 118, 45, 107, 118, 46, 92, -20, 68, -78, -79],
  [870, 88, 40, 79, 92, 38, 78, -14, 58, -62, -63],
  [940, 66, 34, 58, 72, 28, 60, -8, 44, -40, -41],
]);
// The lower jaw that carries the railguns.
const chin = beast([
  [150, -58, 18, -60, 34, -72, 32, -84, 18, -92, -93],
  [210, -56, 24, -58, 46, -74, 42, -92, 24, -102, -103],
  [320, -56, 28, -58, 56, -76, 50, -98, 28, -108, -109],
  [420, -60, 26, -62, 50, -78, 44, -94, 24, -100, -101],
]);
const haunch = (side: number) =>
  beast(
    [
      [560, 8, 10, 6, 22, 0, 18, -14, 10, -18, -18],
      [620, 30, 22, 26, 42, 4, 36, -28, 18, -38, -38],
      [720, 42, 28, 38, 54, 6, 46, -34, 24, -46, -46],
      [860, 42, 28, 38, 54, 4, 46, -34, 24, -46, -46],
      [960, 36, 24, 33, 47, 2, 40, -31, 22, -40, -40],
    ],
    side * 98,
    76,
  );
// The hangar is a pit in the belly, open below. It is 57 metres long, which is
// all this hull has. `rest` is the height at which the cradle holds a craft.
const bay = { s0: 446, s1: 766, half: 66, sill: -89, roof: 14, rest: -80 };

function hangar(b: HullBuilder, cradle: boolean) {
  const { s0, s1, half, sill, roof, rest } = bay,
    n = 7,
    pitch = (s1 - s0) / n,
    mid = (s0 + s1) / 2;
  const v = (s: number, y: number, z: number): Vec3 => [at(s), y * U, z * U];
  // The lamps are on, so the walls take a little light of their own.
  const wall = (rows: Vec3[][], paint: number, out: Vec3, seed: number, busy = 0) => {
    b.patch(rows, paint, 0.3);
    const f = faceOf(b, rows, out);
    clad(b, f, paint, { seed, busy, grain: 0.7, glow: 0.3 });
    return f;
  };
  const over = wall([[v(s0, -half, roof), v(s0, half, roof)], [v(s1, -half, roof), v(s1, half, roof)]], iron, [0, 0, -1], 3, 0.8);
  both((side) => {
    const f = wall([[v(s0, side * half, roof), v(s0, side * half, sill)], [v(s1, side * half, roof), v(s1, side * half, sill)]], steel, [0, -side, 0], 4),
      [, l, , h] = all(f);
    // Lockers and hoses stand along the foot of the wall.
    works(b, f, [l * 0.03, l * 0.97, h * 0.54, h * 0.9], 6, 0.9, 3.4);
    // Frames, lamps between them, and a gallery for the deck crew.
    for (let i = 0; i <= n; i++) {
      const s = s0 + i * pitch;
      housing(b, [[s - 3, 7, roof - sill, side * (half - 3), (roof + sill) / 2], [s + 3, 7, roof - sill, side * (half - 3), (roof + sill) / 2]], iron, { cut: 1.5, plain: true });
      if (i < n) b.box(at(s + pitch / 2), side * (half - 1.8) * U, (roof - 28) * U, pitch * 0.62 * U, 2 * U, 3 * U, 0xffe2a8, 1.7);
    }
    b.box(at(mid), side * (half - 4.5) * U, (roof - 22) * U, (s1 - s0) * U, 9 * U, 2 * U, steel);
    for (const up of [6, 11]) tube(b, [[s0, side * (half - 8.6), roof - 21 + up], [s1, side * (half - 8.6), roof - 21 + up]], 0.5, worn, { n: 4 });
    // The door has slid up into the flank, and its edge still shows.
    housing(b, [[s0 - 4, 8, 8, side * (half + 4), sill + 2], [s1 + 4, 8, 8, side * (half + 4), sill + 2]], iron, { cut: 2, plain: true });
    for (let i = 0; i < 12; i++) b.box(at(s0 + ((i + 0.5) * (s1 - s0)) / 12), side * (half + 3.6) * U, (sill - 2.2) * U, 15 * U, 4 * U, 1 * U, i % 2 ? worn : rust);
    // Four arms swing out from the walls and carry a dropship by the belly.
    // Without a guest they stand folded between the frames.
    for (const s of [mid - 66, mid + 72]) {
      const [y0, z0] = [side * (half - 3), sill + 4],
        [y1, z1] = cradle ? [side * 20, rest - 7] : [side * (half - 4), rest + 36];
      claw(b, [[s, y0, z0], [s, (y0 + y1) / 2, (z0 + z1) / 2 - (cradle ? 3 : 0)], [s, y1, z1]], [[13, 9], [11, 9], [9, 7]], worn, { up: [1, 0, 0], edge: iron });
      turnedAcross(b, s, y0, z0, 6, 20);
      if (cradle) {
        housing(b, [[s - 11, 16, 6, y1, rest - 3.4], [s + 11, 16, 6, y1, rest - 3.4]], rust, { cut: 2, plain: true });
        tube(b, [[s + 8, y0, z0 + 14], [s + 8, side * 40, rest - 8]], 2, steel, { n: 6 });
        b.box(at(s), y1 * U, (rest - 6.8) * U, 8 * U, 8 * U, 0.8 * U, eye, 1.5);
      } else b.box(at(s), side * (half - 7.4) * U, (rest + 30) * U, 12 * U, 2.4 * U, 14 * U, rust);
    }
  });
  // The end walls: a lit door between two lockers, and the windows of the
  // hangar watch above them.
  for (const [s, out] of [[s0, -1], [s1, 1]]) {
    const f = wall([[v(s, -half, roof), v(s, -half, sill)], [v(s, half, roof), v(s, half, sill)]], steel, [out, 0, 0], 8, 0.4),
      [, w, , h] = all(f);
    leaf(b, f, [w * 0.4, w * 0.6, h * 0.5, h * 0.98], 0.5, iron, { side: soot });
    leaf(b, f, [w * 0.43, w * 0.57, h * 0.55, h * 0.98], 0.6, soot, { flat: true });
    leaf(b, f, [w * 0.41, w * 0.59, h * 0.44, h * 0.47], 0.7, 0xffe2a8, { glow: 1.7 });
    leaf(b, f, [w * 0.2, w * 0.8, h * 0.16, h * 0.32], 0.5, soot, { side: iron });
    for (let i = 0; i < 6; i++) leaf(b, f, [w * (0.215 + i * 0.097), w * (0.297 + i * 0.097), h * 0.185, h * 0.295], 0.6, 0xffd9a0, { glow: 1.4, flat: true });
    for (const [a, paint] of [[0.12, moss], [0.7, rust]]) leaf(b, f, [w * a, w * (a + 0.18), h * 0.6, h * 0.97], 1, paint, { side: iron, glow: 0.2 });
  }
  // The rail in the roof with its clamps, which hold a dropship by the back.
  housing(b, [[s0 + 6, 16, 8, 0, roof - 4], [s1 - 6, 16, 8, 0, roof - 4]], steel, { plain: true });
  for (const s of [mid - 70, mid + 60])
    both((side) => claw(b, [[s, side * 6, roof - 6], [s, side * 20, roof - 11], [s, side * 14, roof - 18]], [[7, 7], [6, 7], [3, 3]], worn, { up: [1, 0, 0] }));
  const [, l, , w] = all(over);
  for (const t of [0.26, 0.74]) for (let i = 0; i < 5; i++) leaf(b, over, [l * (0.05 + i * 0.19), l * (0.17 + i * 0.19), w * t - 0.5, w * t + 0.5], 0.5, 0xffe2a8, { glow: 1.6 });
}
// A hinge drum that lies along the ship.
const turnedAcross = (b: HullBuilder, s: number, y: number, z: number, r: number, long: number) =>
  turned(b, y, z, [[s - long / 2, r], [s + long / 2, r]], steel, { n: 8, cap: iron });

// The two leaves of the door, for the look with the bay shut.
function doors(b: HullBuilder) {
  for (const side of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const l = (bay.s1 - bay.s0) / 4,
        s = bay.s0 + i * l;
      scute(b, body, s + 1, s + l - 1, [side * 4.02, side * 4.99], i % 2 ? moss : scale, { rise: [1.4, 1.4], thick: 1, rows: 1 });
    }
}

function build(look: 'open' | 'cradle' | 'shut') {
  const b = yard(metres, { grain: 7.8, busy: 0.75 });
  const muzzles: Vec3[] = [];

  hull(b, body, hide, { band: [0, 4], step: 40 });
  hull(b, body, hide, { band: [4, 5], to: bay.s0, step: 40 });
  hull(b, body, hide, { band: [4, 5], from: bay.s1, step: 40 });
  lid(b, body, 58, soot);
  lid(b, body, 940, soot);
  if (look === 'shut') {
    hull(b, body, soot, { band: [4, 5], from: bay.s0, to: bay.s1, step: 60 });
    doors(b);
  } else hangar(b, look === 'cradle');

  // ---- The back: black scales from the neck to the tail, each over the next,
  // with a green ridge plate on every one.
  const back: [number, number, number, number, number][] = [
    [216, 314, 1.6, 26, moss],
    [286, 394, 1.72, 30, moss],
    [364, 478, 1.76, 34, olive],
    [448, 512, 1.8, 10, moss],
    [726, 792, 1.7, 26, moss],
    [764, 846, 1.62, 28, moss],
    [814, 908, 1.5, 30, scale],
  ];
  for (const [s0, s1, q, spike, ridge] of back) {
    scute(b, body, s0, s1, [-q, q], scale, { rise: [2, 13], spike, sharp: 1.5, kick: 6, thick: 3.4 });
    // Low at the edge of the docking place.
    if (s0 !== 448) scute(b, body, s0 + 24, s1 + 2, [-0.8, 0.8], ridge, { rise: [7, 20], spike: spike + 4, sharp: 1.3, kick: 9, thick: 3 });
  }
  // A second row lies over the joints of the first, like tiles on a roof.
  for (const side of [-1, 1])
    for (const [s0, s1, paint] of [
      [262, 346, scale],
      [334, 428, hide],
      [414, 516, scale],
      [500, 604, side > 0 ? scale : moss],
      [650, 730, hide],
      [716, 800, scale],
    ])
      scute(b, body, s0, s1, [side * 1.02, side * 1.7], paint, { rise: [7, 19], spike: 26, tip: 0.6, sharp: 1.5, kick: 8, thick: 3.2 });
  // Thorns down the spine, tallest over the shoulders.
  for (const [s, h, w] of [
    [306, 44, 9],
    [388, 60, 11],
    // Short, to keep clear of the carrier's clamp behind it.
    [456, 26, 11],
    [762, 50, 10],
    [832, 40, 9],
  ])
    thorn(b, on(body, s - 50, 0, 12), on(body, s + 14, 0, 16), [s + 58, 0, on(body, s, 0)[2] + h], w, iron, { bend: 8 });
  // The docking place, let into the top of the hump.
  dock(b, 620, 158, gauge(metres), 1, { long: 2.15, wide: 1.45, deep: 0.5 });
  guts(b, body, 530, 716, 1.3, 1.72, 3);
  guts(b, body, 530, 716, -1.3, -1.72, 3);

  both((side) => {
    const q = (a: number, c: number): P2 => [side * a, side * c];
    // ---- The shoulders: broad scales with a thorn on the outer edge.
    const row: [number, number, number, number][] = [
      [250, 344, scale, 24],
      [322, 424, moss, 32],
      [400, 512, side > 0 ? moss : rust, 40],
      [488, 606, moss, 44],
    ];
    for (const [s0, s1, paint, spike] of row) {
      scute(b, body, s0, s1, q(1.66, 2.5), paint, { rise: [2, 13], spike, tip: 0.42, sharp: 1.7, kick: 14, thick: 3.2 });
      thorn(b, on(body, s1 - 46, side * 1.96, 9), on(body, s1 - 2, side * 1.96, 13), [s1 + 62, side * (on(body, s1, 2)[1] + 44), on(body, s1, 2)[2] + 12], 8, iron, { bend: 6 });
    }
    // ---- The flank: flat dark plates, one of them a bare repair.
    const flank: [number, number, number, number, number][] = [
      [262, 372, 2.5, 3.5, scale],
      [380, 470, 2.55, 3.9, side > 0 ? bare : scale],
      [482, 596, 2.6, 3.86, scale],
      [606, 742, 2.5, 3.86, side > 0 ? scale : olive],
    ];
    for (const [s0, s1, a, c, paint] of flank) scute(b, body, s0, s1, q(a, c), paint, { rise: [2.4, 4.4], spike: 14, tip: 0.35, thick: 2 });
    slits(b, body, 398, 470, side * 2.76, 2);
    slits(b, body, 496, 584, side * 2.8, 3);
    airlock(b, 742, side * 101, -8, [side, -0.12], 2);
    brand(b, body, 548, side * 2.2, 6);
    vent(b, body, 626, 712, side * 2.72, side * 3.2, 7);
    guts(b, body, 748, 900, side * 2.2, side * 3.8, 7 + side);
    pipe(b, body, 744, 930, side * 2.9, 3);
    pipe(b, body, 744, 930, side * 3.3, 2.2, worn);
    pipe(b, body, 744, 900, side * 1.75, 3);

    // ---- The skull. A brow plate overhangs the eyes and ends in a horn.
    scute(b, body, 60, 176, q(0.02, 1.62), moss, { rise: [2.6, 9], spike: 26, tip: 0.95, lead: 0, thick: 3.4 });
    scute(b, body, 150, 246, q(0.02, 1.86), scale, { rise: [4, 18], spike: 44, tip: 0.94, lead: 26, sharp: 1.5, kick: 12, thick: 3.6 });
    thorn(b, on(body, 196, side * 1.7, 10), on(body, 240, side * 1.8, 12), [312, side * 100, 32], 9, iron, { bend: 6 });
    thorn(b, on(body, 196, side * 0.9, 12), on(body, 240, side * 0.9, 16), [300, side * 38, 74], 8, iron, { bend: 6 });
    // The beak hooks down over the guns.
    claw(b, [[150, side * 5, -4], [100, side * 5, -14], [62, side * 4.6, -27], [40, side * 3, -42], [34, side * 1.6, -52]], [[18, 14], [16, 16], [13, 16], [8, 12], [2, 3]], iron);
    // The eyes, sunk under the brow.
    tile(b, body, 116, 172, side * 1.72, side * 1.95, 1.4, soot);
    tile(b, body, 122, 164, side * 1.76, side * 1.88, 3, eye, { glow: 1.7 });
    tile(b, body, 172, 186, side * 1.8, side * 1.88, 2, eye, { glow: 1.2 });
    scute(b, body, 84, 236, q(2.02, 3.2), scale, { rise: [2, 6], spike: 22, tip: 0.3, thick: 2.6 });
    // Mandibles, hinged at the cheek and closing outside the railguns.
    claw(
      b,
      [
        [330, side * 78, -26],
        [250, side * 80, -40],
        [160, side * 66, -58],
        [84, side * 48, -72],
        [40, side * 39, -78],
      ],
      [[20, 44], [22, 48], [18, 36], [12, 22], [2, 4]],
      moss,
      { bands: 5, trim: scale },
    );
    claw(b, [[300, side * 88, -30], [230, side * 87, -44], [150, side * 71, -62]], [[8, 26], [10, 30], [3, 8]], olive);
    // Masers in the roof of the mouth, two to a side.
    muzzles.push(...bundle(b, 112, side * 9, -61, 3.4, 62, [[0, 0]]));
    muzzles.push(...bundle(b, 130, side * 20, -60, 3.4, 60, [[0, 0]]));

    // ---- The lower jaw.
    muzzles.push(railgun(b, 250, side * 22, -82, 27, 250, { paint: scale }));
    scute(b, chin, 146, 262, q(1.1, 3.1), moss, { rise: [2, 5], spike: 14, tip: 0.5, thick: 2.4 });
    scute(b, chin, 250, 392, q(1.6, 3.1), scale, { rise: [2, 6], spike: 18, tip: 0.5, thick: 2.4 });
    tube(b, [[206, side * 38, -66], [270, side * 60, -62], [330, side * 74, -52]], 4, steel, { n: 6 });
    tube(b, [[222, side * 40, -72], [280, side * 58, -70], [340, side * 72, -60]], 2.6, worn, { n: 6 });

    // ---- The forelegs: a maser cannon in each fist, folded on the chest.
    claw(
      b,
      [
        [478, side * 122, 14],
        [420, side * 138, -6],
        [350, side * 140, -20],
        [296, side * 130, -26],
      ],
      [[34, 44], [36, 46], [28, 34], [18, 22]],
      scale,
      { bands: 3, trim: moss },
    );
    claw(b, [[452, side * 146, 16], [390, side * 157, 0], [318, side * 150, -10]], [[8, 26], [12, 30], [3, 8]], moss);
    muzzles.push(barrel(b, 312, side * 131, -26, 7, 92, steel, { lit: eye }));
    for (const [dy, dz] of [[12, 9], [13, -8], [-9, -11]])
      thorn(b, [312, side * (130 + dy), -26 + dz - 5], [312, side * (130 + dy), -26 + dz + 5], [248, side * (130 + dy * 1.1), -26 + dz * 1.1], 5, worn);

    // ---- The haunches with the furnaces.
    const h = haunch(side);
    hull(b, h, hide);
    lid(b, h, 960, soot);
    furnace(b, 1000, side * 98, 74, cut(84, 70, 0.3), 58);
    const plates: [number, number, number, number, number, number][] = [
      [588, 700, -1.9, 1.9, scale, 28],
      [676, 790, -1.96, 1.96, moss, 30],
      [766, 880, -1.96, 1.96, scale, 30],
      [858, 962, -1.9, 1.9, side > 0 ? olive : moss, 28],
    ];
    for (const [s0, s1, a, c, paint, spike] of plates)
      scute(b, h, s0, s1, [a, c], paint, { rise: [2, 14], spike, sharp: 1.4, kick: 8, thick: 3.4 });
    for (const [s0, s1, paint] of [
      [640, 770, scale],
      [780, 940, side > 0 ? scale : bare],
    ])
      scute(b, h, s0, s1, q(2.05, 3.3), paint, { rise: [2, 6], spike: 12, thick: 2.4 });
    thorn(b, on(h, 742, side * 1.96, 6), on(h, 806, side * 1.96, 9), [890, side * 184, 106], 11, iron, { bend: 10 });
    thorn(b, on(h, 640, side * 1.96, 5), on(h, 692, side * 1.96, 8), [762, side * 172, 100], 9, iron, { bend: 8 });
    thorn(b, on(h, 850, 0, 8), on(h, 900, 0, 10), [968, side * 104, 152], 9, iron, { bend: 8 });
    vent(b, h, 800, 920, side * 3.4, side * 4.2, 9);
    // Struts from the hump to the haunch, with the feed lines in the open.
    tube(b, [[676, side * 60, 84], [700, side * 84, 84]], 9, steel, { n: 6 });
    tube(b, [[800, side * 50, 62], [820, side * 78, 62]], 9, steel, { n: 6 });

    // ---- The stern between the drives, and the belly.
    spitter(b, 962, side * 30, 20, 13, 30);
    spitter(b, 958, side * 26, -16, 10, 26);
    thorn(b, on(body, 840, side * 3.9, 0), on(body, 906, side * 3.9, 0), [984, side * 60, -84], 9, iron, { bend: 8 });
    scute(b, body, 782, 884, q(3.4, 4.8), scale, { rise: [2, 6], spike: 18, thick: 2.4 });
    scute(b, body, 392, 438, q(3.95, 4.95), scale, { rise: [2, 5], spike: 0, thick: 2.4 });
    stinger(b, body, 436, side * 1.2);
    stinger(b, body, 780, side * 3.2);
  });
  hull(b, chin, hide);
  lid(b, chin, 150, soot);
  lid(b, chin, 420, soot);
  scute(b, chin, 190, 330, [-4.9, -4.0], scale, { rise: [1, 4] });
  scute(b, chin, 190, 330, [4.0, 4.9], scale, { rise: [1, 4] });
  thorn(b, [300, 0, -104], [370, 0, -104], [412, 0, -146], 10, iron, { bend: 8 });
  bulkhead(b, 940.6, [-42, 42, -30, 48], -1, { seed: 3, tall: 0.8 });
  // The tail plate, and a mast with the sensor whips.
  scute(b, body, 890, 938, [-1.9, 1.9], moss, { rise: [2, 7], spike: 30, thick: 3 });
  both((side) => tube(b, [[770, side * 34, 124], [782, side * 37, 160], [812, side * 39, 186]], [1.6, 0.4], steel, { n: 5 }));
  return finish(b, muzzles);
}

export const model: ShipModel = {
  geometry: () => build('open'),
  skin: { seams: 0.9, plates: [11, 5], gloss: 0.7, sheen: 0x6f8f5a },
  glow: 0xff3018,
  drives: [
    [98 * U, 74 * U, 30, -194],
    [30 * U, 20 * U, 9, -184],
  ],
  close: [
    { label: 'Jaws', pose: [150, 0, -14, 0.95, 1.2, 150] },
    { label: 'Hangar', pose: [-46, 0, -34, 0.7, 2.35, 170] },
  ],
  guns: { name: 'Railguns and masers', bolt: 'rail', color: 0xff8a50 },
  bays: [
    {
      kind: 'pad',
      id: 'hangar',
      name: 'Hangar',
      // On the arms of the cradle.
      at: [at((bay.s0 + bay.s1) / 2), 0, bay.rest * U],
      out: [0, 0, 1],
      ahead: [1, 0, 0],
      room: { fore: 28.7, aft: 28.7, half: 11.3, clear: 0, height: 13.6 },
      // In from below, straight up.
      lane: [
        [at(606), 0, -210],
        [at(606), 0, -120],
        [at(606), 0, -68],
      ],
    },
  ],
  still: 'Hangar open',
  states: [
    {
      id: 'dragon',
      label: 'Dragon aboard',
      geometry: () => build('cradle'),
      docked: { hangar: 'dragon' },
      people: [
        [at(500), 61.5 * U, (bay.roof - 21) * U],
        [at(716), -61.5 * U, (bay.roof - 21) * U],
      ],
      shot: { label: 'Dragon', pose: [-46, 0, -30, 0.7, 2.3, 150] },
    },
    { id: 'shut', label: 'Hangar shut', geometry: () => build('shut'), bays: [] },
  ],
};
