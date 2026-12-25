import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { at, barrel, both, finish, type HullBuilder, placed, tube, turned, U, type P2, type P3 } from '../parts';
import {
  all,
  bare,
  beast,
  bulkhead,
  clad,
  claw,
  cover,
  cut,
  eye,
  faceOf,
  furnace,
  ground,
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
  pit,
  port,
  rust,
  scale,
  scute,
  soot,
  spitter,
  steel,
  stinger,
  thorn,
  tile,
  vent,
  wallAt,
  worn,
  yard,
} from '../kit-kristang';

// The Dragon, the dropship the Kristang use for everything. The shape is ours:
// an armored box with a sloped face, eyes for cockpit windows, an engine at the
// root of each short wing and a ramp under the tail.
//
// Forty metres long, so a metre is 25 thousandths and a person 45.

const metres = 40;
const body = beast([
  [22, -36, 14, -39, 30, -54, 26, -70, 16, -78, -80],
  [64, -10, 34, -16, 62, -42, 54, -76, 34, -96, -98],
  [150, 52, 56, 42, 96, 2, 84, -78, 58, -108, -110],
  [240, 92, 66, 82, 110, 24, 98, -80, 70, -112, -114],
  [420, 106, 68, 96, 116, 36, 104, -80, 74, -114, -116],
  [690, 106, 68, 96, 116, 36, 104, -80, 74, -114, -116],
  [810, 104, 67, 94, 113, 38, 98, -34, 74, -58, -60],
  [935, 96, 62, 86, 104, 42, 90, 18, 72, 6, 4],
]);
// The underside sweeps up from here, and the ramp is that slope.
const hinge = 690,
  tail = 928;
const root = { s: 560, y: 152, z: 44 };

// One engine about its own pivot, with the short wing outside it.
function pod(b: HullBuilder, side: number) {
  const shell = beast([
    [392, 12, 10, 9, 20, 2, 18, -10, 10, -14, -15],
    [420, 28, 20, 24, 34, 6, 30, -20, 18, -28, -29],
    [500, 38, 24, 34, 40, 8, 36, -26, 22, -36, -37],
    [590, 36, 23, 32, 38, 8, 34, -25, 21, -34, -35],
    [640, 30, 20, 26, 33, 6, 30, -22, 18, -29, -30],
  ]);
  hull(b, shell, hide, { step: 90 });
  lid(b, shell, 392, soot);
  // The intake: a lip with vanes across a dark mouth.
  housing(b, [[396, 46, 38, 0, -3], [386, 42, 34, 0, -3]], worn, { cut: 11, cap: pit, plain: true });
  const mouth = wallAt(b, 385.6, [-15, 15, -15, 9], 1);
  for (const t of [0.12, 0.34, 0.56, 0.78]) leaf(b, mouth, [t * 1.2, t * 1.2 + 0.08, 0, 0.96], 0.12, steel, { side: soot });
  for (const [s0, s1, paint, spike] of [
    [396, 486, moss, 18],
    [468, 560, scale, 20],
    [542, 632, moss, 22],
  ])
    scute(b, shell, s0, s1, [-1.94, 1.94], paint, { rise: [2, 9], spike, sharp: 1.4, thick: 3, rows: 2 });
  scute(b, shell, 430, 620, [side * 2.06, side * 3.4], scale, { rise: [2, 4], spike: 8, rows: 2 });
  vent(b, shell, 500, 590, side * 3.5, side * 4.5, 5);
  furnace(b, 676, 0, 0, cut(66, 58, 0.3), 46, { bars: 2 });
}

// A drooped stub from the engine's axle to a gun pod at its tip.
function wing(b: HullBuilder, side: number) {
  const rib = (y: number, lead: number, trail: number, z: number, thick: number): Vec3[] =>
    [
      [lead, 0],
      [lead + (trail - lead) * 0.35, thick],
      [trail, 0],
      [lead + (trail - lead) * 0.35, -thick],
    ].map(([s, u]) => [at(s), side * y * U, (z + u) * U]);
  const ribs = [rib(150, 500, 632, 52, 12), rib(192, 520, 662, 46, 11), rib(243, 590, 690, 6, 6)];
  b.loft(ribs, scale);
  // Small plates over the flap and under the wing.
  for (const [i, k, up] of [[1, 2, 1], [2, 3, -1], [3, 0, -1]]) {
    const f = faceOf(b, ribs.map((r) => [r[i], r[k]]), [0, 0, up]);
    clad(b, f, scale, { grain: 0.7, busy: 0, seed: i }, all(f, 0.12));
  }
  b.loft([rib(196, 516, 600, 48, 13), rib(240, 584, 640, 11, 8)], moss);
  thorn(b, [612, side * 240, 8], [690, side * 240, 8], [742, side * 262, -34], 8, iron);
  claw(b, [[706, side * 243, 4], [640, side * 243, 4], [560, side * 243, 2]], [[8, 10], [20, 24], [14, 14]], iron);
  tube(b, [[566, side * 243, 2], [506, side * 243, 2]], 4, steel, { n: 6 });
  b.box(at(650), side * 254 * U, 4 * U, 14 * U, 3 * U, 5 * U, eye, 1.6);
}

function gear(b: HullBuilder) {
  both((side) => {
    for (const [s, y, foot] of [
      [236, 58, 0],
      [628, 86, 0],
    ]) {
      const lean = side * 14;
      tube(b, [[s, side * y, -104], [s + foot, side * y + lean, -160]], [7, 5], steel, { n: 6 });
      tube(b, [[s + 34, side * y, -108], [s + 6, side * y + lean * 0.7, -146]], 3, worn, { n: 5 });
      housing(b, [[s - 24, 14, 6, side * y + lean, -166], [s - 14, 26, 10, side * y + lean, -164], [s + 18, 26, 10, side * y + lean, -164], [s + 26, 14, 6, side * y + lean, -166]], iron);
      // The doors of the well.
      b.box(at(s + 6), side * (y - 20) * U, -124 * U, 62 * U, 3 * U, 24 * U, scale);
    }
  });
}

// The hold: benches along both walls, a lit roof and the way to the cockpit.
function hold(b: HullBuilder) {
  const v = (s: number, y: number, z: number): Vec3 => [at(s), y * U, z * U],
    [s0, s1, w, floor, roof] = [330, 700, 72, -106, 40];
  b.quad(v(s0, -w, floor), v(s1, -w, floor), v(s1, w, floor), v(s0, w, floor), iron, 0.2);
  b.quad(v(s0, -w, roof), v(tail, -w, roof), v(tail, w, roof), v(s0, w, roof), hide, 0.25);
  b.quad(v(s0, -w, floor), v(s0, w, floor), v(s0, w, roof), v(s0, -w, roof), steel, 0.35);
  b.box(at(s0 + 3), 0, -52 * U, 4 * U, 44 * U, 96 * U, soot);
  b.box(at(s0 + 6), 0, 8 * U, 3 * U, 30 * U, 5 * U, 0xffd9a0, 1.7);
  both((side) => {
    b.quad(v(s0, side * w, floor), v(s1, side * w, floor), v(s1, side * w, roof), v(s0, side * w, roof), steel, 0.3);
    b.quad(v(s1, side * w, floor + 4), v(tail, side * w, 8), v(tail, side * w, roof), v(s1, side * w, roof), steel, 0.25);
    b.box(at(520), side * (w - 1.5) * U, 30 * U, 340 * U, 2 * U, 5 * U, 0xffd9a0, 1.7);
    for (let i = 0; i < 8; i++) {
      const s = 372 + i * 40;
      b.box(at(s), side * (w - 14) * U, -82 * U, 30 * U, 24 * U, 6 * U, rust);
      b.box(at(s), side * (w - 4) * U, -52 * U, 30 * U, 6 * U, 54 * U, i % 3 ? iron : moss, 0.15);
    }
  });
}

// The ramp as a slab from its hinge to its lip.
function ramp(b: HullBuilder, lip: P3) {
  const w = 66;
  const edge = ([s, , z]: P3, lift: number): Vec3[] => [
    [at(s), -w * U, (z + lift) * U],
    [at(s), w * U, (z + lift) * U],
  ];
  const foot: P3 = [hinge + 4, 0, -108],
    top = [edge(foot, 0), edge(lip, 0)],
    low = [edge(foot, -9), edge(lip, -4)];
  b.patch(top, steel, 0.15);
  b.patch(low, scale);
  b.patch([top[1], low[1]], worn);
  for (const i of [0, 1]) b.quad(top[0][i], top[1][i], low[1][i], low[0][i], worn);
  // Treads.
  for (let i = 1; i < 9; i++) {
    const t = i / 9;
    b.box(at(foot[0] + (lip[0] - foot[0]) * t), 0, (foot[2] + (lip[2] - foot[2]) * t + 1) * U, 5 * U, w * 1.8 * U, 2 * U, i === 8 ? eye : soot, i === 8 ? 1.2 : 0);
  }
  both((side) => tube(b, [[hinge + 62, side * 72, -70], [foot[0] + (lip[0] - foot[0]) * 0.55, side * 64, foot[2] + (lip[2] - foot[2]) * 0.55]], 3, worn, { n: 5 }));
}

function build(landed: boolean) {
  const b = yard(metres, { grain: 3, busy: 0.7 });
  const muzzles: Vec3[] = [];
  if (landed) {
    hull(b, body, hide, { band: [0, 4], step: 70 });
    hull(b, body, hide, { band: [4, 5], to: hinge });
    hull(b, body, hide, { band: [4, 5], from: tail });
    hold(b);
    ramp(b, [936, 0, -164]);
    gear(b);
  } else {
    hull(b, body, hide, { step: 70 });
    for (const [s0, s1] of [[698, 772], [778, 852], [858, 922]]) tile(b, body, s0, s1, 4.08, 5, 3, scale, { bevel: 3 });
    for (const [s0, s1] of [[698, 772], [778, 852], [858, 922]]) tile(b, body, s0, s1, -4.08, -5, 3, scale, { bevel: 3 });
    for (const s of [250, 636]) both((side) => tile(b, body, s - 36, s + 40, side * 4.1, side * 4.8, 2.4, iron, { bevel: 3 }));
  }
  lid(b, body, 22, soot);
  lid(b, body, 935, soot);

  // The back: black scales, green ridge plates and a few thorns.
  for (const [s0, s1, ridge] of [
    [212, 372, moss],
    [340, 512, moss],
    [480, 660, olive],
    [628, 800, moss],
    [770, 926, moss],
  ]) {
    scute(b, body, s0, s1, [-1.7, 1.7], scale, { rise: [2, 13], spike: 30, sharp: 1.4, kick: 5, thick: 4, band: 6, rows: 2 });
    scute(b, body, s0 + 34, s1 + 6, [-0.86, 0.86], ridge, { rise: [8, 21], spike: 30, sharp: 1.3, kick: 6, thick: 4, band: 6, rows: 2 });
  }
  for (const s of [366, 506, 652]) thorn(b, on(body, s - 60, 0, 12), on(body, s + 20, 0, 20), [s + 74, 0, 176], 13, iron, { bend: 10 });
  // The nose ends in a sensor ball under a steel lip.
  turned(b, 0, -58, [[46, 26], [18, 22], [16, 15]], iron, { n: 8 });
  turned(b, 0, -58, [[17, 14], [10, 11], [7, 4]], 0x5c7a24, { n: 8, glow: 0.7 });

  both((side) => {
    const q = (a: number, c: number): P2 => [side * a, side * c];
    // The face: a brow over each eye, cheeks, and a split chin.
    scute(b, body, 24, 128, q(0.04, 1.5), moss, { rise: [3, 7], spike: 12, tip: 0.9, lead: 0, thick: 4, band: 5, rows: 2 });
    tile(b, body, 122, 206, side * 1.07, side * 1.7, 1.5, soot);
    tile(b, body, 134, 196, side * 1.16, side * 1.52, 3.4, eye, { glow: 1.35, bevel: 6 });
    // Two bars across each window, and plates between the pair.
    for (const s of [152, 174]) tile(b, body, s, s + 3.4, side * 1.12, side * 1.56, 5, iron, { bevel: 1 });
    cover(b, body, 132, 200, side * 0.06, side * 0.94, scale, { busy: 0 });
    scute(b, body, 196, 262, q(0.5, 1.96), scale, { rise: [9, 17], spike: 24, tip: 0.9, thick: 4, band: 5, rows: 2 });
    scute(b, body, 44, 232, q(1.86, 3.1), scale, { rise: [3, 9], spike: 26, tip: 0.35, thick: 4, band: 5 });
    thorn(b, on(body, 190, side * 1.98, 6), on(body, 236, side * 1.98, 9), [330, side * 150, 62], 10, iron, { bend: 8 });
    // Chin guns under the cheeks.
    muzzles.push(barrel(b, 170, side * 46, -92, 9, 170, steel, { n: 8, lit: eye }));
    claw(b, [[210, side * 66, -84], [130, side * 60, -92], [60, side * 50, -96]], [[26, 40], [24, 34], [8, 12]], moss);
    // The side door in its frame, and plates before and after it.
    cover(b, body, 236, 286, side * 2.06, side * 2.96, hide, { busy: 0.5 });
    cover(b, body, 384, 640, side * 2.06, side * 2.66, hide, { seed: 2 });
    cover(b, body, 240, 640, side * 3.06, side * 3.92, hide, { seed: 3, busy: 0.6 });
    tile(b, body, 290, 380, side * 2.04, side * 3, 5, iron, { bevel: 4 });
    const door = ground(b, body, 298, 372, side * 2.1, side * 2.94, { lift: 5 });
    port(b, door, all(door), olive);
    scute(b, body, 396, 660, q(2.7, 3.9), side > 0 ? bare : scale, { rise: [3, 6], spike: 14, thick: 3, band: 5 });
    scute(b, body, 640, 800, q(2.1, 3.1), scale, { rise: [3, 8], spike: 20, thick: 4, band: 5 });
    guts(b, body, 812, 914, side * 2.1, side * 3.7, 3);
    pipe(b, body, 250, 640, side * 3.3, 4, steel, 5);
    stinger(b, body, 716, side * 1.8, 0.8);
    // The belly, with a pair of landing lamps.
    cover(b, body, 104, hinge - 4, side * 4.05, side * 4.97, hide, { seed: 5, busy: 0.5 });
    tile(b, body, 170, 184, side * 4.3, side * 4.6, 3, 0xffd9a0, { glow: 1.6 });
    // The shoulder that carries the engine, and the engine itself.
    housing(b, [[486, 40, 34, side * 124, 40], [530, 60, 52, side * 126, 42], [600, 60, 52, side * 126, 42], [640, 40, 34, side * 124, 42]], iron);
    placed(b, (p) => pod(yard(metres, { grain: 2.4, busy: 0.8, b: p }), side), [root.s, side * root.y, root.z], { pitch: landed ? 1.32 : 0 });
    wing(b, side);
    // Tail fins that lean out.
    thorn(b, [774, side * 74, 92], [930, side * 70, 88], [1002.5, side * 128, 186], 16, scale, { bend: 18 });
    thorn(b, [846, side * 88, 88], [926, side * 84, 84], [976, side * 116, 150], 24, moss, { bend: 8 });
    tile(b, body, 929, 934, side * 1.3, side * 1.7, 3, 0xff4a2a, { glow: 1.6 });
    spitter(b, 946, side * 44, 58, 13, 26);
  });
  // Machinery on the stern between the small engines.
  bulkhead(b, 935.4, [-28, 28, 32, 84], -1, { seed: 4, tall: 0.4, grain: 1 });
  return finish(b, muzzles);
}

export const model: ShipModel = {
  geometry: () => build(false),
  skin: { seams: 1, plates: [34, 17], gloss: 0.7, sheen: 0x6f8f5a },
  glow: 0xff3018,
  drives: [[root.y * U, root.z * U, 28, at(root.s + 172)]],
  close: [
    { label: 'Cockpit', pose: [130, 0, 4, 0.8, 1.12, 190] },
    { label: 'Engines', pose: [-40, 40, 14, -2.3, 1.08, 210] },
  ],
  guns: { name: 'Chin masers', bolt: 'pulse', color: 0xd4ff4e },
  states: [
    {
      id: 'landed',
      label: 'Ramp down',
      geometry: () => build(true),
      dark: true,
      people: [
        [at(905), 8, -157 * U],
        [at(1010), -30, -168 * U],
        [at(600), 10, -106 * U],
      ],
      shot: { label: 'Ramp', pose: [-150, 0, -20, -2.2, 1.25, 260] },
    },
  ],
};
