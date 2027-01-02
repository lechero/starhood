import { spaceNavy } from '../../../lib/world/space-navy';
import { parked, type Ctx } from '../kit';

/**
 * A fighter on her decks or in her hangar, with her wings folded or spread. It is the
 * only place where the carrier draws one, so the Block II fighter can take over here:
 * hers has the same arguments as `parked`. There are 72 of them, so each triangle counts
 * 72 times.
 */
export function yellowjacket(c: Ctx, s: number, y: number, z: number, heading: number, spread = false) {
  const long = (spaceNavy['yellowjacket-ii'].metres / spaceNavy['yorktown-ii'].metres) * 240;
  parked(c, s, y, z, heading, long, spread);
}
