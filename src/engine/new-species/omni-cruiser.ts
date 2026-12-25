import type { Vec3 } from '../../lib/astro/kepler';
import { HullBuilder } from '../aurora/mesh';
import {
  bar,
  block,
  cell,
  fill,
  hatchBox,
  pad,
  place,
  plate,
  rackBox,
  rackWell,
  ram,
  second,
  stack,
  trapHatch,
  trench,
  vents,
  type Box,
  type Pattern,
  type Span,
} from './omni-kit';

// The Omni Union cruiser, 520 m: a lance. A ribbed wedge leads. Behind it runs
// a slim shaft with a heavy gun let into its crown and another into its keel,
// strapped round like a barrel. The body has the section of a plus sign, so
// four long notches run down it, and the missiles stand in them. Then comes a
// waist of one block, and an engine block with the section of an H and a
// large vent at each of its four ends.
// In metres from the middle of the ship.

const k = 400 / 520;
const crown: Vec3 = [0, 0, 1],
  keel: Vec3 = [0, 0, -1],
  aft: Vec3 = [-1, 0, 0];
const sides = [1, -1];
const port = (side: number): Vec3 => [0, side, 0];

const bow = 215,
  shaft = 7;
/** The middle of a column of blocks, counted aft from the ram. */
const column = (i: number) => bow - cell[0] * (i + 0.5);

const guns = [1, -1].map((up) => ({
  out: [0, 0, up] as Vec3,
  box: [[127, bow], [-7.8, 7.8], up > 0 ? [18, 30.6] : [-30.6, -18]] as Box,
}));
// Three racks on each deck above the notches and two below.
const racks = sides.flatMap((side) => [
  ...[-19, -71, -123].map((x) => ({ out: crown, box: rackBox([x, side * 39, 20], crown) })),
  ...[-19, -71].map((x) => ({ out: keel, box: rackBox([x, side * 39, -20], keel) })),
]);
const hatches = sides.flatMap((side) =>
  [
    [8, -10],
    [10, -10],
    [12, -10],
    [16, -30],
  ].map(([i, z]) => ({ out: port(side), box: hatchBox([column(i), side * 52, z], port(side)) })),
);
const lasers: [Vec3, Vec3][] = sides.flatMap((side): [Vec3, Vec3][] => [
  [[column(3), side * 26, 0], port(side)],
  [[column(11), side * 52, 10], port(side)],
  ...[8, 12].flatMap((i): [Vec3, Vec3][] => [
    [[column(i), side * 19, 40], crown],
    [[column(i), side * 19, -40], keel],
  ]),
]);
const spares: [Vec3, Vec3][] = [
  [[column(5), 0, 30], crown],
  [[column(5), 0, -30], keel],
];
const about = ([x, y, z]: Vec3, out: Vec3, r: number): Box =>
  [x, y, z].map((n, i) => (out[i] ? [n - 1, n + 1] : [n - r, n + r])) as Box;

/** The marks of the body, counted from the last block of the shaft. */
const body = (i: number, j: number, l: number) => {
  const inner = j === 1 || j === 2,
    level = l === 1 || l === 2;
  if (i === 0) return inner && level ? '+' : '.';
  if (i === 1) return inner ? '#' : '.';
  if (i < 8) return inner || level ? '#' : '.';
  if (i === 8) return inner && level ? '#' : '.';
  if (i < 11) return !inner || level ? '#' : '.';
  return !inner && !level ? '#' : '.';
};

export function geometry() {
  const b = new HullBuilder();
  const patterns: Pattern[] = ['slab', 'slab', 'rack', 'split', 'duct', 'grid', 'ports'];
  // Long lines of light along the ship, and few across.
  const grid = { patterns, light: 1.4, lit: [2, 1, 1] as Vec3 };

  ram(b, k, {
    x: [bow + 0.4, 260],
    y: [25.4, 6.5],
    z: [
      [-16.4, 16.4],
      [-14.5, 14.5],
    ],
    courses: 4,
    ribs: 5,
  });
  stack(b, k, {
    at: [bow, 0, -30],
    layers: fill([shaft + 1, 2, 3], (i) => (i < shaft ? '#' : '+')),
    cuts: guns.map(({ box: [x, ...rest] }): Box => [[x[0], x[1] + 5], ...rest]),
    clear: [
      [
        [bow - 1, bow + 1],
        [-26, 26],
        [-30, 30],
      ],
      ...lasers.map(([at, out]) => about(at, out, 4)),
      ...spares.map(([at, out]) => about(at, out, 8.5)),
    ],
    seed: 'shaft',
    ...grid,
  });
  for (const { box, out } of guns) trench(b, k, box, out, [136, 172, 190, 208]);

  stack(b, k, {
    at: [bow - cell[0] * (shaft - 1), 0, -40],
    layers: fill([12, 4, 4], body),
    cuts: [...racks, ...hatches].map((w) => w.box),
    clear: [
      // The shaft goes into this face.
      [
        [32, 34],
        [-26, 26],
        [-40, 40],
      ],
      ...lasers.map(([at, out]) => about(at, out, 4)),
      [
        [-254, -252],
        [-52, 52],
        [-40, 40],
      ],
    ],
    seed: 'body',
    ...grid,
  });
  for (const { box, out } of racks) rackWell(b, k, box, out);
  for (const { box, out } of hatches) trapHatch(b, k, box, out);

  // Straps round the shaft, open where the guns lie.
  for (const x of [column(0), column(2), column(4)]) {
    const run: Span = [x - 2.2, x + 2.2],
      open = x > 127 ? 9.6 : 0;
    for (const side of sides) {
      const across = (lo: number, hi: number): Span => (side > 0 ? [lo, hi] : [-hi, -lo]);
      bar(b, k, [run, across(25, 28), [-32, 32]], block);
      for (const z of [-31, 31]) bar(b, k, [run, across(open, 25), [z - 1, z + 1]], block);
      // The bolts that draw it tight.
      for (const z of [-20, 0, 20]) bar(b, k, [[x - 1.3, x + 1.3], across(28, 28.8), [z - 2.4, z + 2.4]], second);
    }
  }
  // Ties across the waist, from the body to the engines.
  for (const side of sides)
    for (const z of [-13, 13]) {
      const y = side * 40;
      bar(
        b,
        k,
        [
          [-176, -148],
          [y - 2.4, y + 2.4],
          [z - 2.4, z + 2.4],
        ],
        block,
      );
      for (const x of [-170, -154])
        bar(
          b,
          k,
          [
            [x - 1.6, x + 1.6],
            [y - 3.3, y + 3.3],
            [z - 3.3, z + 3.3],
          ],
          second,
        );
      bar(b, k, [[-163.4, -160.6], side > 0 ? [25, 38] : [-38, -25], [z - 1.2, z + 1.2]], second);
    }

  for (const [at, out] of lasers) pad(b, k, at, out, 6.4, 0.9);
  for (const [at, out] of spares) pad(b, k, at, out, 15, 0.9);

  // The engines, a whole block each: she is quick for her size.
  for (const side of sides)
    for (const z of [-30, 30]) {
      const at: Vec3 = [-253, side * 39, z],
        f = place(k, at, aft);
      vents(b, k, at, aft, [16.5, 11.5], 1, 1, 7);
      for (const s of sides) plate(b, f, s > 0 ? [11.3, 12.4] : [-12.4, -11.3], [-7, 7], [0, 4], second);
    }
  return b.geometry();
}
