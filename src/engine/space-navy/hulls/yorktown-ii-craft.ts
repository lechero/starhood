import { spaceNavy } from '../../../lib/world/space-navy';
import type { Ctx } from '../kit';
import { parkedYellowjacketII } from './yellowjacket-ii-small';

/**
 * A Block II fighter on her decks or in her hangar, with her wings folded or spread. There
 * are dozens of them, so each triangle counts dozens of times.
 */
export function yellowjacket(c: Ctx, s: number, y: number, z: number, heading: number, spread = false) {
  const long = (spaceNavy['yellowjacket-ii'].metres / spaceNavy['yorktown-ii'].metres) * 240;
  parkedYellowjacketII(c, s, y, z, heading, long, spread);
}
