import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { ball, barrel, both, finish, hoop, HullBuilder, oval, slab, spot, tube, turned, type P2, type P3 } from '../parts';
import {
  amber,
  antennas,
  band,
  bead,
  cavity,
  conduit,
  domeTurret,
  drives,
  facetEyes,
  fitting,
  grille,
  halos,
  hide,
  husk,
  jade,
  joint,
  leadLamps,
  lining,
  mint,
  mooring,
  onyx,
  petals,
  pips,
  pits,
  plating,
  ports,
  segments,
  shellPlate,
  shield,
  skinOf,
  spark,
  stripe,
  stud,
  tone,
  trims,
  trunk,
  trunkSide,
  trunkTop,
  windows,
  type Drive,
  type Surface,
} from '../kit-jeraptha';

// The Jeraptha light cruiser of the Trifecta class, lean where the others are
// round: a ball of a head on a short neck, three back plates over a slim body,
// and four long fins held against it like the legs of a cricket. In battle the
// fins swing out into a cross and carry their masers clear of the hull. The
// class name asked for threes: three plates, three pips, three drives. The
// design is ours. Positions are thousandths of the length, and she is 360 m
// long, so 2.8 of them are a metre and a deck is 10 high.
const engines: Drive[] = [
  [1000, 0, 25, 25],
  [992, 28, -15, 25],
];

// Station, half beam, top and bottom.
const skull = [
  [98, 14, 12, -14],
  [104, 27, 25, -26],
  [120, 43, 40, -40],
  [146, 55, 50, -49],
  [172, 57, 51, -50],
  [196, 48, 43, -42],
  [214, 34, 30, -30],
];
const round = { power: 2.05 };
const neck = [
  [204, 30, 26, -27],
  [262, 36, 28, -32],
];
const body = [
  [250, 34, 26, -34],
  [310, 50, 32, -48],
  [410, 57, 34, -55],
  [560, 51, 32, -51],
  [760, 43, 26, -42],
  [900, 42, 26, -37],
  [968, 42, 32, -36],
];
const flesh = { power: 2.5, waist: 0.45 };

type Livery = { shell: number; trim: number; body: number; metal: number; dull: number; lamps: boolean };
const showy: Livery = { shell: onyx, trim: trims.lime, body: husk, metal: joint, dull: hide, lamps: true };
// The secret service version: matt, unlit, and in no colour at all.
const quiet: Livery = { shell: 0x2c2b35, trim: 0x23232b, body: 0x33343e, metal: 0x3d3f49, dull: 0x26272e, lamps: false };

// One fin: a long leaf with a thick thigh near its hinge. It lies aft along the
// body, and swings out and up about the hinge. It returns a point on it, by its
// share of the length, with a distance out from its middle and one up its face.
type Fin = { hinge: P3; length: number; chord: number; open: number; rise: number };
const finPoint =
  (side: number, { hinge, length, open, rise }: Fin) =>
  (t: number, out: number, up: number): P3 => {
    const c = Math.cos(open),
      d = Math.sin(open),
      e = Math.cos(rise),
      f = Math.sin(rise);
    // Aft along the fin, then out through its face, then up its edge.
    const l = t * length,
      y = l * d + out * c,
      s = l * c - out * d;
    return [hinge[0] + s, side * (hinge[1] + y * e - up * f), hinge[2] + y * f + up * e];
  };
const leaf = (t: number, at: number[]) => {
  const x = t * (at.length - 1),
    i = Math.min(at.length - 2, Math.floor(x));
  const u = x - i;
  return at[i] + (at[i + 1] - at[i]) * u * u * (3 - 2 * u);
};
// Half its thickness, half its height, and how far it bows away from the hull.
const thick = (t: number) => leaf(t, [5, 9, 12.5, 12, 9, 6.5, 4.5, 2.5, 0.4]),
  high = (f: Fin, t: number) => (f.chord / 2) * leaf(t, [0.42, 0.78, 1, 0.98, 0.84, 0.66, 0.47, 0.27, 0.04]),
  bow = (t: number) => 19 * Math.sin(Math.PI * Math.min(1, t * 1.15)) ** 0.9;
// The outer face of a fin, or with -1 the inner one, as a surface to set parts
// on. Here u runs from the lower edge (-1) over the middle to the upper (1).
const faceOf = (f: Fin, face: number): Surface => {
  const point = (side: number, t: number, u: number, out = 0) =>
    finPoint(side, f)(t, bow(t) + face * (thick(t) * (1 - Math.min(1, Math.abs(u)) ** 1.55) ** (1 / 1.55) + out), u * high(f, t));
  const normal = (side: number, t: number, u: number): P3 => {
    const e = 0.01,
      way = (p: P3, q: P3) => p.map((x, i) => x - q[i]);
    const a = way(point(side, t + e, u), point(side, t - e, u)),
      c = way(point(side, t, u + e), point(side, t, u - e)),
      o = way(point(side, t, u, 1), point(side, t, u));
    const n = [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]],
      d = Math.hypot(...n) * Math.sign(n[0] * o[0] + n[1] * o[1] + n[2] * o[2]);
    return [n[0] / d, n[1] / d, n[2] / d];
  };
  return { point, normal, t: (s) => (s - f.hinge[0]) / f.length };
};
function fin(b: HullBuilder, side: number, f: Fin, paint: Livery): Vec3 {
  const point = finPoint(side, f),
    n = 20,
    steps = 26;
  const rings = Array.from({ length: steps + 1 }, (_, j) => {
    const t = j / steps;
    return oval(thick(t), high(f, t), -high(f, t), n, 1.55).map(([o, u]) => spot(point(t, bow(t) + o, u)));
  });
  // The two sharp edges of the leaf take the trim.
  const edge = (i: number) => i === n - 1 || i === 0 || i === n / 2 - 1 || i === n / 2 - 2 || i === n - 2 || i === n / 2;
  b.shell(rings, (_, i) => (edge(i) ? paint.trim : paint.shell), { glow: (_, i) => (edge(i) && paint.lamps ? 0.25 : 0) });
  // The hinge: a knuckle between two lugs, and the ram that swings the fin out.
  const [s0, y0, z0] = f.hinge;
  ball(b, ...point(0.01, 2, 0), 13, paint.metal, { n: 14 });
  for (const v of [-1, 1]) turned(b, side * (y0 + 2), z0 + v * 14, [[s0 - 13, 2], [s0 - 11, 5], [s0 + 13, 5], [s0 + 16, 2]], paint.dull, { n: 8 });
  tube(b, [point(-0.005, 2, -17), point(-0.005, 2, 17)], 4, paint.metal, { n: 8 });
  const root: P3 = [s0 + 62, side * (y0 - 14), z0 - 3],
    grip = point(0.24, bow(0.24) - thick(0.24) + 2, -3);
  tube(b, [root, root.map((x, i) => x + (grip[i] - x) * 0.55) as P3], 4.6, paint.dull, { n: 8 });
  tube(b, [root, grip], 2.8, paint.lamps ? 0xc3ccd6 : paint.metal, { n: 7 });

  // The maser rides on the thigh in a cradle and always looks ahead.
  const [s, y, z] = point(0.4, bow(0.4) + thick(0.4) + 3, 0);
  ball(b, s + 6, y, z, 9.5, paint.shell, { n: 14 });
  tube(b, [[s + 6, y, z], [s + 34, y - side * 4, z]], [8, 0.5], paint.shell, { n: 10 });
  for (const v of [-1, 1]) tube(b, [point(0.36, bow(0.36) + 8, v * 13), [s + 6, y + side * 2, z + v * 7], point(0.45, bow(0.45) + 8, v * 13)], 2.2, paint.dull, { n: 6 });
  if (paint.lamps) hoop(b, s + 3, y, z, 9.2, 1.1, paint.trim, { steps: 16, n: 5, glow: 0.25 });
  for (let i = 0; i < 4; i++) band(b, y, z, [[s - 7 - i * 4, 3.6], [s - 7.3 - i * 4, 5.4], [s - 9.2 - i * 4, 5.4], [s - 9.5 - i * 4, 3.6]], paint.dull, { n: 10 });
  return barrel(b, s, y, z, 3.8, 44, paint.metal, { lit: paint.lamps ? spark : undefined });
}
// What both fins of a pair wear: ribs and armour on the outer face, and on the
// inner one the radiators, which the ship can only use with her fins out.
function dress(b: HullBuilder, f: Fin, paint: Livery, seed: number) {
  const outer = faceOf(f, 1),
    inner = faceOf(f, -1),
    plate = tone(paint.shell, 1.3),
    dark = tone(paint.shell, 0.6);
  both((side) => {
    for (const [on, u, t1] of [[outer, 0.36, 0.7], [outer, -0.36, 0.7], [inner, 0, 0.86]] as [Surface, number, number][])
      tube(b, Array.from({ length: 9 }, (_, j) => on.point(side, 0.14 + ((t1 - 0.14) * j) / 8, u, 0.2)), [0.4, 1.4, 1.4, 0.4], paint.dull, { n: 5 });
    // Cross frames near the root, and a lamp at the tip.
    for (const t of [0.09, 0.13]) shellPlate(b, outer, side, [t, t + 0.022], [-0.7, 0.7], paint.dull, { lift: 1.6, steps: [1, 8] });
    if (paint.lamps) stud(b, outer.point(side, 0.94, 0, 0.4), 1.7, trims.scarlet, 1.7);
  });
  for (const v of [-1, 1]) {
    plating(b, outer, [0.18, 0.7], v > 0 ? [0.42, 0.7] : [-0.7, -0.42], { rows: 1, pitch: 28, paint: plate, rim: dark, lift: 0.9, seed: seed + v, bare: 0.08 });
    plating(b, outer, [0.5, 0.86], v > 0 ? [0.05, 0.32] : [-0.32, -0.05], { rows: 1, pitch: 26, paint: plate, rim: dark, lift: 0.9, seed: seed + 3 + v });
    // The feed for the maser runs down the thigh in two pipes.
    conduit(b, outer, [[0.05, v * 0.1], [0.2, v * 0.2], [0.33, v * 0.14]], 1.4, paint.metal, { saddles: 3 });
    for (const [t0, t1] of [[0.16, 0.3], [0.33, 0.47], [0.5, 0.64]])
      grille(b, inner, [t0, t1], v > 0 ? [0.1, 0.66] : [-0.66, -0.1], 7, { frame: paint.metal, slat: paint.dull, glow: paint.lamps ? 1.1 : 0, lift: 1.2, bend: 3 });
  }
}

const folded: [number, number][] = [
  [0.035, 0],
  [0.03, 0],
];
const spread: [number, number][] = [
  [0.86, 0.42],
  [0.72, -0.42],
];

function cruiser(paint: Livery, stance: [number, number][], quietly = false) {
  const b = new HullBuilder();
  const { shell, trim, metal, dull, lamps } = paint,
    plate = tone(shell, 1.3),
    dark = tone(shell, 0.6);
  const under = (s: number, y = 0) => trunkTop(body, flesh, s, y, true),
    flat = (s: number, z: number) => trunkSide(body, flesh, s, z);
  // Rows of windows, with the shutters down on the secret one.
  const cabins = (on: Surface, t: P2, rows: number[], n: number, seed: number) => {
    if (lamps) windows(b, on, t, rows, n, [3.6, 2.6], { seed });
  };

  // The head: a polished ball with a visor of lamps and an eye on each side.
  trunk(b, skull, { ...round, paint: shell, step: 5, n: 36, cap: cavity });
  stripe(b, skull, { ...round, n: 36 }, 186, 192, trim, 0.8, lamps ? 0.22 : 0);
  const face = skinOf(skull, round);
  ball(b, 106, 0, -2, 17, cavity, { squash: 0.62 });
  band(b, 0, -2, [[110, 16.5], [101, 20], [97.5, 19.4], [99.5, 16.4]], metal, { squash: 0.66, n: 26 });
  if (lamps) for (const y of [-10, -5, 0, 5, 10]) stud(b, [105.5 - Math.sqrt(289 - y * y), y, -1], 1.7, amber, 1.6);
  facetEyes(b, [150, 46, 11], 24, { rim: trim, rows: 6, n: 18, squash: 0.88, ...(lamps ? {} : { lit: 0, glass: [0x1b1c23, 0x202129, 0x16171d], frame: 0x0d0e12 }) });
  both((v) => {
    // Seams of the helmet, a hatch in the crown, and a vent in each cheek.
    shellPlate(b, face, v, [0.4, 0.72], [0.82, 0.985], plate, { lift: 1.2, rim: dark, steps: [6, 3] });
    shellPlate(b, face, v, [0.36, 0.7], [0.04, 0.14], dull, { lift: 1.2, rim: dark, steps: [5, 2] });
    fitting(b, face, v, [0.64, 0.74], [8, 8, 2], metal, { top: dull });
    // Two short palps under the visor.
    tube(b, [[118, v * 16, -34], [96, v * 20, -40], [78, v * 14, -34]] as P3[], [5, 4.6, 1.5], dull, { n: 8 });
    ball(b, 97, v * 20, -39.8, 5.4, metal, { n: 8 });
  });
  grille(b, face, [0.42, 0.62], [0.18, 0.29], 6, { frame: metal, slat: dull, lift: 1.2, bend: 3 });
  cabins(face, [0.6, 0.8], [0.37, 0.43], 5, 3);

  // The neck, with a bundle of cables that twists round it.
  segments(b, neck, { count: 3, paint: dull, lap: 0.07 });
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + 0.5;
    both((v) => {
      if (Math.cos(a) < 0) return;
      tube(b, [0, 0.5, 1].map((x): P3 => [206 + x * 56, v * (32 + x * 4) * Math.cos(a + x * 0.35), 29 * Math.sin(a + x * 0.35) - 1]), 2, i % 2 ? metal : tone(metal, 0.7), { n: 6 });
    });
  }
  const marks = segments(b, body, { ...flesh, count: 9, paint: paint.body, lap: 0.05 });
  const flank = skinOf(body, flesh, { marks, lap: 0.05 }),
    level = skinOf(body, flesh, { marks, lap: 0.05, clear: true });

  // Three plates along the back, each a little under the one before.
  const plates = [
    [246, 516, 70, 66],
    [462, 740, 62, 56],
    [688, 952, 54, 54],
  ].map(([from, to, half, height], i) =>
    shield(b, {
      from,
      to,
      half,
      height,
      z: -14 - i * 2,
      outline: i < 2 ? [[0, 0.7, 0.72], [0.14, 0.9, 0.9], [0.4, 1, 1], [0.8, 0.98, 1.02], [0.95, 0.9, 0.97], [1, 0.84, 0.92]] : [[0, 0.8, 0.8], [0.16, 0.95, 0.94], [0.45, 1, 1], [0.8, 0.95, 1], [0.95, 0.84, 0.94], [1, 0.74, 0.88]],
      paint: shell,
      trim,
      tilt: 0.03,
      margin: 0.06,
    }),
  );
  if (lamps) pips(b, plates[0], [[0.2, 0], [0.34, -0.24], [0.34, 0.24]], 3.4, trim);
  // Every plate has its armour low on the sides, two decks of cabins above that
  // and a chain of low fins down the middle.
  plates.forEach((on, i) => {
    const from = i ? 0.24 : 0.08;
    plating(b, on, [from, 0.94], [0.6, 0.9], { rows: 2, pitch: 32, paint: plate, rim: dark, lift: 1.2, seed: 40 + i, bare: 0.06 });
    cabins(on, [from, 0.93], [0.45, 0.53], 26, 8 + i);
    for (let k = 0; k < 12; k++) {
      const t = 0.24 + k * 0.058;
      if (!i && t < 0.74) continue;
      fitting(b, on, 1, [t, 0], [11, 6 + (k % 3), 4], k % 3 ? dull : metal, { taper: 0.7 });
    }
    both((v) => {
      for (const t of [0.4, 0.82]) {
        fitting(b, on, v, [t, 0.385], [10, 9, 1.8], dull, { taper: 0.84 });
        bead(b, ...on.point(v, t, 0.385, 3), 3.2, metal, dull);
      }
      shellPlate(b, on, v, [0.94, 0.985], [0.03, 0.4], dull, { lift: 1.2, steps: [1, 6] });
    });
  });
  // What lies between the fins and the cabins differs. The first plate is all
  // armour round the turret, the second carries the radiators and the third the
  // coolant lines.
  plating(b, plates[0], [0.46, 0.92], [0.2, 0.34], { rows: 2, pitch: 34, paint: plate, rim: dark, lift: 1.4, seed: 51 });
  pits(b, plates[0], [0.4, 0.93], [0.4], 22, [4.4, 2], { paint: dark, lit: lamps ? 0.1 : 0, seed: 5 });
  for (const t of [0.26, 0.44, 0.62]) grille(b, plates[1], [t, t + 0.16], [0.12, 0.32], 9, { frame: metal, slat: dull, glow: lamps ? 1.1 : 0, lift: 1.5, bend: 4 });
  for (const u of [0.12, 0.19, 0.26]) conduit(b, plates[2], [[0.26, u], [0.5, u + 0.01], [0.9, u]], 1.7, u === 0.19 ? metal : lamps ? jade : dull, { saddles: 5, clip: dull, steps: 4, glow: lamps && u !== 0.19 ? 1.1 : 0 });
  if (quietly) {
    // Dull tiles swallow radar where the others have their polish.
    for (const [i, on] of plates.entries()) plating(b, on, [i ? 0.24 : 0.08, 0.93], [0.34, 0.58], { rows: 2, pitch: 24, paint: tone(shell, 1.12), rim: dark, lift: 1, seed: 60 + i, spread: 0.1, vary: 0.1 });
    plating(b, face, [0.18, 0.78], [0.6, 0.8], { rows: 2, pitch: 16, paint: tone(shell, 1.12), rim: dark, lift: 0.9, seed: 66, spread: 0.1, vary: 0.1 });
  }
  const muzzles = [
    ...domeTurret(b, [404, 0, 54], 16, { paint: shell, trim, reach: 2.2 }),
    ...domeTurret(b, [372, 0, under(372) + 1], 16, { normal: [0, -1], paint: shell, trim, reach: 2.2 }),
  ];

  // The fins, two on each side, on hinges in the flank.
  const pairs: Fin[] = [
    { hinge: [330, 60, 6], length: 390, chord: 62, open: stance[0][0], rise: stance[0][1] },
    { hinge: [596, 52, -24], length: 350, chord: 56, open: stance[1][0], rise: stance[1][1] },
  ];
  for (const v of [-1, 1]) {
    for (const f of pairs) muzzles.push(fin(b, v, f, paint));
    // The hinge sockets.
    slab(b, 312, 348, v * 50, 18, -12, 18, dull, { round: 6, bevel: 9 });
    slab(b, 578, 616, v * 48, 18, -38, -6, dull, { round: 5, bevel: 8 });
  }
  pairs.forEach((f, i) => dress(b, f, paint, 70 + i * 10));

  // The belly: the mooring in the middle, a keel bar ahead of it, and aft of it
  // five pairs of launch doors along a second one.
  mooring(b, 500, under(500), 360, { trim, wide: 10, high: 0.9, ...(lamps ? {} : { tint: cavity, lamps: cavity, paint: dull, metal, floor: tone(dull, 0.8) }) });
  if (lamps) leadLamps(b, flank, [420, 434, 566, 580], 20, 2);
  slab(b, 286, 344, 0, 20, under(315) - 5, under(315) + 8, dull, { round: 3, bevel: 9 });
  slab(b, 600, 904, 0, 14, under(740) - 5, under(740) + 8, dull, { round: 3, bevel: 12 });
  both((v) => {
    for (let i = 0; i < 5; i++) {
      const [t0, t1] = [flank.t(612 + i * 58), flank.t(656 + i * 58)];
      shellPlate(b, level, v, [t0, t1], [0.09, 0.25], i % 2 ? metal : dull, { lift: 1.8, rim: dark, steps: [3, 3] });
      for (const k of [0.2, 0.5, 0.8]) shellPlate(b, level, v, [t0 + (t1 - t0) * (k - 0.06), t0 + (t1 - t0) * (k + 0.06)], [0.11, 0.23], tone(dull, 0.75), { lift: 2.4, steps: [1, 3] });
      if (lamps) fitting(b, level, v, [(t0 + t1) / 2, 0.275], [3.4, 3.4, 2], dull, { top: trim, glow: 1.3 });
    }
    // Coolant pipes from the last plate to the drives.
    tube(b, [[880, v * 30, 32], [930, v * 38, 22], [972, v * 30, 14]] as P3[], 3.6, metal, { n: 7 });
    tube(b, [[860, v * flat(860, -20), -20], [930, v * 46, -26], [970, v * 40, -24]] as P3[], 3.6, metal, { n: 7 });
  });
  plating(b, level, [0.04, 0.22], [0.12, 0.3], { rows: 2, pitch: 32, paint: dull, rim: cavity, lift: 1.4, seed: 23 });
  plating(b, level, [0.23, 0.46], [0.18, 0.3], { rows: 1, pitch: 34, paint: dull, rim: cavity, lift: 1.4, seed: 25, bare: 0.1 });
  conduit(b, level, [[0.05, 0.36], [0.3, 0.38], [0.6, 0.37], [0.94, 0.38]], 1.8, metal, { saddles: 9, clip: dull });
  cabins(flank, [0.08, 0.94], [0.45], 44, 19);
  if (lamps) ports(b, body, flesh, 640, 900, 0, 6, 2.6);

  // Three drives in a frame, with petals on the outside of the group.
  for (const [, y, z] of engines) both((v) => (y || v > 0) && band(b, v * y, z, [[948, 24], [956, 27.6], [964, 27.6], [970, 25]], metal));
  const skirt = { paint: plate, trim, under: dull, flare: 0.08 };
  petals(b, [980, 0, 25], 30.5, 34, 10, { ...skirt, skip: [5, 6, 7, 8, 9] });
  petals(b, [972, 28, -15], 30.5, 30, 10, { ...skirt, skip: [1, 2, 3, 4, 5] });
  drives(b, engines, lamps ? { trim } : { frame: 0x2a2b33, glow: 0x0f3a24, core: 0x14502f });
  lining(b, engines, lamps ? {} : { paint: 0x26272e, burnt: 0x17181d });

  if (quietly) {
    // The whips lie back in the groove between the plates and the fins, and a
    // plain sensor spike makes up the length ahead of the head.
    antennas(b, [[140, 24, 44], [170, 58, 44], [260, 62, 34], [420, 66, 30], [640, 62, 30]], { r: 2.6, paint: trim, trim, joints: 0 });
    tube(b, [[104, 0, -2], [60, 0, -2], [0.2, 0, -2]], [6, 3.4, 0.6], dull, { n: 8 });
  } else antennas(b, [[136, 22, 43], [118, 74, 78], [62, 122, 74], [1.6, 112, 44]], { r: 3, paint: metal, trim, joints: 6, steps: 9 });
  return finish(b, muzzles);
}

const geometry = () => cruiser(showy, folded);

export const model: ShipModel = {
  geometry,
  skin: { seams: 0.6, plates: [8, 3.6], gloss: 1.8, sheen: 0x6cff9a, film: 0.5 },
  glow: jade,
  drives: halos(engines, 3),
  close: [
    { label: 'Head', pose: [140, 0, 4, 0.75, 1.1, 170] },
    { label: 'Fin masers', pose: [20, 30, 0, 2.3, 1.15, 200] },
  ],
  guns: { name: 'Fin masers', bolt: 'pulse', color: mint },
  states: [
    { id: 'folded', label: 'Fins folded' },
    { id: 'battle', label: 'Fins out', geometry: () => cruiser(showy, spread) },
    { id: 'stealth', label: 'Stealth', geometry: () => cruiser(quiet, folded, true), dark: true },
  ],
};
