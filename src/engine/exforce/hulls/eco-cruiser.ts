import type { Vec3 } from '../../../lib/astro/kepler';
import type { Bay } from '../docking';
import type { ShipModel } from '../model';
import { HullBuilder, U, at, both, hoop, spot, tube, type P2 } from '../parts';
import { jade } from '../kit-jeraptha';
import { knob } from '../kit-eco';
import {
  Skin,
  bone,
  cell,
  channel,
  coilgun,
  corners,
  dock,
  done,
  door,
  ear,
  endFace,
  eye,
  flap,
  gill,
  lerp,
  lid,
  listener,
  maserTube,
  pit,
  plate,
  quilt,
  sawEdge,
  seam,
  shade,
  slit,
  stud,
  trough,
  vent,
  violet,
  wicket,
  type Area,
} from '../kit-violet';

// A stealth cruiser of the Ethics and Compliance Office. One model stands for
// Time Off For Bad Behavior, You Can't Make This Shit Up and the rest. She is a
// shield bug: a flat plate with six sides and soft corners. Four pits round the
// edge listen where other ships carry feelers. 1,000 is 460 metres, so a deck
// is 8 and a door for people 5.
const metres = 460,
  m = 1000 / metres;

const rake = [[0, 0.3], [160, 0.24], [330, 0.2], [560, 0], [760, -0.2], [960, -0.3]];
const plateKnots = [[0, 62, 4.5, -4, 0], [30, 122, 16, -12, 0], [110, 180, 30, -21, 0], [200, 238, 40, -27, 0], [270, 262, 45, -30, 0], [350, 268, 47, -32, 0]];
const caseKnots = [[300, 262, 58, -32, 0], [345, 284, 66, -35, 0], [420, 288, 71, -39, 0], [520, 272, 73, -41, 0], [660, 230, 68, -39, 0], [800, 180, 56, -34, 0], [900, 144, 43, -28, 0], [958, 118, 33, -24, 0]];

// Gun wells behind the front edge of the back: a railgun and a maser to a side.
const wells: { area: Area; y: number; z: number }[] = [
  { area: [304, 524, 0.42, 0.56], y: 136, z: 43 },
  { area: [304, 474, 0.65, 0.78], y: 200, z: 25 },
];
// The bay on the belly. Its ends are pointed, like every edge that looks ahead.
const hold = { s0: 512, s1: 802, point: 20, half: 42, roof: 14 };
const mouth: P2[] = [[hold.s0, 0], [hold.s0 + hold.point, hold.half], [hold.s1 - hold.point, hold.half], [hold.s1, 0], [hold.s1 - hold.point, -hold.half], [hold.s0 + hold.point, -hold.half]];
const pads = [590, 722];

function build(open: boolean) {
  const b = new HullBuilder(),
    bores: Vec3[] = [];
  const skin = (knots: number[][], stations: number[], folds: P2[], up: boolean, seed: number, cut = 1) => new Skin({ metres, knots, stations, folds, up, rake, seed, cut });
  const [front, breast] = [
    skin(plateKnots, [0, 34, 74, 118, 164, 212, 262, 306, 350], [[0, 0.97], [0.14, 1], [0.36, 0.9], [0.6, 0.66], [0.8, 0.36], [1, 0]], true, 12),
    skin(plateKnots, [0, 34, 74, 118, 164, 212, 262, 306, 350], [[0, 1], [0.34, 0.97], [0.6, 0.72], [0.82, 0.36], [1, 0]], false, 15),
  ];
  const along = [300, 345, 385, 430, 474, 524, 575, 630, 690, 750, 810, 865, 915, 958];
  const [back, belly] = [
    skin(caseKnots, along, [[0, 0.94], [0.08, 1], [0.24, 0.98], [0.42, 0.88], [0.6, 0.67], [0.78, 0.38], [1, 0]], true, 41),
    skin(caseKnots, along, [[0, 1], [0.3, 1], [0.52, 0.86], [0.72, 0.54], [0.88, 0.24], [1, 0]], false, 44, 0.8),
  ];

  // ---- Every opening, before a plate is laid.
  eye(belly, 430);
  if (open) belly.open(mouth);
  const sides = [-1, 1];
  const eyes = sides.map((side) => channel(front, side, [[26, 0.14], [30, 0.4], [40, 0.7], [58, 0.93]], [2.6, 3.1, 2.8, 1.3]));
  const gunWells = sides.map((side) => wells.map(({ area }) => back.open(corners(back, side, area))));
  const pits = sides.map((side) => [ear(front, side, 176, 0.76, 7.6), ear(back, side, 640, 0.8, 7)]);
  const grates: [Skin, Area, number, number][] = [[back, [838, 902, 0.16, 0.44], 11, 5], [back, [838, 890, 0.5, 0.74], 9, 4], [belly, [836, 900, 0.14, 0.5], 11, 5], [back, [536, 566, 0.5, 0.7], 5, 5]];
  const vents = sides.map((side) => grates.map(([on, area]) => on.open(corners(on, side, area))));
  // Three legs to a side, folded flat, each bone in a channel of its own.
  const legs: [Skin, P2, P2, P2][] = [[breast, [280, 0.44], [208, 0.78], [292, 0.92]], [belly, [500, 0.4], [548, 0.78], [446, 0.92]], [belly, [660, 0.44], [752, 0.8], [634, 0.93]]];
  const limbs = sides.map((side) => legs.map(([on, hip, knee, foot]) => [channel(on, side, [hip, knee], [7, 6]), channel(on, side, [knee, foot], [5.4, 3.6])]));
  for (const s of [front, breast, back, belly]) s.bare(b);
  for (const [top, low] of [[front, breast], [back, belly]]) {
    endFace(b, top, low, 0, shade.coal);
    endFace(b, top, low, -1, shade.coal);
  }
  sawEdge(b, front, breast, 6, 330, { tooth: 4, reach: 1.5 });
  sawEdge(b, back, belly, 304, 950, { tooth: 4, reach: 1.5 });

  // ---- The badge of every shield bug, a great triangle on the back. It is
  // two plates thick, and its edge is the only line of light she allows.
  const badge = (grow: number): P2[] => [[318, -104 - grow], [318, 104 + grow], [364, 112 + grow], [742 + grow * 2.2, 5], [742 + grow * 2.2, -5], [364, -112 - grow]].map(([s, y]): P2 => [s + 0.2 * Math.abs(y) * (s < 400 ? 1 : 0), y]);
  for (const [grow, lift, paint, rim, glow] of [[0, 2, violet.dusk, violet.edge, 0.14], [-11, 3.2, violet.slate, shade.coal, 0]] as const) {
    const poly = badge(grow).map(([s, y]): P2 => [s - (s < 400 ? grow : 0), y]);
    // The front of it is a V, so lay the two halves on their own.
    for (const side of sides) {
      const part = ([[poly[1][0] - 0.2 * poly[1][1], 0], poly[1], poly[2], poly[3], [poly[3][0], 0]] as P2[]).map(([s, y]): P2 => [s, side * y]);
      back.drape(b, part, lift * m, paint, { whole: true });
      back.fence(b, part.slice(0, 4), lift * m, grow ? 1.9 * m : 0, rim, { whole: true, glow });
    }
  }
  // The wing cases meet behind it, over a covered cable run.
  for (let s = 772; s < 940; s += 13) stud(b, back, 1, s, 0, [4.4, 3.6, 0.5], violet.soot, { top: (s - 772) % 4 ? violet.dusk : violet.bruise });

  both((side) => {
    const k = side > 0 ? 1 : 0;
    seam(b, back, side, [[762, 0.03], [850, 0.034], [952, 0.05]], 3.4, violet.groove, { lift: 0.14 });
    seam(b, back, side, [[754, 0.07], [850, 0.08], [952, 0.1]], 0.6, violet.edge, { lift: 0.2, glow: 0.12 });

    // ---- The front of the plate, under a brow of dark glass.
    slit(b, front, eyes[k], { glow: 0.5, pane: 2.2, deep: 1.5 });
    quilt(b, front, side, [66, 104, 144], [0.02, 0.24, 0.48, 0.66], { tooth: 5, lift: 0.4, seed: 3 });
    quilt(b, front, side, [246, 292, 336], [0.02, 0.2, 0.38], { tooth: 5, lift: 0.4, seed: 6 });
    quilt(b, front, side, [214, 254, 294, 334], [0.42, 0.62, 0.8], { tooth: 5, lift: 0.4, seed: 7 });
    quilt(b, front, side, Array.from({ length: 13 }, (_, i) => 44 + i * 23), [0.87, 0.97], { tooth: 4, bite: 1.6, lift: 0.5, seed: 8, rim: shade.coal });
    door(b, front, side, [150, 236, 0.06, 0.36], violet.slate, { tooth: 7, bite: 3, lift: 0.4, split: 0.5, hinges: 6, rim: violet.edge });
    for (const [s, v] of [[156, 0.44], [172, 0.44], [188, 0.44], [156, 0.53], [172, 0.53], [188, 0.53]]) cell(b, front, side, s, v, 2.1, (s + v * 100) % 3 < 1 ? violet.bruise : violet.slate, { lift: 0.1 });
    for (const [s, v] of [[60, 0.75], [120, 0.78], [236, 0.83], [300, 0.83]]) lid(b, front, side, s, v, 1.5, violet.bruise, { lift: 0.1 });
    for (const s of [208, 216, 224]) wicket(b, front, side, s, 0.42, violet.bruise);
    listener(b, front, pits[k][0]);
    listener(b, back, pits[k][1]);

    // ---- The guns. The shutters of the railguns are up, those of the masers
    // stand open by a crack.
    for (const [i, { area, y, z }] of wells.entries()) {
      pit(b, back, gunWells[k][i], i ? 8.5 : 11, shade.coal, violet.groove, { open: [0], rise: 0.5 });
      bores.push(i ? maserTube(b, side * y, z, { muzzle: 326, breech: 452, r: 6, m }) : coilgun(b, side * y, z, { muzzle: 312, breech: 500, r: 5, coils: 17, awake: true, m }));
      if (!i) {
        // Lamps and frames in the wall of the open well.
        for (const s of [350, 384, 418, 452, 486]) {
          const [a, q] = back.place(s, area[2] + 0.004);
          b.box(at(a), side * (q + 1) * U, (back.z(a, side * q) - 5 * m) * U, 1.4 * m * U, 0.8 * m * U, 9 * m * U, violet.bruise);
          b.box(at(a + 7), side * (q + 1) * U, (back.z(a, side * q) - 2.4 * m) * U, 3 * m * U, 0.4 * m * U, 0.5 * m * U, violet.glass, 0.9);
        }
        for (const s of [350, 420, 490]) {
          const [a, q] = back.place(s, lerp(area[2], area[3], 0.12)),
            top = back.z(a, side * q);
          tube(b, [[a, side * q, top - 7 * m], [a, side * (q + 3 * m), top + 5 * m]], [1.1 * m, 0.7 * m], violet.metal, { n: 5 });
        }
      }
      flap(b, back, side, area, i ? 0.16 : 1.05, i ? violet.dusk : violet.slate, { tooth: 6, thick: 1, lift: 0.7 });
    }

    // ---- The back: missiles in lozenges, boats, plates and gratings.
    door(b, back, side, [372, 470, 0.05, 0.3], violet.slate, { tooth: 7, bite: 3, lift: 3.3, split: 0.5, rim: violet.edge, whole: true });
    door(b, back, side, [492, 560, 0.04, 0.16], violet.dusk, { tooth: 6, bite: 2.6, lift: 3.3, whole: true });
    for (let i = 0; i < 9; i++)
      for (let j = 0; j < 3; j++) cell(b, back, side, 574 + i * 13 + (j % 2) * 6.5, 0.4 + j * 0.062, 2.1, (i * 2 + j) % 5 ? violet.slate : violet.bruise, { lift: 0.1 });
    quilt(b, back, side, [592, 640, 690, 742], [0.27, 0.36], { tooth: 5, lift: 0.5, seed: 18 });
    quilt(b, back, side, [700, 748, 796, 836], [0.1, 0.3, 0.5, 0.7], { tooth: 5, lift: 0.5, seed: 19, bare: 0.08 });
    quilt(b, back, side, [534, 580, 612], [0.62, 0.72, 0.82], { tooth: 4, lift: 0.5, seed: 22 });
    quilt(b, back, side, [668, 700, 734, 768, 806, 838], [0.73, 0.86], { tooth: 5, lift: 0.5, seed: 23 });
    quilt(b, back, side, [906, 948], [0.12, 0.4, 0.72], { tooth: 5, lift: 0.5, seed: 25 });
    quilt(b, back, side, Array.from({ length: 23 }, (_, i) => 316 + i * 28), [0.89, 0.975], { tooth: 4, bite: 1.6, lift: 0.6, seed: 28, rim: shade.coal });
    quilt(b, back, side, [318, 356, 394, 432, 470, 508], [0.58, 0.635], { tooth: 5, lift: 0.4, seed: 30 });
    quilt(b, back, side, [330, 372, 414, 456, 498, 530], [0.8, 0.88], { tooth: 5, lift: 0.4, seed: 31 });
    for (const s of [548, 700, 760, 820]) lid(b, back, side, s, 0.86, 1.6, violet.bruise, { lift: 0.6 });
    for (const s of [612, 760, 920]) lid(b, back, side, s, 0.58, 1.6, violet.bruise, { lift: 0.6 });
    for (let i = 0; i < 6; i++) wicket(b, back, side, 744 + i * 9, 0.915, violet.bruise);
    for (let i = 0; i < 4; i++) wicket(b, back, side, 578 + i * 9, 0.34, violet.bruise);
    seam(b, back, side, [[536, 0.375], [690, 0.375], [836, 0.37]], 0.7, violet.groove, { lift: 0.2 });
    grates.forEach(([on, area, n, teeth], i) => vent(b, on, side, area, vents[k][i], n, { teeth, deep: 3 }));

    // ---- Underneath: six legs folded away between toothed plates.
    limbs[k].forEach((pair, i) => {
      const on = legs[i][0];
      for (const [j, run] of pair.entries()) {
        trough(b, on, run, 3.4, shade.coal, violet.groove, violet.soot);
        bone(b, on, run.line[0], run.line[1], j ? 1.7 : 2.3, i % 2 ? violet.slate : violet.bruise, { ridge: 0.2, sink: 2.6 });
      }
      const [s, q] = pair[1].line[0];
      knob(b, [s, q, on.z(s, q) + 1.4 * m], 2.6 * m, violet.metal, 0, 8);
    });
    plate(b, breast, side, [8, 96, 0.03, 0.5], violet.slate, { tooth: 6, bite: 2.6, lift: 0.7, rim: violet.edge });
    quilt(b, breast, side, [104, 148, 192, 240, 290, 338], [0.03, 0.2, 0.4], { tooth: 5, lift: 0.4, seed: 33 });
    quilt(b, breast, side, [40, 78, 116, 154, 190], [0.56, 0.74, 0.9], { tooth: 5, lift: 0.4, seed: 35 });
    quilt(b, belly, side, [312, 352, 392], [0.03, 0.2, 0.38], { tooth: 5, lift: 0.4, seed: 37 });
    quilt(b, belly, side, [312, 356, 400, 440], [0.42, 0.6, 0.78], { tooth: 5, lift: 0.4, seed: 38 });
    quilt(b, belly, side, [560, 600, 640], [0.2, 0.36], { tooth: 5, lift: 0.4, seed: 39 });
    quilt(b, belly, side, [760, 800, 834], [0.28, 0.5, 0.74], { tooth: 5, lift: 0.4, seed: 41 });
    quilt(b, belly, side, [904, 946], [0.03, 0.3, 0.6, 0.86], { tooth: 5, lift: 0.4, seed: 42 });
    quilt(b, belly, side, Array.from({ length: 23 }, (_, i) => 316 + i * 28), [0.945, 0.985], { tooth: 3, bite: 1.2, lift: 0.5, seed: 43 });
    for (let i = 0; i < 7; i++) wicket(b, belly, side, 556 + i * 27, 0.25 + i * 0.012, i % 2 ? violet.dusk : violet.slate, [4.4, 3.4]);
    for (const [on, s, v] of [[breast, 130, 0.46], [breast, 250, 0.3], [belly, 420, 0.3], [belly, 480, 0.62], [belly, 790, 0.62], [belly, 822, 0.86]] as [Skin, number, number][]) lid(b, on, side, s, v, 1.6, violet.bruise, { lift: 0.4 });

    if (open) leaf(b, belly, side);
    else {
      // The long doors, shut. Their edges meet in a row of teeth.
      const half = mouth.slice(0, 4).map(([s, y]): P2 => [s, side * y]);
      belly.drape(b, half, 0.7 * m, violet.slate);
      belly.fence(b, half, 0.7 * m, 0, violet.edge, { glow: 0.08 });
      for (let i = 1; i < 9; i++) {
        const s = lerp(hold.s0 + 10, hold.s1 - 10, i / 9);
        belly.drape(b, ([[s - 0.4, 3], [s + 0.4, 3], [s + 0.4, 38], [s - 0.4, 38]] as P2[]).map(([a, y]): P2 => [a, side * y]), 0.85 * m, violet.groove);
      }
      const jag = Array.from({ length: 59 }, (_, i): P2 => [lerp(hold.s0 + 3, hold.s1 - 3, i / 58), (i % 2 ? 1 : -1) * 0.008]);
      if (side > 0) seam(b, belly, 1, jag, 0.7, violet.groove, { lift: 0.95 });
    }
  });

  if (open) bay(b, belly);
  dock(b, belly, 430, { metal: 0x3d3b4e });
  // Two drives share one slot, behind slats.
  gill(b, { m, s0: 946, half: 122, root: 116, z: 2, high: 38, vanes: 6, bars: [0], glow: jade, core: 0xd8ffe6, teeth: 13, sweep: 0.26 });
  return done(b, bores);
}

const brick = (b: HullBuilder, s0: number, s1: number, y0: number, y1: number, z0: number, z1: number, paint: number, glow = 0) =>
  b.box((at(s0) + at(s1)) / 2, ((y0 + y1) / 2) * U, ((z0 + z1) / 2) * U, Math.abs(s1 - s0) * U, Math.abs(y1 - y0) * U, Math.abs(z1 - z0) * U, paint, glow);

// A door of the bay, hanging open from its long side and lined with ribs.
function leaf(b: HullBuilder, belly: Skin, side: number) {
  const { s0, s1, point, half } = hold,
    top = belly.z(600, side * half) + 1,
    y = side * (half + 1.4 * m);
  const face = (d: number): Vec3[] => ([[s0 + point, top], [s1 - point, top], [s1 - 1, top - half], [s0 + 1, top - half]] as P2[]).map(([s, z]) => spot([s, y + side * d, z]));
  const [inn, out] = [face(-0.5 * m), face(0.5 * m)];
  b.quad(inn[0], inn[1], inn[2], inn[3], violet.dusk);
  b.quad(out[0], out[1], out[2], out[3], violet.soot);
  for (let i = 0; i < 4; i++) b.quad(inn[i], inn[(i + 1) % 4], out[(i + 1) % 4], out[i], violet.edge, 0.05);
  // The teeth along the free edge.
  const n = 28;
  for (let i = 0; i < n; i++) {
    const s = (k: number) => lerp(s0 + 2, s1 - 2, k / n);
    b.quad(spot([s(i), y, top - half]), spot([s(i + 0.5), y, top - half - 1.7 * m]), spot([s(i + 1), y, top - half]), spot([s(i), y, top - half]), violet.bruise);
  }
  for (let i = 0; i <= 11; i++) {
    const s = lerp(s0 + point + 4, s1 - point - 4, i / 11);
    brick(b, s - 0.7, s + 0.7, y - side * 0.5 * m, y - side * 1.3 * m, top - half + 2, top, violet.metal);
    if (i < 11 && i % 2 === 0) brick(b, s + 6, s + 16, y - side * 0.5 * m, y - side * 0.8 * m, top - 6, top - 5, 0xb9a4ff, 1.2);
  }
  for (const s of [560, 620, 694, 756]) tube(b, [[s, side * (half - 0.6), top + 14], [s + 5, y - side * 1.2 * m, top - 15]], [1.3, 0.9], violet.metal, { n: 5 });
}

// The bay behind the long doors. Two boats cling to the roof by their feet, as
// beetles do, and between them hangs what nobody is to mention.
function bay(b: HullBuilder, belly: Skin) {
  const { s0, s1, point, half, roof } = hold;
  const ceiling = mouth.map(([s, y]) => spot([s, y, roof]));
  b.quad(ceiling[0], ceiling[1], ceiling[2], ceiling[3], 0x35304a);
  b.quad(ceiling[0], ceiling[3], ceiling[4], ceiling[5], 0x35304a);
  mouth.forEach((p, i) => {
    const q = mouth[(i + 1) % 6],
      n = Math.abs(q[0] - p[0]) > 60 ? 8 : 2;
    for (let k = 0; k < n; k++) {
      const [c, d] = [k / n, (k + 1) / n].map((t): P2 => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)]);
      b.quad(spot([c[0], c[1], roof]), spot([d[0], d[1], roof]), spot([d[0], d[1], belly.z(...d)]), spot([c[0], c[1], belly.z(...c)]), k % 2 ? violet.slate : violet.dusk);
    }
  });
  // Beams across the roof, clear of the pads, and lamps along the walls.
  for (let i = 0; i <= 12; i++) {
    const s = lerp(s0 + point, s1 - point, i / 12);
    if (pads.every((p) => Math.abs(s - p) > 8)) brick(b, s - 1, s + 1, -half, half, roof - 1.3, roof, violet.bruise);
    for (const side of [-1, 1]) {
      brick(b, s - 1.1, s + 1.1, side * half, side * (half - 2.2), -30, roof, violet.bruise);
      if (i < 12) brick(b, s + 7, s + 15, side * half, side * (half - 0.8), roof - 6, roof - 4.6, 0xc9b6ff, 1.5);
      if (i < 12) brick(b, s + 5, s + 17, side * half, side * (half - 0.5), roof - 26, roof - 17, i % 3 ? violet.soot : violet.slate);
    }
  }
  for (const side of [-1, 1]) {
    // Two galleries with a rail, and pipes under the upper one.
    for (const z of [roof - 14, roof - 31]) {
      brick(b, s0 + point + 2, s1 - point - 2, side * half, side * (half - 4.4), z - 0.6, z, violet.metal);
      brick(b, s0 + point + 2, s1 - point - 2, side * (half - 4.2), side * (half - 4.6), z + 2, z + 2.4, violet.edge, 0.2);
    }
    for (const [d, r, hue] of [[1.4, 0.8, 0x6d6a58], [3, 0.5, violet.metal]]) tube(b, [[s0 + point, side * (half - d), roof - 2.4], [s1 - point, side * (half - d), roof - 2.4]], r, hue, { n: 5 });
  }
  // The pads: four claws round a lit lozenge, and the lane marked beside it.
  for (const s of pads) {
    const ring = (r: number, z: number): Vec3[] => [[-1, 0], [0, 1], [1, 0], [0, -1]].map(([e, f]) => spot([s + e * r * 1.4, f * r, z]));
    const [far, near] = [ring(16, roof - 0.5), ring(14.4, roof - 0.5)];
    for (let i = 0; i < 4; i++) b.quad(far[i], far[(i + 1) % 4], near[(i + 1) % 4], near[i], 0xb9a4ff, 1.3);
    for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      brick(b, s + e * 13 - 2, s + e * 13 + 2, f * 9 - 2, f * 9 + 2, roof - 1.4, roof, violet.metal);
      brick(b, s + e * 30 - 3, s + e * 30 + 3, f * 24 - 0.5, f * 24 + 0.5, roof - 0.6, roof, jade, 1.1);
    }
  }
  // The boxes, strapped to the roof in a row. One of them hums.
  for (const [s, y, l, w, h, hue] of [[650, -22, 11, 12, 11, 0x5c4a2c], [650, -7, 9, 9, 8, 0x3f4e58], [651, 8, 12, 13, 13, 0x4a4636], [650, 23, 9, 10, 9, 0x5c4a2c], [664, -19, 8, 14, 7, 0x3f4e58], [663, 17, 7, 9, 10, 0x4a3a52]]) {
    brick(b, s - l / 2, s + l / 2, y - w / 2, y + w / 2, roof - h, roof, hue);
    for (const e of [-0.28, 0.28]) brick(b, s + e * l - 0.6, s + e * l + 0.6, y - w / 2 - 0.3, y + w / 2 + 0.3, roof - h - 0.3, roof, violet.groove);
  }
  hoop(b, 662, 0, roof - 6, 4.6, 0.8, violet.glass, { steps: 12, n: 4, glow: 1 });
  brick(b, 658, 666, -2.6, 2.6, roof - 4, roof, shade.coal);
}

const berths: Bay[] = pads.map((s, i) => ({
  id: `boat-${i + 1}`,
  name: i ? 'After boat' : 'Forward boat',
  kind: 'pad',
  // She hangs from the roof, so the way out is down.
  at: [at(s), 0, (hold.roof - 0.6) * U],
  out: [0, 0, -1],
  ahead: [1, 0, 0],
  room: { fore: 24, aft: 24, half: 16, clear: 0, height: 40 },
  lane: [[at(s), 0, -110], [at(s), 0, -34]],
}));

export const model: ShipModel = {
  geometry: () => build(false),
  skin: { seams: 0.35, plates: [9, 4.5], gloss: 0.45, sheen: 0x8a6cff, film: 0.3 },
  glow: 0x1fae5c,
  drives: [[24 * U, 2 * U, 17, -199]],
  close: [
    { label: 'Open shutters', pose: [at(370), 58, 14, 2.2, 1.0, 150] },
    { label: 'Sensor pits', pose: [at(170), -40, 6, 0.75, 0.95, 160] },
  ],
  guns: { name: 'Railguns and masers', bolt: 'rail', color: 0xa884ff, volleys: 3 },
  states: [
    {
      id: 'bay',
      label: 'Bay open',
      geometry: () => build(true),
      bays: berths,
      docked: { 'boat-1': 'scarab', 'boat-2': 'scarab' },
      shot: { label: 'Secret cargo', pose: [at(655), 0, -8, 0.75, 2.55, 150] },
    },
  ],
};
