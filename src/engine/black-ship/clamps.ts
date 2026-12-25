import type { BlackShipFleet, BlackShipHull } from '../black-ship-fleet';
import type { Paint, Style } from '../ship-stage/clamp-styles';

// How the fleets of the story paint their docking clamps: see clamp-styles.ts.
// A fleet without a row uses the gray clamps of any navy.
export const blackShipClamps: Partial<Record<BlackShipFleet, Paint>> = {
  astor: { paint: 0xd9d4c6, metal: 0xb59a5c, dark: 0x3a3f4a, lit: 0xffd9a0 },
  // Yellow like the grips of their claws.
  'wood-shaft': { paint: 0xb98a2e, metal: 0x6b6256, dark: 0x2a2622, lit: 0xffb45e },
  cayston: { paint: 0x7d7a70, metal: 0x5a5a56, dark: 0x24262a, lit: 0xffb870 },
};
/** Clamps that differ from those of their fleet. */
export const oddClamps: Partial<Record<BlackShipHull, Partial<Style>>> = {
  // Thin enough to stand between the claws on an arm of the outpost.
  'tbs-outpost-kaelen': { mast: [6.6, 5.9] },
};
