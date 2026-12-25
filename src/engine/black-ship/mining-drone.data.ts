import type { HullSpec } from '../new-species/spec';

// The mining drone. The builder is in mining-drone.ts. One metre is 66.7
// units. Her laser is a tool and part of her. What sits on top can change.
export const spec: HullSpec = {
  color: 0x9a8f7c,
  plume: 0x7a5cff,
  lips: -200,
  drives: [
    [70, 41.3, 13],
    [70, -41.3, 13],
  ],
  outline: [
    [249, 185, -185],
    [279, 209, -209],
    [319, 241, -241],
    [259, 227, -250],
    [259, 227, -250],
    [259, 237, -250],
    [259, 237, -250],
    [259, 237, -250],
    [260, 229, -238],
    [219, 148, -148],
    [217, 144, -144],
  ],
  views: [
    { label: 'Drill and arms', pose: [140, 0, 0, 0.5, 1.15, 230] },
    { label: 'Tank', pose: [-20, 0, 0, 1.1, 1, 300] },
  ],
  mounts: [
    {
      id: 'top',
      name: 'Top plate',
      size: 'XS',
      mount: 'external',
      at: [-33.3, 0, 94.7],
      part: 'sensor-xs',
    },
  ],
};
