import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { at, ball, barrel, both, curve, finish, hoop, HullBuilder, slab, tube, turned, U, type P2, type P3 } from '../parts';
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
  jade,
  jaws,
  joint,
  leadLamps,
  lining,
  missile,
  mooring,
  onyx,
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
} from '../kit-jeraptha';

// The Jeraptha heavy cruiser, a stag beetle. Two great toothed jaws reach out
// ahead with a railgun along the inside of each and a heavy maser between them.
// The wing cases are short and high, and the body behind them is an open cage
// of ribs with ten missiles in it. The design is ours. Positions are
// thousandths of the length, and she is 500 m long, so 2 of them are a metre and
// a deck is 7 high.
const trim = trims.rose,
  plate = tone(onyx, 1.32),
  dark = tone(onyx, 0.6),
  casing = 0xaab3be;
const engines: Drive[] = [
  [1000, 0, 16, 35],
  [990, 66, -10, 27],
];

// Station, half beam, top and bottom.
const head = [
  [196, 40, 12, -18],
  [206, 62, 22, -27],
  [232, 78, 31, -35],
  [290, 82, 35, -40],
  [326, 74, 34, -40],
];
const block = { power: 3 };
const body = [
  [310, 70, 32, -42],
  [370, 94, 42, -60],
  [520, 104, 46, -70],
  [640, 98, 46, -66],
  [700, 82, 44, -54],
];
const flesh = { power: 2.7, waist: 0.46 };
// The spine through the cage of ribs, and the block that carries the drives.
const spine = [
  [670, 40, 34, -36],
  [720, 32, 28, -30],
  [900, 32, 28, -30],
  [930, 44, 36, -36],
];
const stern = [
  [906, 62, 30, -30],
  [920, 88, 44, -42],
  [948, 94, 48, -44],
  [968, 86, 44, -40],
];
// The cage: half width and half height of a rib, and its middle.
const cage = { half: 98, high: 66, z: 2 };
const ribs = [716, 760, 804, 848, 892];

// The line of the port jaw and its radius from the root to the point.
const jaw: P3[] = [[246, 58, -2], [186, 104, 2], [104, 122, 8], [36, 101, 12], [1.1, 74, 12]];
const girth = [27, 26, 21, 15, 9, 1.5];

// One jaw is hinged on a drum at the corner of the head and carries a railgun
// along its inner side. Armour sleeves overlap down it like the joints of a claw,
// and the feed for the gun runs along its back.
function claw(b: HullBuilder, side: number): Vec3 {
  const line = curve(jaw, 8).map(([s, y, z]): P3 => [s, side * y, z]);
  const size = (k: number) => {
    const u = (k / (line.length - 1)) * (girth.length - 1),
      i = Math.min(girth.length - 2, Math.floor(u));
    return girth[i] + (girth[i + 1] - girth[i]) * (u - i);
  };
  for (let k = 5; k < 24; k += 3) {
    const run = line.slice(k, k + 4);
    tube(b, run, [size(k) * 1.02, size(k + 1.5) * 1.09, size(k + 3) * 1.11], k % 2 ? plate : onyx, { n: 12, flat: 0.82, cap: dark });
  }
  tube(b, line.slice(4, 26).map(([s, y, z], i): P3 => [s, y, z + size(i + 4) * 0.93]), 1.5, jade, { n: 5, glow: 1.2 });
  // The drum with its bolts, and the ram that shuts the jaw.
  ball(b, 236, side * 62, -2, 30, hide, { squash: 0.9, n: 18 });
  for (const z of [-25.5, 21.5]) tube(b, [[236, side * 62, z], [236, side * 62, z + 4]], 14, joint, { n: 14 });
  hoop(b, 236, side * 62, -2, 25, 3, trim, { axis: 'z', steps: 24, n: 6, glow: 0.22 });
  for (let i = 0; i < 6; i++) stud(b, [236 + 9 * Math.cos(i * 1.047), side * (62 + 9 * Math.sin(i * 1.047)), 26], 1.8, amber, i % 3 ? 0 : 1.4);
  tube(b, [[250, side * 100, -20], [204, side * 117, -17]] as P3[], 6, joint, { n: 9 });
  tube(b, [[206, side * 116, -17], [164, side * 124, -10]] as P3[], 3.4, 0xc3ccd6, { n: 8 });
  ball(b, 164, side * 123, -9, 6, hide, { n: 9 });

  // The gun: a breech, two rails, and a coil round them every few metres.
  const bore = barrel(b, 226, side * 63, 0, 10.5, 178, joint, { n: 14 });
  for (const v of [-1, 1]) b.box(at(92), side * 63 * U, v * 8.6 * U, 78 * U, 4.6 * U, 3 * U, hide);
  for (let s = 126; s > 60; s -= 9) band(b, side * 63, 0, [[s - 2.2, 7.4], [s - 2, 11], [s + 2, 11], [s + 2.2, 7.4]], s % 27 ? hide : trim, { n: 12 });
  for (const s of [176, 140]) {
    band(b, side * 63, 0, [[s - 7, 9], [s - 6, 14], [s + 6, 14], [s + 7, 9]], hide, { n: 14 });
    slab(b, s - 5, s + 5, side * 84, 32, -5, 7, hide, { round: 2, bevel: 2 });
  }
  // Capacitors along the breech, and the feed pipe under it.
  for (let i = 0; i < 4; i++) turned(b, side * 63, 11, [[164 - i * 7 + 38, 2], [163 - i * 7 + 38, 3.6], [159 - i * 7 + 38, 3.6], [158 - i * 7 + 38, 2]], jade, { n: 8, glow: 1.1 });
  tube(b, [[222, side * 50, -20], [196, side * 58, -15], [150, side * 60, -11]] as P3[], 3, joint, { n: 6 });
  return bore;
}

function geometry() {
  const b = new HullBuilder();
  const muzzles: Vec3[] = [];
  const under = (s: number, y = 0) => trunkTop(body, flesh, s, y, true);

  // The head is a broad block with an eye on each corner and armour on the brow.
  trunk(b, head, { ...block, paint: onyx, step: 7, cap: hide });
  stripe(b, head, block, 300, 308, trim, 1.2);
  const skull = skinOf(head, block);
  facetEyes(b, [262, 76, 8], 22, { rim: trim, rows: 6, n: 20, squash: 0.84 });
  plating(b, skull, [0.12, 0.72], [0.7, 0.99], { rows: 3, pitch: 26, paint: plate, rim: dark, lift: 1.6, seed: 4, bare: 0.12 });
  plating(b, skull, [0.12, 0.72], [0.02, 0.26], { rows: 2, pitch: 30, paint: hide, rim: cavity, lift: 1.4, seed: 6 });
  windows(b, skull, [0.1, 0.42], [0.36, 0.42, 0.57], 7, [3.4, 2.4], { seed: 3 });

  jaws(b, jaw, { r: girth, paint: onyx, trim, flat: 0.82, teeth: [[0.4, 7], [0.46, 9], [0.53, 17], [0.61, 8], [0.7, 12], [0.77, 6]], steps: 8, n: 12 });
  both((side) => muzzles.push(claw(b, side)));

  // The heavy maser in the mouth, with cooling fins behind its lens and a
  // feeler at each side to steady it.
  ball(b, 200, 0, -4, 26, hide, { squash: 0.85, n: 20 });
  hoop(b, 188, 0, -4, 19, 2.4, trim, { steps: 24, n: 6, glow: 0.22 });
  muzzles.push(barrel(b, 186, 0, -4, 12, 76, joint, { lit: 0x7dffb0, n: 14 }));
  for (let i = 0; i < 6; i++) band(b, 0, -4, [[172 - i * 4.6, 11], [171.8 - i * 4.6, 15.4], [170 - i * 4.6, 15.4], [169.8 - i * 4.6, 11]], i % 2 ? joint : hide, { n: 14 });
  band(b, 0, -4, [[142, 8.4], [140, 9.8], [128, 9.8], [126, 8.4]], jade, { n: 14, glow: 1 });
  both((side) => {
    tube(b, [[212, side * 26, -26], [170, side * 30, -30], [142, side * 20, -26]] as P3[], [7, 6, 2], hide, { n: 8 });
    tube(b, [[212, side * 22, 8], [190, side * 20, 9], [168, side * 11, 2]] as P3[], 2.4, joint, { n: 6 });
  });

  // Shoulders: the widest shield of the family. A radiator lies in each flank of
  // it, and two decks of cabins look out above the rim.
  const marks = segments(b, body, { ...flesh, count: 5, paint: husk, lap: 0.045 });
  const flank = skinOf(body, flesh, { marks, lap: 0.045 }),
    level = skinOf(body, flesh, { marks, lap: 0.045, clear: true });
  const back = shield(b, {
    from: 290,
    to: 456,
    half: 128,
    height: 74,
    z: -12,
    outline: [[0, 0.7, 0.66], [0.12, 0.9, 0.88], [0.45, 1, 1], [0.8, 0.98, 1], [1, 0.9, 0.9]],
    power: 2.6,
    paint: onyx,
    trim,
    thick: 4,
  });
  pips(b, back, [[0.3, -0.3], [0.3, 0.3], [0.52, 0], [0.74, -0.3], [0.74, 0.3]], 5, trim);
  both((side) => {
    shellPlate(b, back, side, [0.18, 0.92], [0.07, 0.23], plate, { lift: 1.8, rim: dark, steps: [8, 3] });
    shellPlate(b, back, side, [0.4, 0.64], [0.27, 0.42], plate, { lift: 1.8, rim: dark, steps: [3, 3] });
    for (const [t, u] of [[0.28, 0.15], [0.82, 0.15]] as P2[]) fitting(b, back, side, [t, u], [9, 8, 3], hide, { top: tone(plate, 0.8) });
    bead(b, ...back.point(side, 0.86, 0.44, 2), 4, joint, hide);
  });
  grille(b, back, [0.24, 0.5], [0.5, 0.68], 8, { frame: joint, slat: hide, glow: 1.1, lift: 2 });
  grille(b, back, [0.54, 0.8], [0.5, 0.68], 8, { frame: joint, slat: hide, glow: 1.1, lift: 2 });
  windows(b, back, [0.12, 0.92], [0.76, 0.81, 0.86], 24, [3.4, 2.4], { seed: 7 });

  // Short, high wing cases, cut off square.
  const cases = wingCases(b, {
    from: 436,
    to: 706,
    half: 138,
    height: 106,
    z: -16,
    open: 0.05,
    lift: 0.05,
    outline: [[0, 0.82, 0.74], [0.12, 0.93, 0.9], [0.45, 1, 1], [0.8, 0.98, 0.96], [0.94, 0.92, 0.86], [1, 0.84, 0.74]],
    power: 2.5,
    paint: onyx,
    trim,
    ridges: [0.24, 0.4, 0.72],
    ridge: 2,
    thick: 4.5,
  });
  scutellum(b, [426, 486], 20, [64, 86], 4, plate, trim);
  both((side) => {
    // A gun on the shoulder of each case, standing square to its curve on a
    // ring of armour.
    const on = cases.point(side, 0.4, 0.54),
      n = cases.normal(side, 0.4, 0.54),
      d = Math.hypot(n[1], n[2]);
    shellPlate(b, cases, side, [0.28, 0.52], [0.44, 0.65], hide, { lift: 2, rim: joint, steps: [4, 4] });
    muzzles.push(...domeTurret(b, on, 17, { normal: [n[1] / d, n[2] / d], paint: onyx, trim, reach: 2 }));
    for (const t of [0.2, 0.62, 0.9]) {
      fitting(b, cases, side, [t, 0.76], [11, 11, 2], hide, { taper: 0.84 });
      bead(b, ...cases.point(side, t, 0.76, 3.6), 3.8, joint, hide);
    }
    for (const [t, u] of [[0.14, 0.32], [0.9, 0.32], [0.6, 0.12]] as P2[]) fitting(b, cases, side, [t, u], [10, 8, 2], plate, { top: dark });
  });
  // The middle lane is one long row of heat shutters. Armour lies outboard of
  // it, and the lane along the seam is polished, with rows of vents.
  for (const t of [0.22, 0.37, 0.52, 0.67]) grille(b, cases, [t, t + 0.135], [0.27, 0.37], 7, { frame: plate, slat: hide, glow: t > 0.5 ? 1.1 : 0, lift: 1.8, bend: 3 });
  plating(b, cases, [0.55, 0.95], [0.43, 0.7], { rows: 4, pitch: 26, paint: plate, rim: dark, lift: 1.5, seed: 12, bare: 0.08 });
  plating(b, cases, [0.05, 0.26], [0.43, 0.7], { rows: 4, pitch: 24, paint: plate, rim: dark, lift: 1.5, seed: 14, bare: 0.08 });
  plating(b, cases, [0.05, 0.95], [0.9, 0.945], { rows: 1, pitch: 24, paint: plate, rim: dark, lift: 1.4, seed: 15 });
  pits(b, cases, [0.22, 0.95], [0.12, 0.19], 26, [5, 2], { paint: dark, seed: 5 });
  windows(b, cases, [0.05, 0.95], [0.79, 0.822, 0.854], 40, [3.4, 2.4], { seed: 8 });
  veins(b, body, flesh, { from: 456, to: 690, reach: 34, n: 4, r: 1.6, lift: 4 });

  cageOfRibs(b);

  // The stern block and its three drives, each in a skirt of petals.
  trunk(b, stern, { paint: onyx, power: 2.8, step: 6, cap: cavity });
  stripe(b, stern, { power: 2.8 }, 936, 944, trim, 1.2);
  for (const [, y, z, r] of engines)
    both((side) => (y || side > 0) && band(b, side * y, z, [[946, r * 0.9], [954, r * 1.1], [962, r * 1.1], [968, r * 0.94]], joint));
  petals(b, [978, 0, 16], 41, 34, 10, { paint: plate, trim, under: hide, skip: [0, 4, 8, 9] });
  petals(b, [970, 66, -10], 32, 28, 8, { paint: plate, trim, under: hide, skip: [3] });
  drives(b, engines, { trim });
  lining(b, engines, { n: 20 });
  const tail = skinOf(stern, { power: 2.8 });
  grille(b, tail, [0.24, 0.44], [0.42, 0.62], 5, { frame: joint, slat: hide, glow: 1.1, bend: 4 });
  windows(b, tail, [0.1, 0.46], [0.36, 0.32], 5, [3.4, 2.4], { seed: 17 });
  both((side) => {
    slab(b, 930, 962, side * 40, 20, 40, 56, hide, { round: 3, bevel: 5 });
    for (let i = 0; i < 4; i++) slab(b, 934 + i * 6, 937 + i * 6, side * 40, 15, 54, 57.5, joint, { round: 0.6, bevel: 0.6 });
    tube(b, [[900, side * 40, 30], [936, side * 52, 44], [972, side * 36, 40]] as P3[], 4, joint, { n: 7 });
  });

  // Below: a turret, the mooring in the middle, folded legs, and the doors of
  // the magazine, from which the cage is loaded.
  muzzles.push(...domeTurret(b, [404, 0, under(404) + 1], 20, { normal: [0, -1], paint: onyx, trim, reach: 2 }));
  mooring(b, 500, under(500), 500, { trim, high: 1.3 });
  leadLamps(b, flank, [446, 456, 544, 554], 14, 1.8);
  both((side) => {
    for (const t of [0.66, 0.77, 0.88]) {
      shellPlate(b, level, side, [t, t + 0.095], [0.008, 0.15], joint, { lift: 2.2, rim: hide, steps: [3, 4] });
      for (const k of [0.016, 0.042, 0.068]) shellPlate(b, level, side, [t + k, t + k + 0.012], [0.022, 0.136], hide, { lift: 3, steps: [1, 4] });
      fitting(b, level, side, [t + 0.0475, 0.17], [5, 5, 3], hide, { top: trim, glow: 1.3 });
    }
  });
  plating(b, level, [0.1, 0.62], [0.17, 0.3], { rows: 3, pitch: 28, paint: hide, rim: cavity, lift: 1.5, seed: 23, bare: 0.14 });
  plating(b, level, [0.64, 0.97], [0.2, 0.3], { rows: 2, pitch: 28, paint: hide, rim: cavity, lift: 1.5, seed: 25, bare: 0.1 });
  conduit(b, level, [[0.1, 0.1], [0.3, 0.14], [0.5, 0.15], [0.63, 0.12]], 1.6, joint, { saddles: 6 });
  clawedLegs(b, [[372, 66, -44], [450, 134, -46], [590, 126, -58]], 9, { paint: hide, trim });
  clawedLegs(b, [[588, 70, -50], [690, 130, -56], [796, 112, -72]], 9, { paint: hide, trim });
  ports(b, body, flesh, 400, 690, -34, 5, 3);
  windows(b, flank, [0.16, 0.96], [0.39, 0.425], 40, [3.4, 2.4], { seed: 19, dark: 0.36 });
  for (const y of [-30, -15, 0, 15, 30]) stud(b, [203 + Math.abs(y) * 0.1, y, 14], 2, amber, 1.6);

  antennas(b, [[240, 56, 32], [214, 128, 56], [206, 176, 58], [150, 212, 52], [96, 224, 44]], { r: 3.4, paint: joint, trim, joints: 5, club: 20 });
  return finish(b, muzzles);
}

// The cage. Ribs spring from the spine and close on a keel, and each side holds
// five ship-killer missiles on arms that swing them out to be dropped.
function cageOfRibs(b: HullBuilder) {
  trunk(b, spine, { paint: hide, power: 2.4, step: 20, n: 20 });
  const core = skinOf(spine, { power: 2.4 });
  windows(b, core, [0.12, 0.88], [0.44, 0.56], 24, [3.4, 2.4], { seed: 27 });
  both((side) => {
    for (const z of [-14, 14]) tube(b, [[690, side * 31, z], [800, side * 27, z * 1.1], [912, side * 34, z]] as P3[], 3, z > 0 ? jade : joint, { n: 6, glow: z > 0 ? 1.1 : 0 });
  });
  const reach = (a: number, half: number, high: number): P2 => [half * Math.cos(a), cage.z + high * Math.sin(a)];
  const rack = [66, 34, 2, -30, -60].map((a) => (a * Math.PI) / 180);
  for (const [k, s] of ribs.entries())
    both((side) => {
      const path = Array.from({ length: 13 }, (_, i): P3 => {
        const [y, z] = reach((Math.PI / 2) * (1 - i / 6), cage.half, cage.high);
        return [s, side * y, z];
      });
      tube(b, path, [4, 6, 6.6, 6, 4], onyx, { n: 7, flat: 1.5 });
      // A rail of plate down the outside of each rib, and a lamp between missiles.
      for (const a of [50, 18, -14, -45]) {
        const [y, z] = reach((a * Math.PI) / 180, cage.half + 4.6, cage.high + 4.6);
        b.box(at(s), side * y * U, z * U, 11 * U, 5.4 * U, 5.4 * U, hide);
        if (k % 2) stud(b, [s - 6.4, side * y, z], 1.6, trim, 1.5);
      }
      // Arms from the spine to each missile, with a clamp round it.
      if (k % 2 === 0 && k)
        for (const a of rack) {
          const [y, z] = reach(a, cage.half - 24, cage.high - 19);
          tube(b, [[s, side * 24 * Math.cos(a), 22 * Math.sin(a)], [s, side * 62 * Math.cos(a), cage.z + 42 * Math.sin(a)]], 2.6, joint, { n: 5 });
          band(b, side * y, z, [[s - 5, 10.8], [s - 4.4, 13], [s + 4.4, 13], [s + 5, 10.8]], hide, { n: 10 });
        }
    });
  both((side) => {
    // Stringers tie the ribs together between the missiles.
    for (const a of [50, 18, -14, -45]) {
      const [y, z] = reach((a * Math.PI) / 180, cage.half - 3, cage.high - 3);
      tube(b, [[704, side * y, z], [904, side * y, z]], 2, joint, { n: 5 });
    }
    for (const [i, a] of rack.entries()) {
      const [y, z] = reach(a, cage.half - 24, cage.high - 19);
      missile(b, [806, side * y, z], 190, 11, { paint: i % 2 ? tone(casing, 0.92) : casing, trim });
      // The lens of the seeker, a second collar where the stages part, and the
      // cable duct along the body.
      stud(b, [711.5, side * y, z], 2, amber, 1.5);
      band(b, side * y, z, [[832, 10.8], [832.6, 11.7], [836, 11.7], [836.6, 10.8]], dark, { n: 10 });
      band(b, side * y, z, [[868, 10.8], [868.4, 11.6], [871, 11.6], [871.4, 10.8]], trim, { n: 10 });
      const lean = a + 0.5;
      b.box(at(794), side * (y + 11 * Math.cos(lean)) * U, (z + 11 * Math.sin(lean)) * U, 64 * U, 2.4 * U, 2.4 * U, hide);
    }
  });
  // Crest and keel beams, with a walk and a lamp at each joint.
  for (const v of [1, -1]) {
    slab(b, 690, 926, 0, 18, cage.z + v * cage.high - 5, cage.z + v * cage.high + 5, onyx, { round: 3, bevel: 8 });
    tube(b, [[912, 0, cage.z + v * (cage.high - 1)], [946, 0, v * 44]], 5, onyx, { n: 8 });
    for (const s of ribs) stud(b, [s, 0, cage.z + v * (cage.high + 5.5)], 3, trim, 0.8);
    for (const s of [738, 782, 826, 870]) b.box(at(s), 0, (cage.z + v * (cage.high + 5.4)) * U, 26 * U, 9 * U, 1.6 * U, plate);
  }
  for (const e of [-1, 1]) tube(b, [[700, e * 6, cage.z + cage.high + 10], [908, e * 6, cage.z + cage.high + 10]], 0.6, joint, { n: 4 });
  for (let s = 700; s <= 908; s += 16) for (const e of [-1, 1]) b.box(at(s), e * 6 * U, (cage.z + cage.high + 7.4) * U, 0.9 * U, 0.9 * U, 5.4 * U, joint);
}

export const model: ShipModel = {
  geometry,
  skin: { seams: 0.7, plates: [7.4, 3.2], gloss: 1.8, sheen: 0xff6a9a, film: 0.45 },
  glow: jade,
  drives: halos(engines, 3),
  close: [
    { label: 'Jaws', pose: [140, 0, 2, 0.95, 0.95, 230] },
    { label: 'Missile cage', pose: [-120, 20, 2, 2.4, 1.15, 200] },
  ],
  guns: { name: 'Railguns and heavy maser', bolt: 'rail', color: 0xb8ffd4 },
};
