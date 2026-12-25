import type { Vec3 } from '../../lib/astro/kepler';
import type { Bay } from '../exforce/docking';
import type { HullSpec } from '../new-species/spec';

// Outpost Kaelen. She is a station and has no drives: the rule is in
// station-kit.ts, and the builder in outpost-kaelen.ts lays a foot under every
// mount of this list. One metre is 0.571 units.
export const spec: HullSpec = {
  color: 0xd8705a,
  plume: 0x58b7ff,
  lips: -200,
  drives: [],
  views: [
    { label: 'Eight doors', pose: [-67, 0, 23, 2.2, 0.7, 130] },
    { label: 'The arm nobody finished', pose: [-111, 90, 0, 1.35, 1.0, 120] },
    { label: 'Garbage rack', pose: [-185, 0, 14, 2.5, 0.95, 120] },
  ],
  outline: [
    [4, 4, -4],
    [23, 23, -23],
    [27, 27, -27],
    [71, 71, -71],
    [71, 71, -71],
    [297, 297, -297],
    [54, 54, -54],
    [151, 57, -57],
    [49, 49, -49],
    [100, 60, -60],
    [92, 50, -50],
  ],
  // A clamp on each finished arm. Its mast stands between the claws, and its head
  // is over their tips, because a collar is wider than the gap. The garbage hauler
  // has a place on the short arm by the rack. The eight doors of the hangar are shut.
  bays: [
    ...(
      [
        ['Upper arm', [0, 0, 1]],
        ['Starboard arm', [0, -1, 0]],
        ['Lower arm', [0, 0, -1]],
      ] as [string, Vec3][]
    ).map(
      ([name, out]): Bay => ({
        id: name.toLowerCase().replace(' ', '-'),
        name,
        kind: 'clamp',
        at: [-111.43, out[1] * 122.6, out[2] * 122.6],
        out,
        ahead: [1, 0, 0],
        room: { fore: 420, aft: 420, half: 160, clear: -2 },
        reach: 72,
      }),
    ),
    {
      id: 'hauler',
      name: 'Place of the garbage hauler',
      kind: 'pad',
      at: [-153.71, 58.55, 0],
      out: [0, 1, 0],
      ahead: [1, 0, 0],
      room: { fore: 14, aft: 14, half: 6.5, clear: 0 },
    },
  ],
  guest: 'tbs-navy-frigate',
  mounts: [
    {
      id: 'pd-high',
      name: 'Upper point defense',
      size: 'S',
      mount: 'turret',
      at: [8.57, 110.55, 45.79],
      up: [0, 0.92, 0.38],
      part: 'pd-kinetic',
      group: 'Point defense',
      mirror: true,
      arc: 180,
    },
    {
      id: 'pd-low',
      name: 'Lower point defense',
      size: 'S',
      mount: 'turret',
      at: [8.57, 110.55, -45.79],
      up: [0, 0.92, -0.38],
      part: 'pd-kinetic',
      group: 'Point defense',
      mirror: true,
      arc: 180,
    },
    {
      id: 'pd-crown',
      name: 'Crown point defense',
      size: 'S',
      mount: 'turret',
      at: [8.57, 0, 119.66],
      up: [0, 0, 1],
      part: 'pd-kinetic',
      group: 'Point defense',
      arc: 180,
    },
    {
      id: 'pd-keel',
      name: 'Keel point defense',
      size: 'S',
      mount: 'turret',
      at: [8.57, 0, -119.66],
      up: [0, 0, -1],
      part: 'pd-kinetic',
      group: 'Point defense',
      arc: 180,
    },
    // Three watches of eight Seagulls behind eight doors. The doors are part of the hull.
    {
      id: 'hangar',
      name: 'Seagull hangar',
      size: 'L',
      mount: 'bay',
      at: [-67.43, 0, 22.86],
      part: 'fighter-bay',
      builtIn: true,
    },
    {
      id: 'sensor',
      name: 'Sensor suite',
      size: 'M',
      mount: 'external',
      at: [156.57, 0, 14.29],
      up: [1, 0, 0],
      facing: [0, 0, 1],
      part: 'sensor-suite',
    },
    {
      id: 'stores',
      name: 'Freight bed',
      size: 'L',
      mount: 'bay',
      at: [-146.86, 0, 24],
      facing: [0, 1, 0],
      part: 'cargo-frame-l',
    },
    {
      id: 'stores-under',
      name: 'Lower freight bed',
      size: 'L',
      mount: 'bay',
      at: [-146.86, 0, -24],
      up: [0, 0, -1],
      facing: [0, 1, 0],
      part: 'cargo-frame-l',
    },
    { id: 'reactor', name: 'Reactor', size: 'M', mount: 'internal', at: [-5.71, 0, 0], part: 'reactor-m' },
    // Free: four rings that have been empty for a long time.
    {
      id: 'free-high',
      name: 'Upper empty ring',
      size: 'M',
      mount: 'turret',
      at: [8.57, 86.06, 86.06],
      up: [0, 0.71, 0.71],
      group: 'Empty turret rings',
      mirror: true,
    },
    {
      id: 'free-low',
      name: 'Lower empty ring',
      size: 'M',
      mount: 'turret',
      at: [8.57, 86.06, -86.06],
      up: [0, 0.71, -0.71],
      group: 'Empty turret rings',
      mirror: true,
    },
  ],
};
