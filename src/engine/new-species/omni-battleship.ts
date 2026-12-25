import type { Vec3 } from '../../lib/astro/kepler';
import { HullBuilder } from '../aurora/mesh';
import {
  bar,
  bed,
  block,
  cell,
  drive,
  edge,
  fill,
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
  trench,
  vents,
  well,
  type Box,
  type Pattern,
} from './omni-kit';

// The Omni Union battleship, 1,100 m: a fortress that turns its face to the
// enemy. The bow is a wall ten blocks wide and ten high with a ram for a boss
// and a gun in each of six notches round its edge. A narrower keep stands in
// its shadow, with battlements along both sides of the crown. Under the stern
// the keel steps up and lies bare: only thin sheet covers the reactors there.
// In metres from the middle of the ship.

const k = 400 / 1100;
const crown: Vec3 = [0, 0, 1],
  keel: Vec3 = [0, 0, -1];
const sides = [1, -1];
const port = (side: number): Vec3 => [0, side, 0];

const bow = 522,
  long = 41;
/** The middle of a column of blocks, counted aft from the wall. */
const column = (i: number) => bow - cell[0] * (i + 0.5);

// The after face of the shoulders, where the thrusters stand.
const aft = bow - 37 * cell[0];

// The guns: a pair in the crown of the wall, a pair in its keel and one in
// each flank.
const breech = 436,
  half = 7.8,
  deep = 12;
const guns: { box: Box; out: Vec3 }[] = sides.flatMap((side) => [
  ...[1, -1].map((up) => ({
    out: [0, 0, up] as Vec3,
    box: [
      [breech, bow],
      [side * 65 - half, side * 65 + half],
      up > 0 ? [100 - deep, 100.6] : [-100.6, deep - 100],
    ] as Box,
  })),
  {
    out: port(side),
    box: [[breech, bow], side > 0 ? [130 - deep, 130.6] : [-130.6, deep - 130], [-half, half]] as Box,
  },
]);
const racks = sides.flatMap((side) =>
  Array.from({ length: 8 }, (_, n) => ({
    out: port(side),
    box: rackBox([column(6 + 3 * n), side * 104, 0], port(side), true),
  })),
);
const hatches = sides.flatMap((side) =>
  Array.from({ length: 6 }, (_, n) => ({
    out: port(side),
    box: hatchBox([column(7 + 3 * n), side * 104, -50], port(side)),
  })),
);
const lasers: [Vec3, Vec3][] = sides.flatMap((side): [Vec3, Vec3][] => [
  ...[6, 12, 18, 24].map((i): [Vec3, Vec3] => [[column(i) - 13, side * 91, 100], crown]),
  ...[9, 18, 27].map((i): [Vec3, Vec3] => [[column(i), side * 104, 50], port(side)]),
  ...[60, -60].map((z): [Vec3, Vec3] => [[column(2), side * 130, z], port(side)]),
  ...[34, 36.5, 39].map((i): [Vec3, Vec3] => [[column(i), side * 65, -40], keel]),
]);
const reactors = sides.flatMap((side) =>
  [34.5, 38].map((i): Box => [[column(i) - 26, column(i) + 26], side > 0 ? [8, 48] : [-48, -8], [-40.8, -38.8]]),
);
const spare: Vec3 = [column(33) + 13, 0, 80];

const about = ([x, y, z]: Vec3, out: Vec3, r: number): Box =>
  [x, y, z].map((n, i) => (out[i] ? [n - 1, n + 1] : [n - r, n + r])) as Box;

// The keep behind the wall, with the marks of the kit.
const keep = (i: number, j: number, l: number) => {
  if (i < 4) return '+';
  // A slot runs right round the ship behind the wall.
  if (i === 4) return j > 1 && j < 8 && l > 1 && l < 8 ? '#' : '.';
  if (l === 9) {
    if ((j === 1 || j === 8) && i > 5 && i < 31) return i % 3 === 2 ? '.' : '#';
    return i > 33 && i < 39 && j > 2 && j < 7 ? '#' : '.';
  }
  if (j < 1 || j > 8 || l < (i < 29 ? 1 : i < 32 ? 2 : 3)) return '.';
  // The stern draws in behind the four thrusters.
  if (i > 36 && (j < 2 || j > 7)) return '.';
  // Between two merlons, a slot runs down the wall.
  if ((j === 1 || j === 8) && i % 3 === 2 && i < 31 && l > 1) return '.';
  // A street down the middle of the crown.
  return l === 8 && (j === 4 || j === 5) && i > 6 && i < 29 ? '.' : '#';
};

export function geometry() {
  const b = new HullBuilder();
  const patterns: Pattern[] = ['slab', 'slab', 'slab', 'bare', 'bare', 'rack', 'split', 'ports'];
  const grid = { detail: 1, light: 1.3, lit: [3, 2, 2] as Vec3 } as const;

  ram(b, k, {
    x: [bow + 0.4, 550],
    y: [65, 54],
    z: [
      [-50, 50],
      [-42, 42],
    ],
    ribs: 5,
  });
  stack(b, k, {
    at: [bow, 0, -100],
    layers: fill([5, 10, 10], (i, j, l) => (i < 4 ? '#' : j > 1 && j < 8 && l > 1 && l < 8 ? '+' : '.')),
    cuts: guns.map(({ box: [x, ...rest] }): Box => [[x[0], x[1] + 5], ...rest]),
    clear: [
      [
        [bow - 1, bow + 1],
        [-65, 65],
        [-50, 50],
      ],
      ...lasers.map(([at, out]) => about(at, out, 4)),
    ],
    ...grid,
    lit: [2, 2, 2],
    patterns: ['slab', 'slab', 'bare'],
    seed: 'wall',
  });
  for (const { box, out } of guns) trench(b, k, box, out, [442, 474, 506]);

  stack(b, k, {
    at: [bow, 0, -100],
    layers: fill([long, 10, 10], keep),
    cuts: [...[...racks, ...hatches].map((w) => w.box), ...reactors],
    clear: [
      ...lasers.map(([at, out]) => about(at, out, 4)),
      about(spare, crown, 20),
      // The bare keel under the stern.
      [
        [-545, column(31)],
        [-104, 104],
        [-41, -39],
      ],
      ...sides.flatMap((side) => [70, -30].map((z) => about([aft, side * 91, z], [-1, 0, 0], 9))),
    ],
    ...grid,
    patterns,
    seed: 'keep',
  });
  for (const { box, out } of racks) rackWell(b, k, box, out);
  for (const { box, out } of hatches) trapHatch(b, k, box, out);

  // Conduits down the street, from the keep at the stern to the guns.
  for (const side of sides) {
    const y = side * 13;
    bar(
      b,
      k,
      [
        [column(28) - 13, column(7) + 13],
        [y - 3, y + 3],
        [59, 66],
      ],
      block,
    );
    for (let i = 8; i < 29; i += 2)
      bar(
        b,
        k,
        [
          [column(i) - 2, column(i) + 2],
          [y - 4.4, y + 4.4],
          [59, 68],
        ],
        second,
      );
  }
  for (let i = 10; i < 29; i += 6)
    bar(
      b,
      k,
      [
        [column(i) - 3, column(i) + 3],
        [-27, 27],
        [72, 78],
      ],
      second,
    );

  // The weak spot. Each reactor lies in a shallow well and shows through the
  // gaps between nine thin sheets.
  for (const box of reactors) {
    const f = well(b, k, box, keel, { proud: 0.8, wall: 1.6, floor: drive, glow: seamGlow * 0.7 });
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        plate(b, f, [i * 17 - 7, i * 17 + 7], [j * 13 - 5, j * 13 + 5], [0.4, 1], edge, { cut: 0.3 });
    // The two frames that hold them.
    for (const i of [-1, 1]) plate(b, f, [-26, 26], [i * 6.5 - 0.6, i * 6.5 + 0.6], [0.4, 1.5], bed, { rim: bed });
  }

  // A plug closes the stern: the last plate of the conduits.
  const plug = place(k, [bow - long * cell[0], 0, 20], [-1, 0, 0]);
  plate(b, plug, [-50, 50], [-38, 38], [0, 3], second, { cut: 1 });
  for (const side of sides) plate(b, plug, side > 0 ? [2, 46] : [-46, -2], [-34, 34], [3, 6], block, { cut: 1 });
  // Four small thrusters at the corners of a stern of 48 blocks.
  for (const side of sides) for (const z of [70, -30]) vents(b, k, [aft, side * 91, z], [-1, 0, 0], [9, 9], 1, 1, 6);

  for (const [at, out] of lasers) pad(b, k, at, out, 7, 1);
  pad(b, k, spare, crown, 38, 1.4);
  return b.geometry();
}
