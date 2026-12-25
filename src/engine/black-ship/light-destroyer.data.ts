import type { Vec3 } from '../../lib/astro/kepler';
import type { MountRow } from '../../lib/fitting/hardpoints';
import { fieldHangar } from '../bay-rows';
import type { HullSpec } from '../new-species/spec';

// The light destroyer. The builder is in light-destroyer.ts. One unit is 2.5 m.

// Guns that follow the curve of her skin have a place and a way out each: the
// tops of the feet that the builder lays, on the port side.
type Seat = [at: Vec3, up: Vec3];
const seats = {
  pdBack: [
    [
      [140.09, 5.44, 5.07],
      [0.076, 0.633, 0.77],
    ],
    [
      [100.08, 8.04, 6.89],
      [0.075, 0.594, 0.801],
    ],
    [
      [68.08, 10.14, 8.34],
      [0.075, 0.577, 0.814],
    ],
    [
      [-76.01, 20.49, 11],
      [-0.008, 0.518, 0.855],
    ],
  ],
  pdKeel: [
    [
      [108.08, 2.66, -9.7],
      [0.069, 0, -0.998],
    ],
    [
      [-39.92, 16.32, -13.45],
      [0.072, 0.671, -0.738],
    ],
  ],
  pdPod: [
    [
      [-119.92, 67.58, 0],
      [0.073, 0.997, 0],
    ],
    [
      [-140, 63.25, -10.85],
      [0, 0.707, -0.707],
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
  lips: -188.8,
  drives: [[52.4, 0, 40]],
  outline: [
    [1, 2, -2],
    [13, 13, -14],
    [24, 19, -20],
    [40, 24, -28],
    [49, 31, -34],
    [53, 44, -41],
    [56, 94, -53],
    [56, 55, -63],
    [169, 39, -65],
    [167, 36, -62],
    [1, -54, -56],
  ],
  views: [
    { label: 'The low house', pose: [-52, 0, 24, 0.7, 1.05, 170] },
    { label: 'Pod and arm', pose: [-120, 40, 0, 2.4, 1.1, 160] },
    { label: 'The lance', pose: [110, 0, 0, 0.5, 1.15, 210] },
  ],
  bays: fieldHangar(1000, { s: 652, y: 57, z: 1, w: 66, h: 21, deep: 46, rim: 2.4 }, { places: 2 }),
  guest: 'tbs-raptor',
  mounts: [
    { id: 'rail-light', name: 'Fore light rail gun', size: 'M', mount: 'turret', at: [51.2, 0, 14], part: 'rail-m' },
    {
      id: 'rail-light-side',
      name: 'Shoulder light rail gun',
      size: 'M',
      mount: 'turret',
      at: [-26.26, 16.58, 13.31],
      up: [0.07, 0.534, 0.843],
      part: 'rail-m',
      mirror: true,
    },
    { id: 'laser', name: 'Deck laser', size: 'L', mount: 'turret', at: [9.6, 0, 19.2], part: 'laser-l' },
    {
      id: 'laser-keel',
      name: 'Keel laser',
      size: 'L',
      mount: 'turret',
      at: [20, 0, -21.6],
      up: [0, 0, -1],
      part: 'laser-l',
    },
    {
      id: 'pod-stern',
      name: 'After Hawk launcher',
      size: 'M',
      mount: 'bay',
      at: [-140, 0, 17.6],
      up: [-0.5, 0, 0.866],
      part: 'hawk-pod',
    },
    {
      id: 'pod',
      name: 'Arm Hawk launcher',
      size: 'M',
      mount: 'bay',
      at: [-116.8, 28.8, 8],
      part: 'hawk-pod',
      mirror: true,
    },
    ...row(seats.pdBack, 'pd-back', 'Back point defense', {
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
      at: [-60.8, 0, 0.4],
      part: 'fighter-bay',
      builtIn: true,
    },
    {
      id: 'free',
      name: 'Free turret ring',
      size: 'M',
      mount: 'turret',
      at: [-100.82, 17.32, 13.67],
      up: [-0.009, 0.511, 0.859],
      mirror: true,
    },
    { id: 'shield', name: 'Shield hall', size: 'L', mount: 'internal', at: [-24, 0, 0], part: 'shield-l' },
    { id: 'core', name: 'Reactor hall', size: 'L', mount: 'internal', at: [-96, 0, 0], part: 'reactor-l' },
    { id: 'ftl', name: 'FTL drive hall', size: 'L', mount: 'internal', at: [-136, 0, 0], part: 'ftl-l' },
    { id: 'mind', name: 'Computer core', size: 'S', mount: 'internal', at: [-40, 0, 4], part: 'ai-core' },
    {
      id: 'chair',
      name: 'Captain’s chair',
      size: 'XS',
      mount: 'internal',
      at: [-44.8, 0, 33.6],
      part: 'captains-chair',
    },
  ],
};
