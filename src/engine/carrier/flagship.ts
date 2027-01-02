import { capitals } from '../capital-table';
import { simurghGear } from './flight-gear';

// The Simurgh at the head of a fleet, in an exercise where she takes Aurora's
// place. What no source and no drawing gives is ours, set by playing.
export const simurghFlag = {
  ship: capitals.find(({ hull }) => hull === 'simurgh')!,
  /** More hull than Aurora has, and no field and no damage parties behind it. */
  hp: 240,
  // Four twin rail guns and no cells or tubes: see `battery` in ship.ts.
  // Her missiles hang under the wings of her craft.
  rounds: { Missiles: 0, Torpedoes: 0, Slugs: 160, Drones: 0 },
  gear: simurghGear,
};
/** Carriers that can lead an exercise in Aurora's place. */
export const flagships = { simurgh: simurghFlag };
export type Flagship = keyof typeof flagships;
