import type { Vec3 } from '../astro/kepler';
import { classes, isWarship, type Class } from '../flight/registry';
import { HULLS, type Hull } from '../flight/shipyard';
import { partById } from './components';
import { frameOf, type MountRow } from './hardpoints';
import type { Changes, Ship } from './locker';

// The eleven classes that work Sol's lanes and the captain's own Magpie, with
// their mounts. The places were found with scripts/mount-probe.ts on the class
// hulls in engine/classes.

/** Bow to stern, in metres. Ours: the registry gives masses and no lengths. */
export const classMetres: Record<Class, number> = {
  Magpie: 140,
  Courier: 180,
  Cutter: 170,
  Prospector: 240,
  Hauler: 300,
  Tanker: 340,
  Liner: 400,
  'Bulk freighter': 520,
  Frigate: 450,
  Destroyer: 640,
  Cruiser: 900,
  Carrier: 1200,
};

const DOWN: Vec3 = [0, 0, -1];
/** What a yard bolts on: a gun ring, three fittings outside, a bay and a machine room.
 * The four names after `ring` are where the career's four refits used to go. */
function yardMounts(at: { ring: Vec3; crown: Vec3; belt: Vec3; mast: Vec3; bay: Vec3 }): MountRow[] {
  return [
    { id: 'ring', name: 'Deck ring', size: 'S', mount: 'turret', at: at.ring, arc: 150 },
    { id: 'defense', name: 'Defense mount', size: 'M', mount: 'external', at: at.crown },
    { id: 'belt', name: 'Armor belt', size: 'M', mount: 'external', at: at.belt, up: DOWN },
    { id: 'mast', name: 'Sensor mount', size: 'M', mount: 'external', at: at.mast },
    { id: 'bay', name: 'Weapon bay', size: 'M', mount: 'bay', at: at.bay, facing: DOWN, up: DOWN },
    { id: 'reactor', name: 'Reactor room', size: 'M', mount: 'internal', at: [-120, 0, 0], part: 'reactor-s' },
    { id: 'spare', name: 'Machine room', size: 'S', mount: 'internal', at: [-90, 0, 0] },
  ];
}
/** Freight frames are the ship herself. The hold in the registry counts on them. */
const freight = (from: number, step: number, count: number, at: [y: number, z: number]): MountRow => ({
  id: 'freight',
  name: 'Freight frame',
  size: 'M',
  mount: 'bay',
  at: [from, at[0], at[1]],
  step: [-step, 0, 0],
  count,
  part: 'cargo-frame',
  builtIn: true,
});

/** A warship's battery and her small guns were laid down with her. */
function navy(hull: Hull, at: { ring: Vec3; spare: Vec3; keel: Vec3; belt: Vec3 }): MountRow[] {
  const battery = { mac: 'mac', torpedo: 'tubes-l', drone: 'drone-bay' } as const;
  return [
    ...[...new Set(HULLS[hull].mounts)].map((kind, i): MountRow => ({
      id: kind,
      name: { mac: 'MAC', torpedo: 'Torpedo tubes', drone: 'Drone bay' }[kind],
      size: 'L',
      mount: kind === 'mac' ? 'fixed' : 'bay',
      at: [150 - 30 * i, 0, 0],
      part: battery[kind],
      builtIn: true,
    })),
    { id: 'ring', name: 'Deck ring', size: 'M', mount: 'turret', at: at.ring },
    { id: 'aft-ring', name: 'After ring', size: 'M', mount: 'turret', at: at.spare, facing: [-1, 0, 0] },
    { id: 'keel-ring', name: 'Keel ring', size: 'S', mount: 'turret', at: at.keel, up: DOWN },
    { id: 'belt', name: 'Armor belt', size: 'M', mount: 'external', at: at.belt, up: DOWN },
    { id: 'reactor', name: 'Reactor room', size: 'L', mount: 'internal', at: [-120, 0, 0], part: 'reactor-m' },
    { id: 'spare', name: 'Machine room', size: 'M', mount: 'internal', at: [-90, 0, 0] },
  ];
}

const rows: Record<Class, MountRow[]> = {
  Courier: yardMounts({
    ring: [60, 0, 14.7],
    crown: [-90, 0, 17.1],
    belt: [-70, 0, -17.1],
    mast: [-20, 0, 16.4],
    bay: [20, 0, -13],
  }),
  Hauler: [
    ...yardMounts({
      ring: [160, 6, 35.7],
      crown: [-140, 0, 31],
      belt: [-140, 0, -21.3],
      mast: [160, 0, -21],
      bay: [100, 0, -12.8],
    }),
    freight(60, 45, 4, [0, 8]),
  ],
  Tanker: [
    ...yardMounts({
      ring: [150, 0, 32.6],
      crown: [90, 36, 28.4],
      belt: [-50, 36, -30.7],
      mast: [-140, 36, 31.6],
      bay: [145, 0, -22.8],
    }),
    freight(70, 50, 4, [0, 0]),
  ],
  Prospector: [
    ...yardMounts({
      ring: [-130, 0, 37.9],
      crown: [10, 0, 26.5],
      belt: [30, 0, -21.1],
      mast: [-50, 0, 26.7],
      bay: [100, 0, -22],
    }),
    freight(-20, 40, 2, [0, 0]),
  ],
  'Bulk freighter': [
    ...yardMounts({
      ring: [170, 15.3, 22.6],
      crown: [120, 15.3, 20.2],
      belt: [-140, 0, -21.9],
      mast: [-90, 57.3, 20.6],
      bay: [50, 0, -26.1],
    }),
    freight(80, 40, 6, [0, 0]),
  ],
  Liner: yardMounts({
    ring: [160, 0, 23.8],
    crown: [-60, 11.4, 40.8],
    belt: [-10, 0, -30],
    mast: [50, 11.4, 40.8],
    bay: [100, 0, -29.6],
  }),
  // A yard leaves a gun ring empty, so her two guns are in `magpieStart` and
  // not here. The deck ring stands in the tub on her beam, and the chin mount
  // under the cabin.
  Magpie: [
    { id: 'ring', name: 'Deck ring', size: 'S', mount: 'turret', at: [-5, 0, 16.8], arc: 150 },
    { id: 'chin', name: 'Chin mount', size: 'S', mount: 'turret', at: [159.7, 0, -15.7], up: DOWN, arc: 90 },
    { id: 'defense', name: 'Defense mount', size: 'M', mount: 'external', at: [-136.1, 0, 15.3] },
    { id: 'belt', name: 'Armor belt', size: 'M', mount: 'external', at: [-1.7, 0, -8.4], up: DOWN },
    { id: 'mast', name: 'Sensor mount', size: 'M', mount: 'external', at: [114.3, 0, 21.9] },
    { id: 'bay', name: 'Weapon bay', size: 'M', mount: 'bay', at: [109.2, 0, -16.8], facing: DOWN, up: DOWN },
    { id: 'reactor', name: 'Reactor room', size: 'M', mount: 'internal', at: [-120, 0, 0], part: 'reactor-s' },
    { id: 'spare', name: 'Machine room', size: 'S', mount: 'internal', at: [-90, 0, 0], part: 'decoys-xs' },
  ],
  Cutter: yardMounts({
    ring: [60, 0, 36.8],
    crown: [-80, 0, 28.2],
    belt: [-90, 0, -23.4],
    mast: [-130, 7.8, 21.7],
    bay: [30, 0, -19.7],
  }),
  Frigate: navy('Frigate', {
    ring: [90, 0, 12.3],
    spare: [-100, 3.3, 22.4],
    keel: [80, 0, -11.1],
    belt: [-150, 0, -17.6],
  }),
  Destroyer: navy('Destroyer', {
    ring: [70, 21, 16.9],
    spare: [-150, 24, 27.6],
    keel: [80, 0, -18.8],
    belt: [-70, 0, -24.1],
  }),
  Cruiser: navy('Cruiser', {
    ring: [140, 10.5, 20.3],
    spare: [-120, 38.5, 31.9],
    keel: [80, 7, -30],
    belt: [-30, 0, -36.5],
  }),
  Carrier: navy('Carrier', {
    ring: [40, 48.6, 14.6],
    spare: [-110, 11.2, 23.9],
    keel: [0, 0, -22.7],
    belt: [-60, 0, -23.2],
  }),
};

const known = new Map<Class, Pick<Ship, 'frame' | 'standard'>>();
/** A ship of the registry as the fitting rules see her. */
export function classShip(hull: Class, id: string = hull, name: string = hull): Ship {
  let made = known.get(hull);
  if (!made) known.set(hull, (made = frameOf(hull, classMetres[hull], rows[hull], partById)));
  return { id, hull, frame: { ...made.frame, name }, standard: made.standard };
}
export const fittableClasses = classes.filter((hull) => !isWarship(hull));
/** What a Magpie carries on her two rings when a captain first takes her: changes to her standard loadout. */
export const magpieStart: Changes = { fit: { ring: 'pdl', chin: 'chain-gun' } };
/** What a ship of this hull carries when a captain first takes her, where that is more than the yard's standard. A fitting bench opens on it. */
export const startChanges = (hull: string): Changes | undefined => (hull === 'Magpie' ? magpieStart : undefined);
