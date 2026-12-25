import type { Vec3 } from '../../lib/astro/kepler';
import { HullBuilder } from '../aurora/mesh';
import {
  bar,
  bed,
  block,
  cage,
  cell,
  edge,
  pad,
  place,
  plate,
  seam,
  seamGlow,
  second,
  stack,
  vents,
  type Box,
  type Span,
} from './omni-kit';

// The Omni Union light transport, 130 m: a gantry. A spine runs over a row of
// four drop blocks, and five portals straddle them, each foot on a skid. A
// block lets go and falls out between the skids. Half a block closes each end,
// with vents in it, so the ship never has to turn round. One block of the
// spine stands open and shows the machines folded in their racks. In metres.

const k = 400 / 130;
const crown: Vec3 = [0, 0, 1],
  keel: Vec3 = [0, 0, -1];
const sides = [1, -1];
const portals = [52, 26, 0, -26, -52];
const drops = [39, 13, -13, -39];
// The room of the open block in the spine.
const open: Box = [
  [0, 26],
  [-10, 10],
  [4, 16],
];

/** One foot soldier folded up for the trip, about 1.5 by 1.3 by 2.4 m. It hangs in its rack and looks outboard. */
function soldier(b: HullBuilder, x: number, side: number, y: number, z: number) {
  const across = (from: number, to: number): Span => (side > 0 ? [y + from, y + to] : [-y - to, -y - from]);
  bar(b, k, [[x - 0.55, x + 0.55], across(-0.5, 0.4), [z + 1, z + 2.1]], edge);
  bar(b, k, [[x - 0.3, x + 0.3], across(-0.2, 0.6), [z + 2.05, z + 2.45]], block);
  for (const leg of [-0.55, 0.55])
    bar(b, k, [[x + leg - 0.2, x + leg + 0.2], across(-0.4, 0.75), [z, z + 1.5]], second);
}

export function geometry() {
  const b = new HullBuilder();

  // The spine and the two half blocks. The marks past the ends hide the
  // faces that touch.
  stack(b, k, {
    at: [78, 0, 4],
    layers: [['+#.##+']],
    size: [26, 20, 12],
    clear: [
      [
        [-36, -16],
        [-10, 10],
        [15, 17],
      ],
      // The arms of the portals and the cradles of the drop blocks.
      ...portals.map((x): Box => [
        [x - 4, x + 4],
        [-11, 11],
        [4, 16],
      ]),
      [
        [-52, 52],
        [-11, 11],
        [3, 5],
      ],
    ],
    seed: 'spine',
  });
  for (const end of sides) {
    const from = end > 0 ? 63 : -52,
      row = end > 0 ? '#+' : '+#';
    const reach = 11;
    stack(b, k, {
      at: [end > 0 ? from : from + reach, 0, 4],
      layers: [[row]],
      size: [reach, 20, 12],
      clear: [
        [
          [-63, 63],
          [-5, 5],
          [15, 17],
        ],
      ],
      patterns: ['rack'],
    });
    stack(b, k, {
      at: [from, 0, -16],
      layers: [['#']],
      size: [reach, cell[1], cell[2]],
      clear: [
        [
          [end * 63 - 1, end * 63 + 1],
          [-13, 13],
          [-16, 4],
        ],
      ],
      patterns: ['rack'],
    });
    vents(b, k, [end * 63, 0, -6], [end, 0, 0], [7.6, 7.6], 2);
    const f = place(k, [end * 63, 0, -6], [end, 0, 0]);
    for (const v of [-7.6, 7.6]) plate(b, f, [-10.5, 10.5], [v - 0.9, v + 0.9], [0, 0.7], block);
    pad(b, k, [end * 57.5, 0, 16], crown, 6.4, 0.8);
  }

  // The open block: its frame, a wall down the middle and two shelves a side.
  cage(b, k, open, 1.7);
  bar(b, k, [open[0], [-0.6, 0.6], [4.4, 15.6]], bed);
  bar(b, k, [open[0], [-9.6, 9.6], [4.2, 5.6]], second);
  for (const side of sides)
    for (const z of [5.6, 10.2]) {
      const out = (from: number, to: number): Span => (side > 0 ? [from, to] : [-to, -from]);
      if (z > 6) bar(b, k, [[1, 25], out(0.5, 9.2), [z - 0.4, z]], second);
      bar(b, k, [[1.8, 24.2], out(0.5, 0.75), [z + 3.2, z + 3.4]], seam, seamGlow);
      bar(b, k, [[1, 25], out(8.2, 8.6), [z + 2.9, z + 3.3]], second);
      for (let i = 0; i < 10; i++) for (const y of [4, 7.6]) soldier(b, 2.9 + i * 2.24, side, y, z);
    }

  // A cradle for each drop block: a flat plate with a lock at each corner.
  for (const x of drops) {
    const f = place(k, [x, 0, 4], keel);
    plate(b, f, [-10.4, 10.4], [-9, 9], [-0.2, 0.8], second);
    for (const u of [-1, 1])
      for (const v of [-1, 1])
        plate(b, f, [u * 9 - 1.2, u * 9 + 1.2], [v * 11.2 - 1.2, v * 11.2 + 1.2], [-1.2, 0.8], block);
  }
  // Rails that carry the outer locks, from end to end under the arms.
  for (const side of sides) {
    const y = side * 11.4;
    bar(
      b,
      k,
      [
        [-52, 52],
        [y - 1.6, y + 1.6],
        [4, 6],
      ],
      block,
    );
  }

  // The portals: an arm from the spine, a leg and a foot, with a skid along
  // the feet. The legs stand clear of a full block, which is 26 m wide.
  for (const side of sides) {
    const out = (from: number, to: number): Span => (side > 0 ? [from, to] : [-to, -from]);
    portals.forEach((x, i) => {
      const paint = i % 2 ? second : block;
      const leg = place(k, [x, side * 17, 0], port(side));
      bar(b, k, [[x - 2.2, x + 2.2], out(9.5, 16), [7, 12.4]], second);
      bar(b, k, [[x - 1.4, x + 1.4], out(9.5, 14), [4.6, 7.2]], second);
      plate(b, leg, [-2.7, 2.7], [-14.6, 13], [-2.4, 2.4], paint, { cut: 0.6 });
      bar(b, k, [[x - 2.4, x + 2.4], out(14.4, 14.8), [-14, 12.4]], second);
      plate(b, leg, [-1.4, 1.4], [-11, 5], [2.4, 3], bed, { cut: 0.2, rim: bed });
      for (const v of [-9, -5, -1, 3]) plate(b, leg, [-1.8, 1.8], [v - 0.8, v + 0.8], [2.4, 3.2], edge);
      bar(b, k, [[x - 4, x + 4], out(14, 20), [-16, -13.4]], second);
    });
    bar(b, k, [[-59, 59], out(15.6, 18.4), [-15.6, -13.8]], block);
    for (const x of [-57.5, 57.5]) bar(b, k, [[x - 1.2, x + 1.2], out(12, 16), [-15.2, -14]], second);
    // Shoulders for the four light guns.
    for (const x of [26, -26]) pad(b, k, [x, side * 17, 12.9], crown, 6, 0.9);
  }
  pad(b, k, [-26, 0, 16], crown, 15, 0.8);
  return b.geometry();
}
function port(side: number): Vec3 {
  return [0, side, 0];
}
