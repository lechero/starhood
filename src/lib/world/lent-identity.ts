// The ship /ship flies, named once. Without a commission she is /ship's
// sandbox; a navy commission lends her to the captain as the career's ship.
// Since #54 (20 Dec 2026) /ship flies Aurora, a carrier: Living Sol lends the
// same ship. Rename her here and both pages follow.
import type { Class } from '../flight/registry';

export const LENT_NAME = 'Aurora';
export const LENT_REGISTRY = 'CV-01';
/** Her hull class in Living Sol's registry: what she is worth in a fight, and how the map draws her. */
export const LENT_HULL: Class = 'Carrier';
/** Her top acceleration in g: the same 1–3 g torch drive as every other ship. */
export const LENT_DRIVE = 3;
