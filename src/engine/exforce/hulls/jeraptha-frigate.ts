import type { ShipModel } from '../model';
import { ball, both, finish, hoop, HullBuilder, slab, tube, turned, type P3 } from '../parts';
import {
  amber,
  antennas,
  band,
  bead,
  cavity,
  clawedLegs,
  cobalt,
  conduit,
  drives,
  facetEyes,
  fitting,
  grille,
  halos,
  hide,
  husk,
  jade,
  jawMasers,
  joint,
  leadLamps,
  lining,
  mooring,
  outlines,
  petals,
  pips,
  pits,
  plating,
  scutellum,
  segments,
  shellLamps,
  shellPlate,
  shield,
  skinOf,
  spark,
  spiracles,
  stud,
  tone,
  trims,
  trunk,
  trunkSide,
  trunkTop,
  veins,
  windows,
  wingCases,
  type Drive,
} from '../kit-jeraptha';

// The Jeraptha frigate, a small jewel beetle polished to a deep blue. Two wing
// cases stand a little open at the stern over one large green drive. The
// design is ours. Positions are thousandths of the length, and she is 200 m
// long, so 5 of them are a metre and a deck is 17 high.
const trim = trims.tangerine;
const engines: Drive[] = [
  [1000, 0, 10, 42],
  [978, 55, -10, 19],
];
// Armour, a shade lighter than the polished shell it lies on.
const plate = tone(cobalt, 1.22),
  dark = tone(cobalt, 0.62);

// Station, half beam, top and bottom of the body under the shells.
const body = [
  [205, 74, 32, -40],
  [300, 98, 42, -58],
  [480, 108, 46, -66],
  [680, 100, 46, -60],
  [840, 80, 42, -46],
  [955, 60, 38, -34],
];
const flesh = { power: 2.6, waist: 0.46 };
const nose = [
  [34, 24, 10, -14],
  [70, 42, 20, -25],
  [150, 64, 33, -35],
  [236, 84, 42, -42],
];
const snout = { power: 2.4 };
// The cowl that the drives are set in.
const stern = [
  [908, 60, 40, -36],
  [930, 72, 46, -42],
  [950, 70, 45, -41],
  [964, 58, 38, -34],
];

function geometry() {
  const b = new HullBuilder();
  const marks = segments(b, body, { ...flesh, count: 8, paint: husk, lap: 0.05 }),
    folds = segments(b, nose, { ...snout, count: 3, paint: cobalt, trim, edge: 'fore', lap: 0.09, growth: 1.25 });
  const flank = skinOf(body, flesh, { marks, lap: 0.05 }),
    level = skinOf(body, flesh, { marks, lap: 0.05, clear: true }),
    brow = skinOf(nose, snout, { marks: folds, lap: 0.09, edge: 'fore' });

  // The snout: a sensor pit in the first ring, with a lens in the middle and
  // eight small ones round it.
  ball(b, 37, 0, -2, 17, cavity, { squash: 0.58 });
  hoop(b, 27, 0, -2, 13.5, 1.6, joint, { steps: 24, n: 6 });
  turned(b, 0, -2, [[27, 7.4], [20, 7], [17, 5.6]], hide, { n: 14, squash: 0.8 });
  ball(b, 17.5, 0, -2, 4.6, amber, { squash: 0.8, glow: 1.4, n: 12 });
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * Math.PI) / 4;
    stud(b, [23.5, 10.4 * Math.cos(a), -2 + 7.4 * Math.sin(a)], 1.5, i % 2 ? spark : amber, 1.3);
  }
  facetEyes(b, [104, 45, 11], 21, { squash: 0.86, rim: trim, rows: 4, n: 16 });
  // A cheek vent under each eye, and a hatch behind the brow.
  grille(b, brow, [0.3, 0.42], [0.2, 0.34], 4, { frame: joint, slat: hide, lift: 1.2, bend: 3 });
  shellPlate(b, brow, 1, [0.38, 0.54], [0.8, 0.94], plate, { lift: 1.2, steps: [3, 3], rim: dark });
  shellPlate(b, brow, -1, [0.38, 0.54], [0.8, 0.94], plate, { lift: 1.2, steps: [3, 3], rim: dark });
  windows(b, brow, [0.68, 0.76], [0.44, 0.56], 3, [5.4, 4], { seed: 2 });
  const muzzles = jawMasers(b, [92, 26, -31], 11.5, 92, { paint: hide, trim, splay: 7 });
  // Cooling rings on the barrels, and the pipe that feeds each one.
  both((side) => {
    for (const s of [46, 40, 34]) hoop(b, s, side * 31, -32.2, 5.6, 0.9, hide, { steps: 14, n: 5 });
    tube(b, [[128, side * 34, -33], [108, side * 42, -39], [84, side * 41, -37]] as P3[], 2.6, joint, { n: 6 });
  });

  // The shoulder shield, with this crew's lucky number, and the wing cases.
  const back = shield(b, { from: 186, to: 302, half: 106, height: 62, z: -8, paint: cobalt, trim, stations: 18 });
  pips(b, back, [[0.36, -0.16], [0.66, 0.16]], 5.5, trim);
  both((side) => {
    shellPlate(b, back, side, [0.22, 0.84], [0.34, 0.5], plate, { lift: 1.3, rim: dark, steps: [6, 3] });
    shellPlate(b, back, side, [0.3, 0.84], [0.53, 0.7], plate, { lift: 1.3, rim: dark, steps: [6, 3] });
    bead(b, ...back.point(side, 0.54, 0.6, 3.6), 5, joint, hide);
  });
  windows(b, back, [0.2, 0.86], [0.8, 0.87], 8, [5.6, 3.6], { seed: 4 });

  const cases = wingCases(b, {
    from: 292,
    to: 966,
    half: 134,
    height: 84,
    z: -14,
    open: 0.085,
    lift: 0.05,
    outline: outlines.scarab,
    paint: cobalt,
    trim,
    ridges: [0.16, 0.34, 0.54, 0.74],
    stations: 30,
  });
  scutellum(b, [285, 356], 20, [43, 57], 5, plate, trim);
  // Rows of vents run between the ridges, as on any beetle. Armour covers the
  // outer lane, and the inner one is left as polished as the crew can get it.
  pits(b, cases, [0.24, 0.9], [0.25], 34, [7, 2.6], { paint: dark, seed: 3 });
  pits(b, cases, [0.24, 0.62], [0.44], 20, [7, 2.6], { paint: dark, seed: 8 });
  plating(b, cases, [0.06, 0.92], [0.765, 0.9], { rows: 2, pitch: 40, paint: plate, rim: dark, lift: 1.1, seed: 21, bare: 0.06 });
  plating(b, cases, [0.06, 0.21], [0.365, 0.515], { rows: 2, pitch: 32, paint: plate, rim: dark, lift: 1.2, seed: 5 });
  plating(b, cases, [0.06, 0.4], [0.565, 0.715], { rows: 2, pitch: 34, paint: plate, rim: dark, lift: 1.2, seed: 9, bare: 0.1 });
  grille(b, cases, [0.655, 0.75], [0.37, 0.51], 7, { frame: joint, glow: 1.1, slat: hide });
  grille(b, cases, [0.645, 0.75], [0.57, 0.71], 7, { frame: joint, glow: 1.1, slat: hide });
  both((side) => {
    for (const [t, u] of [[0.46, 0.64], [0.6, 0.64], [0.8, 0.62]]) {
      fitting(b, cases, side, [t, u], [17, 17, 2], hide, { taper: 0.84 });
      bead(b, ...cases.point(side, t, u, 4), 5.2, joint, hide);
    }
    for (const [t, u] of [[0.5, 0.25], [0.82, 0.44], [0.3, 0.09]]) fitting(b, cases, side, [t, u], [20, 12, 1.4], plate, { top: tone(plate, 0.86) });
  });
  windows(b, cases, [0.08, 0.72], [0.915], 36, [5.6, 3.2], { seed: 6, dark: 0.36 });
  shellLamps(b, cases, [[0.955, 0.4]], 2.4, trims.scarlet);

  // Under the open cases: the veins of the radiators, and between them the
  // coolant main with a tank at every other frame.
  veins(b, body, flesh, { from: 330, to: 916, reach: 60, n: 6, r: 1.3, lift: 3 });
  const over = (s: number) => trunkTop(body, flesh, s, 0);
  tube(b, [[400, 0, over(400) + 4], [640, 0, over(640) + 4], [912, 0, over(912) + 3]] as P3[], 3.2, joint, { n: 8 });
  for (let i = 0; i < 9; i++) {
    const s = 470 + i * 50;
    if (i % 3 === 1) turned(b, 0, over(s) + 6, [[s - 16, 1], [s - 13, 6], [s + 13, 6], [s + 16, 1]], husk, { n: 12 });
    else slab(b, s - 9, s + 9, 0, 11 + i, over(s) - 3, over(s) + 8, i % 2 ? hide : joint, { round: 1.5, bevel: 2 });
  }

  // The stern: a cowl with a petal skirt round the large drive, and a nacelle
  // for each of the small ones.
  trunk(b, stern, { power: 2.8, paint: hide, step: 7, cap: cavity, n: 32 });
  petals(b, [974, 0, 10], 52, 48, 9, { paint: cobalt, trim, under: hide, flare: 0.12 });
  band(b, 0, 10, [[936, 46], [944, 49], [952, 49], [958, 46]], joint);
  both((side) => {
    turned(b, side * 55, -10, [[868, 5], [884, 13], [908, 20], [940, 23], [954, 22], [958, 18]], cobalt, { n: 18, cap: hide });
    for (const s of [918, 926, 934]) hoop(b, s, side * 55, -10, 22.6, 0.8, dark, { steps: 20, n: 4 });
    // Coolant lines from the body into the cowl.
    for (const [z, r] of [[26, 3.6], [16, 2.6]]) tube(b, [[872, side * 62, z - 6], [904, side * 68, z], [940, side * 60, z + 2]] as P3[], r, joint, { n: 7 });
    slab(b, 948, 966, side * 26, 12, -40, -30, joint, { round: 2, bevel: 3 });
  });
  drives(b, engines, { trim });
  lining(b, engines);

  // The flanks: a breathing hole and a small hatch in each ring, by turns.
  marks.slice(1, -1).forEach((mark, i) => {
    const s = mark - 34;
    both((side) => {
      const t = flank.t(s);
      if (i % 2) fitting(b, flank, side, [t, 0.36], [21, 15, 1.6], joint, { top: hide, taper: 0.9 });
      else grille(b, flank, [t - 0.022, t + 0.022], [0.31, 0.41], 3, { frame: joint, slat: hide, lift: 1, bend: 3 });
    });
    const p: P3 = [s + 4, trunkSide(body, flesh, s + 4, -24) + 1.6, -24];
    if (s < 850) spiracles(b, p, p, 1, 4.6, jade, joint);
  });

  // The belly. She docks on it, so the middle is flat and clear.
  mooring(b, 500, -66, 200, { trim, high: 0.8 });
  leadLamps(b, flank, [340, 370, 640, 670, 700], 26, 2.6);
  plating(b, level, [0.17, 0.27], [0.03, 0.24], { rows: 2, pitch: 40, paint: hide, rim: cavity, lift: 1.4, seed: 31 });
  plating(b, level, [0.64, 0.95], [0.1, 0.27], { rows: 2, pitch: 44, paint: hide, rim: cavity, lift: 1.4, seed: 33, bare: 0.12 });
  // The long doors of the cargo hold, with a bar of lamps along the seam.
  both((side) => shellPlate(b, level, side, [0.665, 0.86], [0.006, 0.08], joint, { lift: 2, steps: [6, 2], rim: hide }));
  for (const s of [724, 768, 812]) fitting(b, level, 1, [level.t(s), 0], [9, 3, 2.6], hide, { top: amber, glow: 1.6 });
  conduit(b, level, [[0.14, 0.2], [0.24, 0.29], [0.4, 0.31], [0.6, 0.29], [0.9, 0.3]], 2, joint, { saddles: 6 });
  clawedLegs(b, [[318, 78, -42], [416, 118, -46], [548, 106, -60]], 8, { paint: cobalt, trim });
  clawedLegs(b, [[606, 84, -44], [700, 112, -40], [820, 90, -47]], 7.4, { paint: cobalt, trim });

  antennas(b, [[70, 17, 21], [34, 54, 46], [90, 132, 58], [380, 178, 40], [800, 170, 46]], { r: 3.8, paint: joint, trim, joints: 6 });
  return finish(b, muzzles);
}

export const model: ShipModel = {
  geometry,
  skin: { seams: 0.6, plates: [11, 5], gloss: 1.7, sheen: 0x3d8cff, film: 0.45 },
  glow: jade,
  drives: halos(engines),
  close: [
    { label: 'Masers', pose: [168, 0, 0, 0.9, 1.1, 150] },
    { label: 'Drive', pose: [-160, 0, 5, -1.0, 1.0, 190] },
  ],
  guns: { name: 'Jaw masers', bolt: 'pulse', color: 0x7dffb0 },
};
