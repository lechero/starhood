import type { HullSpec } from '../new-species/spec';

// The Drazzan boarding pod. The builder is in drazzan-pod.ts. One metre is 25
// units. She carries nothing but raiders, so there is no place for a gun.
export const spec: HullSpec = {
  color: 0x8f7350,
  plume: 0x7dff9a,
  lips: -187,
  drives: [[0, 0, 30]],
  seamless: true,
  outline: [
    [4, 4, -4],
    [98, 98, -98],
    [137, 140, -140],
    [165, 165, -165],
    [199, 204, -204],
    [215, 215, -215],
    [217, 217, -217],
    [198, 203, -203],
    [173, 176, -176],
    [129, 133, -133],
    [78, 78, -78],
  ],
  views: [
    { label: 'Petals', pose: [120, 0, 0, 0.6, 1.1, 190] },
    { label: 'Engine', pose: [-170, 0, 0, 2.7, 1.2, 190] },
  ],
  mounts: [{ id: 'core', name: 'Heart', size: 'XS', mount: 'internal', at: [-70, 0, 0], part: 'cell-xs' }],
};
