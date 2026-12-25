import type { HullSpec } from '../new-species/spec';

// The life pod. The builder is in life-pod.ts. One metre is 80 units. There
// is nothing to mount a part on: she has to work without a crew that knows her.
export const spec: HullSpec = {
  color: 0xf08b3a,
  plume: 0x58b7ff,
  lips: -200,
  drives: [[0, 0, 40]],
  outline: [
    [133, 133, -133],
    [222, 222, -222],
    [268, 268, -268],
    [280, 280, -292],
    [290, 280, -292],
    [314, 306, -292],
    [290, 280, -292],
    [280, 280, -292],
    [258, 258, -258],
    [171, 171, -171],
    [104, 104, -104],
  ],
  views: [
    { label: 'Door', pose: [0, 60, 0, 1.4, 1.35, 260] },
    { label: 'Engine', pose: [-160, 0, 0, 2.7, 1.25, 260] },
  ],
  mounts: [],
};
