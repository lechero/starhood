import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { ball, both, finish, hoop, HullBuilder, slab, tube, turned, type P3 } from '../parts';
import {
  amber,
  antennas,
  band,
  bead,
  cavity,
  clawedLegs,
  conduit,
  domeTurret,
  drives,
  facetEyes,
  fitting,
  grille,
  halos,
  hide,
  husk,
  ink,
  jade,
  jawMasers,
  joint,
  launchers,
  leadLamps,
  lining,
  mooring,
  petals,
  pips,
  pits,
  plating,
  ports,
  scutellum,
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
  trunkTop,
  veins,
  windows,
  wingCases,
  type Drive,
  type Surface,
} from '../kit-jeraptha';

// The Ante-Up class destroyer, after a bombardier beetle: a hammer head, a
// narrow waist, and wing cases that widen all the way aft to a square stern
// with two large drives. UNS Boston is one of these with new owners, so the
// hull is a builder with options. The design is ours. Positions are thousandths
// of the length, and she is 290 m long, so 3.4 of them are a metre and a deck is
// 12 high.
export const anteUpDrives: Drive[] = [
  [1000, 47, 2, 40],
  [976, 0, 30, 17],
];

// Station, half beam, top and bottom.
const head = [
  [26, 26, 8, -14],
  [46, 44, 17, -23],
  [90, 58, 25, -29],
  [128, 54, 25, -28],
  [160, 40, 20, -24],
];
const neck = [
  [146, 40, 20, -24],
  [196, 46, 23, -28],
  [240, 60, 26, -34],
];
const body = [
  [225, 54, 24, -34],
  [325, 62, 32, -50],
  [400, 88, 37, -58],
  [520, 100, 40, -62],
  [740, 108, 42, -62],
  [880, 98, 40, -52],
  [968, 88, 36, -40],
];
const flesh = { power: 2.8, waist: 0.46 };
const brow = { power: 2.5 };
// The square block across the stern that the drives are set in.
const stern = [
  [908, 92, 42, -52],
  [926, 104, 48, -56],
  [944, 102, 47, -54],
  [955, 92, 40, -47],
];
// Heart-shaped, as on most ground beetles.
const heart = [[0, 0.82, 0.74], [0.12, 0.95, 0.93], [0.36, 1, 1], [0.72, 0.88, 0.94], [1, 0.74, 0.78]];
// Widest far aft, then cut off square.
const wedge = [[0, 0.64, 0.74], [0.08, 0.74, 0.88], [0.36, 0.9, 1], [0.7, 1, 0.98], [0.88, 0.98, 0.88], [0.96, 0.93, 0.74], [1, 0.86, 0.6]];

export type AnteUp = {
  shell: number;
  trim: number;
  // Paint of the head and of the shoulder shield, if not the shell's.
  bow?: number;
  // The crew's lucky number, and the long whips. Humans have no use for either.
  lucky?: boolean;
  whips?: boolean;
  // The Jeraptha armour on the wing cases. Humans took it off and laid their own.
  bare?: boolean;
};
// What the builder hands back: the bores, and the shells to fix things to.
export type AnteUpHull = { muzzles: Vec3[]; cases: Surface; back: Surface; flank: Surface };

export function anteUp(b: HullBuilder, o: AnteUp): AnteUpHull {
  const { shell, trim, bow = shell } = o;
  const plate = tone(shell, 1.28),
    dark = tone(shell, 0.6);
  const under = (s: number, y = 0) => trunkTop(body, flesh, s, y, true);
  const marks = segments(b, body, { ...flesh, count: 7, paint: husk, lap: 0.045, n: 28 });
  segments(b, neck, { count: 3, paint: hide, edge: 'fore', lap: 0.06 });
  const flank = skinOf(body, flesh, { marks, lap: 0.045 }),
    level = skinOf(body, flesh, { marks, lap: 0.045, clear: true }),
    skull = skinOf(head, brow),
    throat = skinOf(neck, {});

  // The hammer head: a smooth brow with an eye at each end, a dark mouth with
  // three lamps in it, and two masers below.
  trunk(b, head, { paint: bow, ...brow, step: 6, n: 32 });
  stripe(b, head, brow, 54, 64, trim, 0.9);
  ball(b, 30, 0, -3, 20, cavity, { squash: 0.42 });
  for (const y of [-9, 0, 9]) ball(b, 13.5 + Math.abs(y) * 0.12, y, -3, 2.6, amber, { n: 8, glow: 1.5 });
  both((side) => {
    // Lips round the mouth, with a sensor in each corner.
    tube(b, [[28, 0, 6.5], [31, side * 13, 5], [37, side * 22, -1], [31, side * 13, -11], [28, 0, -12.5]] as P3[], 1.8, joint, { n: 6 });
    stud(b, [30, side * 19, -3], 2, spark, 1.3);
    shellPlate(b, skull, side, [0.36, 0.62], [0.76, 0.93], tone(bow, 1.2), { lift: 1.3, rim: tone(bow, 0.6), steps: [4, 3] });
    fitting(b, skull, side, [0.8, 0.86], [13, 9, 1.8], tone(bow, 0.8));
    // Cables from the head to the shoulders lie along the neck.
    tube(b, [[138, side * 34, 18], [172, side * 39, 20], [212, side * 41, 22]] as P3[], 2.4, joint, { n: 6 });
    tube(b, [[138, side * 44, -15], [172, side * 43, -18], [226, side * 50, -20]] as P3[], 2, husk, { n: 6 });
  });
  facetEyes(b, [108, 60, 2], 25, { rim: trim, rows: 5, n: 18, squash: 0.88 });
  windows(b, skull, [0.7, 0.9], [0.36, 0.28], 5, [4.2, 2.8], { seed: 2 });
  grille(b, throat, [0.42, 0.7], [0.84, 0.95], 5, { frame: joint, slat: hide, bend: 2 });
  const muzzles = jawMasers(b, [86, 30, -33], 11, 86, { paint: hide, trim, splay: 4 });
  both((side) => { for (const s of [42, 36, 30]) hoop(b, s, side * 32.9, -34.1, 5.3, 0.9, hide, { steps: 12, n: 4 }); });

  // The shoulder shield carries the first turret, clear of the brow. The turret
  // stands on a ring of armour with a walk round it.
  const back = shield(b, { from: 186, to: 338, half: 88, height: 54, z: -8, outline: heart, paint: bow, trim, power: 2.4, stations: 16 });
  if (o.lucky) pips(b, back, [[0.2, -0.3], [0.2, 0.3], [0.86, -0.34], [0.86, 0.34]], 4, trim);
  b.skin([0, 1, 2].map((k) => Array.from({ length: 28 }, (_, i): Vec3 => { const a = (i * Math.PI) / 14, r = [29, 28.4, 26][k]; return [200 - (268 + r * Math.cos(a)) * 0.4, r * Math.sin(a) * 0.4, [38, 46, 47][k] * 0.4]; })), hide, tone(hide, 0.8));
  muzzles.push(...domeTurret(b, [268, 0, 46], 23, { paint: shell, trim, reach: 2.2 }));
  both((side) => {
    if (!o.bare) shellPlate(b, back, side, [0.3, 0.6], [0.5, 0.84], plate, { lift: 1.4, rim: dark, steps: [5, 5] });
    shellPlate(b, back, side, [0.7, 0.93], [0.42, 0.52], tone(bow, 1.2), { lift: 1.2, rim: tone(bow, 0.6), steps: [3, 2] });
    bead(b, ...back.point(side, 0.76, 0.72, 2), 4.2, joint, hide);
  });
  windows(b, back, [0.16, 0.92], [0.89], 14, [4.2, 2.8], { seed: 5 });

  const cases = wingCases(b, {
    from: 326,
    to: 936,
    half: 132,
    height: 76,
    z: -12,
    open: 0.04,
    lift: 0.045,
    outline: wedge,
    power: 2.5,
    paint: shell,
    trim,
    ridges: [0.28, 0.42, 0.56, 0.7],
    ridge: 1.7,
    stations: o.bare ? 20 : 26,
  });
  // The humans put a mast where the plate at the root of the seam was.
  if (!o.bare) scutellum(b, [320, 372], 17, [44, 52], 4, plate, trim);
  // Launch tubes look out from under the front edge of the cases, three to a
  // side, in a pod with its own armour.
  launchers(b, [[322, 98, -14], [330, 109, -14], [326, 98, -27]], 6.4, 60, { trim });
  both((side) => {
    slab(b, 338, 430, side * 95, 32, -37, -5, hide, { round: 7, bevel: 16 });
    slab(b, 350, 414, side * 110, 6, -31, -11, husk, { round: 2, bevel: 6 });
    for (const s of [362, 380, 398]) slab(b, s, s + 9, side * 113.4, 1.6, -27, -15, cavity, { round: 0.5, bevel: 0.4 });
    // Point defence stands along the outer ridge, each bead on a pad.
    for (const t of o.bare ? [0.44, 0.83] : [0.24, 0.44, 0.64, 0.83]) {
      fitting(b, cases, side, [t, 0.78], [14, 14, 2.6], hide, { taper: 0.84 });
      bead(b, ...cases.point(side, t, 0.78, 4.6), 4.4, joint, hide);
    }
    for (const [t, u] of [[0.34, 0.49], [0.72, 0.35], [0.57, 0.63]]) fitting(b, cases, side, [t, u], [14, 10, 1.8], plate, { top: dark });
  });
  if (!o.bare) {
    // Armour in the two outer lanes and over the hinge. Rows of vents run down
    // the inner ones, and radiators let into the shell breathe near the stern.
    plating(b, cases, [0.05, 0.93], [0.8, 0.895], { rows: 1, pitch: 34, paint: plate, rim: dark, lift: 1.3, seed: 12 });
    plating(b, cases, [0.06, 0.5], [0.585, 0.68], { rows: 1, pitch: 40, paint: plate, rim: dark, lift: 1.3, seed: 14 });
    plating(b, cases, [0.06, 0.2], [0.3, 0.4], { rows: 1, pitch: 30, paint: plate, rim: dark, lift: 1.3, seed: 17 });
    plating(b, cases, [0.06, 0.27], [0.44, 0.54], { rows: 1, pitch: 30, paint: plate, rim: dark, lift: 1.3, seed: 19 });
    pits(b, cases, [0.24, 0.94], [0.35], 38, [5, 2], { paint: dark, seed: 4 });
    pits(b, cases, [0.38, 0.66], [0.49], 16, [5, 2], { paint: dark, seed: 6 });
    pits(b, cases, [0.14, 0.94], [0.2], 44, [5, 2], { paint: dark, seed: 7 });
    grille(b, cases, [0.76, 0.87], [0.44, 0.54], 9, { frame: joint, slat: hide, glow: 1.1, bend: 3 });
    grille(b, cases, [0.76, 0.87], [0.58, 0.68], 9, { frame: joint, slat: hide, glow: 1.1, bend: 3 });
  }
  windows(b, cases, [0.07, 0.86], [0.912], 46, [4.2, 2.8], { seed: 8, dark: 0.34 });

  // The gap down the back: radiator veins, and the coolant main with its tanks.
  veins(b, body, flesh, { from: 360, to: 916, reach: 40, n: 5, r: 1.2, lift: 3 });
  const over = (s: number) => trunkTop(body, flesh, s, 0);
  tube(b, [[430, 0, over(430) + 3], [700, 0, over(700) + 4], [914, 0, over(914) + 3]] as P3[], 2.8, joint, { n: 8 });
  for (let i = 0; i < 8; i++) {
    const s = 520 + i * 50;
    if (i % 3 === 1) turned(b, 0, over(s) + 5, [[s - 15, 1], [s - 12, 5.4], [s + 12, 5.4], [s + 15, 1]], husk, { n: 10 });
    else slab(b, s - 7, s + 7, 0, 12, over(s) - 2, over(s) + 7, i % 2 ? joint : hide, { round: 1.5, bevel: 2 });
  }

  // The square stern: a block across it in the shell's own paint, petals round
  // the two drives, and a small drive over them.
  trunk(b, stern, { paint: shell, power: 3.4, step: 6, cap: cavity, n: 36 });
  stripe(b, stern, { power: 3.4, n: 36 }, 931, 937, trim, 1.2);
  petals(b, [975, 47, 2], 48.5, 42, 10, { paint: plate, trim, under: hide, flare: 0.08, skip: [3, 4, 5] });
  both((side) => {
    band(b, side * 47, 2, [[930, 38], [946, 45], [956, 45], [964, 41]], joint);
    tube(b, [[874, side * 88, 14], [916, side * 100, 12], [950, side * 92, 8]] as P3[], 4.4, joint, { n: 7 });
    tube(b, [[878, side * 86, -14], [916, side * 98, -18], [950, side * 90, -14]] as P3[], 3.4, husk, { n: 7 });
    // The bombardier's trick: two steering jets that blow out of the corners.
    turned(b, side * 86, -36, [[936, 6], [958, 7.6], [968, 8.4], [968, 6.4], [958, 5.4]], hide, { n: 12, cap: cavity });
    stud(b, [959, side * 86, -36], 3.4, jade, 1.2);
  });
  slab(b, 946, 972, 0, 22, -40, 6, hide, { round: 4, bevel: 6 });
  for (const z of [-30, -20, -10]) slab(b, 971, 973, 0, 14, z - 2.4, z + 2.4, joint, { round: 0.6, bevel: 0.5 });
  drives(b, anteUpDrives, { trim });
  lining(b, anteUpDrives);

  // Below: the second turret, the mooring in the middle, folded legs, and the
  // long doors of the hold aft of it.
  muzzles.push(...domeTurret(b, [352, 0, under(352) + 1], 20, { normal: [0, -1], paint: shell, trim, reach: 2 }));
  mooring(b, 500, under(500), 290, { trim, high: 0.9 });
  leadLamps(b, flank, [408, 424, 580, 596, 612], 24, 2.2);
  both((side) => {
    shellPlate(b, level, side, [0.54, 0.76], [0.006, 0.085], joint, { lift: 2, steps: [6, 2], rim: hide });
    for (const t of [0.555, 0.6, 0.645, 0.69, 0.735]) shellPlate(b, level, side, [t, t + 0.012], [0.014, 0.077], hide, { lift: 2.8, steps: [1, 2] });
  });
  plating(b, level, [0.3, 0.94], [0.17, 0.29], { rows: 2, pitch: 36, paint: hide, rim: cavity, lift: 1.4, seed: 23, bare: 0.14, steps: [2, 2] });
  plating(b, level, [0.79, 0.95], [0.02, 0.16], { rows: 2, pitch: 36, paint: hide, rim: cavity, lift: 1.4, seed: 25 });
  conduit(b, level, [[0.24, 0.12], [0.36, 0.15], [0.6, 0.12], [0.77, 0.115]], 1.7, joint, { saddles: 7 });
  clawedLegs(b, [[424, 84, -42], [532, 122, -38], [672, 112, -54]], 6.4, { paint: hide, trim });
  clawedLegs(b, [[712, 88, -46], [796, 120, -36], [900, 104, -44]], 6.4, { paint: hide, trim });
  ports(b, body, flesh, 440, 900, -28, 10, 3.6);
  windows(b, flank, [0.3, 0.9], [0.37], 34, [4.2, 2.8], { seed: 14, dark: 0.45 });

  if (o.whips) antennas(b, [[74, 20, 22], [22, 66, 50], [54, 156, 66], [200, 232, 58], [400, 262, 40]], { r: 3.2, paint: joint, trim, joints: 6 });
  return { muzzles, cases, back, flank };
}

function geometry() {
  const b = new HullBuilder();
  const { muzzles } = anteUp(b, { shell: ink, trim: trims.lemon, lucky: true, whips: true });
  return finish(b, muzzles);
}

export const model: ShipModel = {
  geometry,
  skin: { seams: 0.7, plates: [9, 4], gloss: 1.7, sheen: 0x5a8cff, film: 0.5 },
  glow: jade,
  drives: halos(anteUpDrives, 2.8),
  close: [
    { label: 'Turret', pose: [130, 0, 8, 0.8, 1.05, 170] },
    { label: 'Drives', pose: [-160, 0, 0, -1.0, 1.05, 190] },
  ],
  guns: { name: 'Masers and twin railguns', bolt: 'pulse', color: 0x7dffb0 },
};
