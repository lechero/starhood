import { fieldHangar } from '../bay-rows';
import type { HullSpec } from '../new-species/spec';

// The Navy frigate. The builder is in navy-frigate.ts. One metre is 1.333 units.
export const spec: HullSpec = {
  color: 0x9fb2c6,
  plume: 0x58b7ff,
  lips: -200,
  drives: [[17.3, 1.3, 20]],
  outline: [
    [6, -13, -31],
    [72, 46, -73],
    [119, 103, -87],
    [140, 126, -98],
    [157, 134, -103],
    [179, 144, -112],
    [228, 163, -106],
    [265, 135, -101],
    [267, 111, -88],
    [102, 78, -62],
    [82, 42, -35],
  ],
  views: [
    { label: 'Bridge', pose: [66, 0, 54, 0.7, 1.05, 170] },
    { label: 'Shuttle door', pose: [-37, 65, 2, 1.35, 1.35, 120] },
    { label: 'Engines', pose: [-160, 0, 0, 2.6, 1.15, 190] },
  ],
  bays: fieldHangar(300, { s: 178, y: 48.6, z: 1, w: 27, h: 13, deep: 24, rim: 1.5 }, { sill: 1.8 }),
  guest: 'tbs-raptor',
  mounts: [
    { id: 'rail', name: 'Deck rail gun', size: 'M', mount: 'turret', at: [114.67, 0, 41.33], part: 'rail-m' },
    { id: 'laser', name: 'Wing laser', size: 'M', mount: 'turret', at: [-56, 84, -15.2], facing: [1, 1, 0], arc: 90, part: 'laser-m', mirror: true }, // prettier-ignore
    { id: 'pod', name: 'Hawk launcher', size: 'M', mount: 'bay', at: [-29.33, 20.67, 65.33], part: 'hawk-pod', mirror: true }, // prettier-ignore
    { id: 'shuttle', name: 'Shuttle bay', size: 'M', mount: 'bay', at: [-37.3, 0, 1.3], part: 'shuttle-bay', builtIn: true }, // prettier-ignore
    { id: 'role', name: 'Role bed', size: 'M', mount: 'external', at: [0, 0, -44.53], up: [0, 0, -1], part: 'thrusters-m' }, // prettier-ignore
    { id: 'free', name: 'Wing hardpoint', size: 'S', mount: 'external', at: [-74.67, 74.67, -29.87], up: [0, 0, -1], mirror: true }, // prettier-ignore
    {
      id: 'pd-shoulder',
      name: 'Shoulder point defense',
      size: 'S',
      mount: 'turret',
      at: [131.85, 33.42, 18.12],
      up: [0.369, 0.682, 0.631],
      part: 'pd-kinetic',
      mirror: true,
      arc: 180,
    },
    {
      id: 'pd-quarter',
      name: 'Quarter point defense',
      size: 'S',
      mount: 'turret',
      at: [-83.07, 41.99, 43.83],
      up: [-0.126, 0.594, 0.795],
      part: 'pd-kinetic',
      mirror: true,
      arc: 180,
    },
    {
      id: 'pd-fore-keel',
      name: 'Forward keel point defense',
      size: 'S',
      mount: 'turret',
      at: [72.37, 42.42, -31.71],
      up: [0.114, 0.521, -0.846],
      part: 'pd-kinetic',
      mirror: true,
      arc: 180,
    },
    {
      id: 'pd-aft-keel',
      name: 'After keel point defense',
      size: 'S',
      mount: 'turret',
      at: [-96.44, 40.22, -33.5],
      up: [-0.139, 0.438, -0.888],
      part: 'pd-kinetic',
      mirror: true,
      arc: 180,
    },
    { id: 'shield', name: 'Shield room', size: 'M', mount: 'internal', at: [40, 0, 6], part: 'shield-m' },
    { id: 'core', name: 'Reactor room', size: 'M', mount: 'internal', at: [-70, 0, 4], part: 'reactor-m' },
    { id: 'ftl', name: 'FTL drive chamber', size: 'M', mount: 'internal', at: [-120, 0, 2], part: 'ftl-m' },
  ],
};
