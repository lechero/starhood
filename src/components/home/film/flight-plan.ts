// The film behind the homepage: the first voyage in one shot, wound on by the
// scrollbar. `beat` counts through it. At every even beat from 2 a chapter of
// the page begins, and the odd one after ends it:
//
//   0  the dock sinks away        6  Mars             12  a rock is prospected
//   1  the Moon comes up ahead    7  on to Ceres      13  its face is sawn flat
//   2  Highport and the Earth     8  Occator          14  the logo goes on it
//   3  she burns                  9  into the Belt    15  the camera draws back
//   4  the Moon                  10  she listens      16  the orbits are the badge
//   5  she burns                 11  on to the rock   17  Windfall lies under it
//
// Out is along -z, up is y. Windfall is 24 units long, and the worlds stand
// far closer together than they are.

export type V3 = readonly [number, number, number];
type Marks<T> = readonly (readonly [beat: number, value: T])[];

export const LAST = 17;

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
  /** She goes out past it, and sees it again from another side: from then on it stands here. */
  again?: Pick<World, 'at' | 'r' | 'turn' | 'tip' | 'from' | 'to'>;
}

/** Where she lies at Occator Exchange. The station stands out from her port side. */
export const BERTH: V3 = [-10, 6, -5600];
/** The rock that gets the logo on it. Its cut face looks back along the way. */
export const CLAIM = { at: [0, 0, -7900] as V3, r: 13, face: 9.4 };
/** A place counted from that rock. */
const rock = (x: number, y: number, z: number): V3 => [CLAIM.at[0] + x, CLAIM.at[1] + y, CLAIM.at[2] + z];

export const WORLDS: readonly World[] = [
  {
    name: 'earth',
    at: [385, -225, 440],
    r: 300,
    map: '/bluemarble-2048.webp',
    turn: -1.54,
    tip: -0.6,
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
    turn: 2.75,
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
    turn: 3.71,
    tip: 0.3,
    air: [1, 0.52, 0.32],
    thick: 0.022,
    from: 4.9,
    to: 7.8,
  },
  {
    name: 'ceres',
    // Under the station, with the bright salt of Occator up.
    at: [BERTH[0] - 620, BERTH[1] - 820, BERTH[2] - 620],
    r: 620,
    map: '/worlds/ceres-film.webp',
    turn: 2.33,
    tip: 0.642,
    air: [0, 0, 0],
    thick: 0.001,
    from: 7.02,
    to: 9.85,
    // Behind the rock.
    again: { at: rock(205, 96, -640), r: 150, turn: 2.65, tip: 0.15, from: 11.35, to: 16 },
  },
];
const after = new Map(WORLDS.map((world) => [world, world.again && { ...world, ...world.again }]));
/** A world as it stands at a beat. */
export const standing = (world: World, beat: number): World => {
  const next = after.get(world);
  return next && beat >= next.from ? next : world;
};
/** Every globe in every place it stands at. */
export const PLACES = WORLDS.flatMap((world) => [world, after.get(world) ?? []].flat());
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

/** Phobos, with the yard on it. */
export const PHOBOS = { at: [104, 30, -3610] as V3, r: 30 };
/** Shackleton Port, over the Moon. */
export const PORT = { at: [58, 13, -1588] as V3 };

/** Low over the Earth: here the camera looks up while the dock falls away, and she comes over it from behind. */
export const OUTSET: V3 = [385, 107, 440];
/** The way she flies there, as a turn to the left from straight out. */
export const HEADING = 0.609;
/** So far ahead of that place on her way, and so far up and to the right. */
const past = (on: number, up: number, aside = 0): V3 => [
  OUTSET[0] - Math.sin(HEADING) * on + Math.cos(HEADING) * aside,
  OUTSET[1] + up,
  OUTSET[2] - Math.cos(HEADING) * on - Math.sin(HEADING) * aside,
];
const ship = way([
  [0, past(-74, 11, 3)],
  [0.2, past(-44, 8.8, 2.4)],
  [0.42, past(-8, 7, 1.6)],
  [0.7, past(11, 6.2, 1)],
  [0.9, past(27, 5.4, 0.5)],
  // Level away from the Earth, for as long as the Moon needs to come up.
  [1.02, past(42, 5)],
  [1.28, past(74, 4)],
  [1.52, past(110, 3)],
  [1.7, past(190, 0)],
  [1.86, past(330, -24)],
  [2.1, past(500, -66)],
  [2.55, [0, 0, -140]],
  [3, [0, 0, -176]],
  [3.5, [0, 0, -640]],
  [4, [0, 2, -1480]],
  [4.5, [0, -2, -1640]],
  [5, [2, 0, -1736]],
  [5.5, [0, 0, -2500]],
  [6, [-10, 0, -3230]],
  [6.5, [-30, 4, -3440]],
  [7, [-66, 8, -3640]],
  [7.5, [-28, 10, -4740]],
  // Past the end of the arms, and in from the outside.
  [7.8, [4, 7, -5400]],
  [8.04, [-7, 6.2, -5582]],
  [8.3, BERTH],
  [9, BERTH],
  [9.5, [-9, 8, -6330]],
  [10, rock(-17, 11, 350)],
  [11, rock(-21, 12, 300)],
  [11.5, rock(-23.4, 13.4, 176)],
  [12, rock(-21, 13, -32)],
  [14, rock(-21, 13, -32)],
  [14.5, rock(-22, 13.5, -38)],
  [15, rock(-22, 14, -40)],
]);
// Straight away from the Earth until the first chapter is there. Her turn to the Moon lies within the
// one the camera makes round her, so that there is only one to see. She turns over to brake at Mars,
// and turns on round to burn again.
const yaw = [
  [1.95, HEADING],
  [2.55, 0],
  [5.36, 0],
  [5.66, Math.PI],
  [7.02, Math.PI],
  [7.24, 2 * Math.PI],
] as const;
const bank = [
  [0.3, 0.07],
  [0.9, -0.04],
  [1.3, 0],
  [1.9, 0],
  [2.5, -0.16],
  [3.2, 0],
  [4.4, 0.24],
  [5.1, 0],
  [7.2, 0],
  [7.45, 0.26],
  [7.8, -0.06],
  [8.1, 0],
  [9.05, 0],
  [9.35, -0.24],
  [9.7, 0.18],
  [10.05, 0],
  [11, 0],
  [11.35, 0.22],
  [11.7, -0.2],
  [12.1, -0.1],
] as const;
const thrust = [
  [0.7, 0.8],
  [0.95, 1],
  [1.15, 0.5],
  [1.5, 0.5],
  [1.75, 0.7],
  [2.3, 0.3],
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
  [7.62, 1],
  [7.76, 0.2],
  [8.15, 0],
  [9.02, 0],
  [9.14, 1],
  [9.8, 1],
  [9.97, 0.14],
  [11.05, 0.14],
  [11.2, 0.8],
  [11.62, 0.7],
  [11.86, 0.12],
  [16, 0.12],
] as const;

// The camera hangs by the ship: how far round from her stern to port, how
// high and how far off. Away from her it stands by itself.
const round = [
  // Behind her until the words are there, and then once round to her port side.
  [0.9, 0.36 - HEADING],
  [1.2, 0.3 - HEADING],
  [1.5, 0.22 - HEADING],
  [1.92, 0.2 - HEADING],
  [2.55, 2.2],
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
  [7.3, 0.42],
  [7.6, -0.05],
  // Over to her other side, so that the station stands behind her.
  [8.1, -0.98],
  [9, -1.26],
  [9.32, -0.5],
  [9.62, -0.04],
  // A little to one side, so that the rocks ahead stand beside her.
  [10.1, 0.15],
  [11, 0.2],
  [11.35, 0.1],
  [11.7, 0],
] as const;
const height = [
  [1, 0.2],
  [1.28, 0.3],
  [1.5, 0.4],
  [2.4, 0.17],
  [3, 0.1],
  [3.6, 0.16],
  [4, 0.24],
  [4.4, 0.17],
  [5, 0.13],
  [5.5, 0.16],
  [6, 0.1],
  [7, 0.05],
  [7.4, 0.2],
  [8.1, 0.2],
  [9, 0.13],
  [9.4, 0.2],
  [9.7, 0.14],
  [10.1, 0.23],
  [11, 0.21],
  [11.4, 0.2],
] as const;
const away = [
  [1, 31],
  [1.28, 34],
  [1.5, 37],
  // Further off while she lies across the picture.
  [2.28, 41],
  [2.65, 31],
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
  [7.4, 46],
  [8.1, 46],
  [8.6, 35],
  [9, 34],
  [9.35, 44],
  [9.7, 42],
  [10.1, 52],
  [11, 47],
  [11.4, 44],
] as const;
const held = [
  [0.82, 0],
  [1.28, 1],
  [11.56, 1],
  [12, 0],
] as const;
const stand = way([
  [2, OUTSET],
  [11.5, rock(-6, 11, 170)],
  // Half round the rock while the drones are at work.
  [12, rock(15, 10, 48)],
  [12.5, rock(10, 9.5, 46)],
  [13, rock(0, 8, 47)],
  // Before its face.
  [14, rock(-9, 5, 59)],
  [14.5, rock(-3, 2.4, 53)],
  [15, rock(3, 1.4, 50)],
]);
/** What it looks at from there: up after the sky while the dock sinks, and down again with her. */
const mark = way([
  [0, past(40, 8)],
  [0.45, past(40, 21)],
  [0.7, past(40, 18)],
  [0.95, past(40, 5)],
  [1.2, past(40, -4)],
  [11.5, CLAIM.at],
]);
// The height of the view in degrees. Wide is fast.
const lens = [
  [0, 60],
  [0.9, 64],
  [1.25, 58],
  [1.5, 53],
  [2.5, 40],
  [3, 38],
  [3.4, 66],
  [3.8, 58],
  [4.2, 42],
  [5, 42],
  [5.3, 60],
  [6, 42],
  [7, 42],
  [7.35, 70],
  [7.7, 60],
  [8.1, 44],
  [9, 44],
  [9.35, 70],
  [9.7, 64],
  [10.1, 46],
  [11, 44],
  [11.35, 62],
  [11.7, 58],
  [12.05, 42],
  [13, 42],
  [14.1, 40],
] as const;
const roll = [
  [0.6, 0],
  [1.2, 0.07],
  [1.5, 0.05],
  [2.5, -0.1],
  [3.2, 0.06],
  [4.4, -0.08],
  [5.2, 0.1],
  [6.2, -0.12],
  [7, 0.08],
  [7.4, -0.18],
  [7.8, 0.06],
  [8.2, 0.03],
  [9, 0.03],
  [9.4, -0.2],
  [9.75, 0.12],
  [10.1, 0.02],
  [11, -0.02],
  [11.4, -0.14],
  [11.7, 0.1],
  [12.05, 0],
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
  [7.75, 0],
  [8.12, -1],
  [9, -1],
  [9.3, 0],
  [9.8, 0],
  [10.14, 1],
  [11, 1],
  [11.35, 0],
  [11.75, 0],
  [12.12, -1],
  [15, -1],
  [15.3, 0],
] as const;
const sun = way([
  // Behind the rim of the Earth. It comes up on the left when her drives have passed.
  [0, [-0.85, -0.5, -0.36]],
  [0.85, [-0.85, -0.5, -0.36]],
  [1.02, [-0.86, -0.42, -0.36]],
  [1.2, [-0.94, -0.16, -0.1]],
  [1.5, [-0.94, 0.14, 0.04]],
  [2.2, [-0.86, 0.42, -0.12]],
  [3.2, [-0.86, 0.4, -0.06]],
  [4, [-0.82, 0.34, 0.12]],
  [5, [-0.84, 0.3, -0.16]],
  [5.8, [-0.86, 0.36, -0.2]],
  [6.9, [-0.86, 0.35, -0.3]],
  [7.3, [-0.76, 0.42, 0.2]],
  // Behind the camera, over her berth.
  [8, [0.66, 0.56, 0.5]],
  [9, [0.66, 0.56, 0.5]],
  [9.6, [-0.6, 0.5, 0.5]],
  [12, [-0.66, 0.5, 0.42]],
  [16, [-0.66, 0.5, 0.42]],
]);
/**
 * While she still flies over the Earth, the Moon comes up over its rim ahead
 * of her. It is far beyond it, so what counts is the way one looks to see it:
 * how far to the right of her course, and how high.
 */
export const MOONRISE = { from: 0.9, to: 2.6, off: 1600, r: 232, aside: 0.5 };
const climbs = [
  [1, -0.76],
  [1.5, -0.36],
  [1.84, -0.36],
  // Under her again, before the camera turns and it would go by behind the words.
  [2.16, -0.68],
] as const;
export function moonrise(beat: number): V3 {
  const up = follow(climbs, beat),
    turn = HEADING - MOONRISE.aside;
  return [-Math.sin(turn) * Math.cos(up), Math.sin(up), -Math.cos(turn) * Math.cos(up)];
}
/** How fast the dust goes by between the ports. */
const cruise = [
  [0, 0.4],
  [1, 0.8],
  [1.25, 0.4],
  [1.5, 0.4],
  [1.72, 0.8],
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
  [7.6, 0.8],
  [7.85, 0.05],
  [9.03, 0.03],
  [9.35, 0.95],
  [9.72, 0.9],
  [10.02, 0.1],
  [11, 0.08],
  [11.35, 0.6],
  [11.65, 0.55],
  [11.95, 0.03],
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
  const aim = mix(mark(beat), at, by);
  // The last shot backs away from the rock, up over the plane the Belt lies in.
  const back = smooth(15, 16, beat);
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

/**
 * Where the words stand beside the picture, the ship needs the rest of the
 * window. The narrower that is, the further off she goes, and to the side.
 */
export function beside(wide: number, high: number) {
  const tight = clamp((2 - wide / high) / 0.67, 0, 1);
  return { off: 1 + 0.62 * tight ** 1.5, aside: 0.36 + 0.2 * tight };
}

/** Kilometres home at a beat. These are the mean distances from the Earth. */
const KM = [
  [2.95, Math.log(400)],
  [4.3, Math.log(384_400)],
  [5, Math.log(384_400)],
  [6.3, Math.log(225e6)],
  [7, Math.log(225e6)],
  [8.2, Math.log(414e6)],
  [9, Math.log(414e6)],
  [12.1, Math.log(428e6)],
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
  // She comes over our heads, and we go after her.
  [0.62, 0.46],
  // The Moon comes up, and she flies on with it beside her.
  [1.52, 0.6],
  // The camera takes its time to go round her.
  [2.5, 0.64],
  // Away from the Earth, and down to the Moon.
  [3.15, 0.23],
  [3.72, 0.52],
  // Away from the Moon, and round to Mars.
  [5.2, 0.36],
  [5.75, 0.7],
  // Past Mars, and round to the other side of her at the station.
  [7.3, 0.27],
  [7.7, 0.56],
  // Out past the station, and in among the rocks.
  [9.3, 0.34],
  [9.7, 0.66],
  // The camera goes by the whole length of her.
  [11.3, 0.27],
  [11.6, 0.42],
  [11.76, 0.74],
  // Back through the rocks.
  [15.18, 0.2],
  [15.46, 0.54],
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
