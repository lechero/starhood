import type { SpaceNavyId } from '../../lib/world/space-navy';
import type { Article } from '../encyclopedia/page';
import { barracudaII } from './space-navy/barracuda-ii';
import { decaturII } from './space-navy/decatur-ii';
import { mudskipper } from './space-navy/mudskipper';
import { tarawaII } from './space-navy/tarawa-ii';
import { yellowjacketII } from './space-navy/yellowjacket-ii';
import { yorktownII } from './space-navy/yorktown-ii';

// The pages of the Navy's second flight, each in a file of her own. Sizes, crews and
// weapons are in src/lib/world/space-navy, and the pages read them there.
export const spaceNavyArticles: Record<SpaceNavyId, Article> = {
  'yorktown-ii': yorktownII,
  'tarawa-ii': tarawaII,
  'decatur-ii': decaturII,
  'barracuda-ii': barracudaII,
  'yellowjacket-ii': yellowjacketII,
  mudskipper,
};
