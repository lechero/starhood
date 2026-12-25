import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { at, barrel, both, curve, finish, hoop, HullBuilder, slab, spot, tube, U, type P2, type P3 } from '../parts';
import {
  amber,
  antennas,
  band,
  bead,
  cavity,
  chance,
  clawedLegs,
  conduit,
  domeTurret,
  drives,
  facetEyes,
  fitting,
  grille,
  halos,
  hide,
  horn,
  husk,
  jade,
  jawMasers,
  joint,
  launchers,
  leadLamps,
  lining,
  mooring,
  onyx,
  petals,
  pits,
  plating,
  ports,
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
  type Surface,
} from '../kit-jeraptha';

// The Jeraptha fast battleship, a rhinoceros beetle in black and gold: the
// Beat-Down and her sisters. A great horn rises from the shoulders and holds
// the main railgun between two prongs, and a smaller horn hooks down from the
// chin. Three plates of thick armour make the back, with ship-killer doors
// along each seam. Six drives in two rows are too many for her size, which is
// the point of her. The design is ours. Positions are thousandths of the
// length, and she is 760 m long, so 1.3 of them are a metre and a deck is 4.6
// high.
const trim = trims.gold,
  plate = tone(onyx, 1.3),
  dark = tone(onyx, 0.6);
const pane: P2 = [2.2, 1.5];
const engines: Drive[] = [
  [1000, 0, 25, 30],
  [1000, 66, 22, 30],
  [992, 0, -39, 30],
  [992, 66, -37, 30],
];

// Station, half beam, top and bottom.
const head = [
  [112, 24, -8, -36],
  [120, 42, 4, -46],
  [146, 60, 14, -56],
  [190, 70, 20, -62],
  [230, 72, 22, -66],
];
const skull = { power: 2.7 };
const body = [
  [205, 70, 20, -62],
  [320, 118, 40, -86],
  [540, 138, 48, -94],
  [760, 134, 48, -90],
  [890, 122, 40, -80],
  [950, 112, 36, -72],
];
const flesh = { power: 2.8, waist: 0.46 };
const stern = [
  [918, 100, 44, -62],
  [932, 116, 58, -74],
  [958, 118, 60, -76],
  [972, 108, 54, -70],
];
// The great horn, from its root in the shoulders to the breech of the gun.
const great: P3[] = [[312, 0, 52], [236, 0, 92], [158, 0, 116], [84, 0, 122]];
const girth = [50, 41, 31, 24, 20];
const thick = (t: number) => {
  const x = t * (girth.length - 1),
    i = Math.min(girth.length - 2, Math.floor(x));
  return girth[i] + (girth[i + 1] - girth[i]) * (x - i);
};

// Four ship-killer doors in a row across a plate, just ahead of its seam. Each is
// 16 m wide, in a raised frame that turns the blast aside. Open, the lid stands up
// on its after edge over the nose of a missile.
const doors = [0.155, 0.335, 0.515, 0.695];
function battery(b: HullBuilder, on: Surface, [t0, t1]: P2, open: boolean) {
  const t = (t0 + t1) / 2,
    half = 0.042;
  for (const mid of doors) {
    const [u0, u1] = [mid - half, mid + half];
    grille(b, on, [t0, t1], [u0, u1], 0, { frame: hide, lift: 3, bend: 2 });
    both((side) => {
      // A block at each side of the frame holds the locks, with a lamp on it.
      for (const v of [-1, 1]) fitting(b, on, side, [t, mid + v * (half + 0.012)], [13, 4.6, 3.6], joint, { top: hide, taper: 0.8 });
      fitting(b, on, side, [t0 - (t1 - t0) * 0.22, mid], [2.6, 8, 2.4], hide, { top: open ? trims.scarlet : trim, glow: open ? 1.8 : 0.4 });
      if (!open) {
        for (const [a, c] of [[0.13, 0.48], [0.52, 0.87]]) shellPlate(b, on, side, [t0 + (t1 - t0) * a, t0 + (t1 - t0) * c], [u0 + 0.011, u1 - 0.011], plate, { lift: 2, steps: [1, 2], rim: dark });
        return;
      }
      // The lid has a thickness, so it is a slab between two outlines.
      const lid = (back: number) =>
        ([[u0, 0], [u0, 1], [u1, 1], [u1, 0]] as P2[]).map(([u, v]) => spot(on.point(side, t1 + back + v * 0.04, u, 1 + v * 19)));
      b.skin([lid(0), lid(0.016)], plate, joint);
      for (const v of [-0.026, 0.026]) tube(b, [on.point(side, t1 - 0.03, mid + v, 1), on.point(side, t1 + 0.022, mid + v, 12)], 0.9, 0xc3ccd6, { n: 5 });
      tube(b, [on.point(side, t, mid, -6), on.point(side, t, mid, 5), on.point(side, t, mid, 11), on.point(side, t, mid, 15)], [6.4, 6.2, 3.6, 0.6], 0xd4dae2, { n: 12 });
      tube(b, [on.point(side, t, mid, 2.4), on.point(side, t, mid, 4.6)], 6.6, trims.scarlet, { n: 12, glow: 0.3 });
    });
  }
}

// A gold line inlaid in a shell, through points of [t, u].
const inlay = (b: HullBuilder, on: Surface, path: P2[], r = 1.5) =>
  both((side) =>
    tube(b, curve(path.map(([t, u]): P3 => [t, u, 0]), 4).map(([t, u]) => on.point(side, t, u, 1.1)), [0.3, r, r, r, 0.3], trim, { n: 4, glow: 0.22 }),
  );

// The flank of the great horn as a surface: u is -1 under it, 0 at the side and 1
// along the top.
const spine = curve(great, 8);
const hornSkin: Surface = {
  point: (side, t, u, out = 0) => {
    const x = Math.min(0.9999, Math.max(0, t)) * (spine.length - 1),
      i = Math.floor(x),
      [p, q] = [spine[i], spine[i + 1]],
      d = Math.hypot(q[0] - p[0], q[2] - p[2]),
      up = [(p[2] - q[2]) / -d, (p[0] - q[0]) / d],
      a = (u * Math.PI) / 2,
      r = thick(t) + out;
    // The upward direction is square to the line of the horn.
    const lift = 0.94 * r * Math.sin(a);
    return [p[0] + (q[0] - p[0]) * (x - i) - up[0] * -lift, side * r * Math.cos(a), p[2] + (q[2] - p[2]) * (x - i) + up[1] * lift];
  },
  normal: (side, t, u) => {
    const [p, q] = [hornSkin.point(side, t, u), hornSkin.point(side, t, u, 1)];
    return [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
  },
  t: (s) => (312 - s) / 228,
};

function geometry(open = false) {
  const b = new HullBuilder();
  const muzzles: Vec3[] = [];
  const under = (s: number, y = 0) => trunkTop(body, flesh, s, y, true);

  // The head is low and small, under the overhang of the shoulders.
  trunk(b, head, { ...skull, paint: onyx, step: 10, cap: cavity });
  const brow = skinOf(head, skull);
  facetEyes(b, [140, 54, -20], 17, { rim: trim, rows: 6, n: 18 });
  plating(b, brow, [0.12, 0.9], [0.66, 0.98], { rows: 4, pitch: 18, paint: plate, rim: dark, lift: 1.2, seed: 3, bare: 0.1, steps: [2, 1] });
  windows(b, brow, [0.44, 0.9], [0.4, 0.45, 0.5], 14, pane, { seed: 4 });
  for (const y of [-16, -8, 0, 8, 16]) stud(b, [111.5, y, -16], 2, amber, 1.6);
  for (const z of [-32, -28.5, -25]) slab(b, 110.6, 114, 0, 34, z - 1, z + 1, joint, { round: 0.6, bevel: 0.5 });
  // The chin horn, with sleeves of armour down it.
  const chin: P3[] = [[136, 0, -44], [100, 0, -70], [62, 0, -90], [30, 0, -94]],
    hook = curve(chin, 7);
  horn(b, chin, { r: [20, 17, 13, 9, 1.5], paint: onyx, trim, flat: 0.8, n: 14, teeth: [[0.42, -7], [0.55, -8], [0.68, -6]] });
  for (const i of [5, 8, 11, 14]) tube(b, hook.slice(i, i + 4), [20.4 - i * 0.62, 20.8 - i * 0.62, 20.2 - i * 0.68], i % 2 ? plate : onyx, { n: 14, flat: 0.8, cap: dark });
  muzzles.push(...jawMasers(b, [126, 42, -50], 11, 92, { paint: hide, trim, splay: 5 }));
  both((side) => { for (let i = 0; i < 4; i++) band(b, side * 45.6, -51.1, [[62 - i * 4, 3.4], [61.7 - i * 4, 5.8], [59.6 - i * 4, 5.8], [59.3 - i * 4, 3.4]], hide, { n: 10 }); });

  const marks = segments(b, body, { ...flesh, count: 7, paint: husk, lap: 0.035, n: 22 });
  const flank = skinOf(body, flesh, { marks, lap: 0.035 }),
    level = skinOf(body, flesh, { marks, lap: 0.035, clear: true });

  // The shoulders rise steeply to carry the horn.
  const back = shield(b, {
    from: 156,
    to: 392,
    half: 150,
    height: 108,
    z: -26,
    outline: [[0, 0.52, 0.5], [0.1, 0.68, 0.68], [0.36, 0.9, 0.92], [0.7, 1, 1.02], [1, 0.96, 0.98]],
    power: 2.3,
    paint: onyx,
    trim,
    thick: 5,
    stations: 15,
  });

  greatHorn(b);
  muzzles.push(barrel(b, 88, 0, 122, 14, 87.6, joint, { n: 16 }));
  prongs(b);
  bridge(b);

  // Three plates of armour. The last is a pair of short wing cases.
  const first = shield(b, { from: 378, to: 592, half: 176, height: 142, z: -28, outline: [[0, 0.92, 0.82], [0.18, 0.97, 0.91], [0.5, 1, 0.98], [0.84, 0.99, 1], [1, 0.96, 0.96]], power: 2.3, paint: onyx, trim, tilt: 0.02, thick: 7, stations: 10 }),
    second = shield(b, { from: 574, to: 784, half: 171, height: 138, z: -28, outline: [[0, 0.95, 0.96], [0.18, 0.99, 0.99], [0.5, 1, 0.99], [0.84, 0.97, 0.94], [1, 0.93, 0.87]], power: 2.3, paint: onyx, trim, tilt: 0.02, thick: 7, stations: 10 });
  const cases = wingCases(b, {
    from: 764,
    to: 966,
    half: 160,
    height: 118,
    z: -28,
    open: 0.05,
    lift: 0.03,
    outline: [[0, 0.96, 0.96], [0.3, 1, 0.97], [0.66, 0.94, 0.88], [0.9, 0.84, 0.76], [1, 0.74, 0.65]],
    power: 2.4,
    paint: onyx,
    trim,
    thick: 7,
    stations: 12,
  });
  battery(b, first, [0.76, 0.86], open);
  battery(b, second, [0.76, 0.86], open);
  battery(b, back, [0.81, 0.9], open);
  for (const [i, on] of [first, second].entries()) {
    // A gold line along the seam, and one that loops round the turret.
    both((side) => shellPlate(b, on, side, [0.915, 0.94], [0, 0.94], trim, { lift: 1, steps: [1, 14], glow: 0.22 }));
    inlay(b, on, [[0.1, 0.13], [0.3, 0.22], [0.62, 0.3], [0.64, 0.62], [0.3, 0.74], [0.1, 0.77]]);
    // Heat goes out along the crest. Armour covers the shoulders of the plate,
    // and five decks of cabins look out above the rim.
    for (const t of [0.08, 0.3, 0.52]) grille(b, on, [t, t + 0.2], [0.025, 0.105], 7, { frame: plate, slat: hide, glow: 1.1, lift: 2, bend: 2 });
    plating(b, on, [0.05, 0.7], [0.24, 0.755], { rows: 7, pitch: 28, paint: plate, rim: dark, lift: 0.9, seed: 20 + i, bare: 0.2, steps: [2, 1] });
    windows(b, on, [0.06, 0.88], [0.793, 0.812, 0.831, 0.85, 0.869], 46, pane, { seed: 30 + i });
    pits(b, on, [0.06, 0.7], [0.125, 0.905], 26, [3.6, 1.5], { paint: dark, seed: 32 + i });
  }
  inlay(b, back, [[0.1, 0.752], [0.4, 0.755], [0.74, 0.74], [0.785, 0.6], [0.72, 0.44], [0.5, 0.415], [0.24, 0.4]]);
  inlay(b, cases, [[0.1, 0.16], [0.3, 0.2], [0.49, 0.28], [0.49, 0.62], [0.3, 0.74], [0.1, 0.76]]);
  plating(b, back, [0.1, 0.52], [0.44, 0.74], { rows: 6, pitch: 24, paint: plate, rim: dark, lift: 0.9, seed: 24, bare: 0.2, steps: [2, 1] });
  windows(b, back, [0.12, 0.96], [0.775, 0.797, 0.819, 0.841, 0.863], 52, pane, { seed: 34 });
  plating(b, cases, [0.05, 0.42], [0.2, 0.74], { rows: 9, pitch: 24, paint: plate, rim: dark, lift: 0.9, seed: 26, bare: 0.2, steps: [2, 1] });
  windows(b, cases, [0.06, 0.8], [0.786, 0.806, 0.826, 0.846, 0.866], 40, pane, { seed: 36 });
  pits(b, cases, [0.06, 0.9], [0.13], 30, [3.6, 1.5], { paint: dark, seed: 37 });
  // Two broad radiators cool the drives through the ends of the cases.
  for (const [u0, u1] of [[0.2, 0.42], [0.46, 0.68]]) grille(b, cases, [0.56, 0.84], [u0, u1], 11, { frame: joint, slat: hide, glow: 1.1, lift: 2.2, bend: 4 });
  veins(b, body, flesh, { from: 790, to: 930, reach: 26, n: 3, r: 1.5, lift: 6 });

  // Twin railguns on the shoulders and on the first two plates, square to the
  // curve and each on a ring of armour, with point defence between them.
  const mount = (on: Surface, t: number, u: number, size: number) =>
    [-1, 1].flatMap((side) => {
      const p = on.point(side, t, u, 1.5),
        n = on.normal(side, t, u),
        d = Math.hypot(n[1], n[2]);
      shellPlate(b, on, side, [t - 0.125, t + 0.125], [u - 0.1, u + 0.1], hide, { lift: 2.4, rim: joint, steps: [3, 4] });
      for (const [a, c] of [[-0.108, -0.085], [0.108, -0.085], [-0.108, 0.085], [0.108, 0.085]]) fitting(b, on, side, [t + a, u + c], [4, 4, 4], joint, { top: amber, glow: 1.4 });
      return domeTurret(b, p, size, { normal: [n[1] / d, n[2] / d], paint: onyx, trim, reach: 2 });
    });
  muzzles.push(...mount(back, 0.62, 0.62, 19), ...mount(first, 0.4, 0.46, 21));
  mount(second, 0.4, 0.46, 21);
  both((side) => {
    for (const on of [first, second])
      for (const [t, u] of [[0.2, 0.7], [0.68, 0.26]]) {
        fitting(b, on, side, [t, u], [9, 9, 2.4], hide, { taper: 0.84 });
        bead(b, ...on.point(side, t, u, 3.6), 3.2, joint, hide);
      }
    for (const t of [0.24, 0.5]) {
      fitting(b, cases, side, [t, 0.755], [9, 9, 2.4], hide, { taper: 0.84 });
      bead(b, ...cases.point(side, t, 0.755, 3.6), 3.2, joint, hide);
    }
  });

  // The stern block and its six drives, in petals round the outside of the group.
  trunk(b, stern, { paint: onyx, power: 4, step: 8, cap: cavity });
  stripe(b, stern, { power: 4 }, 944, 951, trim, 1.2);
  const tail = skinOf(stern, { power: 4 });
  windows(b, tail, [0.1, 0.44], [0.4, 0.44, 0.52, 0.56], 5, pane, { seed: 41 });
  for (const [s, y, z, r] of engines)
    both((side) => (y || side > 0) && band(b, side * y, z, [[s - 42, r * 0.9], [s - 38, r * 1.08], [s - 27, r * 1.08], [s - 22, r * 0.94]], joint, { n: 14 }));
  for (const [s, y, z, r] of engines) {
    const keep = y ? (z > 0 ? [0, 1, 7] : [0, 6, 7]) : z > 0 ? [1, 2] : [5, 6];
    petals(b, [s - 20, y, z], r * 1.16, 26, 8, { paint: plate, trim, under: hide, skip: [0, 1, 2, 3, 4, 5, 6, 7].filter((i) => !keep.includes(i)) });
  }
  drives(b, engines, { trim, depth: 1.2, vanes: 4, n: 15 });
  lining(b, engines, { depth: 1.2, n: 16 });
  slab(b, 962, 978, 0, 170, -12, -3, hide, { round: 3, bevel: 4 });
  for (let i = -6; i <= 6; i++) if (i % 5) stud(b, [979, i * 12.5, -7.5], 1.8, i % 2 ? jade : amber, 1.3);

  // Heavy legs, folded, and launch tubes under the edge of the first plate.
  launchers(b, [[384, 140, -42], [396, 146, -58], [408, 128, -72]], 7, 74, { trim });
  both((side) => {
    slab(b, 400, 520, side * 130, 36, -76, -34, hide, { round: 8, bevel: 18 });
    for (let i = 0; i < 5; i++) b.box(at(428 + i * 14), side * 147.6 * U, -55 * U, 8 * U, 2 * U, 22 * U, i % 2 ? cavity : joint);
  });
  clawedLegs(b, [[290, 92, -54], [350, 154, -68], [474, 150, -90]], 11, { paint: hide, trim });
  clawedLegs(b, [[520, 114, -66], [600, 168, -66], [720, 148, -90]], 11, { paint: hide, trim });
  clawedLegs(b, [[730, 112, -64], [810, 162, -60], [916, 134, -82]], 10, { paint: hide, trim });

  // The belly: a turret at each end, the mooring in the middle, magazine doors
  // ahead of it and the doors of the hold aft. The forward turret shoots past
  // the chin horn, so it has no line dead ahead.
  domeTurret(b, [292, 0, under(292) + 1], 19, { normal: [0, -1], paint: onyx, trim, reach: 2 });
  domeTurret(b, [812, 0, under(812) + 1], 19, { normal: [0, -1], aim: -1, paint: onyx, trim, reach: 2 });
  mooring(b, 510, under(510), 760, { trim, high: 1.5 });
  leadLamps(b, flank, [458, 470, 550, 562], 12, 1.4);
  both((side) => {
    for (const [s0, n] of [[334, 4], [584, 6]])
      for (let i = 0; i < n; i++) {
        const [t0, t1] = [level.t(s0 + i * 30), level.t(s0 + i * 30 + 26)];
        shellPlate(b, level, side, [t0, t1], [0.01, 0.13], i % 2 ? joint : hide, { lift: 1.9, rim: cavity, steps: [1, 4] });
        shellPlate(b, level, side, [t0 + (t1 - t0) * 0.42, t0 + (t1 - t0) * 0.58], [0.022, 0.118], tone(hide, 0.75), { lift: 2.5, steps: [1, 3] });
        fitting(b, level, side, [(t0 + t1) / 2, 0.145], [2.6, 2.6, 2], hide, { top: trim, glow: 1.3 });
      }
  });
  plating(b, level, [0.12, 0.98], [0.165, 0.3], { rows: 3, pitch: 36, paint: hide, rim: cavity, lift: 1.4, seed: 45, bare: 0.16, steps: [1, 1] });
  conduit(b, level, [[0.16, 0.155], [0.4, 0.158], [0.7, 0.158], [0.94, 0.16]], 1.7, joint, { saddles: 11, steps: 5 });
  ports(b, body, flesh, 540, 900, -44, 4, 2.4);
  windows(b, flank, [0.44, 0.97], [0.42, 0.445, 0.47], 80, pane, { seed: 47, dark: 0.4 });

  antennas(b, [[150, 48, 10], [116, 104, 22], [74, 138, 16], [40, 150, 2]], { r: 3.6, paint: joint, trim, joints: 3, club: 26, steps: 5 });
  return finish(b, muzzles);
}

// The great horn. Gold rings bind it, armour overlaps down it, a lit rail runs
// along each side to the breech, and a row of teeth stands along its top.
function greatHorn(b: HullBuilder) {
  const last = spine.length - 1;
  tube(b, spine, spine.map((_, i) => thick(i / last)), onyx, { n: 16, flat: 0.94 });
  both((side) => {
    tube(b, spine.slice(5).map(([s, , z], i): P3 => [s, side * thick((i + 5) / last) * 1.02, z]), 2.2, jade, { n: 5, glow: 1 });
    for (const u of [0.13, -0.13]) tube(b, Array.from({ length: 12 }, (_, i) => hornSkin.point(side, 0.24 + i * 0.066, u, 0.3)), 1.5, joint, { n: 5 });
  });
  plating(b, hornSkin, [0.25, 0.93], [0.52, 0.86], { rows: 2, pitch: 17, paint: plate, rim: dark, lift: 1.2, seed: 7, steps: [2, 1], bare: 0.06 });
  plating(b, hornSkin, [0.3, 0.93], [-0.86, -0.42], { rows: 2, pitch: 17, paint: plate, rim: dark, lift: 1.2, seed: 9, steps: [2, 1], bare: 0.06 });
  windows(b, hornSkin, [0.24, 0.92], [0.28, 0.4], 38, pane, { seed: 11, lift: 0.8, dark: 0.36 });
  for (const i of [10, 15, 20]) {
    const [p, q] = [spine[i], spine[i + 1]];
    tube(b, [p, p.map((v, k) => v + (q[k] - v) * 0.7) as P3], thick(i / last) * 1.09, trim, { n: 18, flat: 0.96, glow: 0.22 });
  }
  for (const i of [7, 9, 12, 14, 17, 19]) {
    const [s, , z] = spine[i],
      r = thick(i / last);
    tube(b, [[s, 0, z + r * 0.8], [s - 9, 0, z + r * 0.92 + 13]], [6.5, 0.4], onyx, { n: 7 });
  }
  // The gun, with a gold collar, coils and a brake, between two prongs.
  band(b, 0, 122, [[92, 15], [90, 23], [80, 23], [76, 17]], trim, { glow: 0.22 });
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    stud(b, [78.4, 20 * Math.cos(a), 122 + 20 * Math.sin(a)], 1.5, i % 3 ? hide : amber, i % 3 ? 0 : 1.5);
  }
  for (let i = 0; i < 6; i++) band(b, 0, 122, [[74 - i * 6, 10], [73.6 - i * 6, 16.4 - (i > 3 ? 3 : 0)], [70.4 - i * 6, 16.4 - (i > 3 ? 3 : 0)], [70 - i * 6, 10]], i % 3 === 2 ? jade : hide, { n: 16, glow: i % 3 === 2 ? 0.9 : 0 });
  band(b, 0, 122, [[30, 9], [29, 14], [22, 14], [21, 9]], hide, { n: 16 });
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * Math.PI) / 4;
    tube(b, [[28, 13.6 * Math.cos(a), 122 + 13.6 * Math.sin(a)], [23, 13.6 * Math.cos(a), 122 + 13.6 * Math.sin(a)]], 1.6, cavity, { n: 5 });
  }
}

// The admiral's bridge: a blister of armour glass behind the horn, with a frame
// round every pane.
function bridge(b: HullBuilder) {
  const roll = chance(17),
    rows = 5,
    n = 18;
  const bars = Array.from({ length: rows }, (_, i) => [i / rows, (i + 0.86) / rows]).flat().concat(1),
    turns = Array.from({ length: n }, (_, i) => [i, i + 0.84]).flat().map((v) => (v * 2 * Math.PI) / n);
  const rings = bars.map((t) => {
    const a = (t * Math.PI) / 2;
    return turns.map((w) => spot([336 + 22 * Math.cos(a) * Math.cos(w), 22 * Math.cos(a) * Math.sin(w), 80 + 19 * Math.sin(a)]));
  });
  const paints = Array.from({ length: rows * n }, () => roll());
  // The front looks straight at the horn, so the crew leaves it dark.
  const cell = (j: number, i: number) => (j % 2 || i % 2 ? 0 : paints[(j / 2) * n + i / 2]);
  b.shell(rings, (j, i) => (cell(j, i) ? (cell(j, i) < 0.4 ? amber : 0x1d4450) : cavity), { glow: (j, i) => (cell(j, i) ? (cell(j, i) < 0.4 ? 1.35 : 0.12) : 0) });
  hoop(b, 336, 0, 84, 22, 2.4, trim, { axis: 'z', steps: 28, n: 6, glow: 0.22 });
  both((side) => {
    tube(b, [[352, side * 14, 80], [354, side * 15, 108]] as P3[], [1.4, 0.5], joint, { n: 5 });
    stud(b, [354, side * 15, 108.6], 1.2, trims.scarlet, 1.8);
  });
}

// The two prongs that flank the muzzle.
function prongs(b: HullBuilder) {
  both((side) =>
    horn(b, [[108, side * 12, 126], [78, side * 34, 136], [44, side * 46, 150], [14, side * 44, 168]], { r: [15, 12, 9, 6, 1], paint: onyx, trim, n: 10, steps: 5 }),
  );
}

export const model: ShipModel = {
  geometry: () => geometry(),
  skin: { seams: 0.75, plates: [6, 2.7], gloss: 1.9, sheen: 0xffc86a, film: 0.4 },
  glow: jade,
  drives: halos(engines, 2.7),
  close: [
    { label: 'Horn', pose: [130, 0, 30, 0.8, 1.15, 210] },
    { label: 'Drives', pose: [-165, 0, 0, -1.0, 1.05, 220] },
  ],
  guns: { name: 'Horn railgun, turrets and masers', bolt: 'rail', color: 0xffe2a0 },
  states: [
    { id: 'closed', label: 'Under way' },
    { id: 'doors', label: 'Missile doors open', geometry: () => geometry(true), shot: { label: 'Missile doors', pose: [10, 20, 30, 2.3, 0.85, 200] } },
  ],
};
