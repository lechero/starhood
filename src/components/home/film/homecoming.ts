import { ORBITS } from '../logo';
import { follow, length, smooth, type V3 } from './flight-plan';

// How Windfall comes into the last picture. She comes out from behind the star
// of the badge, flies along its outer orbit, leaves it, swings round the words
// and comes to rest below them, over the rim of the Earth.
//
// The page says where the badge is and where there is room for her, so all of
// this is worked out from the picture back into space: x is to the right, y up,
// and the eye looks along -z.

/** When she comes out from behind the star, and when she lies still. */
export const SETS_OFF = 15.88;
export const AT_REST = 16.94;

/** The last picture, in pixels of the page from its middle, with y down. */
export interface Stage {
  /** Half the height and half the width of the view, and how many pixels one unit takes up at a distance of one. */
  half: number;
  side: number;
  focal: number;
  /** The middle of the badge's star, and the size of one unit of its artwork. */
  star: { x: number; y: number; scale: number };
  /** The room that the page keeps for her. */
  berth: { x: number; y: number; wide: number; high: number };
}

/** Her length, and how much of the picture she takes up across and upright in her last pose. */
const LONG = 24,
  ACROSS = 23,
  UPRIGHT = 11;
/** How long she looks on the orbit, against the width of the badge. */
const SMALL = 0.17;
/** Which way her nose points when she lies still: past the reader, to the left. */
const REST: V3 = [-0.8, -0.1, 0.59];

const unit = (a: V3): V3 => {
  const l = length(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const blend = (a: V3, b: V3, t: number): V3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/** The Earth of the last picture. */
export const RIM = { r: 300, off: 430 };

export function homecoming({ half, side: edge, focal, star, berth }: Stage) {
  // A page that is still being laid out may have no room yet.
  const near = Math.max((ACROSS * focal) / Math.max(40, berth.wide), (UPRIGHT * focal) / Math.max(40, berth.high)),
    far = (LONG * focal) / (SMALL * 244 * star.scale);
  const tilt = (ORBITS.tilt * Math.PI) / 180,
    { rx, ry } = ORBITS.outer;
  // The orbit is a circle that we look at from above. Its lower half is the near one.
  const deep = (rx * Math.sqrt(1 - (ry / rx) ** 2) * star.scale) / focal;
  const onOrbit = (turn: number) => {
    const x = Math.cos(turn) * rx * star.scale,
      y = Math.sin(turn) * ry * star.scale;
    return [
      star.x + x * Math.cos(tilt) - y * Math.sin(tilt),
      star.y + x * Math.sin(tilt) + y * Math.cos(tilt),
      Math.log(far * (1 - deep * Math.sin(turn))),
    ] as const;
  };
  // Her way: where she is in the picture, and the logarithm of how far off, so that she grows evenly.
  const marks: (readonly [number, readonly [number, number, number]])[] = [];
  const LEAVES = 0.4,
    steps = 8;
  for (let i = 0; i <= steps; i++) marks.push([(i / steps) * LEAVES, onOrbit(-2 + (i / steps) * 2.1)]);
  const [x, y, z] = marks[steps][1],
    rest = Math.log(near),
    down = berth.y - y;
  // Out past the words with room to spare, or half out of a narrow picture.
  const out = Math.max(x + 60 * star.scale, Math.min(berth.x + berth.wide * 0.84, edge * 1.06));
  marks.push(
    [0.55, [x + (out - x) * 0.72, y + down * 0.16, z + (rest - z) * 0.4]],
    [0.7, [out, y + down * 0.52, z + (rest - z) * 0.72]],
    [0.84, [berth.x + (out - berth.x) * 0.56, y + down * 0.88, z + (rest - z) * 0.92]],
    [1, [berth.x, berth.y, rest]],
  );
  const axis = [0, 1, 2].map((k) => marks.map(([at, v]) => [at, v[k]] as const));

  /** Where she is on her way, from 0 to 1. */
  const at = (s: number): V3 => {
    const d = Math.exp(follow(axis[2], s));
    return [(follow(axis[0], s) * d) / focal, (-follow(axis[1], s) * d) / focal, -d];
  };
  const headed = (s: number): V3 => {
    const a = at(Math.max(0, s - 0.012)),
      b = at(Math.min(1, s + 0.012));
    return unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
  };

  return {
    at,
    /** How far she has come at a beat. */
    along: (beat: number) => Math.min(1, Math.max(0, (beat - SETS_OFF) / (AT_REST - SETS_OFF))),
    /** Which way her nose and her upper side point. She leans into the turn. */
    pose(s: number) {
      const calm = smooth(0.7, 1, s);
      const nose = unit(blend(headed(s), REST, calm));
      const a = headed(Math.max(0, s - 0.03)),
        b = headed(Math.min(1, s + 0.03));
      const side = unit(cross(nose, [0, 1, 0]));
      const pull = (b[0] - a[0]) * side[0] + (b[1] - a[1]) * side[1] + (b[2] - a[2]) * side[2];
      const lean = Math.max(-0.7, Math.min(0.7, pull * 1.6)) * (1 - calm);
      const up = cross(side, nose);
      return { nose, up: unit([up[0] + side[0] * lean, up[1] + side[1] * lean, up[2] + side[2] * lean]) };
    },
    /** She burns on the orbit, and only keeps herself in place at the end. */
    thrust: (s: number) => 1 - 0.86 * smooth(0.62, 0.96, s),
    /** The middle of the Earth. Its rim comes up behind her while she comes in. */
    earth(beat: number): V3 {
      const up = smooth(16.02, 16.8, beat);
      const under = half * 2.1,
        rim = under + (berth.y + berth.high * 0.06 - under) * up;
      const low = Math.atan(rim / focal) + Math.asin(RIM.r / RIM.off);
      return [RIM.off * (0.1 + berth.x / focal), -Math.sin(low) * RIM.off, -Math.cos(low) * RIM.off];
    },
  };
}
export type Homecoming = ReturnType<typeof homecoming>;
