import type { Vec3 } from '../../lib/astro/kepler';
import type { MountRow } from '../../lib/fitting/hardpoints';
import { fieldHangar } from '../bay-rows';
import type { HullSpec } from '../new-species/spec';

// The cruiser. The builder is in navy-cruiser.ts. One unit is 6.25 m.

// Guns that follow the curve of her skin have a place and a way out each: the
// tops of the feet that the builder lays, on the port side.
type Seat = [at: Vec3, up: Vec3];
const seats = {
  pdFore: [
    [
      [158.48, 7.98, 4.88],
      [0.101, 0.633, 0.767],
    ],
    [
      [139.28, 9.98, 5.75],
      [0.099, 0.608, 0.787],
    ],
    [
      [120.08, 11.98, 6.61],
      [0.098, 0.591, 0.801],
    ],
    [
      [84.88, 18.51, 6.19],
      [0.098, 0.57, 0.816],
    ],
    [
      [57.68, 21.89, 7.1],
      [0.097, 0.559, 0.823],
    ],
    [
      [30.46, 24.83, 7.81],
      [0.081, 0.555, 0.828],
    ],
  ],
  pdAft: [
    [
      [-36.74, 29.66, 11.1],
      [0.08, 0.547, 0.833],
    ],
    [
      [-87.99, 30.38, 14.27],
      [0.015, 0.545, 0.838],
    ],
    [
      [-113.59, 30.67, 14.54],
      [0.015, 0.543, 0.84],
    ],
    [
      [-137.59, 30.94, 14.78],
      [0.015, 0.541, 0.841],
    ],
  ],
  pdKeel: [
    [
      [136.06, 4.46, -9.89],
      [0.074, 0, -0.997],
    ],
    [
      [104.06, 6.13, -12.27],
      [0.074, 0, -0.997],
    ],
    [
      [68.86, 9.3, -14.89],
      [0.074, 0, -0.997],
    ],
    [
      [27.28, 21.87, -11.61],
      [0.096, 0.762, -0.64],
    ],
    [
      [-33.55, 17.95, -20.99],
      [0.057, 0, -0.998],
    ],
    [
      [-62.35, 16.3, -22.65],
      [0.057, 0, -0.998],
    ],
    [
      [-94.4, 16.8, -23.3],
      [0.005, 0, -1],
    ],
    [
      [-129.6, 16.8, -23.46],
      [0.005, 0, -1],
    ],
  ],
  pdWing: [
    [
      [-133.23, 79.98, -8.73],
      [0.007, -0.03, 1],
    ],
    [
      [-152.19, 102.1, -4.85],
      [0.006, -0.463, 0.886],
    ],
  ],
  pdUnder: [
    [
      [-133.01, 67.24, -17.77],
      [0.007, 0.059, -0.998],
    ],
    [
      [-149.07, 89.68, -15.06],
      [0.007, 0.125, -0.992],
    ],
  ],
} satisfies Record<string, Seat[]>;
const row = (
  list: Seat[],
  id: string,
  name: string,
  rest: Pick<MountRow, 'size' | 'mount' | 'part' | 'facing' | 'arc' | 'mirror'>,
) =>
  list.map(([at, up], i): MountRow => ({
    id: `${id}-${i + 1}`,
    name: `${name} ${i + 1}`,
    group: `${name}s`,
    at,
    up,
    ...rest,
  }));

export const spec: HullSpec = {
  color: 0x8fb0d6,
  plume: 0x58b7ff,
  lips: -200,
  drives: [
    [11.5, -1.6, 24],
    [29.4, -1.6, 24],
  ],
  outline: [
    [5, 4, -6],
    [25, 15, -19],
    [38, 21, -27],
    [51, 33, -35],
    [63, 45, -45],
    [74, 46, -46],
    [86, 48, -52],
    [155, 72, -57],
    [237, 70, -58],
    [294, 43, -51],
    [93, 15, -23],
  ],
  views: [
    { label: 'Bridge block', pose: [-58, 0, 30, 0.7, 1.05, 170] },
    { label: 'Raised wing tip', pose: [-150, 90, 0, 1, 1.1, 170] },
    { label: 'Four engines', pose: [-180, 0, 0, 2.6, 1.15, 200] },
  ],
  bays: fieldHangar(2500, { s: 1636, y: 226, z: 3, w: 176, h: 46, deep: 130, rim: 6 }, { places: 3 }),
  guest: 'tbs-aquilon',
  mounts: [
    { id: 'rail', name: 'Fore rail battery', size: 'L', mount: 'turret', at: [76.8, 0, 13.76], part: 'rail-l' },
    { id: 'rail-upper', name: 'Upper rail battery', size: 'L', mount: 'turret', at: [40, 0, 17.92], part: 'rail-l' },
    {
      id: 'laser',
      name: 'Shoulder laser',
      size: 'L',
      mount: 'turret',
      at: [11.37, 23.42, 12.15],
      up: [0.08, 0.553, 0.83],
      part: 'laser-l',
      mirror: true,
    },
    {
      id: 'laser-keel',
      name: 'Chine laser',
      size: 'L',
      mount: 'turret',
      at: [-6.2, 25.99, -13.72],
      up: [0.096, 0.757, -0.646],
      part: 'laser-l',
      mirror: true,
    },
    {
      id: 'free',
      name: 'Free heavy ring',
      size: 'L',
      mount: 'turret',
      at: [-19.03, 26.15, 13.26],
      up: [0.08, 0.549, 0.832],
      mirror: true,
    },
    {
      id: 'rail-light',
      name: 'Fore light rail gun',
      size: 'M',
      mount: 'turret',
      at: [100.92, 14.27, 7.86],
      up: [0.097, 0.579, 0.81],
      part: 'rail-m',
      mirror: true,
    },
    {
      id: 'rail-light-wing',
      name: 'Wing light rail gun',
      size: 'M',
      mount: 'turret',
      at: [-106.82, 52.92, -7.37],
      up: [0.007, 0.09, 0.996],
      part: 'rail-m',
      mirror: true,
    },
    {
      id: 'pod',
      name: 'Hawk launcher',
      size: 'M',
      mount: 'bay',
      at: [64.14, 17.78, 9.92],
      up: [0.095, 0.562, 0.822],
      count: 2,
      step: [-14.42, 1.38, 0.61],
      part: 'hawk-pod',
      mirror: true,
    },
    {
      id: 'torpedo',
      name: 'Torpedo tubes',
      size: 'L',
      mount: 'bay',
      at: [46.4, 0, -17.92],
      up: [0, 0, -1],
      part: 'tubes-l',
    },
    ...row(seats.pdFore, 'pd-fore', 'Fore point defense', {
      size: 'S',
      mount: 'turret',
      part: 'pd-kinetic',
      mirror: true,
      arc: 180,
    }),
    ...row(seats.pdAft, 'pd-aft', 'After point defense', {
      size: 'S',
      mount: 'turret',
      part: 'pd-kinetic',
      mirror: true,
      arc: 180,
    }),
    ...row(seats.pdKeel, 'pd-keel', 'Keel point defense', {
      size: 'S',
      mount: 'turret',
      part: 'pd-kinetic',
      mirror: true,
      arc: 180,
    }),
    ...row(seats.pdWing, 'pd-wing', 'Wing point defense', {
      size: 'S',
      mount: 'turret',
      part: 'pd-kinetic',
      mirror: true,
      arc: 180,
    }),
    ...row(seats.pdUnder, 'pd-under', 'Under wing point defense', {
      size: 'S',
      mount: 'turret',
      part: 'pd-kinetic',
      mirror: true,
      arc: 180,
    }),
    {
      id: 'hangar',
      name: 'Hangar deck',
      size: 'XL',
      mount: 'bay',
      at: [-61.76, 0, 0.48],
      part: 'fighter-deck',
      builtIn: true,
    },
    { id: 'shield', name: 'Shield hall', size: 'XL', mount: 'internal', at: [-24, 0, 0], part: 'shield-xl' },
    { id: 'core', name: 'Reactor hall', size: 'XL', mount: 'internal', at: [-104, 0, 0], part: 'core-plasma-xl' },
    { id: 'ftl', name: 'FTL drive hall', size: 'XL', mount: 'internal', at: [-139.2, 0, 0], part: 'ftl-xl' },
    { id: 'mind', name: 'Computer core', size: 'S', mount: 'internal', at: [-49.6, 0, 6.4], part: 'ai-core' },
    {
      id: 'chair',
      name: 'Captain’s chair',
      size: 'XS',
      mount: 'internal',
      at: [-54.4, 0, 41.92],
      part: 'captains-chair',
    },
  ],
};
