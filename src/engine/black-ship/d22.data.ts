import type { HullSpec } from '../new-species/spec';

// The troop shuttle D22. The builder is in d22.ts. One metre is 14.3 units.
// Her hold takes one block of size S, and the catalog has none for troops yet.
export const spec: HullSpec = {
  color: 0xc9ccc8,
  plume: 0x58b7ff,
  lips: -105.7,
  drives: [
    [67.7, 18.6, 21],
    [67.7, -15.7, 21],
  ],
  outline: [
    [45, -10, -53],
    [88, 46, -141],
    [97, 95, -82],
    [108, 98, -89],
    [107, 104, -89],
    [209, 104, -89],
    [209, 104, -89],
    [200, 80, -73],
    [95, 142, -82],
    [74, -46, -94],
    [71, -136, -139],
  ],
  views: [
    { label: 'Cab', pose: [130, 0, 0, 0.6, 1.2, 230] },
    { label: 'Ramp', pose: [-170, 0, -15, 2.75, 1.3, 210] },
    { label: 'Engines', pose: [-40, 60, 0, 1.4, 1.15, 230] },
  ],
  mounts: [
    { id: 'hold', name: 'Hold', size: 'S', mount: 'bay', at: [3.6, 0, -35.7], up: [0, 0, -1] },
    {
      id: 'flare',
      name: 'Flare box',
      size: 'XS',
      mount: 'external',
      at: [-121.4, 38.1, 3.6],
      up: [0, 1, 0],
      part: 'decoys-xs',
      mirror: true,
    },
    { id: 'shield', name: 'Shield', size: 'XS', mount: 'internal', at: [110, 0, -12], part: 'shield-xs' },
    { id: 'core', name: 'Power cell', size: 'XS', mount: 'internal', at: [-100, 0, 29], part: 'cell-xs' },
    { id: 'dampers', name: 'Inertial dampers', size: 'XS', mount: 'internal', at: [60, 0, -24], part: 'dampers-xs' },
    { id: 'free', name: 'Roof mount', size: 'XS', mount: 'turret', at: [110, 0, 38] },
  ],
};
