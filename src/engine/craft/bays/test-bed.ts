import { HullBuilder, navy, steel } from '../../aurora/mesh';
import { shutDoors } from '../bay-kit';
import type { CraftPlan, HullOptions, WeaponBay } from '../types';

// A plain block of a hull with one bay of every kind. Tests and the script
// bay-views.ts try the doors, the modules and their effects on it, so that no
// craft has to be built first. It is not a craft, and no list shows it.

/** Meters to a unit of its builder, as a craft has them. */
export const bedMetres = 2;
/** Half of the block along each axis, in units. */
export const bedHalf = [10, 2.6, 1.4] as const;
const [, side, belly] = bedHalf;

export const bedBays: readonly WeaponBay[] = [
  {
    id: 'bed-small',
    name: 'Small belly bay',
    at: [5, 0, -belly],
    out: [0, 0, -1],
    length: 2.25,
    width: 0.6,
    depth: 0.5,
    doors: 'split',
    stations: 1,
    size: 'XS',
    module: 'bay-rack',
  },
  {
    id: 'bed-large',
    name: 'Large belly bay',
    at: [-3, 0, -belly],
    out: [0, 0, -1],
    length: 4,
    width: 1.2,
    depth: 0.8,
    doors: 'fold',
    stations: 1,
    size: 'S',
    module: 'bay-rotary',
  },
  {
    id: 'bed-flank',
    name: 'Flank bay',
    at: [4.5, side, 0.2],
    out: [0, 1, 0],
    length: 2.25,
    width: 0.6,
    depth: 0.5,
    doors: 'slide',
    stations: 1,
    size: 'XS',
    module: 'bay-swarm',
  },
];
/** The same bay with other doors, so that every kind is tried in every place. */
export const withDoors = (bay: WeaponBay, doors: WeaponBay['doors']): WeaponBay => ({ ...bay, doors });

export function bedGeometry({ openBays }: HullOptions = {}, bays = bedBays) {
  const b = new HullBuilder(),
    [x, y, z] = bedHalf;
  b.box(0, 0, 0, 2 * x, 2 * y, 2 * z, steel);
  b.box(-x - 0.3, 0, 0, 0.6, 2 * y - 0.8, 2 * z - 0.6, navy);
  if (openBays)
    for (const { at, out, length, width, depth } of bays) {
      const [, oy, oz] = out;
      b.cutRoom(at, [1, 0, 0], [0, -oz, oy], out, length, width, depth);
    }
  else for (const bay of bays) shutDoors(b, bay);
  return b.geometry();
}

/** The block as a plan, so that the fitting rules and the duel can read it like any craft. */
export const bedPlan: CraftPlan = {
  name: 'Test bed',
  faction: 'Nobody',
  kind: 'Block of steel',
  role: 'Tries the weapons bays',
  color: 0xffffff,
  metres: 20.6 * bedMetres,
  basis: 'ours',
  sources: [],
  mesh: 20.6,
  guns: [
    [9, 1, 0],
    [9, -1, 0],
  ],
  weapon: {
    name: 'Nose guns',
    bolt: 'rail',
    color: 0xffbe55,
    cycle: 1,
    volleys: 3,
    gap: 0.1,
    speed: 900,
    range: 300,
    size: 1,
  },
  gun: { name: 'Nose gun', part: 'rail-xs' },
  pylon: [0, 0, -30],
  bays: bedBays,
  outline: [],
  wide: false,
  ready: false,
};
