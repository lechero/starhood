import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { HullBuilder, U, at, both, curve, tube, type P2, type P3 } from '../parts';
import { jade } from '../kit-jeraptha';
import { knob } from '../kit-eco';
import {
  Skin,
  bone,
  channel,
  corners,
  dock,
  done,
  door,
  endFace,
  eye,
  flap,
  gill,
  lerp,
  lid,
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

// A frigate of the Ethics and Compliance Office, the Jeraptha secret service:
// We Were Never Here and her sisters. The same beetle as the frigate of the
// Home Fleet, pressed flat, with the feelers folded into grooves, the drives
// behind slats and a shutter over every opening. 1,000 is 190 metres, so a
// deck is 18 and a hatch 12.
const metres = 190,
  m = 1000 / metres;

const rake = [[0, 0.5], [120, 0.3], [330, 0.26], [560, 0], [760, -0.2], [960, -0.36]];
const headKnots = [[0, 8, 3, -3, 0], [22, 58, 10, -8, 0], [70, 92, 18, -13, 0], [130, 100, 21, -15, 0], [190, 84, 18, -14, 0]];
const shieldKnots = [[104, 128, 19, -14, 0], [140, 158, 27, -19, 0], [220, 174, 34, -24, 0], [292, 172, 36, -26, 0], [340, 150, 33, -24, 0]];
const caseKnots = [[300, 150, 41, -24, 0], [340, 180, 47, -28, 0], [470, 198, 54, -33, 0], [620, 194, 53, -33, 0], [770, 162, 45, -29, 0], [880, 118, 35, -24, 0], [956, 84, 25, -18, 0]];
const parts = (knots: number[][], stations: number[], back: P2[], belly: P2[], seed: number, cut = 0.9) =>
  [true, false].map((up) => new Skin({ metres, knots, stations, folds: up ? back : belly, up, rake, seed: up ? seed : seed + 50, cut }));

const wells: Area = [104, 264, 0.4, 0.62];
const boat: Area = [478, 640, 0.12, 0.62];

function build(awake: boolean) {
  const b = new HullBuilder(),
    bores: Vec3[] = [];
  const [head, chin] = parts(headKnots, [0, 22, 62, 100, 145, 190], [[0, 0.9], [0.16, 1], [0.5, 0.72], [0.8, 0.3], [1, 0]], [[0, 1], [0.4, 0.94], [0.74, 0.5], [1, 0]], 4, 0.5);
  const [shield, breast] = parts(shieldKnots, [104, 140, 180, 220, 264, 300, 340], [[0, 0.96], [0.12, 1], [0.4, 0.88], [0.62, 0.62], [0.82, 0.3], [1, 0]], [[0, 1], [0.4, 0.96], [0.7, 0.6], [1, 0]], 9);
  const [back, belly] = parts(
    caseKnots,
    [300, 340, 400, 470, 540, 620, 695, 770, 830, 890, 956],
    [[0, 0.9], [0.06, 0.91], [0.12, 1], [0.34, 0.93], [0.58, 0.7], [0.8, 0.36], [1, 0]],
    [[0, 1], [0.42, 0.99], [0.64, 0.74], [0.84, 0.36], [1, 0]],
    23,
  );

  // ---- Every opening, before a plate is laid.
  eye(belly, 500);
  const eyes = [-1, 1].map((side) => channel(head, side, [[30, 0.26], [36, 0.52], [48, 0.86]], [2.3 , 2.7, 1.2]));
  const gunWells = [-1, 1].map((side) => shield.open(corners(shield, side, wells)));
  const lanes = [-1, 1].map((side) => channel(back, side, Array.from({ length: 11 }, (_, i): P2 => [lerp(352, 836, i / 10), 0.79 - 0.13 * Math.sin((i / 10) * 2.7)]), 2.1));
  const grates: [Skin, Area, number][] = [[back, [800, 876, 0.2, 0.5], 9], [back, [808, 876, 0.53, 0.65], 8], [belly, [742, 812, 0.2, 0.56], 8], [back, [354, 392, 0.2, 0.52], 5]];
  const vents = [-1, 1].map((side) => grates.map(([skin, area]) => skin.open(corners(skin, side, area))));
  // Three legs to a side, knee outward, each bone in a channel of its own.
  const legs: [P2, P2, P2][] = [[[412, 0.5], [352, 0.8], [440, 0.93]], [[560, 0.5], [600, 0.82], [500, 0.94]], [[640, 0.46], [716, 0.8], [628, 0.94]]];
  const limbs = [-1, 1].map((side) => legs.map(([hip, knee, foot]) => [channel(belly, side, [hip, knee], [3.6, 3]), channel(belly, side, [knee, foot], [2.8, 1.8])]));
  for (const skin of [head, chin, shield, breast, back, belly]) skin.bare(b);
  for (const [top, low] of [[head, chin], [shield, breast], [back, belly]]) {
    endFace(b, top, low, 0, shade.coal);
    endFace(b, top, low, -1, shade.coal);
  }
  sawEdge(b, head, chin, 24, 150, { tooth: 1.8, reach: 0.5 });
  sawEdge(b, shield, breast, 108, 312, { tooth: 2.2, reach: 0.7 });
  sawEdge(b, back, belly, 306, 946, { tooth: 2.6, reach: 0.8 });

  // The seam between the wing cases, with a cable run at the bottom of it.
  both((side) => {
    seam(b, back, side, [[304, 0.03], [470, 0.03], [770, 0.03], [952, 0.036]], 1.9, violet.groove, { lift: 0.1 });
    seam(b, back, side, [[304, 0.118], [470, 0.118], [770, 0.118], [952, 0.118]], 0.35, violet.edge, { lift: 0.14, glow: 0.12 });
  });
  for (let s = 318; s < 940; s += 21) stud(b, back, 1, s, 0, [2.6, 2.2, 0.3], violet.soot, { top: (s / 21) % 4 < 1 ? violet.bruise : violet.dusk });

  both((side) => {
    const k = side > 0 ? 1 : 0;
    // ---- The head: two slit eyes, a brow over them and small feelers.
    slit(b, head, eyes[k], { glow: awake ? 1.5 : 0.55, pane: 1.7, deep: 1 });
    quilt(b, head, side, [74, 104, 140, 178], [0.03, 0.34, 0.66], { tooth: 3, lift: 0.22, seed: 3 });
    plate(b, head, side, [4, 26, 0.04, 0.5], violet.slate, { tooth: 2, lift: 0.2 });
    plate(b, head, side, [84, 170, 0.68, 0.95], violet.dusk, { tooth: 2.4, lift: 0.22 });
    // Shut jaws under the bow, folded like a pair of hands.
    for (const [area, hue] of [[[6, 70, 0.03, 0.62], violet.slate], [[72, 128, 0.03, 0.5], violet.dusk], [[60, 150, 0.56, 0.93], violet.soot]] as [Area, number][])
      plate(b, chin, side, area, hue, { tooth: 1.7, bite: 1.1, lift: 0.4, rim: violet.edge });
    for (const s of [16, 34, 52]) lid(b, chin, side, s, 0.3, 0.55, violet.bruise, { lift: 0.45, lit: violet.glass });

    // ---- The shield, and one heavy maser to a side in a well behind its edge.
    const y = side * 82,
      z = 13.5;
    pit(b, shield, gunWells[k], 2.9, shade.coal, violet.groove, { open: [0], rise: 0.3 });
    bores.push(maserTube(b, y, z, { muzzle: 112, breech: 246, r: 5.6, awake, m }));
    for (const s of [166, 196, 226]) for (const e of [-1, 1]) tube(b, [[s, y + e * 13, z - 8], [s, y + e * 9, z - 5], [s, y + e * 5, z]], 0.9, violet.bruise, { n: 4 });
    flap(b, shield, side, wells, awake ? 0.95 : 0.16, violet.slate, { tooth: 3.2, thick: 0.7, ribs: 5, lift: 0.4 });
    quilt(b, shield, side, [112, 158, 206, 254, 296], [0.02, 0.2, 0.38], { tooth: 3, lift: 0.26, seed: 8 });
    quilt(b, shield, side, [112, 140, 172, 208, 244, 280, 316], [0.65, 0.81, 0.96], { tooth: 2.4, lift: 0.28, seed: 11 });
    quilt(b, breast, side, [112, 170, 230, 296], [0.03, 0.36, 0.68, 0.95], { tooth: 3, lift: 0.22, seed: 14 });

    // ---- The wing cases. Doors with toothed edges between the plates.
    door(b, back, side, boat, violet.slate, { tooth: 5, bite: 2, lift: 0.3, split: 0.5, hinges: 5, rim: violet.edge });
    quilt(b, back, side, [398, 436, 474], [0.13, 0.36, 0.6], { tooth: 3.4, lift: 0.28, seed: 21 });
    quilt(b, back, side, [646, 696, 748, 794], [0.13, 0.33, 0.52], { tooth: 3.4, lift: 0.28, seed: 24 });
    quilt(b, back, side, [646, 720, 800], [0.54, 0.63], { tooth: 2, lift: 0.3, seed: 27 });
    quilt(b, back, side, [322, 352, 390, 430, 470, 510, 550, 590, 630, 670, 710, 752, 794, 836, 880, 926], [0.845, 0.97], { tooth: 2, bite: 1, lift: 0.36, seed: 29, rim: shade.coal });
    plate(b, back, side, [884, 946, 0.14, 0.82], violet.dusk, { tooth: 3, lift: 0.3 });
    // Life pods, stores and the little doors that people use.
    for (const s of [676, 698, 720, 742, 764]) wicket(b, back, side, s, 0.775, violet.bruise);
    for (const v of [0.28, 0.4, 0.52]) wicket(b, back, side, 330, v, violet.slate, [2.2, 1.8]);
    // Point defence asleep under lids.
    for (const s of [410, 520, 630]) lid(b, back, side, s, 0.72, 0.95, violet.bruise, { lift: 0.05 });
    for (const s of [160, 250]) lid(b, shield, side, s, 0.3, 0.8, violet.bruise, { lift: 0.3 });
    lid(b, back, side, 905, 0.4, 0.9, violet.bruise, { lift: 0.34 });

    // The feelers: folded back along the shoulders, or out and listening.
    trough(b, back, lanes[k], 1.7, shade.coal, violet.groove, violet.bruise);
    const lane = lanes[k].line;
    if (awake) {
      const [rs, ry] = lane[0],
        root: P3 = [rs + 4, ry, back.z(rs, ry) - 2];
      const path = curve([root, [330, side * 184, 58], [262, side * 232, 92], [330, side * 288, 124], [470, side * 326, 138]], 6);
      tube(b, path, [3, 2.5, 2.1, 1.6, 0.7], violet.metal, { n: 6 });
      knob(b, root, 5.4, violet.bruise, 0, 8);
      // Fine combs along both of them, like the feelers of a moth.
      for (let i = 9; i < path.length - 1; i += 1) {
        const [s, q, h] = path[i],
          reach = 15 * Math.sin((Math.PI * (i - 6)) / (path.length - 6));
        for (const e of [-1, 1]) tube(b, [[s, q, h], [s + 8, q + e * side * reach * 0.55, h + e * reach]], [0.55, 0.2], violet.edge, { n: 3 });
      }
      for (const p of [[262, side * 232, 92], [330, side * 288, 124], [470, side * 326, 138]] as P3[]) knob(b, p, 3.4, violet.glass, 1.4, 7);
    } else {
      tube(b, lane.map(([s, q]): P3 => [s, q, back.z(s, q) - 0.75 * m]), [2.4, 2.2, 1.8, 1.4, 0.9], violet.metal, { n: 6 });
      // Clips hold them down. Two of them close over the joints.
      for (const i of [1, 3, 4, 6, 7, 9]) {
        const [p, q] = [lane[i], lane[Math.min(10, i + 1)]],
          mid = (t: number, w: number): P2 => [lerp(p[0], q[0], t), lerp(p[1], q[1], t) + side * w * m];
        back.drape(b, [mid(0.1, -1.3), mid(0.34, -1.3), mid(0.34, 1.3), mid(0.1, 1.3)], 0.7 * m, i % 3 ? violet.slate : violet.bruise, { whole: true });
      }
    }

    // Slats that let the heat out a little at a time.
    grates.forEach(([skin, area, n], i) => vent(b, skin, side, area, vents[k][i], n, { teeth: 3 + (i === 0 ? 2 : 0), glow: 0.16, deep: 1.7 }));

    // ---- The belly: legs folded into their channels, and doors between them.
    limbs[k].forEach((pair, i) => {
      for (const [j, run] of pair.entries()) {
        trough(b, belly, run, 1.9, shade.coal, violet.groove, violet.soot);
        bone(b, belly, run.line[0], run.line[1], j ? 0.8 : 1.15, i % 2 ? violet.slate : violet.bruise, { ridge: 0.1 });
      }
      const [s, q] = pair[1].line[0];
      knob(b, [s, q, belly.z(s, q) + 0.7 * m], 1.3 * m, violet.metal, 0, 8);
    });
    quilt(b, belly, side, [318, 356, 398], [0.03, 0.26, 0.46], { tooth: 3.2, lift: 0.24, seed: 33 });
    quilt(b, belly, side, [606, 660, 700, 738], [0.03, 0.24, 0.42], { tooth: 3.2, lift: 0.24, seed: 36 });
    quilt(b, belly, side, [816, 866, 930], [0.03, 0.36, 0.74], { tooth: 3.2, lift: 0.24, seed: 38 });
    for (const s of [452, 476, 500, 524]) wicket(b, belly, side, s, 0.55, violet.dusk, [3, 2.6]);
    for (const [s, v] of [[340, 0.6], [470, 0.72], [700, 0.62], [790, 0.76]]) lid(b, belly, side, s, v, 0.95, violet.bruise, { lift: 0.05 });
    quilt(b, belly, side, Array.from({ length: 15 }, (_, i) => 326 + i * 42), [0.955, 0.99], { tooth: 1.4, lift: 0.3, seed: 40 });
  });

  dock(b, belly, 500, { metal: 0x3d3b4e });
  gill(b, { m, s0: 944, half: 88, root: 80, z: 1, high: 28, vanes: 5, glow: jade, core: 0xd8ffe6, teeth: 9 });
  return done(b, bores);
}

export const model: ShipModel = {
  geometry: () => build(false),
  skin: { seams: 0.35, plates: [15, 8], gloss: 0.45, sheen: 0x8a6cff, film: 0.3 },
  glow: 0x1fae5c,
  drives: [[0, 0, 18, -199], [20 * U, 0, 12, -199]],
  close: [
    { label: 'Slit eyes', pose: [at(110), 0, 4, 1.0, 1.08, 130] },
    { label: 'Hidden drives', pose: [at(940), 0, -2, -1.12, 1.6, 120] },
  ],
  guns: { name: 'Masers', bolt: 'pulse', color: 0xa884ff },
  states: [{ id: 'awake', label: 'Antennas out', geometry: () => build(true) }],
};
