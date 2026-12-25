import type { Vec3 } from '../../lib/astro/kepler';
import type { MountRow } from '../../lib/fitting/hardpoints';
import { fieldHangar } from '../bay-rows';
import type { HullSpec } from '../new-species/spec';

// The battlecruiser of House Cayston. The builder is in rightful-path.ts.
// One unit is 8.5 m.

// Guns that follow the curve of her skin have a place and a way out each: the
// tops of the feet that the builder lays, on the port side.
type Seat = [at: Vec3, up: Vec3];
const seats = {
  pdFore: [
    [
      [176.67, 29.62, 13.6],
      [0.239, 0.567, 0.788],
    ],
    [
      [150.68, 36.73, 14.74],
      [0.11, 0.525, 0.844],
    ],
    [
      [124.79, 40.53, 15.74],
      [0.105, 0.488, 0.867],
    ],
  ],
  pdAft: [
    [
      [-141.2, 47.05, 18.02],
      [-0.023, 0.393, 0.919],
    ],
    [
      [-160.14, 43.94, 16.79],
      [-0.167, 0.383, 0.908],
    ],
  ],
  pdKeel: [
    [
      [171.88, 15.11, -23.57],
      [0.138, 0, -0.99],
    ],
    [
      [148.26, 19.55, -25.51],
      [0.035, 0, -0.999],
    ],
    [
      [105.91, 21.93, -27],
      [0.035, 0, -0.999],
    ],
    [
      [70.59, 22.88, -27.5],
      [0.004, 0, -1],
    ],
    [
      [35.3, 23.33, -27.62],
      [0.004, 0, -1],
    ],
    [
      [0, 23.77, -27.75],
      [0.004, 0, -1],
    ],
    [
      [-35.29, 24.22, -27.87],
      [0.004, 0, -1],
    ],
    [
      [-70.6, 24.66, -28],
      [-0.01, 0, -1],
    ],
    [
      [-105.9, 24.14, -27.19],
      [-0.023, 0, -1],
    ],
    [
      [-138.84, 23.65, -26.43],
      [-0.023, 0, -1],
    ],
    [
      [-162.43, 21.49, -24.7],
      [-0.1, 0, -0.995],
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
  color: 0xb06a55,
  plume: 0x58b7ff,
  lips: -200,
  drives: [
    [0, 8.7, 26],
    [27.1, 8.7, 26],
    [0, -12.5, 26],
    [27.1, -12.5, 26],
  ],
  outline: [
    [6, 3, -69],
    [99, 49, -62],
    [165, 55, -66],
    [169, 53, -68],
    [169, 84, -68],
    [168, 74, -70],
    [170, 75, -69],
    [171, 57, -70],
    [169, 55, -66],
    [135, 52, -62],
    [91, 45, -55],
  ],
  views: [
    { label: 'The bow', pose: [186, 0, -4, 0.45, 1.2, 150] },
    { label: 'Tower and funnels', pose: [30, 0, 28, 0.8, 1.05, 190] },
    { label: 'Six engines', pose: [-180, 0, 0, 2.6, 1.15, 200] },
  ],
  bays: fieldHangar(3400, { s: 2330, y: 571, z: -8, w: 196, h: 62, deep: 150, rim: 8 }, { places: 3 }),
  guest: 'tbs-harrier',
  mounts: [
    { id: 'rail', name: 'Bow rail battery', size: 'L', mount: 'turret', at: [161.18, 0, 19.53], part: 'rail-l' },
    {
      id: 'rail-upper',
      name: 'Upper rail battery',
      size: 'L',
      mount: 'turret',
      at: [141.18, 0, 22.72],
      part: 'rail-l',
    },
    { id: 'laser', name: 'Fore laser', size: 'L', mount: 'turret', at: [120, 0, 21.97], part: 'laser-l' },
    { id: 'free', name: 'Empty ring', size: 'L', mount: 'turret', at: [98.12, 0, 22.18] },
    {
      id: 'free-aft',
      name: 'After empty ring',
      size: 'L',
      mount: 'turret',
      at: [-71.76, 0, 23.98],
      facing: [-1, 0, 0],
    },
    {
      id: 'laser-aft',
      name: 'After laser',
      size: 'L',
      mount: 'turret',
      at: [-98.82, 0, 25.45],
      facing: [-1, 0, 0],
      part: 'laser-l',
    },
    {
      id: 'free-stern',
      name: 'Stern empty ring',
      size: 'L',
      mount: 'turret',
      at: [-128.24, 0, 23.11],
      facing: [-1, 0, 0],
    },
    {
      id: 'rail-side',
      name: 'Fore side rail battery',
      size: 'L',
      mount: 'turret',
      at: [134.12, 23.53, 20.67],
      part: 'rail-l',
      mirror: true,
    },
    {
      id: 'laser-side',
      name: 'Fore side laser',
      size: 'L',
      mount: 'turret',
      at: [105.88, 24.94, 21.86],
      part: 'laser-l',
      mirror: true,
    },
    {
      id: 'laser-side-aft',
      name: 'After side laser',
      size: 'L',
      mount: 'turret',
      at: [-84.71, 26.35, 23.78],
      facing: [-1, 0, 0],
      part: 'laser-l',
      mirror: true,
    },
    {
      id: 'rail-side-aft',
      name: 'After side rail battery',
      size: 'L',
      mount: 'turret',
      at: [-114.12, 26.35, 23.33],
      facing: [-1, 0, 0],
      part: 'rail-l',
      mirror: true,
    },
    {
      id: 'plasma',
      name: 'Broadside plasma cannon',
      size: 'L',
      mount: 'fixed',
      at: [87.059, 61.294, -4.176],
      count: 4,
      step: [-25.882, 0, 0],
      facing: [0, 1, 0],
      part: 'plasma-l',
      mirror: true,
    },
    {
      id: 'pod',
      name: 'Hawk launcher',
      size: 'M',
      mount: 'bay',
      at: [81.18, 60.24, 9.65],
      count: 4,
      step: [-10.59, 0, 0],
      part: 'hawk-pod',
      mirror: true,
    },
    {
      id: 'torpedo',
      name: 'Torpedo tubes',
      size: 'L',
      mount: 'bay',
      at: [127.06, 14.12, -27.29],
      up: [0, 0, -1],
      part: 'tubes-l',
      mirror: true,
    },
    {
      id: 'pd-box',
      name: 'Flank point defense',
      size: 'S',
      mount: 'turret',
      at: [85.88, 66.23, 7.64],
      up: [0, 0.707, 0.707],
      count: 7,
      step: [-30.823, 0, 0],
      facing: [1, 0, -1],
      part: 'pd-kinetic',
      mirror: true,
      arc: 180,
    },
    {
      id: 'pd-under',
      name: 'Under flank point defense',
      size: 'S',
      mount: 'turret',
      at: [102.35, 66.23, -9.29],
      up: [0, 0.707, -0.707],
      count: 7,
      step: [-30.823, 0, 0],
      facing: [1, 0, 1],
      part: 'pd-kinetic',
      mirror: true,
      arc: 180,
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
      facing: [1, 0.6, 0],
      part: 'pd-kinetic',
      mirror: true,
      arc: 180,
    }),
    {
      id: 'hangar',
      name: 'Hangar deck',
      size: 'XL',
      mount: 'bay',
      at: [-74.118, 0, -0.941],
      part: 'fighter-deck',
      builtIn: true,
    },
    { id: 'shield', name: 'Shield hall', size: 'XL', mount: 'internal', at: [35.294, 0, 0], part: 'shield-xl' },
    { id: 'core', name: 'Reactor hall', size: 'XL', mount: 'internal', at: [-105.882, 0, 0], part: 'core-plasma-xl' },
    { id: 'ftl', name: 'FTL drive hall', size: 'XL', mount: 'internal', at: [-141.176, 0, 0], part: 'ftl-xl' },
    { id: 'mind', name: 'Computer core', size: 'S', mount: 'internal', at: [58.824, 0, 11.765], part: 'ai-core' },
    {
      id: 'chair',
      name: 'Baron’s chair',
      size: 'XS',
      mount: 'internal',
      at: [63.529, 0, 34.118],
      part: 'captains-chair',
    },
  ],
};
