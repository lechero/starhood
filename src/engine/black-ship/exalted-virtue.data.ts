import type { Vec3 } from '../../lib/astro/kepler';
import type { MountRow } from '../../lib/fitting/hardpoints';
import { dock, fieldHangar } from '../bay-rows';
import type { HullSpec } from '../new-species/spec';

// The Exalted Virtue. The builder is in exalted-virtue.ts. One metre is 0.138 units.

// Her guns follow the curve of her sides, so each has a place and a way out of
// its own: the tops of the feet that the builder lays, on the port side.
type Seat = [at: Vec3, up: Vec3];
const seats = {
  upper: [
    [
      [142.19, 8.85, 8.36],
      [0.122, 0.895, 0.43],
    ],
    [
      [115.15, 11.76, 9.69],
      [0.112, 0.888, 0.446],
    ],
    [
      [88.14, 14.59, 10.93],
      [0.119, 0.868, 0.482],
    ],
    [
      [61.14, 18.07, 12.16],
      [0.146, 0.826, 0.545],
    ],
    [
      [34.13, 22.41, 13.35],
      [0.159, 0.765, 0.624],
    ],
    [
      [7.13, 27.6, 14.38],
      [0.178, 0.692, 0.7],
    ],
    [
      [-19.9, 33.9, 15.29],
      [0.165, 0.614, 0.772],
    ],
    [
      [-46.95, 39.93, 15.87],
      [0.139, 0.549, 0.824],
    ],
    [
      [-74.02, 45.59, 16.24],
      [0.091, 0.496, 0.864],
    ],
    [
      [-101.1, 49.13, 16.16],
      [0.03, 0.456, 0.89],
    ],
    [
      [-128.22, 48.73, 15.55],
      [-0.077, 0.436, 0.897],
    ],
    [
      [-155.38, 42.5, 13.91],
      [-0.217, 0.413, 0.885],
    ],
  ],
  lower: [
    [
      [142.2, 8.17, -7.82],
      [0.133, 0.858, -0.495],
    ],
    [
      [115.16, 10.8, -10.1],
      [0.118, 0.827, -0.549],
    ],
    [
      [88.14, 13.43, -11.88],
      [0.12, 0.792, -0.599],
    ],
    [
      [61.14, 16.75, -13.47],
      [0.141, 0.739, -0.659],
    ],
    [
      [34.12, 20.96, -14.9],
      [0.148, 0.671, -0.726],
    ],
    [
      [7.11, 25.98, -16.08],
      [0.159, 0.594, -0.789],
    ],
    [
      [-19.92, 32.08, -17.08],
      [0.143, 0.514, -0.846],
    ],
    [
      [-46.97, 37.93, -17.8],
      [0.122, 0.452, -0.884],
    ],
    [
      [-74.03, 43.43, -18.33],
      [0.076, 0.404, -0.912],
    ],
    [
      [-101.11, 46.85, -18.21],
      [0.017, 0.368, -0.93],
    ],
    [
      [-128.24, 46.49, -17.27],
      [-0.091, 0.349, -0.933],
    ],
    [
      [-155.4, 40.58, -14.57],
      [-0.234, 0.335, -0.913],
    ],
  ],
  deck: [
    [
      [154.58, 4.24, 10.91],
      [0.104, 0.121, 0.987],
    ],
    [
      [110.42, 7.57, 14.62],
      [0.081, 0.11, 0.991],
    ],
    [
      [66.28, 10.34, 17.75],
      [0.075, 0.098, 0.992],
    ],
    [
      [22.13, 13.36, 20.57],
      [0.061, 0.082, 0.995],
    ],
  ],
  keel: [
    [
      [122.87, 5.3, -13.91],
      [0.11, 0.353, -0.929],
    ],
    [
      [40.08, 9.91, -20.37],
      [0.078, 0.228, -0.971],
    ],
    [
      [-42.72, 16.1, -24.23],
      [0.04, 0.126, -0.991],
    ],
    [
      [-125.6, 18.54, -23.74],
      [-0.083, 0.09, -0.992],
    ],
  ],
  heavy: [
    [
      [22.3, 19.84, 19.35],
      [0.11, 0.519, 0.848],
    ],
    [
      [-14.96, 25.36, 21.2],
      [0.103, 0.411, 0.906],
    ],
    [
      [-52.27, 30.9, 22.34],
      [0.072, 0.333, 0.94],
    ],
  ],
  light: [
    [
      [64.96, 11.78, -17.47],
      [0.106, 0.514, -0.851],
    ],
    [
      [23.57, 16.05, -20.07],
      [0.094, 0.408, -0.908],
    ],
    [
      [-17.83, 21.56, -22],
      [0.08, 0.308, -0.948],
    ],
  ],
  free: [
    [
      [44.28, 16.11, 17.78],
      [0.111, 0.552, 0.827],
    ],
    [
      [-100.69, 33.74, 22.26],
      [-0.003, 0.249, 0.968],
    ],
  ],
} satisfies Record<string, Seat[]>;
const row = (
  list: Seat[],
  id: string,
  name: string,
  rest: Pick<MountRow, 'size' | 'mount' | 'part' | 'facing' | 'arc'>,
) =>
  list.map(([at, up], i): MountRow => ({
    id: `${id}-${i + 1}`,
    name: `${name} ${i + 1}`,
    group: `${name}s`,
    at,
    up,
    mirror: true,
    ...rest,
  }));

// The three mouths of the hangar gallery. Two rows of Raptors stand on the floor
// behind each, so guests come in over them and set down at the back.
const DECK = -14;
const gallery = { y: 500, z: DECK, h: 46, deep: 118, rim: 5 },
  behind = { from: 62.5, sill: 7 };

export const spec: HullSpec = {
  color: 0xc9a866,
  plume: 0x58b7ff,
  lips: -200,
  drives: [
    [13.2, 0.3, 24],
    [36.1, 0.3, 18],
  ],
  outline: [
    [1, 12, 5],
    [20, 27, -23],
    [33, 35, -36],
    [46, 44, -44],
    [66, 50, -52],
    [93, 57, -57],
    [125, 101, -61],
    [159, 79, -63],
    [174, 60, -61],
    [137, 49, -48],
    [112, 30, -28],
  ],
  views: [
    { label: 'Bridge', pose: [-40, 0, 36, 0.7, 1.05, 110] },
    { label: 'Hangars', pose: [-112, 60, -4, 1.25, 1.35, 110] },
    { label: 'Engines', pose: [-185, 0, 0, 2.6, 1.15, 150] },
  ],
  bays: [
    ...fieldHangar(2900, { s: 2153, w: 48, ...gallery }, { name: 'Forward hangar', places: 2, ...behind }),
    ...fieldHangar(2900, { s: 2265, w: 150, ...gallery }, { name: 'Middle hangar', places: 3, ...behind, sides: [1] }),
    // Room for the yacht, on a clamp that lifts her over the Raptors.
    dock(2900, { name: 'Yacht berth', s: 2265, y: -500 + 55.4, z: DECK + 1, wide: 142, high: 35.6, deep: 62, bow: 'ahead' }),
    ...fieldHangar(2900, { s: 2377, w: 48, ...gallery }, { name: 'After hangar', places: 2, ...behind }),
  ],
  guest: 'tbs-royal-favor',
  mounts: [
    { id: 'rail-fore', name: 'Forward rail gun', size: 'L', mount: 'turret', at: [115.86, 0, 15.43], part: 'rail-l' },
    { id: 'rail-aft', name: 'After rail gun', size: 'L', mount: 'turret', at: [82.76, 0, 17.86], part: 'rail-l' },
    ...row(seats.light, 'rail-light', 'Keel light rail gun', { size: 'M', mount: 'turret', part: 'rail-m' }),
    ...row(seats.heavy, 'laser', 'Shoulder laser', { size: 'L', mount: 'turret', part: 'laser-l' }),
    { id: 'pod', name: 'Quarterdeck Hawk launcher', size: 'M', mount: 'bay', at: [-115.31, 7.17, 26.21], up: [-0.5, 0, 0.866], part: 'hawk-pod', count: 3, step: [-11.034, 0, 0], mirror: true }, // prettier-ignore
    { id: 'torpedo', name: 'Torpedo bed', size: 'L', mount: 'bay', at: [87.09, 16.87, -6.69], up: [0.138, 0.93, -0.342], part: 'tubes-l', mirror: true }, // prettier-ignore
    // They look ahead and down, clear of the curve in front of them.
    ...row(seats.upper, 'pd-upper', 'Upper point defense gun', {
      size: 'S',
      mount: 'turret',
      facing: [1, 0, -1],
      part: 'pd-kinetic',
      arc: 180,
    }),
    ...row(seats.lower, 'pd-lower', 'Lower point defense gun', {
      size: 'S',
      mount: 'turret',
      facing: [1, 0, -1],
      part: 'pd-kinetic',
      arc: 180,
    }),
    ...row(seats.deck, 'pd-laser-deck', 'Deck point defense laser', {
      size: 'S',
      mount: 'turret',
      part: 'pdl',
      arc: 180,
    }),
    ...row(seats.keel, 'pd-laser-keel', 'Keel point defense laser', {
      size: 'S',
      mount: 'turret',
      part: 'pdl',
      arc: 180,
    }),
    { id: 'hangar', name: 'Hangar deck', size: 'XL', mount: 'bay', at: [-112.4, 0, -2], part: 'fighter-deck', builtIn: true }, // prettier-ignore
    { id: 'shuttle', name: 'Shuttle door', size: 'L', mount: 'bay', at: [-62.07, 0, -25.66], up: [0, 0, -1], part: 'shuttle-bay' }, // prettier-ignore
    ...row(seats.free, 'free', 'Free turret ring', { size: 'M', mount: 'turret' }),
    { id: 'shield', name: 'Shield hall', size: 'XL', mount: 'internal', at: [0, 0, 0], part: 'shield-xl' },
    { id: 'core', name: 'Reactor hall', size: 'XL', mount: 'internal', at: [-80, 0, 0], part: 'core-plasma-xl' },
    { id: 'ftl', name: 'FTL drive hall', size: 'XL', mount: 'internal', at: [-140, 0, 0], part: 'ftl-xl' },
    { id: 'chair', name: 'Admiral’s chair', size: 'XS', mount: 'internal', at: [-44, 0, 38], part: 'captains-chair' },
    { id: 'mind', name: 'Computer core', size: 'S', mount: 'internal', at: [-50, 0, 24], part: 'ai-core' },
  ],
};
