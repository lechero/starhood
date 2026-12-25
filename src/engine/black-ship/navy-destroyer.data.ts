import type { Vec3 } from '../../lib/astro/kepler';
import type { MountRow } from '../../lib/fitting/hardpoints';
import { fieldHangar } from '../bay-rows';
import type { HullSpec } from '../new-species/spec';

// The destroyer. The builder is in navy-destroyer.ts. One unit is 4.5 m.

// Guns that follow the curve of her skin have a place and a way out each: the
// tops of the feet that the builder lays, on the port side.
type Seat = [at: Vec3, up: Vec3];
const seats = {
  pdBack: [
    [
      [133.39, 5.34, 4.89],
      [0.076, 0.592, 0.802],
    ],
    [
      [102.28, 7.37, 6.36],
      [0.076, 0.572, 0.817],
    ],
    [
      [69.39, 7.23, 9.57],
      [0.077, 0.58, 0.811],
    ],
    [
      [-15.95, 18.55, 9.23],
      [0.063, 0.592, 0.803],
    ],
  ],
  pdKeel: [
    [
      [124.5, 1.9, -7.81],
      [0.07, 0, -0.998],
    ],
    [
      [84.5, 2.85, -10.67],
      [0.072, 0, -0.997],
    ],
    [
      [8.94, 5.84, -16.11],
      [0.072, 0, -0.997],
    ],
    [
      [-31.06, 14.9, -12.77],
      [0.067, 0.682, -0.728],
    ],
    [
      [-66.68, 16.48, -14.07],
      [-0.012, 0.696, -0.718],
    ],
    [
      [-102.23, 16.13, -13.83],
      [-0.012, 0.702, -0.712],
    ],
  ],
  pdPod: [
    [
      [-91.02, 66.71, 0],
      [0.117, 0.993, 0],
    ],
    [
      [-133.33, 62.31, 11.86],
      [0, 0.707, 0.707],
    ],
    [
      [-133.33, 62.31, -11.86],
      [0, 0.707, -0.707],
    ],
    [
      [-108.89, 66.12, 6.19],
      [0, 0.933, 0.359],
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
  color: 0x9aa6b2,
  plume: 0x58b7ff,
  lips: -189.3,
  drives: [[50.4, 0, 46]],
  outline: [
    [1, 1, -1],
    [13, 11, -12],
    [23, 17, -19],
    [39, 23, -27],
    [47, 30, -36],
    [47, 36, -42],
    [54, 56, -60],
    [161, 69, -69],
    [169, 74, -73],
    [169, 42, -72],
    [1, -62, -65],
  ],
  views: [
    { label: 'The tower', pose: [-52, 0, 28, 0.7, 1.05, 190] },
    { label: 'Pod and arm', pose: [-120, 40, 0, 2.4, 1.1, 170] },
    { label: 'The lance', pose: [120, 0, 0, 0.5, 1.15, 220] },
  ],
  bays: fieldHangar(1800, { s: 1214, y: 102, z: 1, w: 78, h: 28, deep: 76, rim: 4 }),
  guest: 'tbs-harrier',
  mounts: [
    { id: 'rail', name: 'Fore rail battery', size: 'L', mount: 'turret', at: [46.67, 0, 13.33], part: 'rail-l' },
    { id: 'rail-upper', name: 'Upper rail battery', size: 'L', mount: 'turret', at: [6.67, 0, 17.33], part: 'rail-l' },
    {
      id: 'laser',
      name: 'Pod laser',
      size: 'L',
      mount: 'turret',
      at: [-113.33, 50.44, 18.67],
      part: 'laser-l',
      mirror: true,
    },
    {
      id: 'laser-keel',
      name: 'Under pod laser',
      size: 'L',
      mount: 'turret',
      at: [-113.33, 50.44, -18.67],
      up: [0, 0, -1],
      part: 'laser-l',
      mirror: true,
    },
    {
      id: 'rail-light',
      name: 'Fore light rail gun',
      size: 'M',
      mount: 'turret',
      at: [84.55, 8.92, 7.64],
      up: [0.077, 0.576, 0.814],
      part: 'rail-m',
      mirror: true,
    },
    {
      id: 'rail-light-aft',
      name: 'After light rail gun',
      size: 'M',
      mount: 'turret',
      at: [-41.69, 17, 13.15],
      up: [0.064, 0.596, 0.8],
      part: 'rail-m',
      mirror: true,
    },
    {
      id: 'pod',
      name: 'Hawk launcher',
      size: 'M',
      mount: 'bay',
      at: [55.69, 11.15, 9.33],
      up: [0.077, 0.582, 0.81],
      count: 3,
      step: [-16.89, 1.15, 0.775],
      part: 'hawk-pod',
      mirror: true,
    },
    {
      id: 'plasma',
      name: 'Broadside plasma cannon',
      size: 'L',
      mount: 'fixed',
      at: [-12.222, 8.222, -2.111],
      facing: [0, 1, 0],
      part: 'plasma-l',
      mirror: true,
    },
    {
      id: 'plasma-aft',
      name: 'After broadside cannon',
      size: 'L',
      mount: 'fixed',
      at: [-31.111, 9.556, -2.111],
      facing: [0, 1, 0],
      part: 'plasma-l',
      mirror: true,
    },
    {
      id: 'torpedo',
      name: 'Torpedo tubes',
      size: 'L',
      mount: 'bay',
      at: [44.44, 0, -14.22],
      up: [0, 0, -1],
      part: 'tubes-l',
    },
    ...row(seats.pdBack, 'pd-back', 'Back point defense', {
      size: 'S',
      mount: 'turret',
      part: 'pd-kinetic',
      mirror: true,
      arc: 180,
    }),
    {
      id: 'pd-waist',
      name: 'Waist point defense',
      size: 'S',
      mount: 'turret',
      at: [-28.84, 19.38, 9.64],
      up: [0.064, 0.594, 0.802],
      count: 2,
      step: [-28.89, 1.85, 0.91],
      facing: [1, 0, -1],
      part: 'pd-kinetic',
      mirror: true,
      arc: 180,
    },
    ...row(seats.pdKeel, 'pd-keel', 'Keel point defense', {
      size: 'S',
      mount: 'turret',
      part: 'pd-kinetic',
      mirror: true,
      arc: 180,
    }),
    ...row(seats.pdPod, 'pd-pod', 'Pod point defense', {
      size: 'S',
      mount: 'turret',
      part: 'pd-kinetic',
      mirror: true,
      arc: 180,
    }),
    {
      id: 'hangar',
      name: 'Hangar deck',
      size: 'L',
      mount: 'bay',
      at: [-69.778, 0, 0.222],
      part: 'fighter-bay',
      builtIn: true,
    },
    {
      id: 'free',
      name: 'Free turret ring',
      size: 'M',
      mount: 'turret',
      at: [0.09, 14.67, 11.52],
      up: [0.071, 0.589, 0.805],
      mirror: true,
    },
    {
      id: 'free-aft',
      name: 'After free turret ring',
      size: 'M',
      mount: 'turret',
      at: [-142.22, 0, 16],
      facing: [-1, 0, 0],
    },
    { id: 'shield', name: 'Shield hall', size: 'L', mount: 'internal', at: [-22.222, 0, 0], part: 'shield-l' },
    { id: 'core', name: 'Reactor hall', size: 'L', mount: 'internal', at: [-97.778, 0, 0], part: 'core-plasma-l' },
    { id: 'ftl', name: 'FTL drive hall', size: 'L', mount: 'internal', at: [-133.333, 0, 0], part: 'ftl-l' },
    { id: 'mind', name: 'Computer core', size: 'S', mount: 'internal', at: [-48.889, 0, 6.667], part: 'ai-core' },
    {
      id: 'chair',
      name: 'Captain’s chair',
      size: 'XS',
      mount: 'internal',
      at: [-60, 0, 35.556],
      part: 'captains-chair',
    },
  ],
};
