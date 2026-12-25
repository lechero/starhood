import { partById, type Component } from './components';
import type { Loadout } from './hardpoints';

// What a ship can try on the range. Everything at once is always there. The
// rest needs the part that it is about.

export type DrillId = 'all' | 'beam' | 'shared' | 'course' | 'sleeper';
export type Drill = { id: DrillId; name: string };

/** A gun that everybody sees charge. */
export const charges = ({ effect }: Component) => effect.kind === 'gun' && !!effect.charge;
export const firesHawks = ({ effect }: Component) => effect.kind === 'launcher' && effect.rounds[0] === 'missile-hawk';

const drills: (Drill & { needs?: (part: Component) => boolean })[] = [
  { id: 'all', name: 'Everything, at drones' },
  { id: 'beam', name: 'Pulse beam, at two cruisers', needs: charges },
  { id: 'shared', name: 'Hawks, one target each', needs: firesHawks },
  { id: 'course', name: 'Hawks, on a set course', needs: firesHawks },
  { id: 'sleeper', name: 'Hawks that sleep and wake', needs: firesHawks },
];
export function drillsFor(loadout: Loadout): Drill[] {
  const parts = Object.values(loadout.fit).flatMap((id) => partById(id ?? '') ?? []);
  return drills.filter(({ needs }) => !needs || parts.some(needs)).map(({ id, name }) => ({ id, name }));
}
