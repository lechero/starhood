import type { BufferGeometry } from 'three';
import { isOpen } from '../lib/encyclopedia/page';
import { partById, type Component } from '../lib/fitting/components';
import type { Ship } from '../lib/fitting/locker';
import { company, type Company } from './black-ship/company';
import * as black from './black-ship/hulls';
import { looks, type Look } from './black-ship/looks';
import { hurt, type Hurt } from './black-ship/wounds';
import { blackShip, isBlackShip, type BlackShipFleet, type BlackShipHull } from './black-ship-fleet';
import type { SizeRow } from './fleet-table';
import type { HullSpec } from './new-species/spec';
import * as species from './new-species/hulls';
import { isNewSpecies, newSpecies, type NewSpeciesHull, type Stock } from './new-species-fleet';
import { clutters } from './finish/clutter';
import type { Coat } from './finish/finish';

// Ships one can look up and never meet. They are in no orbit, on no chart and
// in no roster, because the game's own list, `capitals`, does not know them.
// A new fleet needs one table of sizes, one table of hulls and a line in each
// of the three functions here.
export type LibraryId = NewSpeciesHull | BlackShipHull;
export const isLibraryHull = (id: string): id is LibraryId => isNewSpecies(id) || isBlackShip(id);
/** Her row in the size table of her fleet. */
export const librarySize = (id: LibraryId): SizeRow<string> => (isNewSpecies(id) ? newSpecies[id] : blackShip[id]);
export const libraryHulls: readonly LibraryId[] = [...species.builtHulls, ...black.builtHulls];
/** Those a visitor may see. A universe that waits for its author has none. */
export const openHulls = libraryHulls.filter((id) => isOpen(isNewSpecies(id) ? 'new-species' : 'black-ship'));
/** One of these ships as the fitting rules see her, once she is built. */
export const libraryShip = (id: LibraryId): Ship | undefined =>
  isNewSpecies(id) ? species.newSpeciesShip(id) : black.blackShipShip(id);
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
const odd: Partial<Record<LibraryId, Coat>> = {
  // Dead stone. She has no door and no hatch, and nobody knows how she moves.
  'tbs-ur-diviner': { lamps: 0, open: 0, worn: 0.3, plated: 0.5 },
};
function coatOf(id: LibraryId): Coat {
  const own = odd[id];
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
  const hides = Object.values(ship.standard.fit).some((id) => partById(id ?? '')?.effect.kind === 'cloak');
  const more = isBlackShip(id) ? { hurt: hurt[id], company: company[id], looks: looks[id] } : {};
  return { ...built, ship, name, metres, coat, hides, ...more };
}

const shooting = new Set<Component['family']>(['mac', 'rail', 'energy', 'gun', 'laser', 'launcher', 'disruptor']);
/** Her guns as she was built, with how many of each. */
export function armament({ standard }: Pick<Ship, 'standard'>): { part: Component; count: number }[] {
  const guns = new Map<string, { part: Component; count: number }>();
  for (const id of Object.values(standard.fit)) {
    const part = partById(id ?? '');
    if (!part || !shooting.has(part.family) || part.effect.kind === 'magazine') continue;
    const found = guns.get(part.id);
    if (found) found.count++;
    else guns.set(part.id, { part, count: 1 });
  }
  return [...guns.values()];
}
export const armamentText = (ship: Pick<Ship, 'standard'>) =>
  armament(ship)
    .map(({ part, count }) => (count > 1 ? count.toLocaleString('en-US') + ' × ' : '') + part.name)
    .join(', ');

/** What stands beside a hull in the scale view. */
export type Yardstick = 'petrel' | 'aurora' | 'earth';
export const yardstick = (metres: number): Yardstick =>
  metres < 40 ? 'petrel' : metres < 100_000 ? 'aurora' : 'earth';
export const yardstickNames: Record<Yardstick, string> = {
  petrel: 'Aurora’s shuttle Petrel',
  aurora: 'UES Aurora',
  earth: 'Earth',
};
