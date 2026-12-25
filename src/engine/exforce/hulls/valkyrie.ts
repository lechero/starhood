import type { Vec3 } from '../../../lib/astro/kepler';
import { gauge, type Bay } from '../docking';
import type { ShipModel } from '../model';
import { at, both, finish, hoop, HullBuilder, slab, spot, tube, turned, U, type P3 } from '../parts';
import * as h from '../kit-maxolhx-heavy';
import * as m from '../kit-maxolhx';

// Valkyrie. One and a half Extinction-class ships and a heavy cruiser, cut up
// and joined into one: the brass bow and the deep chest of the first ship, the
// stern and the ribs of the second behind an open seam, and from the cruiser
// the bays on her sides and the three long engines on her back. What people
// have mended is pale, blue or the green of raw primer.
//
// She is a kilometre long, so a thousandth of her length is a metre.
const metres = 1000;
const size = { wide: 90, high: 60, metres };
const seam = 592,
  gap = 22;
// The second ship has seen other suns: her paint is browner.
const second = { paint: 0x4d4a4d, second: 0x3a373c, edge: 0x86744f };
const un = 0x2f73c0,
  primer = 0x7c875a,
  patchwork = 0xaab2bd,
  // People live in the bow and the chest, and they like a warm light.
  window = 0xffc987;

const trios = { y: 46, z: -8, r: 15 };
const engines: [number, number][] = [[0, 88], [52, 67], [-52, 67]];
const long = { s0: 664, r: 17 };
const dock = 412;

// ---- The bays. Each side has one hangar with two doors. Behind them stand one
// Dodo and three Panthers, with their noses to space.
const hangar = { s: [556, 682] as [number, number], post: 613.5, y: 97, half: 39, deck: -15, roof: 15, mouth: 131 };
// The far wall steps back where the hull is narrow, for a Dodo is a long craft.
const step = 641,
  far = { near: 77, deep: 62.6 };
const stands = [
  { s: 571, y: 104.5, half: 12, fore: 25, aft: 25 },
  { s: 597, y: 104.5, half: 12, fore: 25, aft: 25 },
  { s: 630, y: 104.5, half: 12, fore: 25, aft: 25 },
  { s: 661, y: 97, half: 18, fore: 33, aft: 32.8 },
];
const bays: Bay[] = [1, -1].flatMap((side) =>
  stands.map(({ s, y, half, fore, aft }, i) => ({
    kind: 'pad' as const,
    id: `${side > 0 ? 'port' : 'starboard'}-${i + 1}`,
    name: `${side > 0 ? 'Port' : 'Starboard'} pad ${i + 1}`,
    at: [at(s), side * y * U, hangar.deck * U] as Vec3,
    out: [0, 0, 1] as Vec3,
    ahead: [0, side, 0] as Vec3,
    room: { fore, aft, half, clear: 0, height: 24 },
    // She backs in through the door a few metres above the deck, then sets down.
    lane: [
      [at(s), side * 480 * U, (hangar.deck + 5) * U],
      [at(s), side * (y + 1) * U, (hangar.deck + 5) * U],
    ] as Vec3[],
  })),
);

// A plate that people have welded on, a little askew, with a bright bead round
// it and bolts along its edges. It stands on armour of the given height.
function mend(b: HullBuilder, body: h.Big, s: number, v: number, wide: number, share: number, lift: number, paint: number, skew = 0.006) {
  const only = v > 1 ? -1 : 1,
    u = v > 1 ? 2 - v : v;
  const lay = (grow: number) => ({
    only: only as 1 | -1,
    s: [s - grow, s + wide + grow] as [number, number],
    v: [u - share / 2 - grow * 0.004, u + share / 2 + grow * 0.004] as [number, number],
    aft: [u - share / 2 + skew - grow * 0.004, u + share / 2 + skew + grow * 0.004] as [number, number],
    root: 1 - lift,
    rows: 2,
    cols: 3,
  });
  h.plate(b, body, { ...lay(1.1), lift: lift + 1.6, bevel: 0.5, paint: m.pale, edge: m.pale });
  const [p] = h.plate(b, body, { ...lay(0), lift: lift + 2.4, bevel: 0.6, paint, edge: m.steel });
  const n = Math.round(p.long / 4),
    dt = 0.5 / p.long,
    du = 0.5 / p.wide;
  for (let i = 0; i < n; i++)
    for (const e of [1.4 / p.wide, 1 - 1.4 / p.wide]) h.brick(b, p, [(i + 0.5) / n - dt, (i + 0.5) / n + dt], [e - du, e + du], 0.5, m.steel);
  // A stencil and a seam, for no plate they had was large enough.
  const t = 0.3 + 0.4 * h.chance(s);
  h.mark(b, p, [t, t + 0.4 / p.long], [0.06, 0.94], 0x59606b);
  h.mark(b, p, [t + 0.08, t + 0.08 + 5 / p.long], [0.2, 0.2 + 1.6 / p.wide], paint === un ? patchwork : un);
}

// Where two hulls meet: the frames, pipes and lights of both in an open trench
// that runs all the way round, and straps across it, no two alike.
function joint(b: HullBuilder, whole: h.Big) {
  const [bed] = h.skinOf(whole, [seam, seam + gap], [0, 2], { rows: 2, cols: 60 }).map((p) => h.raised(p, -9));
  b.patch(bed.points, 0x4a2412, 0.5);
  h.frames(b, [bed], 3, { high: 7.4, thick: 1.6, paint: m.mane, edge: m.steel });
  h.works(b, [bed], 5, { size: 6, high: 5, seed: 6, lamp: window, lit: 3 });
  const around = Array.from({ length: 64 }, (_, i) => h.cut([bed], [0, 1], [i / 64, (i + 1) / 64])[0]);
  for (const [i, cell] of around.entries()) {
    if (i % 2) h.works(b, [cell], 2, { size: 5, high: 5.5, seed: 60 + i, lamp: 0xff9a4a, lit: 3 });
    else h.pipes(b, [cell], i % 4 ? [0.3, 0.7] : [0.5], i % 4 ? 0.5 : 1.1, i % 4 ? m.steel : 0x4d5868, { clamp: 7 });
    // Work lights, for this is a building site and will always be one.
    if (i % 4 === 1) h.mark(b, cell, [0.46, 0.54], [0.3, 0.7], 0xff9a4a, 1.6, 7.6);
  }
  for (const s of [seam - 5, seam + gap - 1]) h.plate(b, whole, { only: 1, s: [s, s + 6], v: [0.002, 1.998], lift: 7, bevel: 1.2, paint: m.steel, edge: m.pale, rows: 1, cols: 60 });
  const straps = 20;
  for (let i = 0; i < straps; i++) {
    const v = ((i + 0.5) * 2) / straps;
    // The bays cover the flanks.
    if (Math.abs(v - 0.5) < 0.13 || Math.abs(v - 1.5) < 0.13) continue;
    const w = [0.021, 0.013, 0.026, 0.016, 0.02][i % 5],
      [fore, aft] = [[20, 26], [32, 14], [12, 18], [24, 36], [16, 20], [38, 24], [14, 12]][i % 7],
      paint = [patchwork, m.mane, primer, patchwork, un, 0x59606b, patchwork][(i * 3) % 7];
    const [p] = h.plate(b, whole, { only: v > 1 ? -1 : 1, s: [seam - fore, seam + gap + aft], v: v > 1 ? [2 - v - w, 2 - v + w] : [v - w, v + w], lift: 9.6, bevel: 0.8, root: -5, paint, edge: m.steel, rows: 4, cols: 1 });
    for (const t of [0.05, 0.13, 0.21, 0.79, 0.87, 0.95]) for (const u of [0.22, 0.78]) h.brick(b, p, [t - 0.7 / p.long, t + 0.7 / p.long], [u - 0.7 / p.wide, u + 0.7 / p.wide], 0.8, m.pale);
    if (i % 3 === 0) h.brick(b, p, [0.4, 0.6], [0.2, 0.8], 2, m.steel);
  }
}

// A hangar block of the heavy cruiser on each side. Its shutters fold up.
function block(b: HullBuilder, side: number, open: boolean) {
  const { s: [s0, s1], post, y: middle, half, deck, roof, mouth } = hangar,
    only = side as 1 | -1,
    tuck = -side * 32;
  const body: h.Big = {
    metres,
    y: side * middle,
    knots: [
      [486, 7, 10, -10, 0, 2.4, 2.4, tuck],
      [514, 25, 23, -23, 0, 2.8, 2.8, tuck * 0.4],
      [548, half, 30, -30, 0, 3.6, 3.6, 0],
      [690, half, 30, -30, 0, 3.6, 3.6, 0],
      [728, 25, 23, -23, 0, 2.8, 2.8, tuck * 0.4],
      [782, 7, 10, -10, 0, 2.4, 2.4, tuck],
    ],
  };
  h.trunk(b, body, { to: s0 - 2, step: 16, n: 28 });
  h.trunk(b, body, { from: s1 + 2, step: 16, n: 28 });
  m.deck(b, body, [s0 - 3, s1 + 3], roof, true, m.under, m.mane);
  m.deck(b, body, [s0 - 3, s1 + 3], deck, false, m.under, m.mane);

  // Armour in the cruiser's cold grey, with steel edges and warm windows.
  const cowl = h.plate(b, body, { only, s: [502, 546], v: [0.06, 1.12], nose: 0.3, lift: [1.6, 4.4], paint: m.mane, edge: m.steel, cols: 14 }),
    top = h.plate(b, body, { only, s: [549, 689], v: [0.72, 1.26], lift: 3.4, edge: m.pale, cols: 9 }),
    floor = h.plate(b, body, { only, s: [549, 689], v: [-0.26, 0.28], lift: 3.4, paint: m.mane, edge: m.pale, cols: 9 }),
    tail = h.plate(b, body, { only, s: [692, 768], v: [0.06, 1.12], tail: 0.4, lift: [4.4, 1.6], edge: m.steel, cols: 14 });
  const tones = [m.coat, m.mane, 0x394150, m.coat];
  h.tiles(b, h.cut(top, [0.02, 0.98], [0.2, 0.96]), { size: [15, 8], paints: tones, seed: 71, high: [0.5, 1.1] });
  h.slits(b, h.cut(top, [0.02, 0.98], [0.04, 0.17]), { seed: 72, tint: window, dark: 0.25 });
  h.tiles(b, h.cut(floor, [0.02, 0.98], [0.04, 0.76]), { size: [15, 8], paints: tones, seed: 73, high: [0.5, 1.1] });
  h.slits(b, h.cut(floor, [0.02, 0.98], [0.82, 0.95]), { seed: 74, tint: window, dark: 0.25 });
  h.tiles(b, h.cut(cowl, [0.3, 0.94], [0.56, 0.94]), { size: [11, 7], paints: tones, seed: 75, high: [0.4, 1] });
  h.tiles(b, h.cut(cowl, [0.3, 0.94], [0.04, 0.3]), { size: [11, 7], paints: tones, seed: 76, high: [0.4, 1] });
  h.slits(b, h.cut(cowl, [0.24, 0.94], [0.34, 0.52]), { seed: 77, tint: window, dark: 0.2 });
  h.tiles(b, h.cut(tail, [0.05, 0.62], [0.6, 0.94]), { size: [11, 7], paints: tones, seed: 78, high: [0.4, 1] });
  h.fins(b, h.cut(tail, [0.06, 0.56], [0.06, 0.3]), { pitch: 2.6, high: 2.2, bed: 0x2a0b08, glow: 0.5 });
  h.fins(b, h.skinOf(body, [488, 503], [0.08, 1.08], { only }), { along: true, pitch: 3.4, high: 2, edge: m.steel });
  m.slit(b, body, [700, 744], [0.48, 0.55], { only, lid: 3, lift: 3.6 });

  // The frame of the mouth, and the post between its two doors.
  const outer = side * (mouth + 4.6);
  for (const z of [roof + 2.2, deck - 2.2]) slab(b, s0 - 8, s1 + 8, outer, 8, z - 3, z + 3, m.steel, { round: 1.1 });
  for (const [a, c] of [[s0 - 7, s0], [post - 3, post + 3], [s1, s1 + 7]]) slab(b, a, c, outer, 7, deck, roof, a === post - 3 ? m.steel : m.coat, { round: 1.1 });
  // A lit sill, with blocks in United Nations blue, and lamps over the doors.
  const face = (z0: number, z1: number, out: number) => h.sheet(metres, 1, 6, spot([(s0 + s1) / 2, side * middle, 0]), (t, u) => spot([s0 - 6 + (s1 - s0 + 12) * t, side * out, z0 + (z1 - z0) * u]));
  const sill = face(deck - 4.6, deck + 0.2, mouth + 8.7),
    lintel = face(roof - 0.2, roof + 4.6, mouth + 8.7);
  for (let i = 0; i < 14; i++) h.brick(b, sill, [(i + 0.18) / 14, (i + 0.82) / 14], [0.24, 0.76], 0.5, i % 2 ? patchwork : un);
  for (let i = 0; i < 21; i++) h.mark(b, lintel, [(i + 0.3) / 21, (i + 0.7) / 21], [0.36, 0.56], i % 7 === 3 ? 0xff5a3a : window, 1.4, 0.2);
  const doors: [number, number][] = [[s0, post - 3], [post + 3, s1]];
  if (!open) {
    // The shutters, in seven leaves each, with one blue leaf across both.
    const leaves = 7;
    for (const [a, c] of doors) {
      const door = h.sheet(metres, 1, 1, spot([post, side * middle, 0]), (t, u) => spot([a + (c - a) * t, side * (mouth + 4), deck + (roof - deck) * u]));
      h.mark(b, door, [0, 1], [0, 1], m.void_, 0, 0);
      for (let i = 0; i < leaves; i++) h.brick(b, door, [0.01, 0.99], [(i + 0.05) / leaves, (i + 0.95) / leaves], 1.6, i === 4 ? un : i % 2 ? m.mane : 0x394150, { draw: 0.7 });
      for (const t of [0.25, 0.5, 0.75]) h.brick(b, door, [t - 0.7 / door.long, t + 0.7 / door.long], [0, 1], 2.4, m.steel);
      // A wicket in each door, and a lamp over it.
      h.brick(b, door, [0.08, 0.08 + 3 / door.long], [0.01, 0.12], 2.2, patchwork);
      h.mark(b, door, [0.08, 0.08 + 3 / door.long], [0.145, 0.165], window, 1.6, 2);
    }
    return;
  }

  // ---- Inside, with the doors up.
  const wall = (a: number, c: number, y: number, out = 1) =>
    h.sheet(metres, 1, 4, spot([(a + c) / 2, side * (y - 10 * out), 0]), (t, u) => spot([a + (c - a) * t, side * y, deck + (roof - deck) * u]));
  const plan: [number, number, number][] = [[s0, step, far.near], [step, s1, far.deep]];
  const steelwork = 0x7f90a8,
    plate = 0x5d6a7e;
  for (const [a, c, y] of plan) {
    const back = wall(a, c, y);
    b.patch(back.points, steelwork);
    // A gallery with windows over a row of doors, and pipes under the roof.
    h.brick(b, back, [0, 1], [0.44, 0.47], 1, 0x4a5564);
    h.slits(b, h.cut([back], [0.03, 0.97], [0.5, 0.74]), { deck: 3.6, pitch: 3.4, long: 2.2, high: 1.5, tint: window, glow: 1.4, dark: 0.12, seed: 80 });
    h.pipes(b, h.cut([back], [0, 1], [0.8, 0.95]), [0.2, 0.55, 0.85], 0.35, m.steel, { clamp: 12 });
    const n = Math.round((c - a) / 13);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n,
        w = 2 / back.long;
      h.brick(b, back, [t - w, t + w], [0, 0.14], 0.4, i % 2 ? un : 0x39414e);
      h.mark(b, back, [t - w * 0.6, t + w * 0.6], [0.165, 0.18], window, 1.6, 0.3);
      h.brick(b, back, [(i + 0.02) / n, (i + 0.02) / n + 0.8 / back.long], [0, 1], 0.9, 0x59687e);
    }
  }
  // The step between the two depths, and the two end walls.
  const end = (s: number, y0: number, y1: number, look: number) =>
    h.sheet(metres, 1, 2, spot([s - look * 10, side * middle, 0]), (t, u) => spot([s, side * (y0 + (y1 - y0) * t), deck + (roof - deck) * u]));
  for (const [s, y0, y1, look] of [[step, far.deep, far.near, 1], [s0, far.near, mouth, 1], [s1, far.deep, mouth, -1]] as const) {
    const p = end(s, y0, y1, look);
    b.patch(p.points, 0x8696ad);
    if (y1 < mouth) continue;
    // Racks of stores, no deeper than the free strip beside the pads.
    for (let i = 0; i < 8; i++) if (i % 4 !== 2) h.brick(b, p, [(i + 0.1) / 8, (i + 0.86) / 8], [0, 0.1 + 0.14 * h.chance(i + 5)], 0.9, [primer, patchwork, 0x39414e, un][i % 4]);
    h.pipes(b, h.cut([p], [0, 1], [0.6, 0.9]), [0.2, 0.7], 0.3, m.steel, { clamp: 10 });
  }
  const level = (z: number, up: number) => h.sheet(metres, 1, 1, spot([post, side * middle, z - up * 10]), (t, u) => spot([s0 + (s1 - s0) * t, side * (far.deep + (mouth + 4 - far.deep) * u), z])),
    ground = level(deck + 0.05, 1),
    sky = level(roof - 0.05, -1);
  b.patch(ground.points, plate);
  b.patch(sky.points, 0x4a5564);
  const place = (s: number, y: number): [number, number] => [(s - s0) / (s1 - s0), (y - far.deep) / (mouth + 4 - far.deep)];
  const paintOn = (a: number, c: number, y0: number, y1: number, paint: number, glow = 0, p = ground, lift = 0.1) => {
    const [t0, u0] = place(a, y0),
      [t1, u1] = place(c, y1);
    h.mark(b, p, [t0, t1], [u0, u1], paint, glow, lift);
  };
  // Deck plates in two greys, so that the floor has a scale.
  for (let i = 0; i < 18; i++) for (let j = 0; j < 9; j++) if ((i * 5 + j * 3) % 4 === 0) paintOn(s0 + i * 7 + 0.15, s0 + i * 7 + 6.85, Math.max(far.deep, 63 + j * 8), 70.7 + j * 8, 0x667489, 0, ground, 0.05);
  for (const { s, y, half: w, fore, aft } of stands) {
    // Yellow round every pad, a line to the door, and lamps in the deck.
    const [a, c, d, e] = [s - w + 0.8, s + w - 0.8, y - aft + 1, y + fore - 1.4],
      yellow = 0xd8b23c;
    for (const k of [a, c - 0.5]) paintOn(k, k + 0.5, d, e, yellow, 0.4);
    for (const k of [d, e - 0.5]) paintOn(a, c, k, k + 0.5, yellow, 0.4);
    paintOn(s - 0.25, s + 0.25, d, mouth + 3, patchwork, 0.3);
    for (let i = 0; i < 7; i++) for (const k of [s - w * 0.72, s + w * 0.72]) paintOn(k - 0.35, k + 0.35, d + 4 + i * ((e - d - 6) / 6) - 0.35, d + 4 + i * ((e - d - 6) / 6) + 0.35, 0x9ad8ff, 1.6, ground, 0.14);
    // Chevrons in blue at the sill.
    for (let i = 0; i < 3; i++) for (const k of [1, -1]) b.quad(...([[0, 0], [6, 3], [6, 5], [0, 2]] as const).map(([q, r]) => spot([s + k * q, side * (e - 16 + i * 4 - r), deck + 0.2])) as [Vec3, Vec3, Vec3, Vec3], un, 0.4);
    // Two strips of light over her, on beams that carry the crane.
    for (const k of [s - w * 0.5, s + w * 0.5]) paintOn(k - 0.6, k + 0.6, d + 4, e - 4, 0xfff0d8, 1.5, sky, 0.9);
  }
  for (const y of [72, 92, 112, 130]) {
    const [t0, u0] = place(s0, y - 0.8),
      [t1, u1] = place(s1, y + 0.8);
    h.brick(b, sky, [y < far.near ? place(step, 0)[0] : t0, t1], [u0, u1], 2.2, m.steel);
  }
  for (const [a, c] of doors) {
    // The shutters stand out over the mouth like the lid of an eye.
    slab(b, a, c, side * (mouth + 22), 27, roof + 3.6, roof + 6, m.coat, { round: 0.9 });
    for (let i = 0; i < 5; i++) slab(b, a + 1, c - 1, side * (mouth + 11.4 + i * 5.3), 4.7, roof + 2.8, roof + 3.7, i === 3 ? un : i % 2 ? m.mane : 0x394150, { round: 0.3 });
    for (const s of [a + 4, c - 4]) {
      tube(b, [[s, side * (mouth + 7), roof - 1], [s, side * (mouth + 26), roof + 3.6]], 0.9, m.steel, { n: 6 });
      tube(b, [[s, side * (mouth + 7), roof - 1], [s, side * (mouth + 17), roof + 1.4]], 1.4, m.coat, { n: 6 });
    }
  }
}

// The engines of the cruiser on her back, on pylons with new feet.
function backEngines(b: HullBuilder, tail: h.Big) {
  for (const [y, z] of engines) {
    m.longEngine(b, long.s0, 1000, y, z, long.r, { n: 20 });
    h.engineDress(b, metres, long.s0, 1000, y, z, long.r, Math.atan2(z, y), { seed: 90 });
    const pad = y ? (y > 0 ? 0.74 : 1.26) : 1;
    for (const [s, w] of [[712, 74], [838, 56]]) {
      const [, fy, fz] = m.on(tail, s + w / 2, pad, -2),
        k = 0.72,
        foot: h.Plate = pad === 1 ? { s: [s - 8, s + w + 8], v: [0.92, 1.08] } : { only: pad > 1 ? -1 : 1, s: [s - 8, s + w + 8], v: [0.69, 0.79] };
      m.pylon(b, [s, s + w, fy, fz], [s + 12, s + w + 4, fy + (y - fy) * k, fz + (z - fz) * k], 8, m.mane);
      const [p] = h.plate(b, tail, { ...foot, lift: 6.4, bevel: 1, paint: s > 800 ? (y ? primer : 0x59606b) : y ? 0x8791a0 : 0x59606b, edge: m.steel, rows: 4, cols: 4 });
      for (let i = 0; i < 9; i++) for (const u of [0.07, 0.93]) h.brick(b, p, [(i + 0.5) / 9 - 0.7 / p.long, (i + 0.5) / 9 + 0.7 / p.long], [u - 0.7 / p.wide, u + 0.7 / p.wide], 0.8, m.steel);
      // Lines for fuel and power climb up beside the pylon.
      for (const q of [8, 14, 20]) tube(b, [[s + q, fy, fz], [s + q + 4, fy + (y - fy) * 0.4 + (y ? 0 : 4), fz + (z - fz) * 0.4], [s + q + 8, fy + (y - fy) * k + (y ? 0 : 3), fz + (z - fz) * k]], q === 14 ? 1.1 : 0.7, q === 14 ? un : m.steel, { n: 5 });
    }
  }
  // Braces tie the three engines to one another.
  const [from, to] = [Math.atan2(67, 52), Math.PI - Math.atan2(67, 52)];
  for (const s of [752, 884]) {
    hoop(b, s, 0, 0, 88, 2.6, m.steel, { n: 6, steps: 14, from, to });
    hoop(b, s + 8, 0, 0, 88, 1.4, un, { n: 5, steps: 14, from, to });
    for (let i = 0; i < 9; i++) {
      const a = from + ((to - from) * (i + 0.5)) / 9;
      tube(b, [[s, 88 * Math.cos(a), 88 * Math.sin(a)], [s + 8, 88 * Math.cos(a + 0.05), 88 * Math.sin(a + 0.05)]], 0.7, m.steel, { n: 4 });
    }
  }
}

function geometry(open = false) {
  const b = new HullBuilder();
  const face = h.oldBow(b, { ...size, s: [0, 252], gills: false, tint: window });
  const { body: trunk, rails } = h.oldChest(b, { ...size, s: [252, seam], guns: 7, masers: false, size: 2.7, reach: 104, stagger: 0.27, keep: [376, 484], bare: [dock - 34, dock + 34], tint: window });
  const tail = h.oldStern(b, { ...size, ...second, s: [seam, 944], ribs: 5, tall: 9, from: seam + gap, hips: false, plant: 64 });
  // Her flanks below the bays, in the second ship's paint.
  const [flank, twin] = [1, -1].map((only) => h.plate(b, tail, { only: only as 1 | -1, s: [632, 742], v: [0.155, 0.32], rake: [0, 14], lift: [2, 4], paint: second.paint, edge: second.edge })[0]);
  h.tiles(b, h.cut([flank, twin], [0.03, 0.97], [0.05, 0.62]), { size: [18, 9], paints: [second.paint, second.second, h.blend(second.paint, second.second)], seed: 37 });
  h.slits(b, h.cut([flank, twin], [0.03, 0.97], [0.68, 0.95]), { seed: 38, dark: 0.3 });

  // Six missile doors in the bow shoulders, half of them on each side.
  const doors = 3;
  m.doors(b, face, [176, 247], [0.41, 0.59], doors, { slant: 9, edge: m.brass, lift: 0.4 });

  // Each door has two leaves with ribs across them, hinges in brass and a mark.
  const pitch = 71 / doors;
  for (let i = 0; i < doors; i++)
    both((side) => {
      const s = 176 + (i + 0.09) * pitch;
      const door = h.sheet(metres, 1, 4, spot([s, 0, 0]), (t, u) => {
        const v = 0.421 + 0.158 * u;
        return spot(m.on(face, s + 0.67 * pitch * t + 9 * u, side > 0 ? v : 2 - v, 2.4));
      });
      h.mark(b, door, [0.48, 0.52], [0.04, 0.96], m.void_, 0, 0.7);
      for (let j = 0; j < 7; j++) for (const [t0, t1] of [[0.08, 0.44], [0.56, 0.92]]) h.brick(b, door, [t0, t1], [0.08 + j * 0.128, 0.15 + j * 0.128], 1.3, j === 5 ? un : 0x4d5666);
      for (const u of [0.2, 0.5, 0.8]) for (const t of [0.01, 0.95]) h.brick(b, door, [t, t + 0.05], [u - 0.03, u + 0.03], 2, m.brass);
    });

  // Sixteen masers in ball mounts, each on a sponson of its own: four on each
  // side above the railguns and four below.
  const masers: Vec3[] = [];
  const sponson = (body: h.Big, s: number, v: number, lift: number, reach: number, share: number, paint: number) =>
    h.plate(b, body, { only: v > 1 ? -1 : 1, s: [s - reach, s + reach], v: v > 1 ? [2 - v - share, 2 - v + share] : [v - share, v + share], nose: 0.6, tail: 0.6, lift, bevel: 1, root: -2, paint, edge: m.steel, rows: 6, cols: 3 });
  for (const [v, spots] of [[0.745, [286, 338, 390, 442]], [0.262, [304, 352, 400, 448]]] as const)
    for (const s of spots)
      for (const w of [v, 2 - v]) {
        sponson(trunk, s, w, 8, 10, 0.034, m.mane);
        const [, y, z] = m.on(trunk, s, w, 8.4),
          [, ny, nz] = m.outward(trunk, s, w);
        masers.push(m.eyeball(b, s, y, z, 4.8, [ny, nz], 0xffd0a0));
      }
  // Sixteen point defence cannons, spread so that no side is bare.
  const guns: Vec3[] = [];
  const watch: [h.Big, number, number, number][] = [
    [face, 108, 0.72, 7],
    [face, 96, 0.2, 7],
    [trunk, 266, 0.9, 8],
    [trunk, 520, 0.8, 8],
    [trunk, 476, 0.1, 8],
    [tail, 646, 0.86, 8],
    [tail, 704, 0.12, 5],
    [tail, 884, 0.16, 8],
  ];
  for (const [body, s, v, lift] of watch)
    for (const w of [v, 2 - v]) {
      sponson(body, s, w, lift, 8, 0.026, body === tail ? second.second : m.mane);
      const [, y, z] = m.on(body, s, w, lift + 0.6),
        [, ny, nz] = m.outward(body, s, w);
      guns.push(m.pointDefence(b, s, y, z, 4.4, [ny, nz]));
    }

  // The seam between the two battlecruisers.
  const whole: h.Big = { metres, knots: [...trunk.knots, ...tail.knots.slice(1)] };
  joint(b, whole);

  let bells = 0;
  both((side) => {
    block(b, side, open);
    // Struts and straps where the cruiser's blocks are tied to the hull.
    for (const [s, z] of [[562, 27], [578, 27], [646, 27], [678, 27], [566, -27], [586, -27], [646, -27], [682, -27]]) {
      const w = z > 0 ? 0.74 : 0.2,
        root = m.on(whole, s, side > 0 ? w : 2 - w, 0),
        paint = s % 3 ? m.mane : 0x59606b,
        end: P3 = [s + 4, side * (hangar.y - 10), z];
      tube(b, [[s, root[1], root[2]], end], [4.2, 3.2], paint, { n: 8 });
      for (const k of [0.2, 0.55]) hoop(b, s + 4 * k, root[1] + (end[1] - root[1]) * k, root[2] + (end[2] - root[2]) * k, 3.6, 1, m.steel, { axis: 'y', n: 4, steps: 10 });
    }
    // Her engines from the second ship, three to a side.
    bells += h.greatTrio(b, metres, 1000, side * trios.y, trios.z, trios.r, { long: 78, paint: second.paint, second: second.second, edge: second.edge, seed: 4 }).length;
    for (const [y, z] of [[66, 24], [70, 13], [72, -6]]) tube(b, [[906, side * y, z], [926, side * (y - 1), z * 0.9], [954, side * (y - 9), z * 0.5 - 4]], [2, 2, 1.6], m.steel, { n: 6 });
  });
  backEngines(b, tail);

  // The jump drive, between the trios.
  for (const [i, s] of [940, 954, 966].entries()) hoop(b, s, 0, -8, 13 - i * 2, 1.7, i % 2 ? m.steel : 0x596477, { n: 6, steps: 24 });
  turned(b, 0, -8, [[944, 9], [972, 7], [984, 2]], m.ion, { n: 18, glow: 1.1 });

  // Decks and pipes on the stern wall, over the trios and between them.
  const transom = (half: number, z0: number, z1: number) => [1, -1].map((side) => h.sheet(metres, 1, 1, spot([900, side * 10, 0]), (t, u) => spot([944.4, side * half * t, z0 + (z1 - z0) * u])));
  h.slits(b, transom(42, 23, 31), { seed: 44, tint: window, dark: 0.15, pitch: 3.4 });
  h.works(b, transom(24, 9, 21), 5, { size: 7, high: 4, seed: 45, lit: 2 });
  h.pipes(b, transom(44, 21, 23.4), [0.5], 0.9, m.steel, { clamp: 9 });

  // Power modules, stolen at a terrible price, in a blue cradle on the back.
  const [cradle] = h.plate(b, trunk, { s: [500, 576], v: [0.89, 1.11], rake: [0, 0], lift: 8, bevel: 1.4, paint: m.under, edge: un, rows: 5, cols: 8 });
  h.bottles(b, h.cut([cradle], [0.04, 0.48], [0.06, 0.94]), 4, { high: 7, paints: [patchwork], band: un, seed: 5 });
  h.bottles(b, h.cut([cradle], [0.52, 0.96], [0.06, 0.94]), 4, { high: 7, paints: [patchwork], band: un, seed: 5 });
  h.pipes(b, [cradle], [0.275, 0.5, 0.725], 0.9, 0xff9a4a, { glow: 0.9, clamp: 12 });

  // An antenna from Earth, the one thing on her back that is not a trophy.
  const [, , crown] = m.on(trunk, 492, 1, 5);
  tube(b, [[492, 0, crown], [492, 0, crown + 9]], [1.6, 0.9], patchwork, { n: 8 });
  turned(b, 0, crown + 11, [[494, 0.9], [492.8, 1.4], [492.4, 3.4], [491.2, 5.8], [489.6, 7.6], [490, 7.4], [491.8, 5.4], [492.6, 2.6]], patchwork, { n: 18 });
  tube(b, [[493, 0, crown + 11], [486.5, 0, crown + 11]], 0.4, m.steel, { n: 5 });

  // The mark of her new owners: a blue band behind the bow plate.
  for (const [s, w, paint] of [[70, 9, un], [82, 2.4, patchwork]])
    h.plate(b, face, { s: [s, s + w], v: [0.6, 1.4], rake: [9, 9], lift: 6, bevel: 0.6, paint, edge: m.steel, rows: 1, cols: 18 });

  // The docking place under the chest: a blue ring of paint and two rows of
  // lamps that lead in to it.
  const [, , keel] = m.on(trunk, dock, 0);
  const place = h.halves(h.skinOf(trunk, [dock - 34, dock + 34], [-0.2, 0.2], { lift: 4.25, rows: 6, cols: 8 }));
  for (const half of place) {
    h.brick(b, half, [0.02, 0.98], [0.3, 0.33], 0.6, 0x3f86d8);
    for (const t of [0.02, 0.95]) h.brick(b, half, [t, t + 0.03], [0.33, 0.8], 0.6, 0x3f86d8);
    for (const t of [0.12, 0.8]) for (const u of [0.5, 0.62]) h.brick(b, half, [t, t + 0.08], [u, u + 0.05], 0.7, patchwork);
    for (let i = 0; i < 11; i++) h.mark(b, half, [(i + 0.4) / 11, (i + 0.6) / 11], [0.22, 0.25], window, 1.6, 0.2);
  }
  h.tiles(b, h.skinOf(trunk, [dock - 33, dock + 33], [0.212, 0.285], { lift: 4.2 }), { size: [20, 9], seed: 18 });
  m.dock(b, dock, keel - 4.2, gauge(metres), { belly: true, edge: m.brass, drop: 1.2 });

  // Mended places, all over and never in pairs.
  const mends: [h.Big, number, number, number, number, number, number][] = [
    [face, 34, 0.7, 24, 0.07, 4, patchwork],
    [face, 150, 1.36, 22, 0.08, 6, primer],
    [trunk, 300, 1.22, 34, 0.05, 6, patchwork],
    [trunk, 352, 0.84, 30, 0.04, 6.4, primer],
    [trunk, 446, 1.2, 40, 0.06, 6, un],
    [trunk, 488, 0.82, 26, 0.06, 6, patchwork],
    [trunk, 330, 0.16, 40, 0.07, 5.4, patchwork],
    [trunk, 356, 1.9, 18, 0.05, 5.4, un],
    [trunk, 468, 1.84, 34, 0.08, 5.4, primer],
    [tail, 642, 1.24, 32, 0.07, 6, primer],
    [tail, 800, 0.36, 36, 0.08, 6, patchwork],
    [tail, 838, 1.68, 30, 0.07, 6, un],
    [tail, 770, 1.8, 40, 0.06, 5, primer],
    [tail, 624, 0.1, 26, 0.07, 1, patchwork],
  ];
  for (const [body, s, v, w, share, lift, paint] of mends) mend(b, body, s, v, w, share, lift, paint);
  const mesh = finish(b, rails);
  // What she carries, for anyone who wants to count.
  mesh.userData.arms = { railguns: rails.length, masers: masers.length, pointDefence: guns.length, missileDoors: 2 * doors, engines: bells + engines.length };
  return mesh;
}

export const model: ShipModel = {
  geometry: () => geometry(),
  skin: { seams: 0.7, plates: [5, 2.2], gloss: 1.5, sheen: 0x8fb0e8 },
  glow: 0x7db4ff,
  drives: [
    m.halo(1000, engines[0][0], engines[0][1], long.r),
    m.halo(1000, engines[1][0], engines[1][1], long.r),
    m.halo(1000, trios.y, trios.z + trios.r * 1.365, trios.r),
    m.halo(1000, trios.y - trios.r * 1.3, trios.z - trios.r * 0.8, trios.r),
    m.halo(1000, trios.y + trios.r * 1.3, trios.z - trios.r * 0.8, trios.r),
  ],
  close: [
    { label: 'Railguns', pose: [at(370), 70 * U, 0, 2.5, 1.2, 170] },
    { label: 'Seam', pose: [at(600), 0, 40 * U, 2.55, 0.85, 200] },
  ],
  guns: { name: 'Railguns', bolt: 'rail', color: 0xa8d0ff, gap: 0.09 },
  states: [
    { id: 'patrol', label: 'Under way' },
    {
      id: 'bays',
      label: 'Bays open',
      geometry: () => geometry(true),
      bays,
      // Two Dodos and eight of her Panthers, two of them out on patrol.
      docked: Object.fromEntries(bays.map(({ id }) => [id, id.endsWith('4') ? 'dodo' : 'panther'])),
      cargo: [
        { ship: 'panther', at: [at(716), 226 * U, -34 * U], yaw: Math.PI / 2 - 0.35, roll: 0.2 },
        { ship: 'panther', at: [at(440), -230 * U, -22 * U], yaw: -0.5, roll: -0.3 },
      ],
      shot: { label: 'Dropship bay', pose: [at(619), 118 * U, 0, 2.75, 1.27, 112] },
    },
  ],
};
