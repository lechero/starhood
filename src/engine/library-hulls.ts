import type { BufferGeometry } from 'three';
import { partById, type Component } from '../lib/fitting/components';
import type { Ship } from '../lib/fitting/locker';
import type { HullSpec } from './new-species/spec';
import { hulls, newSpeciesShip } from './new-species/hulls';
import { isNewSpecies, newSpecies } from './new-species-fleet';

// Ships one can look up and never meet. They are in no orbit, on no chart and
// in no roster, because the game's own list, `capitals`, does not know them.
// A new fleet needs one table of hulls and one line here.
export type LibraryHull = {
  name: string;
  metres: number;
  spec: HullSpec;
  ship: Ship;
  load: () => Promise<{ geometry(): BufferGeometry }>;
};
export function libraryHull(id: string): LibraryHull | undefined {
  if (!isNewSpecies(id)) return;
  const built = hulls[id],
    ship = newSpeciesShip(id);
  if (built && ship) return { ...built, ship, name: newSpecies[id].name, metres: newSpecies[id].metres };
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
