import type { Vec3 } from '../../lib/astro/kepler';
import { rod } from '../fitting/shapes';
import { nozzle, sides } from '../hull-kit';
import { moved, panel, thousandths, upon, upright, yard } from '../new-species/craft-kit';
import { digits, flat, hull } from './civil-kit';
import { bolted, spar } from './craft-kit';
import { crest, foot, lamp, lay, navy, paint, plate, sail, type Coat } from './navy-kit';

// The Aquilon Mark II, 38 m: the bomber. Two thick prongs for a nose, armor in
// boxes with the bolts showing, engines high on her back so that the belly is
// free. The doors of her bay stand open, as on a run. Everything is in metres.
const iron: Coat = { ...navy, plates: [0x222c38, 0x303d4d, 0x384758, 0x2b3645, 0x303d4d, paint.blue] };
const [UNDER, OVER, LIGHT, MIDDLE] = iron.plates,
  BOLT = 0x7d8791;

// Station, half beam, deck and belly. The belly is one flat, for the bay.
const rows = [
  [6.6, 2.9, 1.7, -2],
  [8, 3.7, 2.3, -2.6],
  [12, 4.1, 2.6, -2.6],
  [31, 4.1, 2.6, -2.6],
  [35.4, 3.8, 2.3, -2.6],
  [36.4, 3.3, 1.9, -2.2],
];
const box = { deck: 0.86, keel: 0.94, belt: 0.24, chine: 0.16, round: 0.12 };
const wing: [number, number, number, number, number][] = [
  [3.4, 14.4, 31.6, 1.7, 0.7],
  [8.4, 17.4, 31, 1.3, 0.55],
  [12, 19.8, 30.4, 0.9, 0.1],
  [14.74, 23.4, 29.6, 0.36, -2.5],
];
const ENGINE = { y: 1.98, z: 4.1 };

export function geometry() {
  const y = yard(38),
    { m, pen, x } = y,
    t = (v: number) => thousandths(y, v);
  const at = (s: number, v: number, z: number, out: Vec3 = [0, 0, 1]) => upright(y, s, v, z, out);
  const wall = (s: number, side: number, v: number, z: number, lean = 0) => upon(y, s, side * v, z, [0, side, lean]);

  hull(y, rows, box, UNDER, MIDDLE);

  // The hood between the prongs. Its slit is a row of cameras, not a window.
  spar(y, [[4.6, 0, 1, 1.2, -1], [6.4, 0, 1.6, 2.6, -1.7], [9, 0, 2, 3.3, -2], [12.4, 0, 2, 3.2, -2]], MIDDLE, { cap: UNDER }); // prettier-ignore
  spar(
    y,
    [
      [6.7, 0, 1.68, 2.84, 1],
      [8.9, 0, 2.08, 3.44, 1],
      [11.4, 0, 2.08, 3.4, 1],
    ],
    LIGHT,
    { cap: OVER },
  );
  const slit = upon(y, 5.5, 0, 1.97, [0.61, 0, 0.79]);
  panel(y, slit, 1.5, 0.62, [-0.2, 0.06], paint.recess, { round: 0.1 });
  for (const v of [-0.5, -0.17, 0.17, 0.5]) panel(y, moved(y, slit, v, 0, 0.06), 0.22, 0.3, [-0.02, 0.03], paint.engine, { glow: 1.4 }); // prettier-ignore

  for (const side of sides) {
    // ── The prongs ──
    const prong = (grow: number, from: number, to: number, tint: number, cap = tint) =>
      spar(
        y,
        [
          [0, 2.7, 0.74, 0.1, -1.36],
          [1.1, 3, 1.1, 0.62, -1.7],
          [4.4, 3.5, 1.42, 1.3, -2.1],
          [9, 3.3, 1.6, 2, -2.4],
          [15, 2.9, 1.6, 2.3, -2.4],
        ]
          .filter(([s]) => s >= from && s <= to)
          .map(([s, v, half, top, low]) => [s, side * v, half + grow, top + grow, low - grow]),
        tint,
        { cap },
      );
    prong(0, 0, 15, UNDER, MIDDLE);
    // Armor in three sleeves, each a hand wider than the prong.
    const sleeve = (a: number[], b: number[], tint: number) =>
      spar(y, [a, b].map(([s, v, half, top, low]) => [s, side * v, half, top, low]), tint, { cap: UNDER }); // prettier-ignore
    sleeve([1.3, 3.03, 1.24, 0.8, -1.86], [3.4, 3.36, 1.44, 1.24, -2.12], paint.blue);
    sleeve([3.7, 3.42, 1.5, 1.32, -2.18], [6.4, 3.44, 1.62, 1.72, -2.36], LIGHT);
    sleeve([6.7, 3.43, 1.66, 1.78, -2.4], [9.6, 3.28, 1.72, 2.16, -2.52], OVER);
    // The mouth that the nose gun looks out of.
    panel(y, upon(y, 0, side * 2.7, -0.62, [1, 0, 0]), 0.94, 0.9, [-0.4, -0.001], paint.recess, { round: 0.12 });
    for (const s of [2, 5, 8]) lamp(y, wall(s, side, [4.36, 5.06, 5.02][(s - 2) / 3], -0.4), 0.2, paint.engine);
    bolted(y, wall(5.05, side, 5.0, 0.02), 1.7, 0.8, 0.1, paint.blue, BOLT);

    // ── The flanks ──
    // The crew climbs in by a door behind the prong. It is as high as a person.
    const door = wall(12.6, side, 4.68, -0.1);
    panel(y, door, 1.24, 2.2, [-0.2, 0.06], paint.brass, { round: 0.14 });
    panel(y, door, 1, 1.96, [0, 0.1], MIDDLE, { round: 0.1 });
    panel(y, moved(y, door, 0, 0.5, 0.1), 0.4, 0.26, [-0.02, 0.03], paint.window, { glow: 1.3 });
    for (let i = 0; i < 4; i++)
      bolted(y, wall(33 - i * 0.95, side, 4, -1.1), 0.8, 1.2, 0.14, i % 2 ? OVER : MIDDLE, BOLT);
    for (const [i, s] of [13.2, 15.7, 18.2, 20.7, 23.2, 25.7, 28.2].entries())
      bolted(y, wall(s, side, 4.1, -1.12), 2.3, 1.3, 0.16, [OVER, LIGHT, MIDDLE][i % 3], BOLT);

    // ── The bay ──
    // Two torpedo cradles hang in the opening, one behind the other. The four
    // leaves of a door hang from its edge on two hinges each.
    for (const [i, s] of [10.4, 16.4, 22.4, 28.4].entries()) {
      const leaf = upon(y, s, side * 3.95, -3.72, [0, side, -0.14]);
      panel(y, leaf, 5.7, 2.2, [-0.1, 0.1], i % 2 ? OVER : MIDDLE, { bevel: 0.04 });
      panel(y, moved(y, leaf, 0, 0, 0.1), 4.9, 1.4, [-0.02, 0.07], i % 2 ? MIDDLE : OVER);
      panel(y, moved(y, leaf, 0, -0.95, 0.1), 5.5, 0.14, [-0.02, 0.08], paint.brass);
      for (const e of [-2, 2]) m.box(x(s + e), side * 3.78, -2.66, 0.5, 0.4, 0.36, BOLT);
    }
    m.box(x(19.4), side * 3.62, -2.64, 24, 0.16, 0.16, paint.brass);
    for (const s of [8.6, 13.4, 19.4, 25.2, 30.4]) m.box(x(s), side * 3.62, -2.68, 0.3, 0.24, 0.2, paint.engine, 1.3);

    // ── The engines on the back ──
    const { y: v, z } = ENGINE;
    spar(y, [[17, side * 1.7, 0.9, 3, 2], [19.6, side * v, 1.7, 5.3, 2.2], [22, side * v, 1.82, 5.62, 2.2], [33.6, side * v, 1.82, 5.62, 2.2], [35, side * v, 1.6, 5.4, 2.4]], UNDER); // prettier-ignore
    const intake = upon(y, 18.4, side * 1.86, 4.18, [0.66, 0, 0.75]);
    panel(y, intake, 2.1, 1.9, [-0.3, 0.1], OVER, { round: 0.12, bevel: 0.04 });
    panel(y, intake, 1.7, 1.5, [0, 0.12], paint.recess, { round: 0.1 });
    for (const e of [-0.45, 0, 0.45]) panel(y, moved(y, intake, 0, e, 0.12), 1.7, 0.1, [-0.02, 0.08], MIDDLE);
    for (const [i, s] of [23.4, 26.4, 29.4, 32.3].entries()) {
      bolted(y, at(s, side * v, 5.62), 2.7, 2.3, 0.14, [LIGHT, OVER, paint.blue, MIDDLE][i], BOLT);
      bolted(y, wall(s, side, v + 1.82, 4), 2.7, 1.8, 0.14, [OVER, MIDDLE, OVER, LIGHT][i], BOLT);
    }
    nozzle(y.b, t(38), t(side * v), t(z), t(3.3), t(3), t(3.6), {
      frame: OVER,
      throat: paint.recess,
      glow: paint.engine,
      core: paint.core,
      vane: MIDDLE,
    });
    // A small one at the wing root.
    spar(y, [[25, side * 5.1, 0.5, 1.5, 0.4], [27, side * 5.2, 0.86, 1.95, 0], [32.4, side * 5.2, 0.86, 1.95, 0]], MIDDLE, { cap: UNDER }); // prettier-ignore
    nozzle(y.b, t(33.8), t(side * 5.2), t(0.95), t(1.6), t(1.8), t(2), {
      frame: OVER,
      throat: paint.recess,
      glow: paint.engine,
      core: paint.core,
      vane: MIDDLE,
    });
  }

  // ── The wings ──
  const sheet = sail(y, wing);
  lay(sheet, UNDER, { step: 2 });
  const cells: [number, number][] = [
    [4.4, 6.3],
    [6.4, 8.3],
    [8.5, 10.2],
    [10.3, 11.9],
    [12.15, 14.5],
  ];
  for (const [i, a] of cells.entries())
    for (const [j, u] of (
      [
        [1.03, 1.33],
        [1.35, 1.65],
        [1.67, 1.97],
      ] as [number, number][]
    ).entries()) {
      // prettier-ignore
      const tint = (i * 2 + j) % 5 === 1 ? paint.blue : [OVER, LIGHT, MIDDLE][(i + j * 2) % 3];
      if (i === 0 && j === 2) continue;
      plate(sheet, { a, t: u, lift: [0.13, 0.13], tint, corner: 0.18, step: 3 });
    }
  for (const a of cells) {
    plate(sheet, { a, t: [0.12, 0.95], lift: [0.1, 0.1], tint: a[0] > 12 ? paint.brass : MIDDLE, step: 3 });
    plate(sheet, { a, t: [2.08, 2.92], lift: [0.08, 0.08], tint: OVER, step: 3 });
    plate(sheet, { a, t: [5.05, 5.95], lift: [0.1, 0.1], tint: MIDDLE, step: 3 });
  }
  for (const side of sides) {
    crest(y, sheet.spot(9.35, 1.5, 0.14, side), 1.5, iron);
    digits(y, '16', 1.1, flat(y, wall(26.4, side, 3.95, 3.4), 0.02), paint.pale);
    for (const a of [5.4, 7.4, 9.4, 11.2]) lamp(y, sheet.spot(a, 0.55, 0.1, side), 0.2, paint.engine);
    lamp(y, sheet.spot(14.5, 1.5, 0.02, side), 0.34, side > 0 ? paint.warn : 0x4dff9a);
    rod(pen, [x(29.2), side * 14.6, -2.45], [x(31.4), side * 14.6, -2.45], 0.05, BOLT, { n: 5 });
  }

  // The turret that watches her back stands behind the hood, over everything
  // that it could hit. The boxes round it are a crawlway of the crew.
  spar(
    y,
    [
      [12.6, 0, 1.5, 3.3, 2],
      [13.6, 0, 1.7, 3.9, 2],
      [16, 0, 1.7, 3.9, 2],
      [17.2, 0, 1.3, 3.2, 2],
    ],
    OVER,
  );
  foot(y, at(14.8, 0, 4.1), 'XS', iron, 0.3);
  // The spine between the engines, with the filler caps.
  m.box(x(27), 0, 2.9, 15, 0.9, 1.4, MIDDLE);
  for (const s of [22, 25, 28, 31]) lamp(y, at(s, 0, 3.6), 0.16, paint.window);
  // The rail in the belly, seen between the cradles, and the dark of the bay.
  panel(y, at(19.4, 0, -2.6, [0, 0, -1]), 24, 7.1, [-0.1, 0.06], paint.recess);
  // Tail: a block with two slots that the flares and the heat leave by.
  for (const v of [-1.7, 1.7])
    panel(y, upon(y, 36.4, v, -0.1, [-1, 0, 0]), 2.3, 1.4, [-0.1, 0.1], OVER, { bevel: 0.04 });
  for (const v of [-1.7, 1.7])
    for (const z of [-0.42, 0, 0.42]) panel(y, upon(y, 36.5, v, z - 0.1, [-1, 0, 0]), 1.9, 0.16, [-0.02, 0.04], paint.recess); // prettier-ignore
  return y.done();
}
