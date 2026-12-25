import type { Vec3 } from '../../lib/astro/kepler';
import { random } from '../../lib/world/random';
import { HullBuilder } from '../aurora/mesh';
import {
  bar,
  bed,
  block,
  boxAt,
  cell,
  drive,
  edge,
  Elsewhere,
  fill,
  hatchBox,
  pad,
  place,
  ram,
  seam,
  seamGlow,
  second,
  sleeve,
  stack,
  trapHatch,
  trench,
  vents,
  type Box,
  type Pattern,
  type Span,
} from './omni-kit';

// The Omni Union carrier, 1,300 m: a battleship that something has grown in.
// Her bow and her stern are still the old slab. Between them the stack has
// been pushed out block by block round 24 cells, and it hangs low and uneven.
// The strain has opened two seams right round her, held shut with staples,
// and the light of the repair works shows through. In each cell lies a
// frigate, nose out, and her ram is the door. In metres from the middle of
// the ship.

const k = 400 / 1300;
const crown: Vec3 = [0, 0, 1],
  keel: Vec3 = [0, 0, -1],
  aft: Vec3 = [-1, 0, 0];
const sides = [1, -1];
const port = (side: number): Vec3 => [0, side, 0];

const bow = 620,
  long = 48,
  wide = 8,
  high = 17,
  floor = -170;

// ── The swelling ────────────────────────────────────────────────────────

// The columns the cells take, and the two columns behind an open seam.
const cells = { from: 19, to: 33 },
  splits = [18, 34],
  split = 6;
/** How many blocks each layer of each column reaches out on either side. */
const reach = (() => {
  // Lumps of a few blocks, so the growth has no even line anywhere.
  const roll = random('grown'),
    lumps = Array.from({ length: 16 * 4 * 9 }, roll);
  const solid = (i: number, h: number, l: number) => {
    if (i >= cells.from && i < cells.to && l > 3 && l < 13) return true;
    // The old slab, with the slot behind its wall and the step at its stern.
    if (i === 4 || i > 43 ? h < 4 && l > 5 && l < 13 : h < 5 && l > 4 && l < 14) return true;
    const lump = lumps[Math.floor(i / 3) + 16 * ((h >> 1) + 4 * (l >> 1))],
      spread = Math.abs((i - 25.5) / 19.5) ** 2.3 + ((h + 0.5) / 8.3) ** 2.6 + (Math.abs(l - 8) / 8.75) ** 2.6;
    return i > 4 && spread < 0.93 + 0.14 * lump;
  };
  const grown = Array.from({ length: long }, (_, i) =>
    Array.from({ length: high }, (_, l) => {
      let h = wide;
      while (h && !solid(i, h - 1, l)) h--;
      return h;
    }),
  );
  // No block stands out alone: each belongs to a slab at least three wide and three high.
  const three = [0, 1, 2],
    slab = (i: number, l: number) => Math.min(...three.flatMap((p) => three.map((q) => grown[i + p]?.[l + q] ?? 0)));
  const table = grown.map((column, i) =>
    column.map((_, l) => Math.max(...three.flatMap((p) => three.map((q) => slab(i - p, l - q))))),
  );
  // The slot is one column wide, so it was not grown over.
  table[4] = grown[4];
  return (i: number, l: number) => table[i]?.[l] ?? 0;
})();
/** The bow end of a column of blocks. */
const front = (i: number) => bow - cell[0] * i - split * splits.filter((s) => i >= s).length;
const column = (i: number) => front(i) - cell[0] / 2;

/** One length of the stack. Its neighbors are marked only to hide the faces between. */
const section = (from: number, to: number) =>
  fill([to - from + 2, 2 * wide, high], (n, j, l) => {
    const i = from - 1 + n;
    if ((j < wide ? wide - 1 - j : j - wide) >= reach(i, l)) return '.';
    return i < from || i >= to ? '+' : '#';
  });

/** A seam that stands open: a lit core three metres down, and staples across. */
function openSeam(b: HullBuilder, i: number) {
  const x = front(i) + split / 2,
    core: Span = [x - split / 2, x + split / 2],
    widths = Array.from({ length: high + 1 }, (_, l) => cell[1] * Math.min(reach(i - 1, l), reach(i, l)));
  const glow = seamGlow * 1.6;
  widths.forEach((w, l) => {
    const z = floor + l * cell[2],
      through = Math.min(w, widths[l + 1] ?? 0);
    if (w) sleeve(b, k, [core, [3 - w, w - 3], [z + 3, z + cell[2] - 3]], 0, drive, glow);
    if (through) sleeve(b, k, [core, [3 - through, through - 3], [z + cell[2] - 3, z + cell[2] + 3]], 0, drive, glow);
    if (!w || l % 2) return;
    for (const side of sides) {
      const y: Span = side > 0 ? [w - 4, w + 2.6] : [-w - 2.6, 4 - w];
      bar(b, k, [[x - 11, x + 11], y, [z + 7, z + 13]], second);
      for (const s of sides)
        bar(b, k, [[x + s * 8 - 2, x + s * 8 + 2], side > 0 ? [w, w + 3.6] : [-w - 3.6, -w], [z + 5, z + 15]], block);
    }
  });
}

// ── The cells ───────────────────────────────────────────────────────────

// Three rows of four, each row half a cell on from the next. Behind the throat
// a cell is 70 by 50 m and 170 m deep, and the throat is 44 by 36 m: the room
// a frigate of 150 by 34 by 27 m needs.
const skin = 208;
const berths = sides.flatMap((side) =>
  [60, 0, -60].flatMap((z) => [0, 1, 2, 3].map((n): Vec3 => [(z ? 74.5 : 35.5) - 78 * n, side * skin, z])),
);
const cellBox = (at: Vec3) => boxAt(at, port(Math.sign(at[1])), 76, 55, 20, 3);

/** One launch cell. Its mouth goes down in steps to the throat. */
function launchCell(b: HullBuilder, at: Vec3, clear: boolean) {
  const side = Math.sign(at[1]),
    f = place(k, at, port(side));
  const hoop = ([u, v, w]: number[]): Vec3[] => [f(-u, -v, w), f(u, -v, w), f(u, v, w), f(-u, v, w)];
  const rings: [number[], number, number?][] = [
    [[38.7, 28.2, -1], bed],
    [[38.7, 28.2, 1.6], block],
    [[38, 27.5, 2.3], edge],
    [[35, 25, 2.3], block],
    [[35, 25, -4], second],
    [[31, 22.8, -4], edge],
    [[31, 22.8, -9], second],
    [[26.6, 20.4, -9], edge],
    [[26.6, 20.4, -14], second],
    [[22, 18, -14], edge],
    [[22, 18, -15.5], bed],
    // The light of the works, round the hull that lies in it.
    [[22, 18, -16.7], seam, seamGlow],
    [[22, 18, -20], bed],
    [[35, 25, -20], bed],
    [[35, 25, -190], bed],
  ];
  for (let j = 1; j < rings.length; j++) {
    const [a, c] = [hoop(rings[j - 1][0]), hoop(rings[j][0])];
    for (let i = 0; i < 4; i++) b.quad(a[i], a[(i + 1) % 4], c[(i + 1) % 4], c[i], rings[j][1], rings[j][2]);
  }
  const [p, q, r, s] = hoop([35, 25, -190]);
  b.quad(p, q, r, s, bed);
  if (clear) return;

  // The frigate, with the lines of her own ram. Five metres of it stand out.
  const frigate = new Elsewhere(b, ([x, y, z]) => f(y, z, x - 70));
  ram(frigate, 1, {
    x: [57.4, 75],
    y: [13.9, 10.8],
    z: [
      [-10.5, 10.5],
      [-9.4, 5.4],
    ],
    courses: 2,
    ribs: 2,
  });
  bar(
    frigate,
    1,
    [
      [-75, 57.4],
      [-13, 13],
      [-10, 10],
    ],
    second,
  );
  // Four arms hold her in the throat.
  for (const s of sides) {
    sleeve(frigate, 1, [[51, 55], s > 0 ? [12, 22] : [-22, -12], [-2.4, 2.4]], 1, edge);
    sleeve(frigate, 1, [[51, 55], [-3, 3], s > 0 ? [9, 18] : [-18, -9]], 2, edge);
  }
}

// ── What is let into the skin ───────────────────────────────────────────

const guns = sides.map((side): Box => [
  [534, bow],
  [side * 65 - 7.8, side * 65 + 7.8],
  [98, 110.6],
]);
const hatches = sides.flatMap((side) =>
  [
    [2, 130],
    [7, 130],
    [44, 104],
    [46, 104],
  ].map(([i, y]) => ({ out: port(side), box: hatchBox([column(i), side * y, 0], port(side)) })),
);
const lasers: [Vec3, Vec3][] = sides.flatMap((side): [Vec3, Vec3][] => [
  ...[80, -40].map((z): [Vec3, Vec3] => [[column(2), side * 130, z], port(side)]),
  ...[22, 30].flatMap((i): [Vec3, Vec3][] => [
    [[column(i), side * 39, 170], crown],
    [[column(i), side * 39, -170], keel],
  ]),
  // In the three places the rows of cells leave free.
  [[98, side * skin, 20], port(side)],
  ...[60, -60].map((z): [Vec3, Vec3] => [[-222, side * skin, z], port(side)]),
  [[column(42), side * 91, 110], crown],
]);
const spares: [Vec3, number][] = [
  [[column(26), 0, 170], 38],
  [[column(42), 0, 110], 15],
];
const about = ([x, y, z]: Vec3, out: Vec3, r: number): Box =>
  [x, y, z].map((n, i) => (out[i] ? [n - 1, n + 1] : [n - r, n + r])) as Box;

/** `clear` shows her when all her frigates are out. */
export function geometry(clear = false) {
  const b = new HullBuilder();
  // The skin is stretched: most of it is bare.
  const patterns: Pattern[] = [...Array<Pattern>(8).fill('bare'), 'slab', 'slab', 'ports'];

  ram(b, k, {
    x: [bow + 0.4, 650],
    y: [52, 43],
    z: [
      [-19, 59],
      [-12, 52],
    ],
    ribs: 4,
  });
  const lengths = [0, ...splits, long];
  for (let n = 1; n < lengths.length; n++) {
    const from = lengths[n - 1];
    stack(b, k, {
      at: [front(from) + cell[0], 0, floor],
      layers: section(from, lengths[n]),
      cuts: [
        ...guns.map(([x, ...rest]): Box => [[x[0], x[1] + 5], ...rest]),
        ...hatches.map((h) => h.box),
        ...berths.map(cellBox),
      ],
      clear: [
        [
          [bow - 1, bow + 1],
          [-52, 52],
          [-20, 60],
        ],
        [
          [-641, -639],
          [-104, 104],
          [-50, 90],
        ],
        ...lasers.map(([at, out]) => about(at, out, 4)),
        ...spares.map(([at, size]) => about(at, crown, size / 2 + 1)),
      ],
      detail: 1,
      patterns,
      seed: `carrier ${from}`,
      light: 1.3,
      lit: [3, 2, 2],
    });
  }
  for (const i of splits) openSeam(b, i);
  for (const at of berths) launchCell(b, at, clear);
  for (const box of guns) trench(b, k, box, crown, [540, 572, 604]);
  for (const { box, out } of hatches) trapHatch(b, k, box, out);
  for (const [at, out] of lasers) pad(b, k, at, out, 7, 1);
  for (const [at, size] of spares) pad(b, k, at, crown, size, 1.4);
  // Eight small vents in the corners of the stern.
  for (const y of [-78, 78]) for (const z of [-32, 72]) vents(b, k, [-640, y, z], aft, [10, 10], 2, 1, 10);
  return b.geometry();
}
