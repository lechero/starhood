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
      'The planet lies on its side, and its rings stand up like a wheel. One season takes twenty-one years.',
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

/** From her flank, out and round, until the world and the station stand over her. */
export const arrivalShot: Shot = {
  name: 'far-arrival', in: 1.4, out: 2.4, hold: true, clear: '.uc-far-card',
  frames: [
    { t: 0, round: -34, rise: 8, span: 84, at: [22, 0, 2] },
    { t: 7, round: -62, rise: 6, span: 190, at: [6, 0, 6] },
    { t: 22, round: -88, rise: 9, span: 340, at: [0, 0, 10] },
  ],
};
