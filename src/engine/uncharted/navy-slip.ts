import { StationKit, type P } from '../station-kit';
import { blink, coat, lamp, steady, weld } from './navy-ships';

// The next carrier of the Yorktown class, the Hornet, as far as she is built. She
// lies on a raft at the east end of Norfolk with her stern to the quay. Her stern
// is plated and has most of its flight deck, further on the plates stop, and the
// bow is only frames. Metres, in the frame of the harbor: x along it, y north, z up.

const haze = 0x929ca3,
  pale = 0xb8c0c6,
  steel = 0x6f7a83,
  tar = 0x23272d,
  deck = 0x3a4148,
  primer = 0x9c4a33,
  zinc = 0x8f9558,
  yellow = 0xf0b72f,
  orange = 0xe0752a,
  amber = 0xffb04a,
  flood = 0xfff0cf,
  spark = 0xbfe2ff,
  red = 0xff3b22;

/** The room it takes: along the quay, and how far south of its edge. */
export const SLIP = { x0: 1306, x1: 1694, long: 1040 };
const X = 1490,
  LONG = 930,
  BAYS = 30,
  STERN = 60;
/** Her sides from the keel up: how high, and how wide against the widest of the hull. The last is the flight deck. */
const sides = [
  [-22, 0.4],
  [-14, 0.84],
  [2, 1],
  [24, 1],
  [46, 1.06],
  [68, 1.3],
  [86, 0],
] as const;
const HANGAR = 46,
  TOP = 86;
const ease = (t: number) => {
  const v = Math.max(0, Math.min(1, t));
  return v * v * (3 - 2 * v);
};
/** Half as wide as she is, so far from her stern, from 0 to 1, at one of her sides. */
function half(u: number, side: number) {
  const hull = 60 * (0.78 + 0.22 * ease(u / 0.14)) * (1 - 0.94 * Math.max(0, (u - 0.62) / 0.38) ** 1.8);
  const top = 112 - 46 * ease((u - 0.66) / 0.34);
  return side === sides.length - 1 ? top : Math.min(top, hull * sides[side][1] + (side > 3 ? 8 * (side - 3) : 0));
}
/** Always the same throw of the dice. */
const dice = (a: number, b: number) => {
  const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/** A crane on two portals that straddles her, with what hangs on it. */
function goliath(k: StationKit, y: number, tall: number, at: number) {
  const x0 = X - 150,
    x1 = X + 150;
  for (const x of [x0, x1]) {
    for (const s of [-1, 1]) k.tube([x, y + s * 34, -30], [x, y + s * 9, tall], 6.5, yellow, { sides: 6 });
    for (const z of [0.3, 0.62])
      k.tube([x, y - 28 + 24 * z, tall * z], [x, y + 28 - 24 * z, tall * z], 4, yellow, { sides: 4 });
    k.box(x, y, -32, 18, 88, 12, tar);
  }
  for (const s of [-1, 1])
    k.truss([x0 - 28, y + s * 13, tall + 12], [x1 + 28, y + s * 13, tall + 12], 22, yellow, { bays: 14, rod: 2.6 });
  k.box(at, y, tall + 26, 44, 46, 18, pale);
  k.box(at, y - 24, tall + 26, 34, 2, 9, amber, 0, 1.2);
  for (const x of [x0 - 30, x1 + 30]) k.patch(lamp(x, y, tall + 32, 4), red, blink(y / 700), true);
  for (const s of [-1, 1]) k.patch(lamp(X + s * 70, y - 16, tall - 2, 3.4), flood, steady, true);
  return (z: number, wide: number) => {
    for (const s of [-1, 1]) k.tube([at + s * 9, y, tall + 10], [at + s * wide, y, z], 1, tar, { sides: 3 });
  };
}

export function navySlip(edge: number) {
  const k = new StationKit(0.6);
  const along = (u: number) => edge - STERN - u * LONG;
  const spot = (u: number, side: number, s: number, inner = 0): P => [
    X + s * half(u, side) * (1 - inner),
    along(u),
    sides[side][0] + (side ? 0 : inner * 20),
  ];
  // The raft: two long floats with lamps, beams between them, and the blocks that she rests on.
  for (const s of [-1, 1]) {
    k.box(X + s * 148, edge - SLIP.long / 2, -44, 46, SLIP.long, 18, steel);
    k.box(X + s * 127, edge - SLIP.long / 2, -36, 4, SLIP.long, 6, yellow);
    for (let i = 0; i < 9; i++)
      k.patch(
        lamp(X + s * 166, edge - 60 - i * 115, -30, 3),
        i % 2 ? amber : flood,
        i % 2 ? blink(i * 0.11) : steady,
        true,
      );
  }
  for (let i = 0; i <= 11; i++) k.box(X, edge - 24 - i * 90, -50, 340, 20, 14, i % 3 ? steel : tar);
  for (let i = 0; i < 16; i++) k.box(X, along((i + 0.5) / 16), -33, 40, 14, 20, i % 2 ? primer : tar);

  // Her frames, and the plates on them: six strakes at the stern, fewer and fewer on the way to the bow.
  const strakes = sides.length - 1;
  const plated = (bay: number, strake: number, s: number) =>
    strake < strakes * 1.32 - (bay / BAYS) * 9.4 + 1.5 * dice(bay * 7 + strake, s + 2);
  for (let i = 0; i <= BAYS; i++) {
    const u = i / BAYS,
      tone = i % 4 === 2 ? zinc : primer;
    const row = (shift: number, inner: number) =>
      [-1, 1].flatMap((s) => {
        const ribs = sides.map((_, side): P => {
          const [x, y, z] = spot(u, side, s, inner);
          return [x, y + shift, z];
        });
        return s < 0 ? ribs.reverse() : ribs;
      });
    k.patch([row(-1.6, 0), row(1.6, 0)], tone, 0, false, true);
    k.patch([row(0, 0), row(0, 0.11)], tone, 0, false, true);
    // A beam under each deck, and some bulkheads.
    for (const [side, thick] of [
      [4, 3.4],
      [6, 4],
    ] as const)
      k.box(X, along(u), sides[side][0] - 3, 2 * half(u, side), thick, 5, tone);
    if (i % 5 === 0 && i < BAYS)
      k.patch([row(0, 0).slice(2, -2), row(0, 1).slice(2, -2)], i < 12 ? haze : primer, 0, false);
  }
  for (let i = 0; i < BAYS; i++)
    for (const s of [-1, 1])
      for (let j = 0; j < strakes; j++) {
        const a = i / BAYS,
          b = (i + 1) / BAYS;
        if (!plated(i, j, s)) continue;
        const coatOf = dice(i * 3 + j, s);
        k.quad(
          spot(a, j, s),
          spot(b, j, s),
          spot(b, j + 1, s),
          spot(a, j + 1, s),
          // The red of her bottom, her gray where it is painted, and the first coat where it is not.
          j < 2 ? 0x7c3327 : i < 9 && coatOf < 0.82 ? haze : coatOf < 0.5 ? zinc : coatOf < 0.8 ? steel : primer,
        );
      }
  // Stringers along her bow, where nothing covers them.
  for (const s of [-1, 1])
    for (const side of [1, 3, 4, 6])
      k.pipe(
        Array.from({ length: 13 }, (_, i) => spot(0.48 + (0.52 * i) / 12, side, s)),
        1.8,
        side % 2 ? steel : zinc,
        { sides: 3 },
      );
  // The decks as far as they are laid.
  for (let i = 0; i < BAYS; i++)
    for (const [z, far, tone] of [
      [HANGAR, 21, tar],
      [TOP, 14, deck],
    ] as const)
      for (let j = 0; j < 4; j++) {
        if (i + 2.6 * dice(i * 5 + j, z) > far || (z === TOP && j === 3 && (i === 5 || i === 6))) continue;
        const a = i / BAYS,
          b = (i + 1) / BAYS,
          side = z === TOP ? 6 : 4,
          share = (n: number) => -1 + n / 2;
        k.quad(
          [X + share(j) * half(a, side), along(a), z],
          [X + share(j + 1) * half(a, side), along(a), z],
          [X + share(j + 1) * half(b, side), along(b), z],
          [X + share(j) * half(b, side), along(b), z],
          z === TOP && dice(i, j + 9) > 0.78 ? primer : tone,
        );
      }
  // The first of her landing lines are on.
  for (const x of [-46, -10])
    k.quad(
      [X + x, along(0.01), TOP + 0.3],
      [X + x + 3, along(0.01), TOP + 0.3],
      [X + x + 3, along(0.34), TOP + 0.3],
      [X + x, along(0.34), TOP + 0.3],
      pale,
      coat(1),
    );
  // Scaffolding down both sides.
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 24; i++) {
      const y = along(0.16 + (0.84 * i) / 24);
      k.tube([X + s * 120, y, -36], [X + s * 120, y, 96], 1.3, yellow, { sides: 3 });
      if (i < 24)
        k.tube([X + s * 120, y, i % 2 ? 8 : 52], [X + s * 120, y - (0.84 * LONG) / 24, i % 2 ? 52 : 8], 1, yellow, {
          sides: 3,
        });
    }
    for (const z of [8, 52, 94]) k.box(X + s * 122, along(0.58), z, 9, 0.84 * LONG, 1.6, steel);
  }
  // Two cranes: one lowers her island, the other a piece of her bow.
  const island = goliath(k, along(0.3), 262, X + 78);
  const iy = along(0.3);
  k.pod(X + 78, iy, 150, 34, 92, 30, haze, { along: 'y', round: 0.2, bevel: 4 });
  k.pod(X + 78, iy - 6, 176, 28, 62, 24, haze, { along: 'y', round: 0.2, bevel: 4 });
  for (const s of [-1, 1]) k.box(X + 78 + s * 14.4, iy - 6, 180, 0.8, 50, 6, amber, 0, 1.1);
  k.box(X + 78, iy - 37.4, 180, 20, 0.8, 6, amber, 0, 1.1);
  k.box(X + 78, iy, 133, 36, 94, 5, primer);
  k.tube([X + 78, iy + 10, 186], [X + 78, iy + 10, 222], 2.4, pale, { sides: 5 });
  island(189, 12);
  const bow = goliath(k, along(0.79), 236, X - 20);
  const by = along(0.79);
  for (const y of [-26, 0, 26]) k.box(X - 20, by + y, 136, 92, 3.5, 34, y ? primer : zinc);
  for (const s of [-1, 1]) k.box(X - 20 + s * 44, by, 136, 3, 56, 34, s > 0 ? zinc : primer);
  k.box(X - 20, by, 119, 92, 56, 3, tar);
  bow(154, 40);
  k.box(X + 148, along(0.9), -28, 30, 60, 14, orange);
  k.box(X - 148, along(0.52), -28, 30, 90, 10, primer);
  // And everybody who welds.
  for (const [n, u, side, s] of [
    [0, 0.36, 3, -1],
    [2, 0.44, 5, 1],
    [3, 0.52, 2, -1],
    [5, 0.6, 4, 1],
    [6, 0.68, 6, -1],
    [8, 0.78, 3, -1],
    [9, 0.9, 5, 1],
    [4, 0.97, 4, -1],
  ])
    k.patch(lamp(...spot(u, side, s), 2.2), spark, weld(n), true);
  for (const u of [0.42, 0.56, 0.7, 0.84])
    for (const s of [-1, 1]) k.patch(lamp(X + s * 120, along(u), 99, 2.4), s > 0 ? amber : flood, steady, true);
  return k.geometry();
}
