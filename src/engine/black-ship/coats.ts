import type { BlackShipFleet, BlackShipHull } from '../black-ship-fleet';
import { clutters } from '../finish/clutter';
import type { Coat } from '../finish/finish';

// How each fleet of the story keeps its plating: see library-hulls.ts.
export const blackShipCoats: Record<BlackShipFleet, Coat> = {
  // Smooth, without a lamp, and nothing stands on her. A thin shine draws her edges.
  black: { lamps: 0, open: 0.1, worn: 0, plated: 0.6, gloss: 0.7 },
  astor: { lamps: 0.35, lampColor: [1, 0.8, 0.5], open: 0.3, worn: 0.25, clutter: clutters.navy },
  navy: { lamps: 0.35, lampColor: [1, 0.8, 0.5], open: 0.5, worn: 0.5, clutter: clutters.navy },
  // The Navy of yesterday: one lamp in four is out, and nobody paints.
  cayston: { lamps: 0.2, lampColor: [1, 0.8, 0.5], open: 0.7, worn: 1, clutter: clutters.navy },
  drazzan: { lamps: 0, open: 0, worn: 0.35, grown: true, gloss: 0.25 },
  // Porcelain. Nothing on it looks added later.
  ykanti: { lamps: 0.1, lampColor: [0.8, 0.78, 1], open: 0, worn: 0, plated: 0.35, gloss: 0.8 },
  pirate: { lamps: 0.25, lampColor: [1, 0.62, 0.28], open: 0.9, worn: 1, clutter: clutters.patched },
  'wood-shaft': { lamps: 0.45, lampColor: [1, 0.72, 0.4], open: 0.8, worn: 0.9, clutter: clutters.patched },
  civil: { lamps: 0.3, lampColor: [1, 0.86, 0.62], open: 0.4, worn: 0.55, clutter: clutters.navy },
  others: { lamps: 0.2, lampColor: [1, 0.72, 0.4], open: 0.3, worn: 0.35, clutter: clutters.machine },
};
/** Ships that nobody of their fleet would build. */
export const oddCoats: Partial<Record<BlackShipHull, Coat>> = {
  // Dead stone. She has no door and no hatch, and nobody knows how she moves.
  'tbs-ur-diviner': { lamps: 0, open: 0, worn: 0.3, plated: 0.5 },
};
