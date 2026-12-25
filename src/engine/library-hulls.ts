import type { BufferGeometry } from 'three';
import { isOpen } from '../lib/encyclopedia/page';
import { partById, type Component } from '../lib/fitting/components';
import type { Ship } from '../lib/fitting/locker';
import { company, type Company } from './black-ship/company';
import * as black from './black-ship/hulls';
import { looks, type Look } from './black-ship/looks';
import { hurt, type Hurt } from './black-ship/wounds';
import { blackShip, isBlackShip, type BlackShipHull } from './black-ship-fleet';
import type { SizeRow } from './fleet-table';
import type { HullSpec } from './new-species/spec';
import * as species from './new-species/hulls';
import { isNewSpecies, newSpecies, type NewSpeciesHull } from './new-species-fleet';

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
  load: () => Promise<{ geometry(): BufferGeometry; cage?(): BufferGeometry; inner?(): BufferGeometry }>;
};
export function libraryHull(id: string): LibraryHull | undefined {
  if (!isLibraryHull(id)) return;
  const built = builtHull(id),
    ship = libraryShip(id),
    { name, metres } = librarySize(id);
  if (!built || !ship) return;
  const hides = Object.values(ship.standard.fit).some((id) => partById(id ?? '')?.effect.kind === 'cloak');
  const more = isBlackShip(id) ? { hurt: hurt[id], company: company[id], looks: looks[id] } : {};
  return { ...built, ship, name, metres, hides, ...more };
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
