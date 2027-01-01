// The film behind the homepage: the first voyage in one shot, wound on by the
// scrollbar. `beat` counts through it. At every even beat from 2 a chapter of
// the page begins, and the odd one after ends it:
//
//   0  Windfall leaves the dock  4  the Moon       8  a rock in the Belt
//   1  she lights her drives     5  she burns      9  the camera draws back
//   2  Highport and the Earth    6  Mars          10  the orbits are the badge
//   3  she burns                 7  the Belt       11  Windfall lies under it
//
// Out is along -z, up is y. Windfall is 24 units long, and the worlds stand
// far closer together than they are.

export type V3 = readonly [number, number, number];
type Marks<T> = readonly (readonly [beat: number, value: T])[];

export const LAST = 11;

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Through every mark without swinging past one: it slows down where the way turns back. */
export function follow(marks: Marks<number>, beat: number): number {
  const n = marks.length;
  if (beat <= marks[0][0]) return marks[0][1];
  if (beat >= marks[n - 1][0]) return marks[n - 1][1];
  let i = 0;
  while (marks[i + 1][0] < beat) i++;
  const slope = (k: number) => (marks[k + 1][1] - marks[k][1]) / (marks[k + 1][0] - marks[k][0]);
  const lean = (k: number) => {
    if (k <= 0 || k >= n - 1) return 0;
    const a = slope(k - 1),
      b = slope(k);
    if (a * b <= 0) return 0;
    const h0 = marks[k][0] - marks[k - 1][0],
      h1 = marks[k + 1][0] - marks[k][0];
    return (3 * (h0 + h1)) / ((2 * h1 + h0) / a + (h1 + 2 * h0) / b);
  };
  const [from, a] = marks[i],
    [to, b] = marks[i + 1];
  const h = to - from,
    u = (beat - from) / h,
    u2 = u * u,
    u3 = u2 * u;
  return (
    (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * h * lean(i) + (3 * u2 - 2 * u3) * b + (u3 - u2) * h * lean(i + 1)
  );
}

const split = (marks: Marks<V3>) => [0, 1, 2].map((k) => marks.map(([at, v]) => [at, v[k]] as const));
/** The same for a place: each of its three numbers goes its own way. */
const way = (marks: Marks<V3>) => {
  const axes = split(marks);
  return (beat: number): V3 => [follow(axes[0], beat), follow(axes[1], beat), follow(axes[2], beat)];
};

export interface World {
  name: 'earth' | 'moon' | 'mars' | 'ceres';
  at: V3;
  r: number;
  map: string;
  /** Turns the best side of its map to the camera. */
  turn: number;
  tip: number;
  /** The colour of its air, and how thick that is against the globe. */
  air: V3;
  thick: number;
  /** When it can be seen, in beats. */
  from: number;
  to: number;
}

export const WORLDS: readonly World[] = [
  {
    name: 'earth',
    at: [385, -225, 440],
    r: 300,
    map: '/bluemarble-2048.webp',
    turn: 2.6,
    tip: 0.35,
    air: [0.3, 0.68, 1],
    thick: 0.045,
    from: -1,
    to: 5.6,
  },
  {
    name: 'moon',
    at: [0, -278, -1664],
    r: 262,
    map: '/worlds/moon-film.webp',
    turn: 0.5,
    tip: 1.45,
    air: [0, 0, 0],
    thick: 0.001,
    from: 2.9,
    to: 5.9,
  },
  {
    name: 'mars',
    at: [430, -60, -3920],
    r: 400,
    map: '/worlds/mars-film.webp',
    turn: 0.9,
    tip: 0.3,
    air: [1, 0.52, 0.32],
    thick: 0.022,
    from: 4.9,
    to: 7.8,
  },
  {
    name: 'ceres',
    at: [205, 96, -6260],
    r: 150,
    map: '/worlds/ceres-film.webp',
    turn: 1.1,
    tip: 0.15,
    air: [0, 0, 0],
    thick: 0.001,
    from: 6.9,
    to: 10,
  },
];
/** How far out the ring of ports runs round the Earth. */
export const RING = WORLDS[0].r * 1.72;

/**
 * Globes in the order to paint them in: whatever another one can cover comes
 * first. The distance to the middle does not tell, as a big globe near by has
 * its middle far away. The length of the line that just touches it does.
 */
export function backToFront<T extends { at: V3; r: number }>(eye: V3, globes: readonly T[]) {
  const reach = ({ at, r }: T) => at.reduce((sum, v, i) => sum + (v - eye[i]) ** 2, 0) - r * r;
  return [...globes].sort((a, b) => reach(b) - reach(a));
}

/** The rock that gets the logo on it. Its cut face looks back along the way. */
export const CLAIM = { at: [0, 0, -5620] as V3, r: 13, face: 9.4 };

/** Phobos, with the yard on it. */
export const PHOBOS = { at: [104, 30, -3610] as V3, r: 30 };
/** Shackleton Port, over the Moon. */
export const PORT = { at: [58, 13, -1588] as V3 };

/** Where she is when the dock lets her go: over the Earth, as in the painting. */
const OUTSET: V3 = [286, 138, 427];
const ship = way([
  [0, OUTSET],
  [0.45, [284, 137, 424]],
  [0.8, [266, 128, 392]],
  [1.2, [204, 97, 282]],
  [1.6, [96, 45, 82]],
  [2, [0, 1, -112]],
  [2.5, [0, 0, -140]],
  [3, [0, 0, -176]],
  [3.5, [0, 0, -640]],
  [4, [0, 2, -1480]],
  [4.5, [0, -2, -1640]],
  [5, [2, 0, -1736]],
  [5.5, [0, 0, -2500]],
  [6, [-10, 0, -3230]],
  [6.5, [-30, 4, -3440]],
  [7, [-66, 8, -3640]],
  [7.5, [-40, 8, -4700]],
  [8, [-21, 13, -5652]],
  [8.5, [-22, 13.5, -5658]],
  [9, [-22, 14, -5660]],
]);
// She turns over to brake at Mars, and turns on round to burn again.
const yaw = [
  [5.36, 0],
  [5.66, Math.PI],
  [7.02, Math.PI],
  [7.24, 2 * Math.PI],
] as const;
const bank = [
  [0.45, 0],
  [1, 0.2],
  [1.6, -0.1],
  [2.3, -0.16],
  [3.2, 0],
  [4.4, 0.24],
  [5.1, 0],
  [7.2, 0],
  [7.45, 0.34],
  [7.7, -0.26],
  [8.1, -0.1],
] as const;
const thrust = [
  [0.2, 0.05],
  [0.5, 0.16],
  [0.86, 0.62],
  [1.2, 0.74],
  [1.7, 0.7],
  [2.2, 0.3],
  [3, 0.35],
  [3.12, 1],
  [3.95, 1],
  [4.15, 0.25],
  [4.95, 0.3],
  [5.05, 1],
  [5.32, 1],
  [5.38, 0],
  [5.64, 0],
  [5.72, 1],
  [6.9, 0.9],
  [7, 0],
  [7.24, 0],
  [7.3, 1],
  [7.7, 1],
  [7.86, 0.12],
  [10, 0.12],
] as const;

// The camera hangs by the ship: how far round from her stern to port, how
// high and how far off. Away from her it stands by itself. At first it sees
// her just as the picture of the dock does, so she can go from one to the other.
/** How long that lasts. */
export const ALIKE = 0.45;
const round = [
  [0, Math.PI / 2 + 0.13],
  [ALIKE, Math.PI / 2 + 0.13],
  [1.1, 1.16],
  [1.5, 1.3],
  [2, 1.84],
  [2.45, 2.2],
  [3, 2.55],
  [3.3, 0.9],
  [3.7, 0.12],
  [4, 0.35],
  [4.35, 2.62],
  [5, 2.92],
  [5.3, 1.75],
  [5.7, 1.35],
  [6, 0.75],
  [6.5, 0.85],
  [7, 1.05],
  [7.3, 0.3],
  [7.7, 0],
] as const;
const height = [
  [0, 0.2915],
  [ALIKE, 0.2915],
  [1.1, 0.2],
  [1.6, 0.19],
  [2, 0.14],
  [2.5, 0.17],
  [3, 0.1],
  [3.6, 0.16],
  [4, 0.24],
  [4.4, 0.17],
  [5, 0.13],
  [5.5, 0.16],
  [6, 0.1],
  [7, 0.05],
  [7.4, 0.2],
] as const;
const away = [
  [0, 74],
  [ALIKE, 74],
  [1.1, 31],
  [1.6, 30],
  [2, 32],
  [2.5, 31],
  [3, 27],
  [3.3, 62],
  [3.7, 40],
  [4, 40],
  [4.5, 33],
  [5, 30],
  [5.5, 40],
  [6, 46],
  [6.5, 50],
  [7, 40],
  [7.4, 44],
] as const;
/** She hangs a little under the middle of the picture at first. */
const under = [
  [0, 2.2],
  [ALIKE, 2.2],
  [1.2, 0],
] as const;
const held = [
  [7.62, 1],
  [8, 0],
] as const;
const stand = way([
  [7.6, [-6, 10, -5470]],
  [8, [-9, 5, -5561]],
  [8.5, [-3, 2.4, -5567]],
  [9, [3, 1.4, -5570]],
]);
// The height of the view in degrees. Wide is fast.
const lens = [
  [0, 19.9],
  [ALIKE, 19.9],
  [1.1, 48],
  [1.5, 48],
  [2, 40],
  [3, 38],
  [3.4, 66],
  [3.8, 58],
  [4.2, 42],
  [5, 42],
  [5.3, 60],
  [6, 42],
  [7, 42],
  [7.35, 70],
  [7.7, 62],
  [8.1, 40],
] as const;
const roll = [
  [ALIKE, 0],
  [1.2, 0.07],
  [2.4, -0.1],
  [3.2, 0.06],
  [4.4, -0.08],
  [5.2, 0.1],
  [6.2, -0.12],
  [7, 0.08],
  [7.4, -0.22],
  [7.7, 0.16],
  [8.1, 0],
] as const;
/** The words stand at one side, so the picture moves to the other: -1 is left. */
const shift = [
  [1.7, 0],
  [2.2, 1],
  [3, 1],
  [3.4, 0],
  [3.9, 0],
  [4.2, -1],
  [5, -1],
  [5.3, 0],
  [5.9, 0],
  [6.2, 1],
  [7, 1],
  [7.3, 0],
  [7.8, 0],
  [8.15, -1],
  [9, -1],
  [9.3, 0],
] as const;
const sun = way([
  // Where the lamps of the dock are, seen from the camera.
  [0, [-0.39, 0.74, -0.555]],
  [ALIKE, [-0.39, 0.74, -0.555]],
  [1.2, [-0.86, 0.42, 0.06]],
  [2.2, [-0.86, 0.42, -0.12]],
  [3.2, [-0.86, 0.4, -0.06]],
  [4, [-0.82, 0.34, 0.12]],
  [5, [-0.84, 0.3, -0.16]],
  [5.8, [-0.86, 0.36, -0.2]],
  [6.9, [-0.86, 0.35, -0.3]],
  [7.4, [-0.76, 0.42, 0.2]],
  [8, [-0.66, 0.5, 0.42]],
  [10, [-0.66, 0.5, 0.42]],
]);
/** How fast the dust goes by between the ports. */
const cruise = [
  [0.3, 0],
  [0.6, 0.06],
  [1.2, 0.8],
  [1.5, 0.7],
  [2.1, 0.06],
  [3, 0.06],
  [3.3, 1],
  [3.75, 1],
  [4.1, 0.05],
  [5, 0.05],
  [5.25, 1],
  [5.7, 0.6],
  [6.05, 0.05],
  [7, 0.05],
  [7.35, 0.9],
  [7.65, 0.8],
  [7.95, 0.03],
] as const;

const plus = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mix = (a: V3, b: V3, t: number): V3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
export const length = (a: V3) => Math.hypot(a[0], a[1], a[2]);

/** How far out the last shot is, against where it began. It ends with the rock as small as a grain. */
export const DRAWN = 900;

export function filmAt(beat: number) {
  const at = ship(beat),
    a = follow(round, beat),
    h = follow(height, beat),
    d = follow(away, beat),
    by = follow(held, beat);
  const near = plus(at, [-Math.sin(a) * Math.cos(h) * d, Math.sin(h) * d, Math.cos(a) * Math.cos(h) * d]);
  let eye = mix(stand(beat), near, by);
  const aim = mix([0, 0, CLAIM.at[2]], plus(at, [0, follow(under, beat), 0]), by);
  // The last shot backs away from the rock, up over the plane the Belt lies in.
  const back = smooth(9, 10, beat);
  if (back > 0) {
    const from = plus(eye, CLAIM.at, -1),
      far = length(from) * DRAWN ** back;
    const flat = Math.hypot(from[0], from[2]),
      rise = Math.atan2(from[1], flat) * (1 - back) + 0.47 * back;
    eye = plus(CLAIM.at, [
      (from[0] / flat) * Math.cos(rise) * far,
      Math.sin(rise) * far,
      (from[2] / flat) * Math.cos(rise) * far,
    ]);
  }
  return {
    ship: at,
    yaw: follow(yaw, beat),
    bank: follow(bank, beat),
    thrust: follow(thrust, beat),
    eye,
    aim,
    lens: follow(lens, beat),
    roll: follow(roll, beat) - 0.384 * back,
    shift: follow(shift, beat),
    sun: sun(beat),
    cruise: follow(cruise, beat),
  };
}
export type Shot = ReturnType<typeof filmAt>;

/** Half the height of the picture at a distance of one. A tall window would cut her off at both ends, so there the view gets wider. */
export const opening = (lens: number, wide: number, high: number) =>
  Math.tan((lens * Math.PI) / 360) * Math.max(1, (1.25 * high) / wide) ** 0.76;

/** When she is where the film has her, and when the dock has faded away round her. */
export const OVER = 0.25,
  FADED = 0.42;
/** Where she is in a picture of this size while she leaves the dock: her middle, and the size of one unit of her shape. */
export function outsetIn(wide: number, high: number) {
  const { ship: at, eye, aim, lens } = filmAt(0),
    focal = high / 2 / opening(lens, wide, high);
  const far = length(plus(aim, eye, -1)),
    ahead = plus([0, 0, 0], plus(aim, eye, -1), 1 / far),
    to = plus(at, eye, -1);
  const deep = to[0] * ahead[0] + to[1] * ahead[1] + to[2] * ahead[2],
    level = Math.hypot(ahead[0], ahead[2]);
  // Up in the picture, for a camera that is not tilted to a side.
  const up: V3 = [(-ahead[0] * ahead[1]) / level, level, (-ahead[2] * ahead[1]) / level];
  const rise = to[0] * up[0] + to[1] * up[1] + to[2] * up[2];
  return { x: wide / 2, y: high / 2 - (rise / deep) * focal, size: focal / deep };
}

/** Kilometres home at a beat. These are the mean distances from the Earth. */
const KM = [
  [2.95, Math.log(400)],
  [4.3, Math.log(384_400)],
  [5, Math.log(384_400)],
  [6.3, Math.log(225e6)],
  [7, Math.log(225e6)],
  [8.2, Math.log(428e6)],
] as const;
export const homeward = (beat: number) => Math.exp(follow(KM, beat));

/** How a distance is said: 384,400 km, or 225 million km. */
export function sayDistance(km: number) {
  if (km >= 1e6) return `${(km / 1e6).toFixed(km < 1e7 ? 1 : 0)} million km`;
  const step = km < 1000 ? 10 : 100;
  return `${(Math.round(km / step) * step).toLocaleString('en-US')} km`;
}
/** How long a word takes to get home, at the speed of light. */
export function sayDelay(km: number) {
  const s = km / 299_792.458;
  if (s < 0.1) return 'no delay';
  if (s < 60) return `${s.toFixed(1)} s`;
  const whole = Math.round(s);
  return `${Math.floor(whole / 60)} min ${String(whole % 60).padStart(2, '0')} s`;
}

/** A place on the page, and the beat of the film that belongs to it. */
export type Anchor = readonly [scroll: number, beat: number];
/**
 * On the way between two chapters the camera is not equally busy all the time:
 * it passes the whole ship in a moment, and then there is a long stretch of
 * dark. So the busy moments get more of the scrollbar, and the empty ones less.
 * Each mark says how much of that way lies behind at a beat.
 */
const PACE: Marks<number> = [
  // The dock lets her go, and then she is off.
  [0.3, 0.36],
  [0.62, 0.7],
  [1.5, 0.48],
  // Away from the Earth, and down to the Moon.
  [3.15, 0.23],
  [3.72, 0.52],
  // Away from the Moon, and round to Mars.
  [5.2, 0.36],
  [5.75, 0.7],
  // Past Mars. Then the camera goes by the whole length of her.
  [7.3, 0.27],
  [7.6, 0.42],
  [7.76, 0.74],
  // Back through the rocks.
  [9.18, 0.2],
  [9.46, 0.54],
];
/** The places on the page between two anchors where the film goes faster or slower. */
export const paced = (anchors: readonly Anchor[]): Anchor[] =>
  anchors.flatMap(([y, beat], i): Anchor[] => {
    const next = anchors[i + 1];
    if (!next) return [[y, beat]];
    const between = PACE.filter(([at]) => at > beat && at < next[1]);
    return [[y, beat], ...between.map(([at, share]): Anchor => [y + (next[0] - y) * share, at])];
  });
/** The beat for a place on the page. It runs evenly from one anchor to the next. */
export function beatAt(anchors: readonly Anchor[], scroll: number): number {
  const way = anchors.filter(([y], i) => i === anchors.length - 1 || y < anchors[i + 1][0]),
    n = way.length;
  if (n < 2) return way[0]?.[1] ?? 0;
  if (scroll <= way[0][0]) return way[0][1];
  if (scroll >= way[n - 1][0]) return way[n - 1][1];
  // A chapter lasts longer than the way to the next one, and the change from one pace to the other is
  // a gentle one. At both ends the way goes on in thought, so that it does not begin or stop slowly.
  const past = ([y, a]: Anchor, [z, b]: Anchor): Anchor => [2 * y - z, 2 * a - b];
  return follow([past(way[0], way[1]), ...way, past(way[n - 1], way[n - 2])], scroll);
}
