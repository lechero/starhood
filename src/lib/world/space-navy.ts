import { barracudaII } from './space-navy/barracuda-ii';
import { decaturII } from './space-navy/decatur-ii';
import { mudskipper } from './space-navy/mudskipper';
import { tarawaII } from './space-navy/tarawa-ii';
import type { SpaceNavyId, SpaceNavySheet } from './space-navy/types';
import { yellowjacketII } from './space-navy/yellowjacket-ii';
import { yorktownII } from './space-navy/yorktown-ii';

// The Earth Navy's ships as they are when nobody has put them in water: the
// second flight of each class at Norfolk. The first flight, in navy.ts, looks
// like the ships of the sea. It stays as it is, and it is as long, so that the
// two can lie side by side. Each ship has a file of her own here.
export type { SpaceNavyId, SpaceNavySheet } from './space-navy/types';

export const spaceNavy: Record<SpaceNavyId, SpaceNavySheet> = {
  'yorktown-ii': yorktownII,
  'tarawa-ii': tarawaII,
  'decatur-ii': decaturII,
  'barracuda-ii': barracudaII,
  'yellowjacket-ii': yellowjacketII,
  mudskipper,
};
/** All of them, whether anyone may see them yet or not. */
export const everySpaceNavyId = Object.keys(spaceNavy) as SpaceNavyId[];
/** Those that are done. */
export const spaceNavyIds = everySpaceNavyId.filter((id) => spaceNavy[id].ready);
