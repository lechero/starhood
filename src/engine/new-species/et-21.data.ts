import type { HullSpec } from './spec';

// The ET-21 fighter. The builder is in et-21.ts. One metre is 25 units, so
// her guns and missiles are large beside her, as they should be.
export const spec: HullSpec = {
  color: 0xa9bccf,
  plume: 0x9fd0ff,
  lips: -200,
  drives: [[27.5, -1.25, 16]],
  outline: [
    [3, -4, -9],
    [29, 19, -30],
    [44, 55, -38],
    [72, 75, -40],
    [105, 64, -53],
    [154, 57, -61],
    [207, 58, -57],
    [306, 58, -51],
    [345, 123, -77],
    [159, 170, -45],
    [106, 35, -41],
  ],
  views: [
    { label: 'Cockpit', pose: [90, 0, 14, 0.7, 1.05, 170] },
    { label: 'Missiles', pose: [-30, 80, -20, 0.9, 1.85, 210] },
    { label: 'Engines', pose: [-160, 0, 0, 2.6, 1.15, 190] },
  ],
  mounts: [
    {
      id: 'root-gun',
      name: 'Wing root gun',
      size: 'S',
      mount: 'fixed',
      at: [3.75, 50, 0],
      part: 'autocannon-50',
      mirror: true,
    },
    {
      id: 'inner-pylon',
      name: 'Inner pylon',
      size: 'XS',
      mount: 'external',
      at: [-72, 78, -6],
      up: [0, 0, -1],
      part: 'pylon',
      mirror: true,
    },
    {
      id: 'outer-pylon',
      name: 'Outer pylon',
      size: 'XS',
      mount: 'external',
      at: [-92, 110, -6],
      up: [0, 0, -1],
      part: 'pylon',
      mirror: true,
    },
    { id: 'nose-sensor', name: 'Nose sensor', size: 'XS', mount: 'internal', at: [170, 0, -3], part: 'sensor-xs' },
    { id: 'tail-decoys', name: 'Tail decoys', size: 'XS', mount: 'internal', at: [-150, 0, 4], part: 'decoys-xs' },
  ],
};
