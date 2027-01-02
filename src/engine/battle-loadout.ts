import { partById } from '../lib/fitting/components';
import { loadoutOf, type Locker } from '../lib/fitting/locker';
import { gunReach, partSpeed, type Reach } from '../lib/flight/ranges';
import { frameFor } from './fitting/fleet-frames';

const names: Partial<Record<Reach, string>> = {
  rail: 'Railguns', plasma: 'Plasma', pulse: 'Pulse gun', autocannon: 'Autocannon', chainGun: 'Chain gun',
};
export type Fits = Locker['fits'];

/** The gun order uses the longest reaching battery. Battle manifests supply
 * light rounds in their launch racks. Heavy rounds require actual tubes. */
export function batteryFor(model: string, fits?: Fits) {
  const ship = frameFor(model);
  let gun = { label: 'Guns', km: 0, speed: 0 };
  let tubes = false;
  if (ship) {
    const { fit } = loadoutOf(ship, fits?.[ship.id]);
    for (const point of ship.frame.hardpoints) {
      const part = partById(fit[point.id] ?? '');
      // A module behind bay doors does not count here yet: these battles know guns and racks that are always out.
      if (!part || point.indoors) continue;
      const e = part.effect;
      if (e.kind === 'launcher' && e.rounds.includes('torpedo')) tubes = true;
      if (e.kind !== 'gun') continue;
      const km = gunReach(e);
      const speed = partSpeed[e.reach];
      if (speed && km > gun.km) gun = { label: names[e.reach] ?? part.name, km, speed };
    }
  }
  return { gun, tubes };
}
