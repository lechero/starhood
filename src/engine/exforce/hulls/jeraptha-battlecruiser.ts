import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { ball, barrel, both, curve, finish, hoop, HullBuilder, spot, tube, turned, type P3 } from '../parts';
import {
  amber,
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
  joint,
  leadLamps,
  lining,
  mooring,
  petals,
  petrol,
  pips,
  pits,
  plating,
  ports,
  segments,
  shellPlate,
  shield,
  skinOf,
  spark,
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

// The Jeraptha battlecruiser, a diving beetle: one smooth drop from the snout
// to a pointed tail, with nothing standing up to break the line. The wing cases
// run almost her whole length and hide eight railguns along their edge. Far
// back, one pair of broad paddles carries four engines out on their blades. The
// whips lie flat in grooves. The design is ours. Positions are thousandths of
// the length, and she is 650 m long, so 1.5 of them are a metre and a deck is 5.4
// high.
const trim = trims.aqua,
  plate = tone(petrol, 1.24),
  dark = tone(petrol, 0.62);

// The paddle, from its root in the flank to its tip: a leading and a trailing
// station, the distance out, the height and the thickness.
const paddle = [
  [640, 800, 70, -20, 26],
  [664, 842, 116, -20, 22],
  [708, 892, 172, -13, 17],
  [768, 938, 232, -3, 12],
  [818, 962, 282, 6, 8],
  [846, 966, 302, 10, 5],
  [886, 960, 314, 12, 1.5],
];
const engines: Drive[] = [
  [920, 140, -27, 25],
  [962, 206, -18, 25],
];
// Ribs of the paddle, close enough together for its edges to be curves.
const oars = curve(paddle.map(([lead, trail, y]): P3 => [lead, trail, y]), 3).map((p, i, all): number[] => {
  const x = (i / (all.length - 1)) * (paddle.length - 1),
    k = Math.min(paddle.length - 2, Math.floor(x));
  return [...p, ...[3, 4].map((c) => paddle[k][c] + (paddle[k + 1][c] - paddle[k][c]) * (x - k))];
});
// How full the blade is from its leading edge (0) to its trailing one (1).
const lens = [[0, 0], [0.03, 0.4], [0.09, 0.66], [0.22, 0.93], [0.42, 1], [0.7, 0.72], [0.9, 0.34], [1, 0.04]];
const mix = (rows: number[][], x: number) => {
  const k = Math.min(rows.length - 2, Math.floor(x));
  return rows[k].map((v, c) => v + (rows[k + 1][c] - v) * (x - k));
};
// The upper face of a paddle, or with -1 the lower, as a surface to set parts on.
// Here t runs from the leading edge aft, and u from the root out to the tip.
const oar = (face: number): Surface => ({
  point: (side, t, u, out = 0) => {
    const [lead, trail, y, z, thick] = mix(oars, Math.min(1, Math.max(0, u)) * (oars.length - 1)),
      k = Math.max(1, lens.findIndex(([x]) => x >= t)),
      [[x0, d0], [x1, d1]] = [lens[k - 1], lens[k]];
    return [lead + (trail - lead) * t, side * y, z + face * ((thick / 2) * (d0 + ((d1 - d0) * (t - x0)) / (x1 - x0)) + out)];
  },
  normal: () => [0, 0, face],
  t: (s) => (s - 640) / 330,
});

// Station, half beam, top and bottom.
const body = [
  [0.5, 6, 0, -5],
  [8, 24, 8, -14],
  [30, 50, 20, -26],
  [80, 82, 34, -40],
  [170, 112, 44, -54],
  [300, 130, 48, -64],
  [460, 128, 48, -66],
  [620, 108, 44, -58],
  [780, 74, 36, -42],
  [900, 40, 24, -24],
  [975, 14, 10, -10],
];
const flesh = { power: 2.3, waist: 0.5 };
// The shells: station, and the half beam at their lower edge.
const drop = [[0, 0.88, 0.86], [0.1, 0.96, 0.96], [0.26, 1, 1], [0.42, 0.965, 0.97], [0.58, 0.84, 0.87], [0.74, 0.62, 0.7], [0.88, 0.35, 0.46], [0.96, 0.15, 0.27], [1, 0.03, 0.14]];

function geometry() {
  const b = new HullBuilder();
  const muzzles: Vec3[] = [];
  const under = (s: number, y = 0) => trunkTop(body, flesh, s, y, true);

  // A smooth head under a smooth shield. The belly is ringed from there aft.
  trunk(b, body.filter(([s]) => s <= 170), { ...flesh, paint: petrol, step: 9, n: 30 });
  const marks = segments(b, body, { ...flesh, from: 150, count: 11, paint: husk, lap: 0.03, n: 24 });
  const nose = skinOf(body, flesh),
    flank = skinOf(body, flesh, { marks, lap: 0.03 }),
    level = skinOf(body, flesh, { marks, lap: 0.03, clear: true });
  facetEyes(b, [66, 65, 4], 20, { rim: trim, rows: 7, n: 20, squash: 0.8, lit: 0.4 });
  plating(b, nose, [0.024, 0.088], [0.62, 0.985], { rows: 5, pitch: 22, paint: plate, rim: dark, lift: 0.8, seed: 3, bare: 0.1 });
  plating(b, nose, [0.026, 0.15], [0.02, 0.2], { rows: 3, pitch: 26, paint: hide, rim: cavity, lift: 0.9, seed: 4 });
  windows(b, nose, [0.03, 0.05], [0.44, 0.52], 4, [2.6, 1.8], { seed: 5 });
  // The mouth: a dark slot with a row of lamps in it, lips of metal, a grille in
  // each cheek and two flush masers.
  ball(b, 14, 0, -5, 13, cavity, { squash: 0.4 });
  both((side) => {
    tube(b, [[5, 0, 0.6], [8, side * 9, 0.2], [15, side * 15, -4.4], [9, side * 9, -9.4], [6, 0, -10.4]] as P3[], 1.2, joint, { n: 6 });
    ball(b, 44, side * 34, -20, 11, hide, { n: 14 });
    hoop(b, 36, side * 34, -20, 7, 1.1, trim, { steps: 18, n: 5, glow: 0.22 });
    muzzles.push(barrel(b, 38, side * 34, -20, 4.6, 32, joint, { lit: spark }));
    for (let i = 0; i < 3; i++) band(b, side * 34, -20, [[29 - i * 3.4, 4.4], [28.8 - i * 3.4, 6], [27.2 - i * 3.4, 6], [27 - i * 3.4, 4.4]], hide, { n: 12 });
  });
  grille(b, nose, [0.066, 0.116], [0.29, 0.39], 9, { frame: joint, slat: hide, lift: 1, bend: 4 });

  const back = shield(b, {
    from: 84,
    to: 236,
    half: 132,
    height: 64,
    z: -8,
    outline: [[0, 0.62, 0.68], [0.1, 0.72, 0.8], [0.4, 0.88, 0.94], [0.8, 0.98, 1], [1, 1, 1]],
    power: 2.1,
    paint: petrol,
    trim,
    thick: 3,
  });
  const cases = wingCases(b, {
    from: 226,
    to: 994,
    half: 143,
    height: 74,
    z: -10,
    open: 0.012,
    outline: drop,
    power: 2.1,
    paint: petrol,
    trim,
    seam: 0.028,
    margin: 0.05,
    stations: 27,
    thick: 3,
  });

  // Grooves for the whips, from the eyes back along the shoulders and down the
  // cases, with the whips lying in them.
  both((side) => {
    shellPlate(b, back, side, [0.02, 0.98], [0.66, 0.72], cavity, { lift: 0.5, steps: [12, 2] });
    shellPlate(b, cases, side, [0.01, 0.7], [0.66, 0.7], cavity, { lift: 0.5, steps: [22, 2] });
    const line: P3[] = [
      [56, side * 44, 22],
      ...[0.05, 0.3, 0.55, 0.8].map((t) => back.point(side, t, 0.69, 1.6)),
      ...Array.from({ length: 14 }, (_, i) => cases.point(side, 0.02 + i * 0.05, 0.68, 1.6)),
    ];
    tube(b, line, [3.6, 3, 2.4, 1.8, 1], joint, { n: 6 });
    ball(b, 56, side * 44, 21, 6.5, trim, { n: 10 });
    for (const i of [5, 9, 13]) stud(b, line[i], 3.2, trim, 0.4);
  });
  pips(b, back, [[0.36, -0.18], [0.36, 0.18], [0.6, 0], [0.84, -0.18], [0.84, 0.18], [0.6, -0.36], [0.6, 0.36]], 3.6, trim);

  // Four railguns a side look out from under the edge of the shells. The hull
  // widens fast along this run and every other gun sits lower, so each one has
  // a clear line past the gun ahead of it. A coil sits round the barrel every few
  // metres, and an arm carries each gun out from the flank.
  both((side) => {
    [122, 164, 208, 254].forEach((s, i) => {
      const [, y, z] = i < 3 ? back.point(side, back.t(s), 1) : cases.point(side, cases.t(s), 1);
      const v = y + side * 1.5,
        w = z - 7 - (i % 2) * 11;
      turned(b, v, w, [[s - 6, 2.6], [s - 3, 6], [s + 12, 7], [s + 34, 6], [s + 60, 1]], petrol, { n: 12 });
      band(b, v, w, [[s - 3, 6], [s - 2, 7.2], [s + 3, 7.6], [s + 4, 6.4]], trim, { n: 14, glow: 0.22 });
      band(b, v, w, [[s + 13, 6.4], [s + 13.6, 8], [s + 21, 7.8], [s + 21.6, 6]], hide, { n: 12 });
      muzzles.push(barrel(b, s, v, w, 3.6, 44, joint, { n: 10 }));
      for (let k = 0; k < 6; k++) band(b, v, w, [[s - 8 - k * 5, 2.5], [s - 8.3 - k * 5, 4.9], [s - 10.4 - k * 5, 4.6]], k % 3 === 2 ? trim : hide, { n: 9 });
      stud(b, [s + 6, v + side * 6.6, w], 1.7, jade, 1.5);
      for (const a of [14, 32]) tube(b, [[s + a, v, w], [s + a + 6, v - side * 26, w + 3]], 3.4, joint, { n: 6 });
    });
  });

  // The shells are kept smooth: armour is let in flush, and everything that lights
  // up follows the long curve of the edge. Four decks look out below the groove
  // of the whip, and two above it.
  windows(b, back, [0.16, 0.97], [0.775, 0.808, 0.841, 0.874], 30, [2.6, 1.8], { seed: 7 });
  windows(b, cases, [0.02, 0.72], [0.765, 0.797, 0.829, 0.861], 104, [2.6, 1.8], { seed: 8 });
  windows(b, cases, [0.04, 0.5], [0.59, 0.62], 70, [2.6, 1.8], { seed: 9, dark: 0.4 });
  plating(b, back, [0.3, 0.94], [0.43, 0.62], { rows: 4, pitch: 22, paint: plate, rim: dark, lift: 0.8, seed: 11, bare: 0.1, steps: [2, 2] });
  plating(b, cases, [0.03, 0.62], [0.41, 0.55], { rows: 3, pitch: 30, paint: plate, rim: dark, lift: 0.8, seed: 12, bare: 0.12, steps: [2, 1] });
  plating(b, cases, [0.02, 0.74], [0.895, 0.935], { rows: 1, pitch: 40, paint: plate, rim: dark, lift: 0.8, seed: 13, steps: [2, 1] });
  plating(b, cases, [0.7, 0.9], [0.3, 0.8], { rows: 4, pitch: 28, paint: plate, rim: dark, lift: 0.8, seed: 14, bare: 0.1, steps: [2, 2] });
  pits(b, cases, [0.04, 0.9], [0.09, 0.14], 74, [3.6, 1.5], { paint: dark, seed: 15 });
  both((side) => {
    // Gills: heat goes out through slanted slots, in three groups down the back.
    for (const [t0, n] of [[0.1, 9], [0.3, 9], [0.5, 9]]) {
      shellPlate(b, cases, side, [t0 - 0.008, t0 + n * 0.014 + 0.004], [0.2, 0.36], dark, { lift: 0.5, skew: 0.035, steps: [5, 5] });
      for (let i = 0; i < n; i++) shellPlate(b, cases, side, [t0 + i * 0.014, t0 + i * 0.014 + 0.006], [0.215, 0.345], i % 2 ? joint : jade, { lift: 1, skew: 0.032, steps: [1, 4], glow: i % 2 ? 0 : 1.1 });
    }
    for (const t of [0.26, 0.45, 0.66]) {
      fitting(b, cases, side, [t, 0.3], [9, 8, 1], plate, { top: dark });
      fitting(b, cases, side, [t, 0.575], [8, 8, 1.4], hide, { taper: 0.84 });
      bead(b, ...cases.point(side, t, 0.575, 2.2), 3.2, joint, hide);
    }
  });
  veins(b, body, flesh, { from: 420, to: 930, reach: 14, n: 2, r: 1.2, lift: 3 });

  paddles(b);

  // The tail: a long sensor needle under the point of the cases.
  tube(b, [[940, 0, -1], [975, 0, 0], [999.9, 0, 1]], [10, 6, 0.8], joint, { n: 10 });
  band(b, 0, -0.5, [[958, 6], [959, 9.6], [965, 9], [966, 6]], trim, { n: 14, glow: 0.22 });

  // The belly: turrets fore and aft, the mooring in the middle, and the doors of
  // the magazines and of the hold, with folded legs beside them.
  muzzles.push(...domeTurret(b, [236, 0, under(236) + 1], 17, { normal: [0, -1], paint: petrol, trim, reach: 2 }));
  domeTurret(b, [660, 0, under(660) + 1], 17, { normal: [0, -1], aim: -1, paint: petrol, trim, reach: 2 });
  mooring(b, 500, under(500), 650, { trim, high: 1.2 });
  leadLamps(b, flank, [440, 452, 464, 536, 548, 560], 13, 1.5);
  both((side) => {
    for (const [s0, n] of [[284, 5], [574, 2]])
      for (let i = 0; i < n; i++) {
        const [t0, t1] = [level.t(s0 + i * 30), level.t(s0 + i * 30 + 26)];
        shellPlate(b, level, side, [t0, t1], [0.012, 0.14], i % 2 ? joint : hide, { lift: 1.7, rim: cavity, steps: [2, 4] });
        for (const k of [0.3, 0.7]) shellPlate(b, level, side, [t0 + (t1 - t0) * (k - 0.05), t0 + (t1 - t0) * (k + 0.05)], [0.025, 0.127], tone(hide, 0.75), { lift: 2.3, steps: [1, 4] });
        fitting(b, level, side, [(t0 + t1) / 2, 0.155], [3, 3, 2], hide, { top: trim, glow: 1.3 });
      }
  });
  plating(b, level, [0.17, 0.42], [0.17, 0.31], { rows: 3, pitch: 32, paint: hide, rim: cavity, lift: 1, seed: 23, bare: 0.12, steps: [1, 2] });
  plating(b, level, [0.44, 0.94], [0.17, 0.31], { rows: 3, pitch: 32, paint: hide, rim: cavity, lift: 1, seed: 25, bare: 0.12, steps: [1, 2] });
  plating(b, level, [0.73, 0.95], [0.03, 0.16], { rows: 2, pitch: 32, paint: hide, rim: cavity, lift: 1, seed: 26, steps: [1, 2] });
  conduit(b, level, [[0.18, 0.34], [0.4, 0.35], [0.7, 0.34], [0.92, 0.36]], 1.5, joint, { saddles: 11, steps: 5 });
  clawedLegs(b, [[250, 82, -46], [330, 126, -46], [452, 116, -58]], 7.6, { paint: hide, trim });
  clawedLegs(b, [[430, 88, -52], [520, 126, -46], [636, 104, -54]], 7.6, { paint: hide, trim });
  ports(b, body, flesh, 460, 700, -26, 5, 2.8);
  windows(b, flank, [0.27, 0.86], [0.42, 0.445], 84, [2.6, 1.8], { seed: 19, dark: 0.4 });
  for (const y of [-7, -3.5, 0, 3.5, 7]) stud(b, [2.6 + Math.abs(y) * 0.5, y, -4.4], 1.3, amber, 1.6);
  return finish(b, muzzles);
}

// The paddles. A swimming beetle has a fringe of hairs along the oar, and here
// it is the radiator: a comb of lit blades down the trailing edge.
function paddles(b: HullBuilder) {
  const top = oar(1),
    low = oar(-1),
    wide = oars.length - 1,
    share = (y: number) => Math.max(1, oars.findIndex((r) => r[2] >= y)) / wide;
  both((side) => {
    const rings = oars.map((_, j) => [...lens.map(([t]) => spot(top.point(side, t, j / wide))), ...[...lens].reverse().map(([t]) => spot(low.point(side, t, j / wide)))]);
    const edge = (i: number) => i < 2 || i === 2 * lens.length - 2 || i === 2 * lens.length - 3;
    b.shell(rings, (_, i) => (edge(i) ? trim : petrol), { glow: (_, i) => (edge(i) ? 0.22 : 0) });
    // The shoulder of the oar, let into the flank, with bolts round the joint and
    // the ram that turns it.
    ball(b, 718, side * 78, -20, 34, hide, { squash: 0.62, n: 18 });
    hoop(b, 718, side * 84, -20, 33, 3, trim, { axis: 'y', steps: 24, n: 6, glow: 0.22, up: [1, 0, 0] });
    for (const v of [-1, 1]) {
      tube(b, [[664, side * 84, -20 + v * 15], [700, side * 100, -19 + v * 17]] as P3[], 4.4, joint, { n: 8 });
      tube(b, [[698, side * 99, -19 + v * 17], [742, side * 124, -17 + v * 11]] as P3[], 2.6, 0xc3ccd6, { n: 7 });
      ball(b, 743, side * 124, -17 + v * 10, 5, hide, { n: 8 });
    }
    // Two spars along the blade, above and below.
    for (const [on, t] of [[top, 0.2], [low, 0.2], [low, 0.55]] as [Surface, number][])
      tube(b, Array.from({ length: 9 }, (_, i) => on.point(side, t, 0.16 + i * 0.095, 0.2)), [2.6, 2.2, 1.6, 0.6], dark, { n: 6 });
    // The comb, but not in the wash of the drives.
    for (let i = 0; i < 46; i++) {
      const y = 92 + i * 4.75;
      if (engines.some((e) => Math.abs(e[1] - y) < e[3] + 5)) continue;
      const [e, , z] = low.point(1, 1, share(y)),
        reach = 30 - Math.abs(y - 200) * 0.06;
      b.patch([[spot([e - 12, side * y, z - 2.4]), spot([e - 12, side * y, z + 2.4])], [spot([e + reach * 0.6, side * (y + 3), z - 1.7]), spot([e + reach * 0.6, side * (y + 3), z + 1.7])], [spot([e + reach, side * (y + 6), z - 0.3]), spot([e + reach, side * (y + 6), z + 0.3])]], i % 2 ? joint : jade, i % 2 ? 0 : 1);
      b.patch([[spot([e - 12, side * (y + 1.4), z]), spot([e - 12, side * (y - 1.4), z])], [spot([e + reach * 0.6, side * (y + 4), z]), spot([e + reach * 0.6, side * (y + 2), z])], [spot([e + reach, side * (y + 6.2), z]), spot([e + reach, side * (y + 5.8), z])]], i % 2 ? joint : jade, i % 2 ? 0 : 1);
    }
    stud(b, top.point(side, 0.5, 0.985, 0.6), 2.2, side > 0 ? 0xff3a2c : 0x35ff6e, 1.8);
  });
  // Armour over the front of the blade, and a radiator let into the outer panel.
  plating(b, top, [0.11, 0.18], [0.14, 0.9], { rows: 13, pitch: 30, paint: plate, rim: dark, lift: 0.8, seed: 31, steps: [1, 1] });
  plating(b, top, [0.24, 0.46], [0.16, 0.74], { rows: 9, pitch: 26, paint: plate, rim: dark, lift: 0.8, seed: 33, bare: 0.12, steps: [1, 1] });
  plating(b, low, [0.24, 0.52], [0.14, 0.9], { rows: 9, pitch: 28, paint: tone(petrol, 1.1), rim: dark, lift: 0.8, seed: 35, bare: 0.12, steps: [1, 1] });
  grille(b, top, [0.25, 0.88], [0.75, 0.885], 17, { frame: joint, slat: hide, glow: 1.1, lift: 1.2, bend: 1 });

  // Each engine is a pod that grows out of the blade.
  for (const [s, y, z, r] of engines)
    both((side) => {
      turned(b, side * y, z, [[s - 158, 1], [s - 150, r * 0.4], [s - 128, r * 0.8], [s - 96, r * 1.04], [s - 56, r * 1.1], [s - 34, r * 1.02], [s - 30, r * 0.9]], petrol, { n: 18, cap: hide });
      band(b, side * y, z, [[s - 106, r * 0.96], [s - 105, r * 1.08], [s - 98, r * 1.12], [s - 97, r * 1.02]], trim, { glow: 0.22 });
      // The intake: a dark throat in a ring, with a lamp in the middle.
      band(b, side * y, z, [[s - 152, r * 0.24], [s - 156, r * 0.36], [s - 152, r * 0.46], [s - 146, r * 0.46]], joint, { n: 16 });
      ball(b, s - 151, side * y, z, r * 0.3, cavity, { n: 8 });
      stud(b, [s - 158.6, side * y, z], 1.6, jade, 1.5);
      // Armour in staves round the pod, and cooling slots between them.
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 + 0.3,
          p = (v: number, w: number, k: number): Vec3 => spot([s - v, side * (y + Math.cos(a + w) * r * k), z + Math.sin(a + w) * r * k]);
        b.patch([[p(93, -0.24, 1.09), p(93, 0, 1.12), p(93, 0.24, 1.09)], [p(58, -0.24, 1.15), p(58, 0, 1.18), p(58, 0.24, 1.15)]], i % 3 ? plate : dark);
        for (const [v, k] of [[93, 1.0], [58, 1.05]]) b.patch([[p(v, -0.24, k), p(v, 0, k), p(v, 0.24, k)], [p(v, -0.24, k + 0.1), p(v, 0, k + 0.13), p(v, 0.24, k + 0.1)]], dark);
        if (i % 2) tube(b, [[s - 88, side * (y + Math.cos(a + 0.314) * r * 1.08), z + Math.sin(a + 0.314) * r * 1.08], [s - 60, side * (y + Math.cos(a + 0.314) * r * 1.12), z + Math.sin(a + 0.314) * r * 1.12]], 1.3, jade, { n: 4, glow: 1 });
      }
      petals(b, [s - 18, y, z], r * 1.16, 30, 8, { paint: plate, trim, under: hide, skip: s > 940 ? [3, 4] : [0, 7] });
    });
  drives(b, engines, { trim, depth: 1.3, vanes: 5 });
  lining(b, engines, { depth: 1.3 });
}

export const model: ShipModel = {
  geometry,
  skin: { seams: 0.55, plates: [6.8, 3], gloss: 2, sheen: 0x4fe0ff, film: 0.6 },
  glow: jade,
  drives: halos(engines, 3),
  close: [
    { label: 'Railguns', pose: [118, 45, -4, 2.3, 1.2, 170] },
    { label: 'Paddle', pose: [-130, 70, -4, 3.95, 0.85, 230] },
  ],
  guns: { name: 'Edge railguns', bolt: 'rail', color: 0xa8fff0 },
};
