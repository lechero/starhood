import type { Shot } from '~/engine/ship-shot';
import { isFarTown } from './far-ports';
import { landfall } from './moments';
import type { FarTownId, Game } from './types';

// The first time she comes in at a port beyond the belt. It took the better
// part of a year, so there is a look at the place, two lines about it and one
// of Pip's. What is said about the worlds is so. The people are made up.

export const farArrivals: Record<FarTownId, { over: string; lines: readonly [string, string]; pip: string }> = {
  callisto: {
    over: 'Callisto, at Jupiter',
    lines: [
      'Jupiter stands over the ice, eight times as wide as the Moon at home. From the ground it never sets.',
      'The crews from Io and Europa come here to sleep. It is the first stop outside the radiation.',
    ],
    pip: 'There are people at every window, Captain. I think we’re the event of the month.',
  },
  titan: {
    over: 'Titan, at Saturn',
    lines: [
      'Under that haze it rains, and the rain runs down to the sea. It does that in two places we know of, and this is the cold one.',
      'The air is thicker than at home, and nobody can breathe it. The sea is fuel.',
    ],
    pip: 'They rang a bell for us. It has been rung four times, and two of those were for soup.',
  },
  titania: {
    over: 'Titania, at Uranus',
    lines: [
      'The planet lies on its side. From here its rings are one thin thread, standing on end.',
      'The canyon below is fifteen hundred kilometres long. Nobody has walked to the end of it yet.',
    ],
    pip: 'Thirty people came to the hatch to shake hands. Thirty people live here.',
  },
  triton: {
    over: 'Triton, at Neptune',
    lines: [
      'This moon goes round the wrong way. Neptune caught it long ago, and it has not got used to it.',
      'The dark streaks are from geysers: nitrogen, eight kilometres straight up, and then the wind has it.',
    ],
    pip: 'There’s a ship in the long dock that left before I was built, Captain. Her crew waved.',
  },
  pluto: {
    over: 'Pluto, and no further',
    lines: [
      'The heart is ice, a thousand kilometres of it. The Sun is a star now, but still the brightest.',
      'Light from home takes about five hours to get here. We took a little longer.',
    ],
    pip: 'Somebody has just turned the lamp up. Captain, I think that was for us.',
  },
};

/** The far port she has come in at, when it is the first time. */
export function farLandfall(before: Game | undefined, game: Game): FarTownId | undefined {
  const town = landfall(before, game) && game.call?.town;
  return town && isFarTown(town) ? town : undefined;
}

/** From her flank, out and round. This is how it goes where neither the world nor its planet can be had in the picture. */
export const arrivalShot: Shot = {
  name: 'far-arrival', in: 1.4, out: 2.4, hold: true, clear: '.uc-far-card',
  frames: [
    { t: 0, round: -34, rise: 8, span: 84, at: [22, 0, 2] },
    { t: 7, round: -62, rise: 6, span: 190, at: [6, 0, 6] },
    { t: 24, round: -73, rise: 11, span: 235, at: [2, 0, 8] },
  ],
};
type Vec = readonly [number, number, number];
const RAD = Math.PI / 180;
/** The cosine of the angle between two ways. */
const along = (a: Vec, b: Vec) => a.reduce((n, x, i) => n + x * b[i], 0) / Math.hypot(...a) / Math.hypot(...b);
/** Which way the eye looks from there, past her middle. */
const gaze = (round: number, rise: number): Vec => [-Math.cos(rise * RAD) * Math.cos(round * RAD), -Math.cos(rise * RAD) * Math.sin(round * RAD), -Math.sin(rise * RAD)];
/** How much of the view there is to each side of her, in degrees. What is further off is not in the picture. */
const VIEW = 17;
/** How far beside her the great planet stands, and how far over her. */
const ASIDE = 9, OVER = 12;

/** From where she is seen with the world behind her. The eye keeps to starboard: the station is to port. */
function worldBehind(world: Vec, half: number) {
  let best: { round: number; rise: number; score: number } | undefined;
  for (let round = -165; round <= -15; round += 5)
    for (let rise = -40; rise <= 80; rise += 4) {
      const score = along(gaze(round, rise), world) - 0.003 * Math.abs(round + 73) - 0.0015 * Math.abs(rise - 10);
      if (!best || score > best.score) best = { round, rise, score };
    }
  return best && Math.acos(along(gaze(best.round, best.rise), world)) / RAD < half + VIEW / 2 ? best : undefined;
}
/** And with the planet of that world behind her, where the world does not hide it. */
function planetBehind(planet: Vec, world: Vec, half: number) {
  if (Math.acos(along(planet, world)) / RAD < half + 5) return;
  const round = Math.atan2(-planet[1], -planet[0]) / RAD, rise = Math.asin(-planet[2] / Math.hypot(...planet)) / RAD;
  // A little past her bow or her stern the eye is still clear of the station.
  if ((round > 8 && round < 172) || Math.abs(rise) > 45) return;
  const flank = round > 90 ? round - 360 : round;
  return { round: flank + (flank > -73 ? -ASIDE : ASIDE), rise: rise + OVER };
}
/**
 * The first look at a far port: out from her flank, round to where the world stands behind her, and on to the great
 * planet. `world` and `planet` are the ways to them from the ship as she lies: fore, port and up. `half` is how far
 * the world reaches from its middle, in degrees as seen from here. They are never twice in the same place.
 */
export function shotBefore(world: Vec, half: number, planet?: Vec): Shot {
  const [first, second, last] = arrivalShot.frames, near = worldBehind(world, half), far = planet && planetBehind(planet, world, half);
  const there = near && { t: 9, round: near.round, rise: near.rise, span: 205, at: [4, 0, 6] as [number, number, number] };
  if (far) return { ...arrivalShot, frames: [first, there ?? second, { t: 21, ...far, span: 290, at: [0, 0, 6] }, { t: 30, ...far, span: 320, at: [0, 0, 6] }] };
  return there ? { ...arrivalShot, frames: [first, there, { ...last, round: near.round, rise: near.rise }] } : arrivalShot;
}
