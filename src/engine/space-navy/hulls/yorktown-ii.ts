import { sternName } from '../../../lib/world/space-navy';
import { collar, flat, lettering, paint, type Ctx } from '../kit';
import type { Collar, SpaceHull } from '../types';
import { flightDeck } from './yorktown-ii-deck';
import { island } from './yorktown-ii-island';
import { block } from './yorktown-ii-parts';
import { both, drive, rolled } from './yorktown-ii-plan';
import { core, flank } from './yorktown-ii-waist';

// EAS Lexington, the fleet carrier of the second flight: two carriers back to back. A
// carrier at sea has a flight deck above and a hull below. Here both sides are above,
// so there is a deck on each, with the hangar between them open from side to side.

/** A pair aft, on the armor of her drives, and a pair forward, on a housing between the decks. */
const reach: [s: number, y: number][] = [
  [19.8, drive.y + drive.w / 2 + 0.6],
  [184, 18.4],
];
const collars: Collar[] = reach.flatMap(([s, y]) => [
  { s, y, z: 0, out: 'port' as const },
  { s, y: -y, z: 0, out: 'starboard' as const },
]);

function build(c: Ctx, number: string) {
  both(c, (half) => {
    flightDeck(half, number);
    flank(half);
  });
  core(c, number, (place) => lettering(c, sternName(number, 'Lexington'), 3, place));
  island(c, number, 20);
  rolled(c, (below) => island(below, number, 12.4));
  for (const { s, y, z, out } of collars) {
    const forward = s > 120;
    if (forward) block(c, flat(s, y - Math.sign(y) * 4.4, z, out), 7.4, 5.4, 4.4, paint.haze, { lean: 0.5 });
    collar(c, flat(s, y, z, out), forward ? 1.9 : 2.8);
  }
}

export const yorktownII: SpaceHull = { build, collars };
