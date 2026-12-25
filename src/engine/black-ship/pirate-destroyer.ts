import type { Vec3 } from '../../lib/astro/kepler';
import { random } from '../../lib/world/random';
import { rod, spread } from '../fitting/shapes';
import { sides } from '../hull-kit';
import { yard, type Yard } from '../new-species/craft-kit';
import { container } from './civil-kit';
import {
  box, burner, cage, CROWN, eye, festoon, KEEL, level, mast, paint, panes, plated, plumbing, PORT, raised, scatter, scrawl, seat, slab, STARBOARD, tank, warned, type Row,
} from './pirate-kit'; // prettier-ignore

// The pirate destroyer, 620 m, in metres. She is a container freighter still:
// a long spine with a frame for every container. Some frames hold containers,
// most hold armor with a gun on top, one has a fuel tank and one is empty.
const spine: Row[] = [
  [54, 0, 15, 14, -18, 4, 4],
  [506, 0, 15, 14, -18, 4, 4],
];
const plow: Row[] = [
  [3.6, -3, 46, 14, -46, 13, 13],
  [15, -3, 59, 24, -55, 15, 15],
  [40, 0, 57, 22, -53, 13, 13],
  [58, 0, 26, 16, -26, 7, 7],
];
const engineRoom: Row[] = [
  [494, 0, 44, 26, -34, 10, 10],
  [512, 0, 72, 40, -46, 14, 14],
  [566, 0, 74, 42, -46, 14, 14],
  [580, 0, 66, 34, -40, 12, 12],
];
const bridge: Row[] = [[504, -14, 26, 52, 36, 6, 7], [512, -14, 32, 60, 36, 7, 8], [552, -14, 32, 60, 36, 7, 8], [562, -14, 26, 52, 36, 6, 7]]; // prettier-ignore
const black = [paint.oil, paint.oil, paint.soot, paint.tar, paint.rust] as const,
  rust = [paint.rust, paint.ember, paint.rust, paint.tar, paint.oil] as const;

/** A frame for one container, 52 m long: eight bars and the arms that tie it to the spine. */
const LONG = 52,
  WIDE = 42;
type Cell = [s: number, column: number, holds: 'box' | 'armor' | 'gun' | 'tank' | 'none', seed: number];
/** Columns count out from the spine, port side first: 1 is beside it and 2 is outside of that. */
const cells: Cell[] = [
  [66, 1, 'armor', 1], [66, -1, 'gun', 2], [66, -2, 'armor', 3],
  [126, 1, 'gun', 4], [126, -1, 'box', 5], [126, 2, 'armor', 6],
  [186, 1, 'armor', 7], [186, -1, 'gun', 8], [186, -2, 'gun', 9], [186, 2, 'gun', 10],
  [246, 1, 'gun', 11], [246, -1, 'none', 12], [246, 2, 'box', 13],
  [306, 1, 'box', 14], [306, -1, 'gun', 15], [306, -2, 'armor', 16], [306, 2, 'gun', 17],
  [366, 1, 'gun', 18], [366, -1, 'armor', 19], [366, -2, 'gun', 20],
  [426, 1, 'armor', 21], [426, -1, 'gun', 22], [426, 2, 'tank', 23], [426, -2, 'box', 24],
]; // prettier-ignore
const middle = (column: number) => Math.sign(column) * (18 + WIDE / 2 + (Math.abs(column) - 1) * (WIDE + 5));
/** The height of the floor and the top of a cell. A box with a gun stands higher than the rest. */
const FLOOR = -22,
  top = (holds: Cell[2]) => (holds === 'gun' ? 25 : 18);

function frame({ x, pen }: Yard, s: number, v: number) {
  const [a, b] = [v - WIDE / 2 - 1, v + WIDE / 2 + 1],
    [low, high] = [FLOOR - 1.5, 19.5];
  for (const w of [a, b]) {
    for (const z of [low, high]) rod(pen, [x(s - 1), w, z], [x(s + LONG + 1), w, z], 1, paint.ember, { n: 4 });
    for (const e of [s - 1, s + LONG / 2, s + LONG + 1]) rod(pen, [x(e), w, low], [x(e), w, high], 0.9, paint.ember, { n: 4 }); // prettier-ignore
  }
  const inner = Math.sign(v) * 12;
  for (const e of [s + 5, s + LONG - 5])
    for (const z of [low, 6]) rod(pen, [x(e), inner, z * 0.6], [x(e), v + (Math.sign(v) * WIDE) / 2, z], 1.3, paint.steel, { n: 6 }); // prettier-ignore
}

export function geometry() {
  const y = yard(620),
    { x } = y,
    keel = box(y, spine),
    ram = box(y, plow),
    stern = box(y, engineRoom, 0.8);
  plated(y, keel, { seed: 'destroyer spine', size: [46, 22], thick: 1, tints: black, holes: 0.2, mended: 0, ends: false }); // prettier-ignore
  plated(y, ram, { seed: 'destroyer bow', size: [27, 20], thick: 1.7, tints: black, holes: 0.03, mended: 0.3 });
  plated(y, stern, { seed: 'destroyer stern', size: [31, 22], thick: 1.4, tints: rust });

  // ── The frames and what is in them ──
  const roll = random('destroyer cargo');
  for (const [s, column, holds, seed] of cells) {
    const v = middle(column),
      high = top(holds);
    frame(y, s, v);
    if (holds === 'box') {
      // An old container, still shut.
      const tint = [paint.sand, paint.olive, paint.ember, paint.ash][seed % 4];
      container(y, [s, s + LONG], [v, (FLOOR + 17) / 2], [WIDE - 1, 17 - FLOOR], { tint, ribs: 6, bar: 1.5 });
    } else if (holds === 'tank') {
      for (const [e, r] of [[-10.4, 9.6], [10.4, 8.6]]) tank(y, [s + 1, s + LONG - 1], [v + e, -6], r, e < 0 ? paint.moss : paint.sand, 16); // prettier-ignore
    } else if (holds !== 'none') {
      const form = box(y, [
        [s + 1, v, WIDE / 2, high, FLOOR, 4, 5],
        [s + LONG - 1, v, WIDE / 2, high, FLOOR, 4, 5],
      ]);
      const burnt = roll() < 0.3;
      plated(y, form, { seed: `cell ${seed}`, size: [21, 19], thick: 1.3, tints: burnt ? [paint.soot, paint.oil, paint.soot] : roll() < 0.4 ? rust : black, holes: 0.05, mended: 0.16 }); // prettier-ignore
      scatter(y, form, { seed: `cell junk ${seed}`, count: 3, span: [s + 5, s + LONG - 5], size: [1.6, 4], on: [PORT, 1, 3, STARBOARD, KEEL], tints: rust, lift: 1.4 }); // prettier-ignore
    }
  }

  // ── The bow: a plate to ram with, and red lamps on it ──
  const front = level(y, 0, -3, -14);
  slab(y, front, [0, 3], [-30, 30], [-13, -7], paint.steel);
  slab(y, front, [0.6, 3], [-30, 30], [9, 13], paint.rust);
  for (const [b, c, r] of [
    [-26, 21, 1.7],
    [-18, 22, 2.2],
    [-9, 20.4, 1.7],
    [1, 22, 2.6],
    [12, 21, 1.9],
    [23, 21.6, 2.2],
  ])
    // prettier-ignore
    eye(y, (i, j, k) => front(2.6 - k, b + i, c + j), r, paint.alarm, 2);
  warned(y, (i, j, k) => front(1.2 - k, i, -17 + j), 46, 4.6, 0.6);

  // ── The stern ──
  const house = box(y, bridge, 0.1);
  plated(y, house, { seed: 'destroyer bridge', size: [18, 12], thick: 1.1, tints: black, holes: 0.04 });
  panes(y, house, CROWN, [504, 512], [0.18, 0.32, 0.46, 0.6, 0.74, 0.88], { seed: 'destroyer bridge', pitch: 4, size: [2, 4], lit: 0.8, lift: 1.7 }); // prettier-ignore
  for (const side of [PORT, STARBOARD]) {
    panes(y, house, side, [513, 551], [0.3, 0.7], {
      seed: `bridge ${side}`,
      pitch: 4.6,
      size: [2, 1.5],
      lit: 0.5,
      lift: 1.6,
    });
    panes(y, stern, side, [514, 564], [0.3, 0.7], {
      seed: `stern ${side}`,
      pitch: 5,
      size: [2, 1.5],
      lit: 0.3,
      lift: 2,
    });
  }
  const fire = 0x35d6c4,
    core = 0xe2fffa;
  for (const [v, z, r, cowl] of [[-46, -8, 16, paint.rust], [0, -5, 24, paint.oil], [45, -8, 17, paint.tar]]) burner(y, [556, 620], [v, z], r, { fire, core, cowl, n: 26 }); // prettier-ignore

  // ── Seats, cages and pipes ──
  for (const [s, column, caged] of turrets) {
    const p = level(y, s + LONG / 2, middle(column), 25);
    seat(y, p, 7.4, 2.8);
    if (caged) cage(y, p, 15, 5, 1);
  }
  // The Raider bay stands on a steel foot, for four plates of the deck meet under its middle.
  slab(y, level(y, 452, 39, 18), [-9, 9], [-9, 9], [-0.6, 1.1], paint.steel);
  for (const [s, v, z, out] of small) seat(y, level(y, s, v, z, out), 2.8, 3);
  plumbing(y, stern, { seed: 'destroyer pipes', count: 6, span: [512, 566], on: [1, 3], r: 1.1, lift: 1.8 }); // prettier-ignore
  plumbing(y, keel, { seed: 'spine pipes', count: 4, span: [64, 500], on: [KEEL, 5, 7], r: 1.3, lift: 1.4 });
  scatter(y, stern, { seed: 'destroyer junk', count: 34, span: [512, 566], size: [2, 5], on: [PORT, 1, 3, STARBOARD, 5, 7], tints: rust, lift: 1.6, clear: (_, side, v) => (side !== PORT && side !== STARBOARD) || Math.abs(v - 0.5) > 0.3 }); // prettier-ignore

  // ── Masts in all directions ──
  const masts: [foot: Vec3, tip: Vec3, r: number][] = [
    [[530, -10, 60], [536, -8, 74], 1],
    [[520, -36, 56], [504, -62, 73], 0.8],
    [[546, 10, 58], [566, 40, 72], 0.8],
    [[34, 40, 18], [16, 62, 46], 0.9],
    [[30, -44, 18], [14, -70, 40], 0.8],
    [[48, 10, 18], [44, 14, 58], 0.9],
    [[40, 22, -50], [22, 44, -65], 0.8],
    [[540, -40, -42], [566, -72, -63], 0.8],
    [[530, 34, -42], [512, 60, -60], 0.7],
    [[250, 104, -16], [236, 121, -48], 0.8],
    [[390, -104, -14], [410, -121, -46], 0.8],
    [[210, -104, 22], [196, -120, 52], 0.8],
  ];
  for (const [i, [foot, tip, r]] of masts.entries()) mast(y, [x(foot[0]), foot[1], foot[2]], [x(tip[0]), tip[1], tip[2]], r, { bars: 3, lamp: i % 3 ? undefined : paint.alarm, seed: `destroyer ${i}` }); // prettier-ignore
  festoon(y, [x(44), 14, 56], [x(520), -30, 58], 1.2, 10, { sag: 0.02 });
  // Yellow bands on the spine, where a crane may lift it.
  for (const s of spread(8, 60, 500))
    slab(y, raised(keel.on(s, CROWN), 0), [-2, 2], [-13, 13], [0, 2.2], paint.warning);
  for (const side of sides) tank(y, [64, 118], [side * 8, -26], 6.4, side > 0 ? paint.ember : paint.ash, 12);

  // ── Words ──
  scrawl(y, 'SNORB', stern.on(539, PORT, 0.5), 15, { way: -1, lift: 2.4 });
  scrawl(y, 'ZUGG', stern.on(539, STARBOARD, 0.5), 17, { lift: 2.4 });
  return y.done();
}
/** The cells with a seat for a large turret on top: station, column, and whether it has a cage. */
const turrets = [
  [66, -1, 1],
  [126, 1, 1],
  [186, 2, 0],
  [186, -2, 0],
  [246, 1, 0],
  [186, -1, 0],
  [306, -1, 1],
  [306, 2, 0],
  [366, 1, 0],
  [366, -2, 0],
];
/** The small seats: station, y, height of the skin, and which way it looks. */
const small = [
  [27, 24, 22.5, 1],
  [27, -30, 22.5, 1],
  [27, 24, -54, -1],
  [27, -30, -54, -1],
  [524, 44, 40, 1],
  [550, 44, 41, 1],
  [530, -30, -46, -1],
  [530, 30, -46, -1],
];
