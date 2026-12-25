import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { HullBuilder, U, at, both, spot, type P2 } from '../parts';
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
  fitOut,
  flap,
  gill,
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

// Plausible Deniability, Out On Bail and Parole Violation: the battleships of
// the Ethics and Compliance Office. Nothing this size should be able to hide.
// A long low beetle with one edge all the way round and not one thing standing
// up from it. The longest of the six shutters on her back is 190 metres. 1,000
// is 740 metres, so a deck is 5 and a door for people 3.
const metres = 740,
  m = 1000 / metres;

const rake = [[0, 0.34], [140, 0.26], [300, 0.2], [560, 0], [760, -0.2], [960, -0.3]];
const hullKnots = [[0, 26, 3, -2.8, 0], [22, 62, 10, -9, 0], [80, 112, 20, -17, 0], [170, 146, 29, -25, 0], [262, 164, 35, -30, 0], [420, 178, 38, -35, 0], [580, 178, 38, -36, 0], [720, 164, 36, -34, 0], [850, 134, 31, -29, 0], [958, 106, 25, -24, 0]];
// The wing cases lie on the hull like a lid, with a line of shadow under them.
const caseKnots = [[262, 132, 50, 14, 17], [300, 142, 58, 14, 17], [420, 151, 66, 14, 17], [580, 150, 67, 14, 17], [720, 136, 61, 14, 17], [850, 106, 49, 14, 17], [910, 86, 40, 13, 16], [944, 74, 31, 13, 16]];

// Three wells to a side: one long railgun, a pair of them, and a maser.
const wells: Area[] = [
  [262, 520, 0.1, 0.31],
  [262, 520, 0.38, 0.6],
  [262, 486, 0.67, 0.87],
];

// Which shutters stand open: 1 is port, -1 starboard.
function build(raised: number[]) {
  const b = new HullBuilder(),
    bores: Vec3[] = [];
  const along = [0, 22, 50, 82, 125, 170, 215, 262, 320, 370, 425, 480, 530, 580, 650, 720, 785, 850, 905, 958];
  const deck = new Skin({ metres, knots: hullKnots, stations: along, folds: [[0, 0.95], [0.2, 1], [0.42, 0.88], [0.62, 0.66], [0.8, 0.38], [1, 0]], rake, cut: 1, seed: 17 });
  const belly = new Skin({ metres, knots: hullKnots, stations: along, folds: [[0, 1], [0.3, 1], [0.52, 0.86], [0.72, 0.54], [0.88, 0.24], [1, 0]], up: false, rake, cut: 0.8, seed: 23 });
  const shut = { metres, knots: caseKnots, stations: [262, 300, 345, 390, 435, 480, 520, 575, 630, 690, 750, 805, 855, 900, 944], rake, lip: 0.9 };
  const back = new Skin({ ...shut, folds: [[0, 0.93], [0.08, 1], [0.34, 0.93], [0.62, 0.7], [0.88, 0.32], [1, 0]], cut: 1, seed: 29 });
  const under = new Skin({ ...shut, folds: [[0, 1], [1, 0]], up: false });

  // ---- Every opening, before a plate is laid.
  const sides = [-1, 1];
  eye(belly, 500);
  // Three slits to a side, stacked along the brow like the eyes of a spider.
  const eyes = sides.map((side) =>
    ([[[18, 0.12], [20, 0.36], [26, 0.66], [38, 0.9]], [[40, 0.3], [46, 0.56], [56, 0.8], [66, 0.92]], [[66, 0.42], [73, 0.64], [84, 0.84], [94, 0.94]]] as P2[][]).map((path, i) => channel(deck, side, path, [2.4, 3.4 - i * 0.4, 3 - i * 0.4, 1.4])),
  );
  const open = sides.map((side) =>
    wells.map((area) => {
      deck.open(corners(back, side, area));
      return back.open(corners(back, side, area));
    }),
  );
  const pits = sides.map((side) => [ear(deck, side, 158, 0.8, 7), ear(deck, side, 812, 0.91, 5.4)]);
  const grates: [Skin, Area, number, number][] = [[back, [838, 908, 0.16, 0.5], 14, 6], [back, [838, 890, 0.58, 0.84], 10, 4], [belly, [838, 912, 0.12, 0.46], 14, 6], [belly, [838, 896, 0.54, 0.78], 11, 4], [deck, [214, 238, 0.12, 0.4], 5, 7]];
  const vents = sides.map((side) => grates.map(([on, area]) => on.open(corners(on, side, area))));
  const legs: [P2, P2, P2][] = [[[318, 0.4], [226, 0.8], [330, 0.93]], [[560, 0.42], [606, 0.8], [482, 0.93]], [[700, 0.44], [800, 0.82], [664, 0.94]]];
  const limbs = sides.map((side) => legs.map(([hip, knee, foot]) => [channel(belly, side, [hip, knee], [7.4, 6.2]), channel(belly, side, [knee, foot], [5.6, 3.8])]));
  for (const s of [deck, belly, back]) s.bare(b);
  for (const j of [0, -1]) endFace(b, deck, belly, j, shade.coal);
  sawEdge(b, deck, belly, 4, 950, { tooth: 4.4, reach: 1.5 });
  sawEdge(b, back, under, 268, 938, { tooth: 5, reach: 1.1, paint: violet.dusk, glow: 0, rim: violet.soot });
  // The wall of the shadow line, set back under the edge of the wing cases.
  for (const side of sides) {
    const rim = shut.stations.map((s): P2 => {
      const [a, y] = back.place(s, 0.972);
      return [a, side * y];
    });
    rim.slice(1).forEach((q, i) => {
      const p = rim[i],
        wall = ([s, y]: P2, z: number) => spot([s, y, z]);
      b.quad(wall(p, 18), wall(q, 18), wall(q, Math.min(17, deck.z(...q) - 1)), wall(p, Math.min(17, deck.z(...p) - 1)), shade.coal);
    });
    // The front of the lid, between the mouths of the guns.
    for (const [v0, v1] of [[0, 0.1], [0.31, 0.38], [0.6, 0.67], [0.87, 0.972]])
      for (let i = 0; i < 3; i++) {
        const [p, q] = [i / 3, (i + 1) / 3].map((t): P2 => {
          const [s, y] = back.place(262, v0 + (v1 - v0) * t);
          return [s, side * y];
        });
        b.quad(spot([...p, back.z(...p)]), spot([...q, back.z(...q)]), spot([q[0] + 2, q[1], deck.z(...q) - 1]), spot([p[0] + 2, p[1], deck.z(...p) - 1]), violet.soot);
      }
    const [s, y] = back.place(944, 1);
    b.quad(spot([944, 0, back.z(943.9, 0)]), spot([s, side * y, 16]), spot([s, side * y, deck.z(s, side * y) - 1]), spot([944, 0, deck.z(944, 0) - 1]), shade.coal);
  }

  // The line where the wing cases meet, over a covered cable run.
  for (let s = 276; s < 936; s += 11) stud(b, back, 1, s, 0, [4, 3.4, 0.4], violet.soot, { top: (s - 276) % 4 ? violet.dusk : violet.bruise });

  both((side) => {
    const k = side > 0 ? 1 : 0,
      up = raised.includes(side);
    seam(b, back, side, [[264, 0.024], [580, 0.022], [940, 0.04]], 3.4, violet.groove, { lift: 0.14 });
    seam(b, back, side, [[264, 0.055], [420, 0.05], [580, 0.05], [720, 0.056], [850, 0.07], [938, 0.09]], 0.7, violet.edge, { lift: 0.2, glow: 0.12 });

    // ---- The front, under a brow of dark glass.
    for (const cut of eyes[k]) slit(b, deck, cut, { glow: 0.5, pane: 2.4, deep: 1.7 });
    listener(b, deck, pits[k][0]);
    listener(b, deck, pits[k][1]);
    door(b, deck, side, [116, 194, 0.06, 0.4], violet.slate, { tooth: 8, bite: 3.4, lift: 0.4, split: 0.5, hinges: 7, rim: violet.edge });
    quilt(b, deck, side, [30, 58, 88, 112], [0.02, 0.26], { tooth: 5, lift: 0.5, seed: 3 });
    quilt(b, deck, side, [100, 128, 156, 186, 214], [0.46, 0.68], { tooth: 5, lift: 0.5, seed: 5 });
    quilt(b, deck, side, [188, 220, 256], [0.74, 0.88], { tooth: 5, lift: 0.5, seed: 6 });
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) cell(b, deck, side, 218 + i * 11 + (j % 2) * 5.5, 0.47 + j * 0.055, 2.1, (i + j) % 3 ? violet.slate : violet.bruise, { lift: 0.1 });
    for (const [s, v] of [[106, 0.5], [120, 0.78], [204, 0.44], [248, 0.72]]) lid(b, deck, side, s, v, 1.7, violet.bruise, { lift: 0.6 });
    for (let i = 0; i < 5; i++) wicket(b, deck, side, 122 + i * 9, 0.43, violet.bruise);

    // ---- The strip of hull outside the lid: small plates, doors and eyes.
    quilt(b, deck, side, Array.from({ length: 24 }, (_, i) => 110 + i * 29), [0.93, 0.98], { tooth: 4, bite: 1.6, lift: 0.5, seed: 8, rim: shade.coal });
    quilt(b, deck, side, [300, 344, 388, 432, 476, 520, 564, 608, 652, 696, 740, 782], [0.87, 0.925], { tooth: 4, bite: 1.6, lift: 0.4, seed: 9 });
    quilt(b, deck, side, [842, 874, 906, 942], [0.86, 0.97], { tooth: 4, bite: 1.6, lift: 0.4, seed: 10 });
    for (let i = 0; i < 8; i++) wicket(b, deck, side, 312 + i * 58, 0.897, violet.bruise, [3, 2.2]);
    for (const s of [336, 452, 568, 684]) lid(b, deck, side, s, 0.897, 1.6, violet.bruise, { lift: 0.6 });

    // ---- The main guns. With a shutter down only the bore shows, under the
    // front edge of the back.
    for (const [i, area] of wells.entries()) {
      pit(b, back, open[k][i], [15, 14, 11][i], shade.coal, violet.groove, { open: [0], rise: 0.4 });
      if (i === 0) bores.push(coilgun(b, side * 29, 42.5, { muzzle: 267, breech: 504, r: 5.2, coils: 24, awake: up, m }));
      else if (i === 1) for (const y of [63, 78.5]) bores.push(coilgun(b, side * y, y > 70 ? 36 : 38.5, { muzzle: 262 + 0.2 * y, breech: 500, r: 3.6, coils: 28, awake: up, m }));
      else bores.push(maserTube(b, side * 106, 27.5, { muzzle: 284, breech: 464, r: 6, awake: up, m }));
      if (up) fitOut(b, back, side, area, { deep: 8, reach: [11, 11, 9][i] });
      flap(b, back, side, area, up ? 1.12 - i * 0.1 : 0, i % 2 ? violet.dusk : violet.slate, { tooth: 6, thick: 1.1, lift: 0.8 });
    }

    // ---- The back behind them: missiles in lozenges, boats, plates, gratings.
    for (const [s0, v0, n, rows] of [[546, 0.42, 13, 4], [546, 0.7, 13, 3], [716, 0.42, 9, 4]])
      for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) cell(b, back, side, s0 + i * 10.4 + (j % 2) * 5.2, v0 + j * 0.058, 2.2, (i * 2 + j) % 5 ? violet.slate : violet.bruise, { lift: 0.1 });
    for (const [s0, v0, v1, s1] of [[540, 0.385, 0.632, 692], [540, 0.665, 0.852, 692], [710, 0.385, 0.632, 822]]) {
      seam(b, back, side, [[s0, v0], [s1, v0]], 0.7, violet.bruise, { lift: 0.3 });
      seam(b, back, side, [[s0, v1], [s1, v1]], 0.7, violet.bruise, { lift: 0.3 });
    }
    door(b, back, side, [548, 632, 0.09, 0.33], violet.slate, { tooth: 7, bite: 3, lift: 0.4, split: 0.5, hinges: 7, rim: violet.edge });
    door(b, back, side, [650, 734, 0.09, 0.33], violet.dusk, { tooth: 7, bite: 3, lift: 0.4, split: 0.5, hinges: 7, rim: violet.edge });
    quilt(b, back, side, [746, 778, 810, 832], [0.1, 0.23, 0.36], { tooth: 5, lift: 0.5, seed: 18 });
    quilt(b, back, side, [706, 744, 782, 830], [0.68, 0.86], { tooth: 5, lift: 0.5, seed: 19 });
    quilt(b, back, side, [912, 938], [0.12, 0.4, 0.68], { tooth: 5, lift: 0.4, seed: 20 });
    quilt(b, back, side, Array.from({ length: 15 }, (_, i) => 500 + i * 30), [0.89, 0.975], { tooth: 4, bite: 1.6, lift: 0.5, seed: 21, rim: shade.coal });
    quilt(b, back, side, Array.from({ length: 8 }, (_, i) => 276 + i * 32), [0.895, 0.975], { tooth: 4, bite: 1.6, lift: 0.5, seed: 22, rim: shade.coal });
    for (const v of [0.345, 0.635]) quilt(b, back, side, Array.from({ length: 9 }, (_, i) => 268 + i * 31), [v - 0.022, v + 0.022], { tooth: 4, bite: 1.4, lift: 0.3, seed: 24 });
    for (const [s, v] of [[534, 0.2], [642, 0.2], [742, 0.2], [700, 0.5], [700, 0.76], [830, 0.42]]) lid(b, back, side, s, v, 1.7, violet.bruise, { lift: 0.6 });
    for (let i = 0; i < 6; i++) wicket(b, back, side, 560 + i * 24, 0.36, violet.bruise);
    grates.forEach(([on, area, n, teeth], i) => vent(b, on, side, area, vents[k][i], n, { teeth, deep: 3 }));

    // ---- The belly: shut jaws, six legs folded in their grooves, and doors.
    limbs[k].forEach((pair, i) => {
      for (const [j, run] of pair.entries()) {
        trough(b, belly, run, 3.6, shade.coal, violet.groove, violet.soot);
        bone(b, belly, run.line[0], run.line[1], j ? 1.8 : 2.5, i % 2 ? violet.slate : violet.bruise, { ridge: 0.2, sink: 2.8 });
      }
      const [s, q] = pair[1].line[0];
      knob(b, [s, q, belly.z(s, q) + 1.6 * m], 2.8 * m, violet.metal, 0, 8);
    });
    plate(b, belly, side, [8, 84, 0.03, 0.5], violet.slate, { tooth: 6, bite: 2.6, lift: 0.8, rim: violet.edge });
    plate(b, belly, side, [90, 152, 0.03, 0.36], violet.dusk, { tooth: 7, bite: 3, lift: 0.8, rim: violet.edge });
    quilt(b, belly, side, [96, 130, 166, 202], [0.42, 0.62, 0.82], { tooth: 5, lift: 0.4, seed: 33 });
    quilt(b, belly, side, [160, 196, 232, 268, 302], [0.02, 0.18, 0.36], { tooth: 5, lift: 0.4, seed: 34 });
    door(b, belly, side, [330, 440, 0.02, 0.26], violet.slate, { tooth: 7, bite: 3, lift: 0.4, split: 0.5, hinges: 9, rim: violet.edge });
    door(b, belly, side, [560, 670, 0.02, 0.26], violet.dusk, { tooth: 7, bite: 3, lift: 0.4, split: 0.5, hinges: 9, rim: violet.edge });
    quilt(b, belly, side, [688, 724, 760, 796, 830], [0.02, 0.18, 0.36], { tooth: 5, lift: 0.4, seed: 36 });
    quilt(b, belly, side, [346, 380, 414, 448, 482, 516, 550], [0.46, 0.6, 0.74], { tooth: 5, lift: 0.4, seed: 37 });
    quilt(b, belly, side, [612, 646, 680], [0.3, 0.44, 0.6], { tooth: 5, lift: 0.4, seed: 38 });
    quilt(b, belly, side, [916, 950], [0.03, 0.3, 0.6, 0.86], { tooth: 5, lift: 0.4, seed: 42 });
    quilt(b, belly, side, Array.from({ length: 29 }, (_, i) => 112 + i * 29), [0.955, 0.988], { tooth: 3, bite: 1.2, lift: 0.5, seed: 43 });
    for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) cell(b, belly, side, 392 + i * 11 + j * 5.5, 0.3 + j * 0.06, 2.2, (i + j) % 3 ? violet.slate : violet.bruise, { lift: 0.1 });
    for (let i = 0; i < 9; i++) wicket(b, belly, side, 334 + i * 42, i % 2 ? 0.285 : 0.4, i % 2 ? violet.dusk : violet.slate, [4, 3]);
    for (const [s, v] of [[150, 0.88], [214, 0.5], [448, 0.4], [548, 0.34], [690, 0.68], [826, 0.6], [826, 0.86]]) lid(b, belly, side, s, v, 1.7, violet.bruise, { lift: 0.6 });
  });

  dock(b, belly, 500, { metal: 0x3d3b4e });
  // Four drives breathe through one slot. Three bars part them.
  gill(b, { m, s0: 948, half: 112, root: 104, z: 0, high: 34, vanes: 7, bars: [-52, 0, 52], glow: jade, core: 0xd8ffe6, teeth: 17, sweep: 0.26 });
  return done(b, bores);
}

export const model: ShipModel = {
  geometry: () => build([1]),
  skin: { seams: 0.35, plates: [12, 5], gloss: 0.42, sheen: 0x8a6cff, film: 0.3 },
  glow: 0x1fae5c,
  drives: [[27 * U, 0, 12, -199], [79 * U, 0, 12, -199]],
  close: [
    { label: 'Main guns', pose: [at(370), 30, 16, 2.3, 0.95, 150] },
    { label: 'Drive slot', pose: [at(950), 0, 0, -1.16, 1.6, 150] },
  ],
  guns: { name: 'Railguns and masers', bolt: 'rail', color: 0xa884ff },
  still: 'Port side open',
  states: [
    { id: 'shut', label: 'All shut', geometry: () => build([]) },
    { id: 'raised', label: 'All guns out', geometry: () => build([-1, 1]) },
  ],
};
