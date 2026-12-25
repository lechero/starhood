import { Matrix4, Vector3 } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import type { Ship } from '../../lib/fitting/locker';
import type { Bay } from '../exforce/docking';
import { drawn, seat, unitsPerMetre } from './mount';

// Where a guest can set down in the hangars that are parts of a ship. Each part
// is drawn once, in parts/bays.ts, with craft of its own on the floor and a roof
// over one end. So the free floor of a part is the same on every hull, and a
// ship that has such a part takes guests without a word in her own data.

/** A free place on the floor: its middle, half its length and its width, in
 * metres of the part. Bows point to the launch doors at its +X end. A craft
 * comes down from open space, unless the part lies in a hall and has a way in. */
type Floor = { at: Vec3; long: number; half: number; height?: number; lane?: Vec3[] };
const floors: Partial<Record<string, readonly Floor[]>> = {
  // Beside the shuttle, on the place with the painted lines.
  'shuttle-bay': [{ at: [5.5, 6.25, 0.38], long: 14.1, half: 8.95 }],
  // In the lane between the rows of fighters.
  'fighter-bay': [-9.4, 20.6].map((x) => ({ at: [x, 0, 1.06], long: 14.9, half: 8.95 })),
  // Before the three launch doors.
  'fighter-deck': [-38.4, 0, 38.4].map((y) => ({ at: [129.4, y, 2.14], long: 13.7, half: 18 })),
  // Down the middle of the hall, between the rows of parked shuttles.
  'shuttle-hall': [150, 70, -10, -90].flatMap((x) =>
    [-35, 35].map((y): Floor => ({ at: [x, y, 1.64], long: 38, half: 34, height: 60, lane: [[900, y, 5], [x, y, 5]] })),
  ), // prettier-ignore
};

/** The bays that a ship gets from her parts, as built. */
export function landings({ frame, standard }: Pick<Ship, 'frame' | 'standard'>): Bay[] {
  const scale = unitsPerMetre(frame.length);
  return frame.hardpoints.filter(drawn).flatMap((point) => {
    const free = floors[standard.fit[point.id] ?? ''] ?? [],
      place = seat(point, scale),
      turn = new Matrix4().extractRotation(place),
      way = (x: number, y: number, z: number) => new Vector3(x, y, z).applyMatrix4(turn).toArray() as Vec3;
    const there = (p: Vec3) => new Vector3(...p).applyMatrix4(place).toArray() as Vec3;
    return free.map(({ at, long, half, height, lane }, i): Bay => ({
      id: `${point.id}-${i + 1}`,
      name: free.length > 1 ? `${point.name}, place ${i + 1}` : point.name,
      kind: 'pad',
      at: there(at),
      out: way(0, 0, 1),
      ahead: way(1, 0, 0),
      room: { fore: long, aft: long, half, clear: 0, height },
      lane: lane?.map(there),
    }));
  });
}
