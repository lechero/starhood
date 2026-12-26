import type { Vec3 } from '../../lib/astro/kepler';
import { magpie } from '../../lib/uncharted/ship';
import { magpieCradles, magpieMetresPerUnit } from '../classes/magpie';

// How a small craft leaves a Magpie's cradle and comes back to it, and what a
// cradle will take. A cradle is a frame with four clamps and nothing round it,
// so the rule is one length: a craft of any kind up to 25 m. A yard's long
// cradle takes 45 m. No catapult: the clamps open, she sinks clear on cold
// gas, drops 30 m below the ship and turns away from her.

/** The longest craft a cradle takes, and the long cradle of the last tier. Metres. */
export const cradleMetres: number = magpie.cradleMetres,
  longCradleMetres = 45;

/** How far ahead of the first two cradles a yard hangs the next two. Hull units. */
export const forwardCradle = 45;
/** The middle of every cradle a yard can give her: port and starboard under the stern, then the two ahead of them. Hull units. */
export const windfallCradles: Vec3[] = [
  ...magpieCradles,
  ...magpieCradles.map(([x, y, z]): Vec3 => [x + forwardCradle, y, z]),
];
/** How many cradles she has at each tier of the line. At the last, the two to port make one long one. */
export const cradleCount = [2, 3, 4, 4] as const;

const an = (name: string) => (/^[aeiou]/i.test(name) ? 'An ' : 'A ') + name;
/** Why a craft cannot hang in a cradle, or ''. "A Petrel is 42 m. A cradle takes 25 m." */
export function cradleIssue(name: string, metres: number, takes: number = cradleMetres): string {
  if (metres <= takes) return '';
  return `${an(name)} is ${metres} m. ${takes > cradleMetres ? 'The long cradle' : 'A cradle'} takes ${takes} m.`;
}
export const fitsCradle = (metres: number, takes: number = cradleMetres) => metres <= takes;

/** A place on a path: where her middle is in the ship's hull units, and the way her bow looks, in radians to port of the ship's bow. */
export interface Fix {
  at: Vec3;
  heading: number;
}
/** The way out of a cradle. The way back is the same, read from the end. */
export interface CradlePath {
  /** Held by the four clamps. */
  berth: Fix;
  /** Let go and sunk clear of the frame, bow still with the ship. */
  clear: Fix;
  /** 30 m under her berth. */
  drop: Fix;
  /** Turned outboard and under way, clear of the ship's side. */
  away: Fix;
}
const metres = (m: number) => m / magpieMetresPerUnit;
/** Metres she sinks before she is clear of the clamps, then how far she drops, how far out she stands and how far ahead when she has turned. */
export const launch = { clear: 4, drop: 30, out: 36, ahead: 10 };
/** The launch path of each cradle: port and starboard under the stern, then the two a yard adds ahead of them. */
export const cradlePaths: CradlePath[] = windfallCradles.map(([x, y, z]) => {
  const side = Math.sign(y) || 1;
  return {
    berth: { at: [x, y, z], heading: 0 },
    clear: { at: [x, y, z - metres(launch.clear)], heading: 0 },
    drop: { at: [x, y, z - metres(launch.drop)], heading: 0 },
    away: {
      at: [x + metres(launch.ahead), y + side * metres(launch.out), z - metres(launch.drop)],
      heading: (side * Math.PI) / 2,
    },
  };
});

// The share of the way each part takes: a slow start off the clamps, the drop, then the turn away.
const legs = [0.15, 0.45, 0.4];
const smooth = (t: number) => t * t * (3 - 2 * t);
/**
 * Where a craft is on the way out of a cradle (`launch`) or back into it
 * (`recovery`), for a progress from 0 to 1, with her heading. At 0 a launch is
 * in the clamps and a recovery is out where a launch ends.
 */
export function onCradlePath(cradle: number, way: 'launch' | 'recovery', progress: number): Fix {
  const path = cradlePaths[cradle];
  if (!path) throw new Error(`She has no cradle ${cradle}`);
  const stops = [path.berth, path.clear, path.drop, path.away];
  let t = Math.min(1, Math.max(0, way === 'launch' ? progress : 1 - progress));
  let i = 0;
  while (i < legs.length - 1 && t > legs[i]) t -= legs[i++];
  const u = smooth(Math.min(1, t / legs[i])),
    [a, b] = [stops[i], stops[i + 1]];
  return {
    at: [0, 1, 2].map((k) => a.at[k] + (b.at[k] - a.at[k]) * u) as Vec3,
    heading: a.heading + (b.heading - a.heading) * u,
  };
}

/** Metres she runs out from the ship's side after the turn, before she is too small to follow. */
export const runOut = 260;
/** Seconds a whole flight takes on the screen, out or home. */
export const flightSeconds = 9;
// The share of a whole flight spent on the path at the cradle. The rest is the run out, or the run in.
const atCradle = 0.6;
/**
 * A whole flight as the page shows it, for a progress from 0 to 1: off the
 * clamps and out to where she is lost to sight (`launch`), or in from there
 * and into the clamps (`recovery`).
 */
export function onCradleFlight(cradle: number, way: 'launch' | 'recovery', progress: number): Fix {
  const out = Math.min(1, Math.max(0, way === 'launch' ? progress : 1 - progress)),
    fix = onCradlePath(cradle, 'launch', out / atCradle);
  if (out <= atCradle) return fix;
  const run = (out - atCradle) / (1 - atCradle),
    side = Math.sign(cradlePaths[cradle].away.heading) || 1;
  return { at: [fix.at[0], fix.at[1] + side * metres(runOut) * run * run, fix.at[2]], heading: fix.heading };
}
