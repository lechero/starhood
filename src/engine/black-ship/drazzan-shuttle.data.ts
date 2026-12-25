import type { HullSpec } from '../new-species/spec';

// The Drazzan shuttle. The builder is in drazzan-shuttle.ts, and the guns
// stand in the nests it grows round these places. One metre is 13.3 units.
export const spec: HullSpec = {
  color: 0x9a7b54,
  plume: 0x7dff9a,
  lips: -186,
  drives: [[14.2, 2, 28]],
  seamless: true,
  outline: [
    [7, -8, -15],
    [102, 57, -53],
    [158, 105, -81],
    [173, 120, -97],
    [193, 149, -102],
    [223, 165, -120],
    [230, 167, -120],
    [226, 157, -120],
    [209, 139, -98],
    [169, 106, -79],
    [86, 62, -52],
  ],
  views: [
    { label: 'Ramp', pose: [150, 0, 0, 0.6, 1.1, 190] },
    { label: 'Wing cases', pose: [-30, 0, 40, 1.1, 0.8, 300] },
    { label: 'Engines', pose: [-180, 0, 0, 2.7, 1.2, 190] },
  ],
  mounts: [
    // One above and one below. A pair in front would look like eyes.
    // The wing cases rise behind the crown laser, so it does not look aft.
    {
      id: 'crown-laser',
      name: 'Crown laser',
      size: 'XS',
      mount: 'turret',
      at: [73.13, 0, 43.61],
      up: [0, 0, 1],
      arc: 90,
      part: 'pulse-xs',
    },
    {
      id: 'keel-laser',
      name: 'Keel laser',
      size: 'XS',
      mount: 'turret',
      at: [88.78, 0, -35.98],
      up: [0.06, 0, -1],
      arc: 115,
      part: 'pulse-xs',
    },
    // The card asks for a bay and names nothing for it, so it is free.
    { id: 'belly', name: 'Belly bay', size: 'S', mount: 'bay', at: [-36.43, 0, -44.95], up: [0, 0, -1] },
    { id: 'shield', name: 'Shield', size: 'XS', mount: 'internal', at: [60, 0, 5], part: 'shield-xs' },
    { id: 'core', name: 'Heart', size: 'XS', mount: 'internal', at: [-120, 0, 5], part: 'cell-xs' },
  ],
};
