import type { Vec3 } from '../../lib/astro/kepler';
import { HullBuilder } from '../aurora/mesh';
import {
  bar,
  bed,
  block,
  cage,
  drive,
  edge,
  hatchBox,
  pad,
  place,
  plate,
  rackBox,
  rackWell,
  ram,
  seamGlow,
  second,
  stack,
  trapHatch,
  vents,
  type Box,
} from './omni-kit';

// The Omni Union frigate, 150 m: the smallest stack that will fight. One row
// of five blocks with a ram on the front and a vent as large as the last block
// will take. The fourth block was never closed. Its frame holds the reactor in
// plain view, and that is where the gunners aim. In metres.

const k = 400 / 150;
const crown: Vec3 = [0, 0, 1],
  keel: Vec3 = [0, 0, -1];
const sides = [1, -1];
const port = (side: number): Vec3 => [0, side, 0];

const racks = sides.map((side) => ({ side, box: rackBox([5, side * 13, 0], port(side)) }));
const hatches = sides.map((side) => ({ side, box: hatchBox([44, side * 13, 0], port(side)) }));

export function geometry() {
  const b = new HullBuilder();
  ram(b, k, {
    x: [57.4, 75],
    y: [13.9, 10.8],
    z: [
      [-10.5, 10.5],
      [-9.4, 5.4],
    ],
    courses: 2,
    ribs: 2,
  });
  stack(b, k, {
    at: [83, 0, -10],
    layers: [['+###.#']],
    cuts: [...racks, ...hatches].map((w) => w.box),
    clear: [
      // The gun and its bank, the free mount and the laser on the keel.
      [
        [2, 56],
        [-6.4, 6.4],
        [9, 11],
      ],
      [
        [-15, -5],
        [-13, 13],
        [9, 11],
      ],
      [
        [13, 23],
        [-13, 13],
        [-11, -9],
      ],
      [
        [-66, -58],
        [-4, 4],
        [9, 11],
      ],
      // The engine block carries its own cheeks, and its vent fills the stern.
      [
        [-74, -46],
        [-14, 14],
        [-8, 8],
      ],
    ],
    patterns: ['slab', 'rack', 'split', 'grid', 'duct'],
    seed: 'omni-frigate',
  });
  for (const { side, box } of racks) rackWell(b, k, box, port(side));
  for (const { side, box } of hatches) trapHatch(b, k, box, port(side));

  // The light gun lies on the crown between two rails, before its charging bank.
  const roof = place(k, [0, 0, 10], crown);
  plate(b, roof, [25, 54], [-2.6, 2.6], [-0.3, 0.6], second);
  for (const side of sides) plate(b, roof, [27, 50], side > 0 ? [3.4, 5.8] : [-5.8, -3.4], [-0.3, 2.9], block);
  stack(b, k, {
    at: [26, 0, 9.7],
    layers: [['#']],
    size: [22, 12.6, 5],
    patterns: ['rack'],
    seed: 'bank',
  });

  // The open block: its frame, and the reactor on two conduits.
  const open: Box = [
    [-47, -21],
    [-13, 13],
    [-10, 10],
  ];
  cage(b, k, open, 2.6);
  for (const x of [-42.4, -37.2, -32, -26.8])
    bar(
      b,
      k,
      [
        [x, x + 3.2],
        [-5.6, 5.6],
        [-5.6, 5.6],
      ],
      x < -40 || x > -30 ? block : second,
    );
  bar(
    b,
    k,
    [
      [-41, -25],
      [-5.1, 5.1],
      [-5.1, 5.1],
    ],
    drive,
    seamGlow,
  );
  for (const side of sides) {
    // Square conduits run past the core, and struts hold it to the frame.
    bar(
      b,
      k,
      [
        [-47.5, -20.5],
        [side * 8.4 - 0.8, side * 8.4 + 0.8],
        [-6.9, -5.3],
      ],
      bed,
    );
    bar(
      b,
      k,
      [
        [-47.5, -20.5],
        [side * 8.4 - 0.8, side * 8.4 + 0.8],
        [5.3, 6.9],
      ],
      bed,
    );
    for (const x of [-40.5, -25.5]) {
      bar(b, k, [[x - 0.8, x + 0.8], side > 0 ? [5.4, 11] : [-11, -5.4], [-0.8, 0.8]], edge);
      bar(b, k, [[x - 0.8, x + 0.8], [-0.8, 0.8], side > 0 ? [5.4, 9.8] : [-9.8, -5.4]], edge);
      bar(
        b,
        k,
        [
          [x - 1, x + 1],
          [side * 11.6 - 1, side * 11.6 + 1],
          [-9, 9],
        ],
        second,
      );
    }
  }
  bar(
    b,
    k,
    [
      [-47.5, -20.5],
      [-2.4, 2.4],
      [-2.4, 2.4],
    ],
    block,
  );

  // One vent, and two cheeks to hold it on the hull.
  vents(b, k, [-73, 0, 0], [-1, 0, 0], [18.4, 13]);
  for (const side of sides) {
    const f = place(k, [-60, side * 13, 0], port(side));
    plate(b, f, [-13, 10.5], [-7.4, 7.4], [-0.3, 2], second, { cut: 0.6 });
    plate(b, f, [-13.4, -1], [-5, 5], [1.9, 3.5], block, { cut: 0.6 });
    for (const v of [-3, 0, 3]) plate(b, f, [1, 8.5], [v - 0.9, v + 0.9], [1.9, 2.7], block);
  }

  pad(b, k, [-62, 0, 10], crown, 6.4, 0.9);
  pad(b, k, [18, 0, -10], keel, 6.4, 0.9);
  pad(b, k, [-10, 0, 10], crown, 6.4, 0.9);
  return b.geometry();
}
