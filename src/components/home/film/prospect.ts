import { CLAIM, follow, smooth, type V3 } from './flight-plan';
import { groundOf } from './rock-shapes';

// What happens in the Belt, told from the place on the page: Windfall listens,
// three rocks answer, and one of them is looked at from close by. Scouts run
// their light over it, three drones land where it looks promising and strike
// the ground, and what they hear turns the stone to glass. After that its face
// is sawn flat for the logo.

const at = (x: number, y: number, z: number): V3 => [CLAIM.at[0] + x, CLAIM.at[1] + y, CLAIM.at[2] + z];
/** The rocks that answer her. She goes to the first one. */
export const CANDIDATES: readonly { at: V3; r: number }[] = [
  { at: CLAIM.at, r: CLAIM.r * 1.2 },
  { at: at(63, 32, 85), r: 7 },
  { at: at(-51, -60, 125), r: 8 },
];

/** The ground of the rock while nobody has touched it, from its middle, in some direction. */
export const ground = groundOf(77, CLAIM.r);
/** Where the scouts see something: the way there from the middle of the rock. */
export const SIGNS: readonly V3[] = [
  [-0.1, 0.52, 0.85],
  [0.66, 0.02, 0.75],
  [-0.34, -0.46, 0.82],
];
/** The places themselves, and which way is up there. */
export const POSTS = SIGNS.map((way) => {
  const on = (x: number, y: number) => ground([way[0] + x, way[1] + y, way[2]]);
  const [a, b, c, d] = [on(0.07, 0), on(-0.07, 0), on(0, 0.07), on(0, -0.07)];
  const u = [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    v = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
    long = Math.hypot(...n),
    out = Math.hypot(...way);
  // Leaning a little straight out, so that none of them lies on its side.
  const up = n.map((x, i) => (x / long) * 0.6 + (way[i] / out) * 0.4),
    l = Math.hypot(...up);
  return { at: ground(way), up: up.map((x) => x / l) as unknown as V3 };
});

/** The veins under two of the signs. Under the third there is nothing. A way in from the ground, and how deep: 1 is the ground. */
export const VEINS = [
  {
    ore: 'iron-nickel',
    sign: 0,
    thick: 1.25,
    path: [
      { way: [-0.95, 0.35, -0.5], k: 0.6 },
      { way: [-0.85, 0.5, 0.3], k: 0.72 },
      { way: [-0.1, 0.52, 0.85], k: 0.78 },
      { way: [0.36, 0.72, 0.58], k: 0.68 },
      { way: [0.76, 0.62, 0.1], k: 0.72 },
      { way: [0.88, 0.4, -0.45], k: 0.66 },
    ],
  },
  {
    ore: 'hydrate',
    sign: 2,
    thick: 0.95,
    path: [
      { way: [-0.97, -0.05, 0], k: 0.74 },
      { way: [-0.8, -0.3, 0.5], k: 0.8 },
      { way: [-0.34, -0.46, 0.82], k: 0.86 },
      { way: [0.12, -0.66, 0.68], k: 0.72 },
      { way: [0.5, -0.8, 0.3], k: 0.76 },
    ],
  },
] as const;

/** How far up and down the saw runs from the middle of the face. */
export const SAW = 7.6;
/** And so much further for the last of it to sink in. */
const DONE = -SAW - 1.6;

/** Everything about it at one beat. Each number runs from 0 to 1 unless it says otherwise. */
export function prospectAt(beat: number) {
  return {
    /** Her sensors are on. */
    listening: smooth(9.95, 10.12, beat) * (1 - smooth(11.1, 11.4, beat)),
    /** Each of the three rocks is marked, and then only the one. */
    marked: CANDIDATES.map((_, i) => {
      const on = smooth(10.16 + i * 0.1, 10.3 + i * 0.1, beat);
      return i ? on * (1 - smooth(10.68, 10.82, beat)) : on * (1 - smooth(11.4, 11.58, beat));
    }),
    chosen: smooth(10.66, 10.8, beat),
    /** The Lark is on her way from the cradle to the rock. */
    lark: smooth(10.5, 11.96, beat),
    larkHome: smooth(13.05, 13.5, beat),
    /** The scouts come out from her, and are called in when the drones have heard enough. */
    scouts: smooth(11.5, 12, beat) * (1 - smooth(12.62, 12.84, beat)),
    scan: smooth(11.9, 12.04, beat) * (1 - smooth(12.52, 12.66, beat)),
    /** What they saw is marked on the ground. */
    signs: SIGNS.map((_, i) => smooth(12.1 + i * 0.05, 12.17 + i * 0.05, beat) * (1 - smooth(13.02, 13.14, beat))),
    /** A drone comes down on each, and lifts off at the end. */
    down: SIGNS.map((_, i) => smooth(12.16 + i * 0.05, 12.4 + i * 0.05, beat)),
    off: smooth(13.06, 13.36, beat),
    /** They strike, and listen. */
    strikes: SIGNS.map((_, i) => smooth(12.41 + i * 0.05, 12.44 + i * 0.05, beat) * (1 - smooth(13, 13.08, beat))),
    /** The stone is glass. */
    glass: smooth(12.5, 12.7, beat) * (1 - smooth(13.06, 13.34, beat)),
    /** The veins are drawn, from where they were heard first. */
    veins: VEINS.map((_, i) => smooth(12.56 + i * 0.05, 12.78 + i * 0.05, beat)),
    /** How high up the saw is, from the middle of the face: over the top before it begins, and below the rock when it is done. */
    saw: follow(
      [
        [13.36, SAW],
        [13.86, DONE],
      ],
      beat,
    ),
  };
}
export type Prospect = ReturnType<typeof prospectAt>;
