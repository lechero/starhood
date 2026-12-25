import type { HullSpec } from '../new-species/spec';

// The compost hauler. The builder is in compost-hauler.ts. One metre is 22.2
// units, so her one small cannon looks large on her.
export const spec: HullSpec = {
  color: 0xd8a52a,
  plume: 0x58b7ff,
  lips: -200,
  drives: [[65.1, 0, 38]],
  outline: [
    [271, 191, -191],
    [222, 145, -145],
    [212, 177, -189],
    [211, 175, -150],
    [277, 170, -115],
    [272, 147, -193],
    [273, 161, -110],
    [270, 161, -193],
    [259, 97, -97],
    [240, 77, -77],
    [264, 100, -100],
  ],
  views: [
    { label: 'Cabin', pose: [140, 0, 15, 0.45, 1.25, 210] },
    { label: 'Jump core', pose: [-40, 0, 30, 2.3, 0.85, 260] },
    { label: 'Engines', pose: [-170, 0, 0, 2.7, 1.3, 260] },
  ],
  mounts: [
    {
      id: 'cannon',
      name: 'Small cannon',
      size: 'XS',
      mount: 'turret',
      at: [35.6, 0, 68],
      part: 'coil-xs',
      arc: 150,
    },
    {
      id: 'clamp',
      name: 'Nose clamp',
      size: 'S',
      mount: 'external',
      at: [124.4, 0, -46.7],
      facing: [0, 1, 0],
      up: [1, 0, 0],
      part: 'clamp-s',
    },
    { id: 'core', name: 'Jump core and power cell', size: 'XS', mount: 'internal', at: [-54, 0, 38], part: 'cell-xs' },
    {
      id: 'free',
      name: 'Engine top',
      size: 'XS',
      mount: 'external',
      at: [-24.4, 65.1, 45.3],
      mirror: true,
    },
  ],
};
