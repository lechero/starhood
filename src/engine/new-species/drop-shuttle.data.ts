import type { HullSpec } from './spec';

// The Marine drop shuttle. The builder is in shuttles.ts. One metre is 16.7 units.
export const spec: HullSpec = {
  color: 0x9aa9b8,
  plume: 0x9fd0ff,
  lips: -176.7,
  drives: [
    [70, 36.7, 15],
    [70.8, -12.5, 14, 23.3],
  ],
  outline: [
    [48, 4, -34],
    [105, 66, -89],
    [226, 100, -89],
    [232, 105, -126],
    [215, 115, -145],
    [125, 104, -145],
    [224, 141, -145],
    [232, 145, -145],
    [231, 143, -93],
    [215, 132, -81],
    [81, -136, -141],
  ],
  views: [
    { label: 'Cockpit', pose: [140, 0, 0, 0.6, 1.2, 230] },
    { label: 'Hatch', pose: [-170, 0, -10, 2.75, 1.25, 200] },
    { label: 'Pods', pose: [-40, 70, 20, 1.3, 1.1, 260] },
  ],
  mounts: [
    {
      id: 'chin',
      name: 'Chin gun',
      size: 'S',
      mount: 'turret',
      at: [128.3, 0, -35.7],
      up: [0, 0, -1],
      part: 'autocannon-50',
    },
    { id: 'hatch-shield', name: 'Hatch shield', size: 'S', mount: 'internal', at: [-160, 0, 26], part: 'shield-s' },
  ],
};
