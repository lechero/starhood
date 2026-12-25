import type { HullSpec } from '../new-species/spec';

// The passenger shuttle of Volantis. The builder is in passenger-shuttle.ts.
// One metre is 16.7 units. The hold takes one block of size S from below, and
// the catalog has no passenger cabin yet.
export const spec: HullSpec = {
  color: 0x7d9c93,
  plume: 0x58b7ff,
  lips: -200,
  drives: [[60.3, 25, 24]],
  outline: [
    [71, -6, -47],
    [108, 99, -76],
    [116, 100, -146],
    [110, 100, -78],
    [113, 103, -78],
    [201, 100, -78],
    [207, 109, -78],
    [202, 114, -76],
    [202, 133, -146],
    [193, 146, -76],
    [198, 110, 15],
  ],
  views: [
    { label: 'Front', pose: [150, 0, 0, 0.5, 1.25, 230] },
    { label: 'Gate', pose: [-180, 0, 5, 2.75, 1.2, 210] },
    { label: 'Belly', pose: [0, 0, -30, 0.9, 2.2, 330] },
  ],
  mounts: [
    { id: 'hold', name: 'Hold', size: 'S', mount: 'bay', at: [0, 0, -30.5], up: [0, 0, -1] },
    { id: 'core', name: 'Power cell', size: 'XS', mount: 'internal', at: [-110, 0, 10], part: 'cell-xs' },
    { id: 'free', name: 'Roof mount', size: 'XS', mount: 'external', at: [40, 0, 41] },
  ],
};
