import type { HullSpec } from '../new-species/spec';

// The sensor probe. The builder is in probe.ts. One metre is 100 units, and
// her eye fills half of her.
export const spec: HullSpec = {
  color: 0x8f9bb0,
  plume: 0x7a5cff,
  lips: -200,
  drives: [[0, 0, 11]],
  outline: [
    [1, 1, -1],
    [16, 16, -16],
    [26, 26, -26],
    [36, 36, -36],
    [55, 55, -55],
    [107, 107, -107],
    [83, 83, -83],
    [143, 143, -143],
    [188, 188, -187],
    [34, 34, -34],
    [30, 30, -30],
  ],
  views: [
    { label: 'Feelers', pose: [40, 0, 0, 0.7, 1.15, 210] },
    { label: 'Fins', pose: [-110, 0, 0, 2.5, 1.1, 230] },
  ],
  mounts: [{ id: 'eye', name: 'Eye', size: 'XS', mount: 'internal', at: [70, 0, 0], part: 'sensor-xs' }],
};
