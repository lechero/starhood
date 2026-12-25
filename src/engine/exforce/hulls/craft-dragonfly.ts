import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { HullBuilder, barrel, bell, both, collar, curve, ease, finish, slab, spot, tube, U, type P2, type P3 } from '../parts';
import { type Form, block, body, lay, downblast, wrap, hung, knob, lerp, panes, patchOf, run, works } from '../kit-eco';
import { band, chance, conduit, fitting, grille, plating, shellPlate, skinOver, tone } from '../kit-jeraptha';

// The Dragonfly, the dropship the Jeraptha use for everything. No picture of
// her exists, so the shape is ours and earns the name: a glazed head with two
// great eyes, a thick chest that is the hold, a long ringed tail with the ramp
// at its root and four narrow wings, each with a lift engine of its own. The
// wings fold back along the tail in a hangar. 1,000 is 44 metres, so 23 is a
// metre, a door is 45 high and a pane of glass is 7 to 14 across.

const blue = 0x2450a6,
  deep = 0x15306c,
  under = 0x2b3340,
  metal = 0x59636f,
  bright = 0x9aa7b5,
  gold = 0xf2a63a,
  green = 0x2fe08a,
  core = 0xd8ffe6,
  cabin = 0xffd9a0,
  dark = 0x10141c;

// The chest: station, half width, top, bottom, waist.
const chestKnots = [
  [88, 20, 30, -20, 4],
  [104, 38, 48, -34, 6],
  [140, 58, 72, -50, 8],
  [200, 73, 90, -60, 6],
  [280, 77, 92, -62, 4],
  [350, 71, 84, -60, 6],
  [400, 60, 73, -52, 10],
];
const chest = body(chestKnots, 2.3, 2.9);
// The way in at the back of the hold: a squared arch under the tail.
const pod = body([[286, 11, 11, -11], [290, 13, 13, -13], [300, 16, 16, -16], [330, 21, 20, -20], [410, 20, 19, -19], [452, 17, 17, -17]], 2.4);
const door = body([[0, 38, 12, -47, -16], [1, 38, 12, -47, -16]], 4.4, 7);
const tailRoot = 378,
  rings = 7;
const tailKnots = Array.from({ length: rings }, (_, i) => {
  const at0 = lerp(tailRoot, 962, i / rings),
    long = (962 - tailRoot) / rings;
  // Thick at the root, thin in the middle and a little club at the end.
  const r = ease([[0, 33], [1.6, 25], [4, 18.5], [5.6, 21], [7, 19]], i)[1],
    z = 46 + i * 1.15;
  return [
    [at0, r * 0.84, z],
    [at0 + 3, r * 1.04, z],
    [at0 + long - 3, r * 0.93, z + 0.8],
  ].map(([s, half, c]) => [s, half, c + half * 0.94, c - half * 0.9, c]);
}).flat();
const tail = body(tailKnots, 2.2, 2);
const ground = -124;

// A wing drawn along the port side from its hinge: the chord lies fore and
// aft about station 500. The cells between the veins are lit from within. The
// engine near the tip swivels by `turn`, to stay in line with the hull when the
// wing is folded.
const span = 400,
  reach = 0.67;
const chord = [
  [0, 10, 14],
  [0.08, 12, 22],
  [0.3, 15, 46],
  [0.55, 16, 57],
  [0.78, 15, 50],
  [0.93, 9, 33],
  [1, -4, 14],
];
const glassy = [0x17405f, 0x1b5a70, 0x163a66, 0x1f7078, 0x18476e];
const wing = (seed: number, turn: number) => (b: HullBuilder) => {
  const cells = 8;
  const along: number[] = [0];
  for (let i = 0; i < cells; i++) along.push((i + 0.09) / cells, (i + 1) / cells);
  // From the leading edge: the spar, two rows of cells with a vein between them,
  // and the flap along the trailing edge.
  const across = [0, 0.12, 0.42, 0.455, 0.76, 0.785, 1],
    thick = [0.1, 1, 0.86, 0.84, 0.5, 0.4, 0.05],
    last = across.length - 1;
  const point = (v: number, c: number, side: number): Vec3 => {
    const [, fore, aft] = ease(chord, v);
    // The cross veins slant, more of them towards the tip.
    const lean = c > 0 && c < last ? 0.02 : 0;
    return spot([500 - fore + (fore + aft) * across[c], Math.min(1, v + lean) * span, (side * thick[c] * lerp(5.4, 1.6, v)) / 2]);
  };
  const loops = along.map((v) => [
    ...across.map((_, c) => point(v, c, 1)),
    ...across.map((_, c) => point(v, last - c, -1)).slice(1, -1),
  ]);
  const cell = (i: number) => (i < last ? i : 2 * last - 1 - i);
  b.shell(
    loops,
    (j, i) => {
      const c = cell(i);
      if (j === 13 && c < 2) return gold;
      if (c === 0) return blue;
      if (c === 5) return deep;
      return c % 2 === 0 || j % 2 === 0 ? 0x8fa6cc : glassy[(j * 3 + c * 5 + seed) % glassy.length];
    },
    { glow: (j, i) => (j % 2 && [1, 3].includes(cell(i)) ? 0.25 : 0) },
  );
  // The leading spar, and the hinge it turns on.
  tube(b, [0, 0.3, 0.6, 0.93].map((v): P3 => [500 - ease(chord, v)[1], v * span, 0]), [4.8, 3.8, 2.6, 1], deep, { n: 4 });
  tube(b, [[503, 0, -11], [503, 0, -7], [503, 0, 7], [503, 0, 11]], [9, 13, 13, 9], metal, { n: 8 });
  tube(b, [[503, 0, 9], [503, 0, 13]], 5, gold, { n: 6 });
  // Red and green at the tips would confuse a wing man, so these are white.
  b.box(-1 * U, 0.968 * span * U, 0, 8 * U, 5 * U, 4 * U, cabin, 1.6);
  // The lift engine near the tip. A saddle over the wing holds it.
  const y = span * reach,
    [ca, sa] = [Math.cos(turn), Math.sin(turn)];
  const pod = body([[-58, 13, 3, -22], [-46, 16, 7, -26], [-24, 18, 8, -27], [22, 17, 8, -25], [50, 10, 3, -17], [62, 5, -2, -11]], 2.4);
  const put = (f: number, l: number, k: number): P3 => [500 + f * ca - l * sa, y + f * sa + l * ca, k];
  wrap(
    b,
    (s, u) => {
      const [t, l, k] = pod(s, u);
      return put(t, l, k);
    },
    [-58, -54, -46, -36, -26, 22, 50, 62],
    10,
    (s) => (s < -54 ? bright : s > -36 && s < -26 ? gold : s > 50 ? under : blue),
    { cap: dark },
  );
  // The fan in the intake, and louvres down the back of the pod.
  const disc = (k: number, f: number) => Array.from({ length: 9 }, (_, i) => spot(put(f, 13 * k * Math.cos((i * Math.PI) / 4), -9.5 + 12 * k * Math.sin((i * Math.PI) / 4))));
  b.patch([disc(0.82, -58.4), disc(0.72, -58.6)], green, 1.1);
  b.patch([disc(0.3, -58.4), disc(0.01, -63)], metal);
  for (let i = 0; i < 4; i++) {
    const row = (f: number, h: number) => [-7, 7].map((l) => spot(put(f, l, h)));
    b.patch([row(-14 + i * 9, 8.2), row(-8 + i * 9, 10.6), row(-7 + i * 9, 7.6)], i % 2 ? under : metal);
  }
  downblast(b, 499, y, -27, 16, metal, green, core, 10);
  // Two bars across the jet steer the blast.
  for (const l of [-5, 5]) {
    const row = (f: number, h: number): Vec3 => spot(put(f, l + (h > -29 ? 0 : 1.6), h));
    b.quad(row(-13, -27), row(13, -27), row(13, -31), row(-13, -31), under);
    b.quad(row(-13, -31), row(13, -31), row(13, -27), row(-13, -27), under);
  }
};
// Forward along the chord, out along the span and up: turned aft by `sweep`,
// up by `rise` and rolled about its own span by `roll`.
const set = (sweep: number, rise: number, roll: number): [Vec3, Vec3, Vec3] => {
  const [ca, sa, ce, se, cr, sr] = [Math.cos(sweep), Math.sin(sweep), Math.cos(rise), Math.sin(rise), Math.cos(roll), Math.sin(roll)];
  const side: Vec3 = [-sa * ce, ca * ce, se],
    fore: Vec3 = [ca, sa, 0],
    up: Vec3 = [fore[1] * side[2] - fore[2] * side[1], fore[2] * side[0] - fore[0] * side[2], fore[0] * side[1] - fore[1] * side[0]];
  return [
    fore.map((v, i) => v * cr + up[i] * sr) as Vec3,
    side,
    up.map((v, i) => v * cr - fore[i] * sr) as Vec3,
  ];
};

function head(b: HullBuilder) {
  // The face between the eyes, from the snout to the neck.
  const face = body([[4, 11, 10, -18, -4], [8, 18, 18, -26, -3], [22, 29, 32, -34, 0], [50, 38, 45, -38, 3], [80, 34, 44, -32, 6], [100, 26, 34, -24, 6]], 2.3);
  wrap(b, face, [4, 8, 14, 22, 50, 80, 100], 12, (_, u) => (Math.abs(u) > 1.9 ? under : blue), { cap: dark });
  // The eyes: two domes of faceted glass, the pilots' whole view.
  for (const side of [-1, 1]) {
    const socket = body([[48, 39, 42, -40], [54, 39.6, 42.6, -40.6], [66, 38, 40, -38], [82, 31, 33, -31], [97, 14, 16, -16]], 2);
    const put = (f: Form): Form => (s, u) => {
      const [t, y, z] = f(s, u);
      return [t, side * (y + 30), z + 12];
    };
    wrap(b, put(socket), [48, 50, 54, 68, 84, 97], 16, (s) => (s < 54 ? bright : s < 66 ? blue : deep), { cap: deep });
    // Every facet is a pane in a dark frame. The crew sits low, behind the lit ones.
    const lens = body([[1, 6], [5, 16], [17, 29], [34, 37], [55, 38.5]].map(([s, r]) => [s, r * 0.92, r * 1.03, -r * 0.97]), 2);
    const rows = 5,
      n = 13,
      roll = chance(23),
      paints = Array.from({ length: rows * n }, () => roll());
    const bars = Array.from({ length: rows }, (_, i) => [i / rows, (i + 0.87) / rows]).flat(),
      turns = Array.from({ length: n }, (_, i) => [i, i + 0.88]).flat().map((v) => (v * 2 * Math.PI) / n);
    const facets = [0x1d6a80, 0x17566f, 0x237f8c, 0x1a5f7d];
    const pane = (j: number, i: number) => {
      const v = j % 2 || i % 2 ? undefined : paints[(j / 2) * n + i / 2];
      return v === undefined ? undefined : v < 0.16 && Math.cos(turns[i]) < 0.3 ? cabin : facets[Math.floor(v * 40) % 4];
    };
    b.shell(
      bars.map((t) => turns.map((a) => { const p = lens(1 + 53 * t ** 1.7, a); return spot([p[0], side * (p[1] + 30), p[2] + 12]); })),
      (j, i) => pane(j, i) ?? deep,
      { glow: (j, i) => { const c = pane(j, i); return c === cabin ? 1.2 : c ? 0.4 : 0; } },
    );
    b.patch([turns, turns].map((r, k) => [...r, r[0]].map((a) => { const p = lens(1, a); return spot(k ? [0.6, side * 30, 12] : [p[0], side * (p[1] + 30), p[2] + 12]); })), facets[2], 0.4);
  }
  // A brow plate, the jaws with a maser in each, and two short feelers.
  lay(b, face, (t, v) => [lerp(12, 92, t), lerp(-0.42, 0.42, v) * (1 - 0.35 * t)], gold, { lift: 5, thick: 5, n: 5, m: 4, rim: deep });
  lay(b, face, (t, v) => [lerp(30, 80, t), lerp(-0.1, 0.1, v)], deep, { lift: 7, thick: 3, n: 3, m: 2 });
  // The eye of the gun sight in the snout, between two rows of small sensors.
  tube(b, [[6, 0, -4], [2, 0, -4]], [8.4, 7.6], bright, { n: 10, cap: 0x2f9fb0 });
  tube(b, [[2.4, 0, -4], [0, 0, -4]], [4.4, 3.2], green, { n: 8, glow: 0.8 });
  for (const side of [-1, 1]) for (const k of [0, 1, 2]) block(b, face, 13 + k * 6, side * (1.42 + k * 0.1), [3.4, 5, 1.6], under, { top: k === 1 ? green : dark, glow: k === 1 ? 1.2 : 0 });
  for (const side of [-1, 1]) {
    tube(b, curve([[52, side * 20, -34], [30, side * 23, -41], [12, side * 15, -40]], 3), [8, 7, 4], metal, { n: 7 });
    // The socket each jaw swings on, and the coils round its gun.
    knob(b, [50, side * 21, -33], 9.6, blue, 0, 7);
    for (const k of [0, 1]) band(b, side * 12, -42, [[22 - k * 4, 3], [21.6 - k * 4, 5], [19.4 - k * 4, 5]], k === 1 ? gold : under, { n: 7 });
    tube(b, curve([[24, side * 9, 34], [8, side * 26, 58], [34, side * 56, 76]], 3), [2.4, 1.6, 0.8], gold, { n: 4 });
  }
  slab(b, 8, 30, 0, 16, -36, -27, metal, { round: 3 });
  // A chin lamp.
  knob(b, [8, 0, -27], 5, cabin, 1.6, 6);
  return [-1, 1].map((side) => barrel(b, 26, side * 12, -42, 3.4, 24, metal, { lit: green, n: 8 }));
}

// A twin gun on a ring, for shooting down missiles.
function gun(b: HullBuilder, [s, y, z]: P3, up: number) {
  tube(b, [[s, y, z - 3 * up], [s, y, z + 2.4 * up]], [10, 9], metal, { n: 9 });
  tube(b, [[s, y, z + 1.4 * up], [s, y, z + 6 * up], [s, y, z + 9 * up]], [7.4, 6.6, 2.6], blue, { n: 8 });
  for (const l of [-2.8, 2.8]) tube(b, [[s - 4, y + l, z + 5 * up], [s - 21, y + l, z + 6.4 * up]], [1.6, 1.2], bright, { n: 5 });
}

function hull(b: HullBuilder, landed: boolean) {
  // With the ramp down the after end is left open, or it would wall off the hold.
  wrap(b, chest, run(chestKnots, 60), 20, (_, u) => (Math.abs(u) > 2 ? under : deep), { cap: under, ends: !landed });
  // Plates over the chest: one on the spine and three down each side.
  lay(b, chest, patchOf(116, 392, -0.3, 0.3, 14), blue, { lift: 5, thick: 5, n: 8, m: 4, rim: gold });
  // Armour tiles stand on the flank plates, and larger ones close the belly.
  for (const [i, range] of ([[130, 190], [210, 281], [302, 378]] as P2[]).entries())
    plating(b, skinOver(chest, range, { lift: 3.4 - i * 0.4 }), [0, 1], [0.135, i ? 0.35 : 0.27], { rows: i ? 3 : 2, pitch: 25, paint: tone(blue, 1.12), rim: deep, lift: 1.1, gap: 2, seed: 4 + i, bare: 0.12, steps: [1, 1] });
  const belly = skinOver(chest, [120, 396]);
  plating(b, belly, [0.03, 0.97], [0.81, 0.985], { rows: 2, pitch: 44, paint: tone(under, 1.2), rim: dark, lift: 1.6, gap: 2.4, seed: 8, bare: 0, steps: [1, 1] });
  conduit(b, belly, [[0.12, 0.8], [0.5, 0.803], [0.9, 0.8]], 1.7, metal, { saddles: 3, clip: deep });
  both((side) => {
    // Landing lights, and small vents between the legs.
    fitting(b, belly, side, [0.1, 0.9], [9, 9, 2.4], metal, { top: cabin, glow: 1.6 });
    for (const t of [0.42, 0.72]) fitting(b, belly, side, [t, 0.9], [16, 8, 2.6], metal, { top: dark });
  });
  for (const side of [-1, 1]) {
    for (const [i, [s0, s1]] of [[122, 196], [202, 288], [294, 386]].entries())
      lay(b, chest, patchOf(s0, s1, side * 0.36, side * 1.42, 7), blue, { lift: 3.6 - i * 0.4, thick: 4, n: 4, m: 4, rim: 0x3a5fb0 });
    lay(b, chest, patchOf(134, 372, side * 2.06, side * 2.5, 10), metal, { lift: 2, thick: 3, n: 5, m: 2, rim: under });
    works(b, chest, [140, 380], [side * 1.5, side * 1.98], 8, 9, [metal, under, bright, deep], 3 + side);
    // Troop deck windows, and the crew door ahead of them.
    panes(b, chest, 212, 278, side * 1.24, 5, [7, 5], cabin, { lift: 4.4, frame: deep });
    lay(b, chest, patchOf(142, 176, side * 0.88, side * 1.44, 3), deep, { lift: 4.4, thick: 2, n: 1, m: 4 });
    lay(b, chest, patchOf(145, 173, side * 0.92, side * 1.4, 3), bright, { lift: 5.6, thick: 2, n: 1, m: 4, rim: gold });
    block(b, chest, 155, side * 1.06, [9, 9, 6.4], under, { top: cabin, glow: 1.5, taper: 0.8 });
    block(b, chest, 168, side * 1.18, [2.4, 8, 7.4], under);
    block(b, chest, 159, side * 1.52, [26, 5, 8], metal, { top: under, taper: 0.9 });
    // The main drives, slung on the flanks under the wings.
    wrap(b, (s, u) => { const p = pod(s, u); return [p[0], p[1] + side * 74, p[2] + 14]; }, [286, 290, 300, 330, 344, 352, 410, 452], 12, (s) => (s < 290 ? bright : s > 344 && s < 352 ? gold : s < 344 ? blue : under), { cap: dark });
    band(b, side * 74, 14, [[285.4, 10.4], [285, 7]], green, { n: 12, glow: 1.2 });
    tube(b, [[286, side * 74, 14], [280, side * 74, 14]], [4.6, 1], metal, { n: 7 });
    band(b, side * 74, 14, [[437, 17], [438, 20.4], [444, 20.4], [445, 17]], gold, { n: 14 });
    bell(b, 474, side * 74, 14, 19, 34, metal, green, core, { n: 12 });
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + 0.7;
      tube(b, [16, 6].map((k): P3 => [466 - (16 - k) * 0.4, side * 74 + k * Math.cos(a), 14 + k * Math.sin(a)]), [1.6, 0.8], under, { n: 4 });
    }
    // Lamps on the shoulders.
    block(b, chest, 188, side * 1.5, [9, 6, 5], metal, { top: side > 0 ? 0xff4a3a : 0x4dff8c, glow: 1.8 });
  }
  // Radiators on the drives, and a fuel line from each into the hull.
  const flank = skinOver(pod, [286, 452], { y: 74, z: 14 });
  grille(b, flank, [0.43, 0.88], [0.18, 0.44], 7, { frame: metal, slat: dark, tint: green, glow: 0.9, lift: 1.6, bend: 2 });
  both((side) => tube(b, [[400, side * 62, 42], [388, side * 70, 40], [378, side * 78, 30]], 3, bright, { n: 5 }));
  // The tail, ring by ring, with a gold hoop at every other joint.
  wrap(b, tail, run(tailKnots, 90), 12, (s, u) => {
    const i = Math.floor(((s - tailRoot) / (962 - tailRoot)) * rings),
      part = (((s - tailRoot) / (962 - tailRoot)) * rings) % 1;
    if (part > 0.94 || part < 0.02) return i % 2 ? gold : dark;
    return Math.abs(u) < 0.8 ? blue : Math.abs(u) > 2.2 ? under : deep;
  }, { cap: under });
  // The root of the tail rides over the hold on a saddle.
  const saddle = body([[340, 22, 90, 20], [372, 38, 88, 16], [412, 35, 82, 17], [446, 28, 75, 18]], 2.3);
  wrap(b, saddle, run([[340, 0], [372, 0], [412, 0], [446, 0]], 34), 14, blue, { cap: deep });
  // Each ring has a plate on its back with a fin, and a breathing vent a side.
  const joints = skinOver(tail, [tailRoot, 962]);
  for (let i = 0; i < rings; i++) {
    const [t0, t1] = [(i + 0.2) / rings, (i + 0.86) / rings];
    if (i) for (const side of [-1, 1]) shellPlate(b, joints, side, [t0, t1], [0.012, 0.21], tone(blue, 1.15), { lift: 1.3, rim: deep, steps: [1, 1] });
    if (i) block(b, tail, lerp(tailRoot, 962, (i + 0.52) / rings), 0, [30 - i * 2, 2.6, 5], metal, { taper: 0.6 });
    both((side) => fitting(b, joints, side, [(i + 0.5) / rings, 0.4], [15 - i, 5, 1.6], under, { top: green, glow: 0.9 }));
  }
  conduit(b, joints, [[0.1, 0.66], [0.5, 0.66], [0.97, 0.66]], 1.6, metal, { saddles: 4, clip: deep });
  // Point defence: a small gun on the back of the hold and one under the neck.
  gun(b, [386, 0, 88], 1);
  gun(b, [130, 0, -45], -1);
  // Fins and the little drive at the end of it.
  for (const side of [-1, 1])
    tube(b, curve([[936, side * 14, 54], [966, side * 34, 60], [994, side * 44, 72]], 2), [9, 7, 2], blue, { n: 6, flat: 0.3 });
  tube(b, curve([[930, 0, 66], [962, 0, 88], [992, 0, 104]], 2), [9, 7, 2], gold, { n: 6, flat: 0.3, up: [0, 1, 0] });
  band(b, 0, 54, [[966, 13], [967, 17.6], [974, 17.6], [975, 13]], gold, { n: 12 });
  bell(b, 1000, 0, 54, 17, 40, metal, green, core, { n: 12 });

  // The back of the hold. The frame round the door is there in both states.
  const arch = (s: number, n = 20): Vec3[] =>
    Array.from({ length: n }, (_, i) => {
      const p = door(0, ((i + 0.5) * 2 * Math.PI) / n);
      return spot([s, p[1], p[2]]);
    });
  const outer = Array.from({ length: 20 }, (_, i) => spot(chest(400, ((i + 0.5) * 2 * Math.PI) / 20)));
  b.shell([outer, arch(408), arch(400)], metal);
  if (!landed) {
    // Two leaves close the hold and fair the chest into the tail.
    const shut = body([[404, 39, 13, -48, -16], [430, 34, 15, -32, -8], [462, 24, 17, -8, 4], [484, 12, 20, 6, 12]], 4, 5);
    wrap(b, shut, [404, 430, 446, 462, 484], 16, (_, u) => (Math.abs(u) > 1.75 ? blue : deep), { cap: deep });
    for (const side of [-1, 1]) lay(b, shut, patchOf(410, 474, Math.PI - side * 0.08, Math.PI - side * 0.62, 4), gold, { lift: 1.2, thick: 1.5, n: 4, m: 3, rim: dark });
  } else {
    // The lit hold with its ribs and benches.
    b.shell([arch(400), arch(236)], (_, i) => (i > 4 && i < 15 ? 0x4b545f : 0x39414c), { glow: 0.12 });
    b.patch([arch(236), arch(236).map((): Vec3 => spot([236, 0, -16]))], 0x5a6572, 0.2);
    for (const s of [262, 296, 330, 364])
      for (const side of [-1, 1]) tube(b, [[s, side * 36, -44], [s, side * 36, -4], [s, side * 24, 9], [s, 0, 10]], 2, metal, { n: 5 });
    for (const side of [-1, 1]) {
      // Six seats a side, each with a back, a belt and a rifle clip.
      for (let i = 0; i < 6; i++) {
        const s = 262 + i * 23;
        b.box(at0(s), side * 28 * U, -36 * U, 17 * U, 13 * U, 3 * U, blue);
        b.box(at0(s), side * 34 * U, -22 * U, 17 * U, 2.4 * U, 26 * U, deep);
        for (const k of [-4, 4]) b.box(at0(s + k), side * 32.6 * U, -22 * U, 1.8 * U, 1 * U, 22 * U, gold);
        b.box(at0(s + 11.5), side * 34 * U, -26 * U, 2.4 * U, 3 * U, 34 * U, metal);
      }
      b.box(at0(320), side * 28 * U, -43 * U, 134 * U, 9 * U, 5 * U, metal);
      b.box(at0(318), side * 22 * U, 8.6 * U, 120 * U, 3 * U, 1.4 * U, cabin, 1.9);
      // Lamps along the aisle.
      for (let i = 0; i < 7; i++) b.box(at0(256 + i * 22), side * 16 * U, -46 * U, 6 * U, 1.6 * U, 1 * U, green, 1.4);
    }
    // The floor of the aisle, and the door to the cockpit at the far end.
    for (let i = 0; i < 12; i++) b.box(at0(246 + i * 13), 0, -46.4 * U, 9 * U, 28 * U, 1 * U, i % 2 ? 0x4b545f : metal);
    b.box(at0(238), 0, -21 * U, 2 * U, 28 * U, 46 * U, metal);
    b.box(at0(239.4), 0, -21 * U, 2 * U, 22 * U, 42 * U, blue);
    b.box(at0(240.8), 0, -10 * U, 1 * U, 9 * U, 8 * U, cabin, 1.4);
    b.box(at0(240.8), 19 * U, -16 * U, 1 * U, 4 * U, 6 * U, green, 1.5);
    // The ramp: a treaded slab from the sill to the ground, and its two rams.
    const sill: P3 = [402, 0, -47],
      foot: P3 = [566, 0, ground + 1];
    const deck = (y: number, lift: number): P3[] => [sill, foot].map(([s, , z]) => [s, y, z + lift]);
    for (const [y0, y1, paint, lift] of [[-36, 36, metal, 0], [-31, -5, 0x3a434f, 1.2], [5, 31, 0x3a434f, 1.2], [-3, 3, gold, 1.4]] as const) {
      const [a, c] = deck(y0, lift),
        [d, e] = deck(y1, lift);
      b.quad(spot(a), spot(d), spot(e), spot(c), paint);
      b.quad(spot([a[0], a[1], a[2] - 5]), spot([d[0], d[1], d[2] - 5]), spot([e[0], e[1], e[2] - 1]), spot([c[0], c[1], c[2] - 1]), under);
      for (const [p, q] of [[a, c], [d, e]]) b.quad(spot(p), spot(q), spot([q[0], q[1], q[2] - 1]), spot([p[0], p[1], p[2] - 5]), gold);
    }
    for (const side of [-1, 1]) {
      const [top, low]: P3[] = [[408, side * 40, 2], [482, side * 36, lerp(-47, ground, 0.49)]];
      tube(b, [top, low], 2.2, bright, { n: 6 });
      tube(b, [top, top.map((v, i) => lerp(v, low[i], 0.55)) as P3], 3.6, metal, { n: 7 });
      knob(b, top, 5, gold, 0, 6);
      knob(b, low, 4.4, gold, 0, 6);
    }
    // Bars across the two treads, for boots and wheels.
    for (let i = 1; i < 14; i++) {
      const row = (t: number, y: number) => spot([lerp(402, 566, t), y, lerp(-47, ground + 1, t) + 2]);
      for (const y of [-18, 18]) b.quad(row(i / 14, y - 12), row(i / 14, y + 12), row(i / 14 + 0.02, y + 12), row(i / 14 + 0.02, y - 12), bright);
    }
    // The upper leaf hangs from the tail.
    lay(b, body([[404, 36, 14, 10], [474, 26, 24, 19]], 5), patchOf(406, 474, -1.4, 1.4, 6), blue, { lift: 1, thick: 3, n: 3, m: 6, rim: gold, back: under });
    // The gangway lamps.
    for (const side of [-1, 1]) for (const t of [0.2, 0.45, 0.7, 0.95]) knob(b, [lerp(402, 566, t), side * 34, lerp(-45, ground + 3, t)], 1.6, cabin, 1.9, 5);
  }

  // Six legs: tucked against the belly in flight, planted when she stands.
  for (const [s, aft] of [[168, -46], [252, 6], [334, 50]])
    for (const side of [-1, 1]) {
      const hip: P3 = [s, side * 48, -46];
      b.box(at0(s), side * 48 * U, -47 * U, 17 * U, 14 * U, 13 * U, metal);
      const path: P3[] = landed
        ? [hip, [s + aft * 0.7, side * 104, -34], [s + aft, side * 118, ground + 3]]
        : [hip, [s - 34, side * 42, -66], [s + 34, side * 30, -68]];
      tube(b, path.slice(0, 2), [7.5, 5], blue, { n: 6 });
      knob(b, path[1], 6.4, gold, 0, 5);
      tube(b, path.slice(1), [4.6, 3], metal, { n: 5 });
      if (landed) {
        slab(b, s + aft - 13, s + aft + 13, side * 118, 16, ground, ground + 5, under, { round: 2 });
        // The ram of the knee, and a claw at each end of the foot.
        tube(b, [[lerp(s, s + aft * 0.7, 0.4), side * 72, -48], path[1].map((v, i) => lerp(v, path[2][i], 0.34)) as P3], 2.2, bright, { n: 5 });
        for (const k of [-1, 1]) tube(b, [[s + aft + k * 11, side * 118, ground + 4], [s + aft + k * 19, side * 118, ground + 1]], [3, 0.8], gold, { n: 5 });
      } else b.box(at0(s + 34), side * 30 * U, -68 * U, 7 * U, 6 * U, 5 * U, gold);
    }
  collar(b, 246, 0, 95, 21, [0, 1], bright, green);
  // Roof detail aft of the collar.
  for (const s of [288, 306, 324, 342]) for (const side of [-1, 1]) block(b, chest, s, side * 0.13, [12, 13, 7.4], metal, { top: dark });
  // Lamps lead in to the ring, and four latches hold what is clamped there.
  for (const s of [150, 170, 190]) for (const side of [-1, 1]) block(b, chest, s, side * 0.1, [4, 3, 6.4], metal, { top: green, glow: 1.5 });
  for (const s of [220, 272]) for (const side of [-1, 1]) block(b, chest, s, side * 0.2, [8, 8, 8], metal, { top: gold });
}

function build(landed: boolean) {
  const b = new HullBuilder();
  const bores = head(b);
  hull(b, landed);
  if (landed) {
    hung(b, wing(1, 1.44), [186, 58, 88], set(1.44, 0.05, 0.42));
    hung(b, wing(3, 1.5), [318, 70, 60], set(1.5, -0.01, 0.6));
  } else {
    hung(b, wing(1, 0), [186, 58, 78], set(-0.1, 0.24, 0));
    hung(b, wing(3, 0), [318, 62, 62], set(0.22, 0.05, 0));
  }
  return finish(b, bores);
}
const at0 = (s: number) => 200 - s * U;

export const model: ShipModel = {
  geometry: () => build(false),
  skin: { seams: 0.7, plates: [15, 8], gloss: 1.7, sheen: 0x4fb0ff, film: 0.4 },
  glow: 0x35f097,
  drives: [
    [74 * U, 14 * U, 17, at0(474)],
    [0, 54 * U, 13, -200],
  ],
  close: [
    { label: 'Glazed head', pose: [176, 0, 4, 0.95, 1.2, 105] },
    { label: 'Lift engine', pose: [134, 126, 50, 2.3, 1.95, 120] },
  ],
  guns: { name: 'Jaw masers', bolt: 'pulse', color: 0x59ffa8 },
  // Four of them share a hangar because the wings fold.
  parked: 'folded',
  states: [
    {
      id: 'folded',
      label: 'Wings folded',
      geometry: () => build(true),
      people: [
        [at0(590), 9 * U, ground * U],
        [at0(640), -34 * U, ground * U],
        [at0(120), 88 * U, ground * U],
      ],
      dark: true,
      shot: { label: 'Ramp', pose: [at0(450), 0, -22, -1.42, 1.5, 100] },
    },
  ],
};
