import type { HullSpec } from '../new-species/spec';

// The Dragonfly. The builder is in dragonfly.ts. One metre is 28.6 units, so
// her empty gun mounts would show at once: they sit under the blades.
export const spec: HullSpec = {
  color: 0x9a6be0,
  plume: 0x58b7ff,
  lips: -200,
  drives: [
    [0, 0.6, 15],
    [24, 2.9, 5, -183],
  ],
  outline: [
    [75, -14, -19],
    [99, -2, -26],
    [115, 3, -41],
    [125, 18, -61],
    [132, 73, -74],
    [130, 77, -70],
    [124, 72, -71],
    [232, 102, -78],
    [355, 153, -76],
    [383, 166, -92],
    [44, 45, -43],
  ],
  views: [
    { label: 'Clear hood', pose: [45, 0, 18, 0.75, 0.95, 170] },
    { label: 'Fins in an X', pose: [-150, 0, 8, 2.6, 1.1, 230] },
    { label: 'Folded legs', pose: [-10, 0, -25, 1, 1.95, 220] },
  ],
  mounts: [
    { id: 'drive', name: 'Racing drive', size: 'XS', mount: 'internal', at: [-90, 0, 0], part: 'burner-xs' },
    { id: 'core', name: 'Power cell', size: 'XS', mount: 'internal', at: [-40, 0, 0], part: 'cell-xs' },
    { id: 'free', name: 'Hidden gun mount', size: 'XS', mount: 'fixed', at: [8.6, 40.6, -14.9], up: [0, 0, -1], mirror: true }, // prettier-ignore
  ],
};
