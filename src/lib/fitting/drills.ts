import { blackDrills } from './black-ship-drills';
import { partById, type Component } from './components';
import type { Loadout } from './hardpoints';

// What a ship can try on the range. Everything at once is always there. The
// rest needs the part that it is about, and so far each of those is a part of
// The Black Ship.

export type DrillId = 'all' | 'beam' | 'shared' | 'course' | 'sleeper';
export type Drill = { id: DrillId; name: string };
export type PartDrill = Drill & { id: Exclude<DrillId, 'all'>; needs: (part: Component) => boolean };

export function drillsFor(loadout: Loadout): Drill[] {
  const parts = Object.values(loadout.fit).flatMap((id) => partById(id ?? '') ?? []);
  const able = blackDrills.filter(({ needs }) => parts.some(needs)).map(({ id, name }) => ({ id, name }));
  return [{ id: 'all', name: 'Everything, at drones' }, ...able];
}
