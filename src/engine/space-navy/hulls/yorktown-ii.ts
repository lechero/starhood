import { collar, flat, lettering, type Ctx } from '../kit';
import type { Collar, SpaceHull } from '../types';
import { flightDeck } from './yorktown-ii-deck';
import { island } from './yorktown-ii-island';
import { both, drive, rolled } from './yorktown-ii-plan';
import { core, flank } from './yorktown-ii-waist';

// EAS Lexington, the fleet carrier of the second flight: two carriers back to back. A
// carrier at sea has a flight deck above and a hull below. Here both sides are above,
// so there is a deck on each, with the hangar between them open from side to side.

const quarter = drive.y + drive.w / 2;
const collars: Collar[] = (['port', 'starboard'] as const).map((out) => ({ s: 11.5, y: (out === 'port' ? 1 : -1) * quarter, z: 0, out }));

function build(c: Ctx, number: string) {
  both(c, (half) => {
    flightDeck(half, number);
    flank(half);
  });
  core(c, number, (place) => lettering(c, 'LEXINGTON', 3, place));
  island(c, number, 20);
  rolled(c, (below) => island(below, number, 12.4));
  for (const { s, y, z, out } of collars) collar(c, flat(s, y, z, out), 2.8);
}

export const yorktownII: SpaceHull = { build, collars };
