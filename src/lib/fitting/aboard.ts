import { partById } from './components';

// What the rooms of a ship are worth on her way, with no dock near. The career
// asks for Aurora's, and the rules stay here, so that a page says the same.
export type Aboard = {
  /** Fabricator tooling, on the scale of the career's own: 1 works faster, and 2 makes parts of size M. */
  tooling: 0 | 1 | 2;
  /** Drones that dig. */
  diggers: number;
  /** Places for probes in her racks. */
  probes: number;
  /** One loud sweep finds what lies cold and still. */
  scans: boolean;
};
export function aboard(parts: Iterable<string | null | undefined>): Aboard {
  const rooms: Aboard = { tooling: 0, diggers: 0, probes: 0, scans: false };
  for (const id of parts) {
    const effect = partById(id ?? '')?.effect;
    if (effect?.kind === 'workshop' && effect.makes === 'M') rooms.tooling = 2;
    else if (effect?.kind === 'workshop') rooms.tooling ||= 1;
    else if (effect?.kind === 'hold' && effect.takes === 'drones') rooms.diggers += effect.count;
    else if (effect?.kind === 'probes') rooms.probes += effect.count;
    else if (effect?.kind === 'scan') rooms.scans = true;
  }
  return rooms;
}
/** How much more ore a run brings home with that many drones at the rock: a hundred bring half as much again. */
export const haulWith = (diggers: number) => 1 + diggers / 200;
