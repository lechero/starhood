import type { BufferGeometry } from 'three';
import type { Ship } from '../lib/fitting/locker';
import { blackShipCoats, oddCoats } from './black-ship/coats';
import { company, type Company } from './black-ship/company';
import * as black from './black-ship/hulls';
import { looks, type Look } from './black-ship/looks';
import { hurt, type Hurt } from './black-ship/wounds';
import { blackShip, isBlackShip, type BlackShipFleet } from './black-ship-fleet';
import { canHide, isLibraryHull, librarySize, libraryShip, type LibraryId } from './library';
import type { HullSpec } from './new-species/spec';
import * as species from './new-species/hulls';
import { looks as opened } from './new-species/looks';
import { isNewSpecies, newSpecies, type Stock } from './new-species-fleet';
import { clutters } from './finish/clutter';
import type { Coat } from './finish/finish';

// The shape and the coat of every ship in library.ts, for the 3D views.
const builtHull = (id: LibraryId) => (isNewSpecies(id) ? species.hulls[id] : black.hulls[id]);

export type LibraryHull = {
  name: string;
  metres: number;
  spec: HullSpec;
  ship: Ship;
  /** What a battle of her story did to her, for a second look. */
  hurt?: Hurt;
  /** Other ships beside or inside her, at true scale. */
  company?: readonly Company[];
  /** Other paint, another state, or a small thing that belongs to her. */
  looks?: readonly Look[];
  /** She can go dark: her drives fade and her small guns sink into the hull. */
  hides: boolean;
  /** How her fleet keeps her plating. */
  coat: Coat;
  load: () => Promise<{ geometry(): BufferGeometry; cage?(): BufferGeometry; inner?(): BufferGeometry }>;
};
const coats: Record<Stock | BlackShipFleet, Coat> = {
  'united-systems': { lamps: 0.3, lampColor: [0.82, 0.92, 1], open: 0.55, worn: 0.5, clutter: clutters.navy },
  republic: {
    lamps: 0.3,
    lampColor: [1, 0.84, 0.58],
    open: 0.12,
    worn: 0.45,
    plated: 0.42,
    clutter: clutters.republic,
  },
  // Our own choice: nobody lights the hull of a machine.
  'omni-union': { lamps: 0, open: 0.35, worn: 0.2, clutter: clutters.machine },
  'gont-insurrection': { lamps: 0.35, open: 0.85, worn: 1, clutter: clutters.patched },
  'old-human': { lamps: 0.2, open: 0.6, worn: 0.85, clutter: clutters.navy },
  ...blackShipCoats,
};
function coatOf(id: LibraryId): Coat {
  const own = isBlackShip(id) && oddCoats[id];
  if (own) return own;
  const { fleet, metres } = isNewSpecies(id) ? newSpecies[id] : blackShip[id],
    coat: Coat = coats[fleet];
  return coat.clutter === clutters.navy && metres > 4000 ? { ...coat, clutter: clutters.giant } : coat;
}
export function libraryHull(id: string): LibraryHull | undefined {
  if (!isLibraryHull(id)) return;
  const built = builtHull(id),
    ship = libraryShip(id),
    { name, metres } = librarySize(id),
    coat = coatOf(id);
  if (!built || !ship) return;
  const more = isBlackShip(id)
    ? { hurt: hurt[id], company: company[id], looks: looks[id] }
    : { looks: isNewSpecies(id) ? opened[id] : undefined };
  return { ...built, ship, name, metres, coat, hides: canHide(id), ...more };
}

/** What stands beside a hull in the scale view. */
export type Yardstick = 'petrel' | 'aurora' | 'earth';
export const yardstick = (metres: number): Yardstick =>
  metres < 40 ? 'petrel' : metres < 100_000 ? 'aurora' : 'earth';
export const yardstickNames: Record<Yardstick, string> = {
  petrel: 'Aurora’s shuttle Petrel',
  aurora: 'UES Aurora',
  earth: 'Earth',
};
