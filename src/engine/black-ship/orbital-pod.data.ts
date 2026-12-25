import type { HullSpec } from '../new-species/spec';

// The orbital drop pod. The builder is in orbital-pod.ts. One metre is 57
// units. She falls shield first, so her bow is the wide end.
export const spec: HullSpec = {
  color: 0x9c8f86,
  plume: 0x7a5cff,
  lips: -200,
  drives: [[0, 0, 24]],
  outline: [
    [44, 44, -44],
    [275, 276, -275],
    [250, 242, -258],
    [254, 232, -267],
    [238, 217, -250],
    [221, 202, -232],
    [193, 187, -201],
    [177, 170, -185],
    [173, 156, -178],
    [78, 78, -78],
    [66, 66, -66],
  ],
  views: [
    { label: 'Heat shield', pose: [130, 0, 0, 0.5, 1.2, 290] },
    { label: 'Folded legs', pose: [-60, 0, 0, 2.2, 1.05, 330] },
  ],
  mounts: [{ id: 'eye', name: 'Landing eye', size: 'XS', mount: 'internal', at: [100, 0, 0], part: 'sensor-xs' }],
};
