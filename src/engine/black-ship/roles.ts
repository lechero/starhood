import type { Changes, Kept } from '../../lib/fitting/locker';
import type { BlackShipHull } from '../black-ship-fleet';

// One hull, several jobs. The book and its wiki name them, and each is a set
// of parts on the mounts she has. Nothing here is a second model.

type Fit = Changes['fit'];
/** The same part on several mounts, or nothing on them. */
const on = (part: string | null, ...mounts: string[]): Fit => Object.fromEntries(mounts.map((id) => [id, part]));
const both = (id: string) => [`${id}-port`, `${id}-starboard`];

const jobs: Partial<Record<BlackShipHull, Record<string, Fit>>> = {
  'tbs-corvus': {
    // Six light guns where kinetic point defense stands, as on the ship that hunted the Royal Favor.
    Hunter: on(
      'mass-driver-m',
      ...['port-1', 'port-2', 'starboard-1', 'starboard-2', 'keel-port', 'keel-starboard'].map((s) => `swap-${s}`),
    ),
    Scout: on('probe-rack', ...both('shuttle')),
  },
  'tbs-beak': {
    // Coil guns against fighters, and next to nothing against missiles.
    'Fighter hunter': {
      ...on('coil-s', 'pd-kinetic-port-1', 'pd-kinetic-port-2', 'pd-kinetic-starboard-1', 'pd-kinetic-starboard-2'),
      ...on(null, ...both('pd-kinetic-low')),
    },
  },
  'tbs-navy-frigate': {
    'Rapid response': on('thrusters-m', 'role'),
    Scout: on('sensor-suite', 'role'),
    // The cyberwarfare suite is a room and needs a mount inside, where she has none free.
    Cyberwarfare: on('scrambler', 'role'),
    // No yard here sells a repair bay. She holds a hurt ship fast and brings spare parts.
    Support: on('clamp-s', 'role', ...both('free')),
  },
  'tbs-corvette-patrol': {
    'Missile boat': { ...on('hawk-pod', 'pod'), ...on('rack-s', ...both('free')) },
  },
  'tbs-corvette-escort': {
    Transport: on('drop-rack', ...both('pod')),
  },
  'tbs-corvette-heavy': {
    // Two of these strip wrecks for the prince's fleet.
    Logistics: {
      ...on('clamp-s', ...both('free')),
      ...on('cargo-frame', ...both('pod-aft')),
      ...on('drop-block', ...both('pod')),
    },
  },
};

/** The jobs as fits that somebody kept, so that the fitting screen shows them as its own. */
export const roles: readonly Kept[] = Object.entries(jobs).flatMap(([hull, list]) =>
  Object.entries(list).map(([name, fit]) => ({ name, hull, changes: { fit } })),
);
