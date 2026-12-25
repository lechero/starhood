import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { HullBuilder, at, barrel, bell, both, collar, curve, finish, slab, spot, tube, U, type P2, type P3 } from '../parts';
import {
  band,
  cavity,
  conduit,
  fitting,
  grille,
  husk,
  jade,
  joint,
  lining,
  mint,
  outlines,
  pits,
  plating,
  shield,
  skinOver,
  spark,
  tone,
  trims,
  wingCases,
  type Surface,
} from '../kit-jeraptha';
import { block, body, downblast, knob, lay, lerp, over, panes, patchOf, run, wrap } from '../kit-eco';

// The Scarab, the smaller Jeraptha dropship. No picture of her exists. Ours is
// a dung beetle built to be dropped on: a toothed rake for a bow, a visor under
// the brow, and one high round shell in two halves over an open cargo deck.
// On the ground the halves swing up and a ramp falls out on either side, so she
// is unloaded in a minute. 1,000 is 30 metres, so 33 is a metre, a door is 66
// high and a pane of glass is 15 to 40 across.

const shell = 0x1f4034,
  brow = 0x2b5445,
  tub = 0x4a534f,
  low = 0x353c3a,
  floor = 0x5d6763,
  trim = trims.copper,
  cabin = 0xffd9a0,
  glass = 0x1f6e62,
  steel = 0x9aa5ad;

// The tub under the shell: station, half width, top, bottom, waist.
const tubKnots = [
  [150, 146, 2, -62, -18],
  [220, 252, 4, -92, -18],
  [360, 304, 4, -112, -14],
  [600, 330, 6, -116, -18],
  [800, 294, 6, -108, -18],
  [920, 204, 8, -84, -14],
  [978, 96, 6, -52, -14],
];
const hold = body(tubKnots, 7, 2.6);
const headKnots = [
  [76, 132, 20, -34, -10],
  [92, 150, 50, -44, -8],
  [120, 166, 92, -54, -6],
  [190, 176, 122, -58, -6],
  [240, 170, 128, -58, -6],
];
const skull = body(headKnots, 2.5, 2.8);
const tubSkin = skinOver(hold, [150, 978]);
const ground = -186;

function head(b: HullBuilder) {
  wrap(b, skull, run(headKnots, 60), 22, (_, u) => (Math.abs(u) > 1.65 ? low : shell), { cap: low });
  // The rake: a thick curved blade with six teeth, for landing on anything. The
  // teeth and the edge between them are worn to bare metal.
  const n = 14,
    hub = 262;
  const rake = (r: number, z: number) =>
    Array.from({ length: n + 1 }, (_, i): P3 => {
      const a = lerp(-1.02, 1.02, i / n);
      return [hub - r * Math.cos(a), r * Math.sin(a), z];
    });
  const strip = (rows: [number, number][], paint: number, glow = 0) => b.patch(rows.map(([q, z]) => rake(q, z).map(spot)), paint, glow);
  strip([[150, 28], [203, 11]], brow);
  strip([[203, 11], [205, 14], [213, 11], [213, 6]], trim, 0.22);
  strip([[213, 6], [223, -8], [212, -30]], steel);
  strip([[212, -30], [150, -44]], low);
  for (let i = 0; i < 6; i++) {
    const a = lerp(-0.86, 0.86, i / 5),
      [c, d] = [Math.cos(a), Math.sin(a)],
      long = hub / Math.cos(0.172) - [16, 4, 0.3, 0.3, 4, 16][i];
    const p = (q: number): P3 => [hub - q * c, q * d, -11];
    tube(b, [p(196), p(222), p(232)], [28, 23, 19], brow, { n: 7, flat: 0.62 });
    tube(b, [p(226), p(236), p(long)], [21.5, 16, 2], steel, { n: 7, flat: 0.62 });
  }
  both((side) => {
    knob(b, [hub - 212 * Math.cos(1.02), side * 212 * Math.sin(1.02), -12], 21, trim, 0, 8);
    // The rams that push the rake down into the soil.
    tube(b, [[128, side * 128, -30], [92, side * 122, -26]], 9, joint, { n: 7 });
    tube(b, [[96, side * 122.6, -26], [62, side * 117, -21]], 5.4, steel, { n: 6 });
  });
  // One visor from cheek to cheek: seven panes in a dark frame, under a brow
  // plate with four floodlights for working at night.
  lay(b, skull, patchOf(94, 140, -1.27, 1.27, 0), low, { lift: 2, thick: 4, n: 2, m: 14 });
  for (let i = 0; i < 7; i++)
    lay(b, skull, patchOf(98, 136, lerp(-1.24, 1.24, (i + 0.05) / 7), lerp(-1.24, 1.24, (i + 0.95) / 7), 1), glass, {
      lift: 5, thick: 4, n: 2, m: 2, rim: 0x17463f, glow: 0.45, tone: (t) => (t > 0.5 ? 0x38b594 : 0x2a8f7a),
    });
  const hood = (t: number, v: number): [number, number] => [lerp(127 + 26 * Math.abs(2 * v - 1) ** 2, 222, t), lerp(-1.3, 1.3, v)];
  lay(b, skull, hood, brow, { lift: 9, thick: 9, n: 4, m: 14, rim: trim });
  plating(b, skinOver(skull, [160, 218], { lift: 9 }), [0, 1], [0.02, 0.4], { rows: 5, pitch: 34, paint: tone(brow, 1.12), rim: shell, lift: 2.4, gap: 3, seed: 3, bare: 0.1, steps: [1, 1] });
  for (const v of [0.24, 0.41, 0.59, 0.76]) {
    const [s, y, z] = over(skull, ...hood(0.1, v), 16);
    b.box(at(s), y * U, z * U, 13 * U, 26 * U, 15 * U, low);
    b.box(at(s - 7), y * U, z * U, 2 * U, 20 * U, 10 * U, cabin, 1.8);
  }
  // Clubbed feelers, and a maser in each cheek with its cooling rings and cable.
  both((side) => {
    knob(b, [114, side * 148, 24], 11, joint, 0, 6);
    tube(b, curve([[112, side * 150, 24], [66, side * 214, 50], [74, side * 262, 64]], 3), [7, 5, 4], joint, { n: 6 });
    for (const k of [0, 1, 2]) tube(b, [[74, side * 260, 64], [46 + k * 22, side * (300 + k * 6), 70 + k * 7]], [4, 8], trim, { n: 5, flat: 0.5, glow: 0.2 });
    knob(b, [96, side * 84, -52], 25, low, 0, 9);
    for (const k of [0, 1]) band(b, side * 84, -58, [[66 - k * 11, 8], [65 - k * 11, 13], [59 - k * 11, 13], [58 - k * 11, 8]], k ? trim : husk, { n: 8 });
    tube(b, curve([[106, side * 100, -58], [128, side * 116, -70], [168, side * 112, -58]], 3), 4.4, joint, { n: 5 });
    panes(b, skull, 150, 180, side * 1.44, 2, [18, 15], cabin, { lift: 3, frame: low });
  });
  return [-1, 1].map((side) => barrel(b, 92, side * 84, -58, 9, 78, joint, { lit: spark, n: 8 }));
}

// A twin gun on a ring, for shooting down missiles.
function gun(b: HullBuilder, on: Surface, side: number, [t, u]: P2) {
  const [s, y, z] = on.point(side, t, u, 3);
  tube(b, [on.point(side, t, u, -4), on.point(side, t, u, 6)], [22, 19], joint, { n: 9 });
  knob(b, [s, y, z + 6], 15, brow, 0, 8);
  for (const l of [-6, 6]) tube(b, [[s - 8, y + l, z + 10], [s - 40, y + l, z + 13]], [3.6, 2.8], steel, { n: 5 });
}

// The drives, slung under the edge of the shell, each with a jet in its belly to
// land on. The two engines of a pair are mirror images.
const pod = body([[-86, 27, 25, -26], [-80, 33, 30, -31], [-66, 37, 34, -35], [-20, 41, 37, -39], [40, 40, 37, -38]], 2.4);
function engines(b: HullBuilder, s: number, y: number, z: number) {
  const skin = skinOver((t, u) => { const p = pod(t, u); return [p[0] + s, p[1], p[2]]; }, [-86, 40], { y, z });
  both((side) => {
    wrap(b, (t, u) => { const p = pod(t, u); return [p[0] + s, p[1] + side * y, p[2] + z]; }, [-86, -80, -50, -36, 26, 40], 11, (t) => (t < -80 ? steel : t > -50 && t < -36 ? trim : t > 26 ? husk : low), { cap: cavity });
    // The fan: a lit ring round a pointed hub, and four blades.
    band(b, side * y, z, [[s - 86.6, 21], [s - 87, 17]], jade, { n: 12, glow: 1.1 });
    tube(b, [[s - 86, side * y, z], [s - 98, side * y, z]], [9, 1.5], steel, { n: 7 });
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + 0.5;
      tube(b, [[s - 88, side * y, z], [s - 87, side * y + 24 * Math.cos(a), z + 24 * Math.sin(a)]], [3.4, 2.2], joint, { n: 3 });
    }
    bell(b, s + 74, side * y, z, 41, 54, husk, jade, mint, { n: 10 });
    band(b, side * y, z, [[s + 50, 40], [s + 51, 44], [s + 60, 44]], trim, { n: 12, glow: 0.22 });
    downblast(b, s - 8, side * y, z - 38, 27, husk, jade, mint, 9);
    // The strut back to the tub.
    tube(b, [[s - 8, side * y * 0.7, z + 8], [s - 2, side * y, z + 6]], [24, 18], husk, { n: 6, flat: 0.5 });
  });
  lining(b, [[s + 74, y, z, 41]], { depth: 54 / 41, n: 10 });
  grille(b, skin, [0.47, 0.86], [0.26, 0.52], 4, { frame: joint, slat: cavity, tint: jade, glow: 0.9, lift: 3, bend: 2 });
}

function legs(b: HullBuilder, landed: boolean) {
  for (const [s, aft] of [[270, -56], [520, 0], [752, 60]])
    for (const side of [-1, 1]) {
      const wide = s === 520 ? 300 : 250,
        hip: P3 = [s, side * wide * 0.74, -92];
      const knee: P3 = landed ? [s + aft * 0.6, side * (wide + 32), -96] : [s - 62, side * wide * 0.62, -124];
      const foot: P3 = landed ? [s + aft, side * (wide + 66), ground + 8] : [s + 40, side * wide * 0.5, -122];
      b.box(at(s), hip[1] * U, hip[2] * U, 52 * U, 44 * U, 38 * U, joint);
      tube(b, [hip, knee], [24, 19], shell, { n: 7 });
      knob(b, knee, 21, trim, 0, 5);
      tube(b, [knee, foot], [17, 11], joint, { n: 6 });
      if (landed) {
        slab(b, foot[0] - 26, foot[0] + 26, foot[1], 44, ground, ground + 10, low, { round: 4 });
        // A ram behind the knee, and claws that dig in.
        tube(b, [[s + aft * 0.2, side * wide * 0.86, -112], knee.map((v, i) => lerp(v, foot[i], 0.5)) as P3], 6, steel, { n: 6 });
      }
      const [f, l, z] = landed ? [foot[0], foot[1], ground + 6] : foot;
      for (const k of landed ? [-1, 1] : [1]) for (const e of [-10, 10]) tube(b, [[f + k * (landed ? 22 : -4), l + e, z], [f + k * (landed ? 44 : 22), l + e * 1.5, z - 4]], [6, 1.4], steel, { n: 5 });
    }
}

// What the shell covers: a deck with two rows of crates, a buggy and benches.
function deck(b: HullBuilder) {
  const plan = (grow: number, z: number): Vec3[] =>
    Array.from({ length: 28 }, (_, i) => {
      const a = (i * 2 * Math.PI) / 28;
      return spot([640 + 296 * grow * Math.cos(a), 312 * grow * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.8, z]);
    });
  b.skin([plan(1.02, 4), plan(1.02, 18), plan(0.95, 20), plan(0.94, 11)], husk, floor);
  // Lit edges and tread lines.
  b.shell([plan(0.99, 20.5), plan(0.965, 20.7)], cabin, { glow: (_, i) => (i % 2 ? 1.6 : 0.1) });
  for (const y of [-90, 90]) slab(b, 420, 860, y, 8, 11, 13.5, trim, { round: 1 });
  // The back wall of the cockpit, with a door and a row of lamps.
  slab(b, 344, 368, 0, 420, 8, 124, low, { round: 14 });
  slab(b, 366, 372, 0, 66, 12, 84, cabin, { round: 5, glow: 1.1 });
  for (const side of [-1, 1]) for (const k of [0, 1, 2]) b.box(at(369), side * (62 + k * 44) * U, 92 * U, 2, 12, 2.4, cabin, 1.7);
  // Rollers to run the crates out on, across from the ramps, and rings to tie
  // them to.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) b.box(at(572 + i * 17), side * 226 * U, 12.5 * U, 6 * U, 140 * U, 5 * U, i % 2 ? steel : joint);
    for (let i = 0; i < 6; i++) b.box(at(420 + i * 84), side * 108 * U, 12.5 * U, 12 * U, 12 * U, 4 * U, trim);
  }
  // Crates in four paints: corner posts, a lid, two straps and a lit label.
  const paints = [0x3f6b5c, 0x7d5a34, 0x51606c, 0x8a3f28];
  const crates: [number, number, number, number, number][] = [
    [430, -190, 84, 84, 62], [520, -196, 70, 84, 44], [520, -196, 58, 56, 88], [780, -170, 84, 90, 50], [866, -120, 60, 70, 44],
    [440, 186, 88, 80, 48], [524, 196, 62, 88, 70], [780, 160, 84, 96, 58], [866, 116, 60, 60, 36],
  ];
  for (const [i, [s, y, l, w, h]] of crates.entries()) {
    const put = (ds: number, dy: number, z: number, a: number, c: number, e: number, paint: number, glow = 0) => b.box(at(s + ds), (y + dy) * U, z * U, a * U, c * U, e * U, paint, glow);
    put(0, 0, 11 + h / 2, l, w, h, paints[i % 4]);
    put(0, 0, 11 + h, l + 4, w + 4, 6, tone(paints[i % 4], 1.25));
    for (const k of [-0.28, 0.28]) put(k * l, 0, 12 + h / 2, 6, w + 6, h + 6, joint);
    for (const [e, f] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) put((e * l) / 2, (f * w) / 2, 11 + h / 2, 7, 7, h, low);
    put(0, (y > 0 ? -1 : 1) * (w / 2 + 0.6), 11 + h * 0.62, 22, 1.4, 10, i % 3 ? cabin : spark, 1.2);
  }
  // A six-wheeled buggy on the centre line, nose aft, ready to go.
  slab(b, 530, 690, 0, 84, 26, 44, trim, { round: 7 });
  slab(b, 640, 688, 0, 74, 42, 58, tone(trim, 0.8), { round: 8 });
  slab(b, 536, 578, 0, 78, 42, 52, low, { round: 4 });
  for (const side of [-1, 1]) {
    b.box(at(606), side * 19 * U, 50 * U, 20 * U, 26 * U, 8 * U, joint);
    b.box(at(594), side * 19 * U, 64 * U, 6 * U, 26 * U, 32 * U, joint);
    b.box(at(691), side * 26 * U, 46 * U, 3 * U, 14 * U, 9 * U, cabin, 1.8);
    // The cage over the seats, and the wheel arches.
    tube(b, [[584, side * 36, 44], [588, side * 34, 88], [626, side * 32, 88], [644, side * 34, 56]], 3.4, steel, { n: 5 });
    slab(b, 534, 688, side * 50, 22, 48, 53, trim, { round: 5 });
  }
  for (const s of [588, 626]) b.box(at(s), 0, 88 * U, 5 * U, 66 * U, 5 * U, steel);
  tube(b, [[636, 19, 56], [628, 19, 70]], [2, 8], cavity, { n: 8 });
  for (const s of [552, 610, 668])
    for (const side of [-1, 1]) {
      const wheel = (r: number, w: number) => Array.from({ length: 12 }, (_, i): Vec3 => { const a = (i * Math.PI) / 6; return spot([s + r * Math.cos(a), side * (42 + w), 31 + r * Math.sin(a)]); });
      b.skin([wheel(19, 0), wheel(20, 4), wheel(20, 15), wheel(17, 18), wheel(9, 15)], cavity, steel);
    }
  // The ramps: one to each side, from the deck edge to the ground, with treads,
  // lamps and a ram at each edge.
  for (const side of [-1, 1]) {
    const [y0, y1] = [side * 306, side * 592];
    const strip = (s0: number, s1: number, lift: number, paint: number) => {
      const row = (y: number, z: number, drop: number): Vec3[] => [[s0, y, z + lift] as P3, [s1, y, z + lift] as P3, [s1, y, z - drop] as P3, [s0, y, z - drop] as P3].map(spot);
      b.skin([row(y0, 14, 12), row(y1, ground + 5, 4)], paint);
    };
    strip(560, 720, 0, floor);
    for (const s of [562, 710]) strip(s, s + 8, 2, trim);
    for (let i = 1; i < 16; i++) {
      const row = (t: number) => [578, 702].map((s) => spot([s, lerp(y0, y1, t), lerp(14, ground + 5, t) + 2.4]));
      b.patch(side > 0 ? [row(i / 16), row(i / 16 + 0.02)] : [row(i / 16 + 0.02), row(i / 16)], steel);
    }
    for (const t of [0.15, 0.4, 0.65, 0.9]) for (const s of [566, 714]) b.box(at(s), lerp(y0, y1, t) * U, lerp(18, ground + 9, t) * U, 8 * U, 8 * U, 6 * U, cabin, 1.9);
    for (const s of [556, 724]) {
      const [top, foot]: P3[] = [[s, side * 300, 40], [s, lerp(y0, y1, 0.5), lerp(14, ground, 0.5)]];
      tube(b, [top, foot], 4.4, steel, { n: 6 });
      tube(b, [top, top.map((v, i) => lerp(v, foot[i], 0.55)) as P3], 7.4, joint, { n: 7 });
      for (const p of [top, foot]) knob(b, p, 10, trim, 0, 6);
    }
  }
}

// The inside of a raised shell: ribs across it, a spine along it, and lamps to
// load by.
function vault(b: HullBuilder, cases: Surface) {
  both((side) => {
    for (const t of [0.12, 0.27, 0.42, 0.57, 0.72])
      tube(b, Array.from({ length: 8 }, (_, i) => cases.point(side, t, 0.08 + i * 0.12, -17)), 6, joint, { n: 5 });
    for (const u of [0.3, 0.62])
      tube(b, [0.06, 0.2, 0.35, 0.5, 0.65, 0.8].map((t) => cases.point(side, t, u, -18)), u < 0.5 ? 5 : 3.4, u < 0.5 ? husk : trim, { n: 5 });
    for (const t of [0.195, 0.345, 0.495, 0.645])
      tube(b, [0.4, 0.52].map((u) => cases.point(side, t, u, -19)), 5, cabin, { n: 5, glow: 1.7 });
  });
}

function build(landed: boolean) {
  const b = new HullBuilder();
  const bores = head(b);
  wrap(b, hold, run(tubKnots, 110), 22, (_, u) => (Math.abs(u) > 2.5 ? low : tub), { cap: low });
  // The flank between the shell and the belly: a crew door ahead of the engines,
  // the folded ramp between them and a service hatch behind.
  for (const side of [-1, 1]) {
    lay(b, hold, patchOf(248, 296, side * 1.6, side * 1.98, 5), joint, { lift: 5, thick: 7, n: 1, m: 4 });
    lay(b, hold, patchOf(253, 291, side * 1.62, side * 1.95, 5), brow, { lift: 8, thick: 4, n: 1, m: 4, rim: trim });
    block(b, hold, 266, side * 1.7, [14, 13, 10], low, { top: cabin, glow: 1.5 });
    block(b, hold, 284, side * 1.8, [4, 12, 12], steel);
    for (const u of [2.03, 2.1, 2.17]) block(b, hold, 272, side * u, [34, 4, 9], steel, { taper: 0.94 });
    panes(b, hold, 322, 400, side * 1.7, 4, [15, 13], cabin, { lift: 4, frame: low });
    if (!landed) {
      lay(b, hold, patchOf(588, 712, side * 1.6, side * 2.02, 3), floor, { lift: 7, thick: 8, n: 3, m: 4, rim: trim });
      for (const s of [630, 670]) lay(b, hold, patchOf(s - 4, s + 4, side * 1.63, side * 2, 0), husk, { lift: 12, thick: 6, n: 1, m: 4 });
    } else lay(b, hold, patchOf(560, 720, side * 1.62, side * 2.02, 0), cavity, { lift: 1, thick: 2, n: 3, m: 4 });
    lay(b, hold, patchOf(894, 930, side * 1.66, side * 2, 4), husk, { lift: 5, thick: 6, n: 1, m: 3, rim: cavity });
  }
  for (const [y, s] of [[374, 505], [334, 806]]) engines(b, s, y, y === 374 ? -56 : -50);
  // The belly: tiles against the heat of landing, a pipe along each side, lamps
  // to find the ground with, and one big jet in the middle.
  plating(b, tubSkin, [0.09, 0.93], [0.71, 0.9], { rows: 2, pitch: 92, paint: tone(low, 1.12), rim: cavity, lift: 5, gap: 5, seed: 6, bare: 0, steps: [1, 2] });
  plating(b, tubSkin, [0.12, 0.44], [0.91, 0.99], { rows: 1, pitch: 80, paint: tone(low, 1.2), rim: cavity, lift: 5, gap: 5, seed: 7, bare: 0, steps: [1, 1] });
  plating(b, tubSkin, [0.65, 0.9], [0.91, 0.99], { rows: 1, pitch: 80, paint: tone(low, 1.2), rim: cavity, lift: 5, gap: 5, seed: 8, bare: 0, steps: [1, 1] });
  conduit(b, tubSkin, [[0.1, 0.685], [0.5, 0.69], [0.92, 0.685]], 6, joint, { saddles: 4, clip: low });
  both((side) => { for (const t of [0.13, 0.9]) fitting(b, tubSkin, side, [t, 0.84], [24, 24, 11], joint, { top: cabin, glow: 1.6 }); });
  downblast(b, 600, 0, -114, 46, husk, jade, mint, 12);
  for (const y of [-16, 16]) b.box(at(600), y * U, -122 * U, 76 * U, 6 * U, 5 * U, joint);
  // The shield over the shoulders carries the collar, the lamps and two guns.
  const back = shield(b, { from: 178, to: 396, half: 312, height: 196, z: -6, tilt: 0, power: 2.3, thick: 14, stations: 6, paint: shell, trim, under: low, margin: 0.06, outline: [[0, 0.6, 0.62], [0.12, 0.76, 0.76], [0.4, 0.93, 0.9], [0.8, 1, 0.99], [1, 0.985, 0.98]] });
  plating(b, back, [0.3, 0.92], [0.78, 0.92], { rows: 2, pitch: 34, paint: brow, rim: low, lift: 3, gap: 3.4, seed: 9, bare: 0, steps: [1, 1] });
  for (const u of [0.2, 0.34, 0.48]) pits(b, back, [0.24, 0.96], [u], 7, [13, 6], { paint: low, tint: jade, lit: 0.1, seed: 40 + u * 100 });
  both((side) => {
    gun(b, back, side, [0.42, 0.42]);
    fitting(b, back, side, [0.8, 0.7], [24, 13, 5], low, { top: side > 0 ? 0xff4a3a : 0x4dff8c, glow: 1.7 });
    for (const u of [0.62, 0.7]) fitting(b, back, side, [0.55, u], [17, 17, 5], low, { top: cabin, glow: 1.7 });
  });
  // The collar stands level on a skirt, because the shield slopes away under it.
  const ring = (r: number, z: number) => Array.from({ length: 21 }, (_, i) => spot([300 - r * Math.cos((i * Math.PI) / 10), r * Math.sin((i * Math.PI) / 10), z]));
  b.patch([ring(53, 192), ring(60, 190), ring(74, 172), ring(82, 140)], low);
  collar(b, 300, 0, 184, 52, [0, 1], joint, spark);
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.5) * Math.PI) / 2;
    b.box(at(300 + 62 * Math.cos(a)), 62 * Math.sin(a) * U, 192 * U, 13 * U, 13 * U, 14 * U, trim);
  }
  // The great shell, grooved along its length like the beetle's. Rows of vents lie
  // in the grooves and clamps hold it down at the rim.
  const cases = wingCases(b, {
    from: 388, to: 1000, half: 356, height: 236, z: -10, gap: 1.5, power: 2.15, thick: 13, stations: 12,
    paint: shell, trim, under: 0x56625c, margin: 0.07, seam: 0.04, outline: outlines.scarab,
    ...(landed ? { open: 0.42, lift: 0.5, roll: 0.5 } : {}),
  });
  both((side) => {
    for (const [u, end] of [[0.22, 0.84], [0.4, 0.8], [0.58, 0.76], [0.76, 0.7]])
      tube(b, Array.from({ length: 7 }, (_, i) => cases.point(side, lerp(0.03, end, i / 6), u, i % 6 ? 2 : -5)), [2, 6, 6.4, 6, 2], tone(shell, 1.2), { n: 4 });
    for (const t of [0.2, 0.27, 0.34]) fitting(b, cases, side, [t, 0.86], [17, 15, 5], low, { top: spark, glow: 1.7 });
    for (const t of [0.07, 0.24, 0.42, 0.6]) fitting(b, cases, side, [t, 0.95], [26, 17, 8], joint, { top: low });
    for (const t of [0.05, 0.28, 0.5]) fitting(b, cases, side, [t, 0.045], [20, 16, 7], joint, { top: low });
  });
  pits(b, cases, [0.08, 0.76], [0.31, 0.49, 0.67], 15, [15, 7], { paint: low, tint: jade, lit: 0.08, seed: 12 });
  grille(b, cases, [0.46, 0.62], [0.8, 0.9], 6, { frame: joint, slat: low, tint: jade, glow: 0.9, lift: 4, bend: 2 });
  // The tail bumper under the shell, with a red lamp to each side and a hook to
  // tow her by.
  slab(b, 940, 996, 0, 150, -44, -16, husk, { round: 8 });
  for (const side of [-1, 1]) {
    b.box(at(997), side * 56 * U, -30 * U, 0.8, 9, 3, 0xff4a3a, 1.6);
    b.box(at(996), side * 28 * U, -30 * U, 2 * U, 10 * U, 12 * U, trim);
  }
  tube(b, [[990, -10, -30], [997, -8, -31], [997, 8, -31], [990, 10, -30]], 3.4, steel, { n: 5 });
  legs(b, landed);
  if (landed) {
    deck(b);
    vault(b, cases);
    // The rams that hold the shell up, in two stages.
    for (const side of [-1, 1]) {
      const foot: P3 = [404, side * 120, 14],
        head = cases.point(side, 0.27, 0.42, -16);
      tube(b, [foot, head], 6, steel, { n: 6 });
      tube(b, [foot, foot.map((v, i) => lerp(v, head[i], 0.5)) as P3], 10, joint, { n: 8 });
    }
  }
  return finish(b, bores);
}

export const model: ShipModel = {
  geometry: () => build(false),
  skin: { seams: 0.6, plates: [22, 13], gloss: 1.8, sheen: 0x3dffa0, film: 0.85 },
  glow: jade,
  drives: [
    [374 * U, -56 * U, 26, at(579)],
    [334 * U, -50 * U, 26, at(880)],
  ],
  close: [
    { label: 'Visor and rake', pose: [150, 0, 4, 0.9, 1.12, 190] },
    { label: 'Drives', pose: [-60, 130, -18, 3.9, 1.5, 190] },
  ],
  guns: { name: 'Cheek masers', bolt: 'pulse', color: 0x7dffb0 },
  states: [
    {
      id: 'open',
      label: 'Shell open',
      geometry: () => build(true),
      people: [
        [at(640), 262, ground * U],
        [at(700), 98, 12 * U],
        [at(480), -30, 12 * U],
        [at(590), -262, ground * U],
        [at(120), 118, ground * U],
      ],
      dark: true,
      shot: { label: 'Cargo deck', pose: [at(650), 0, 26, -1.3, 1.0, 290] },
    },
  ],
};
