import type { HullSpec } from './spec';

// The warp disruptor buoy. One metre is 33.3 units. The drive is laid down
// with her, so nobody swaps it.
export const spec: HullSpec = {
  color: 0xe0785a,
  plume: 0x9fd0ff,
  lips: -200,
  drives: [],
  outline: [
    [24, 24, -24],
    [290, 172, -172],
    [392, 319, -319],
    [451, 387, -387],
    [486, 426, -426],
    [494, 500, -500],
    [486, 427, -427],
    [451, 387, -387],
    [392, 319, -319],
    [290, 172, -172],
    [24, 24, -24],
  ],
  views: [
    { label: 'Core', pose: [0, 0, 0, 0.6, 1.1, 170] },
    { label: 'Rings', pose: [0, 0, 0, 1, 0.8, 420] },
  ],
  mounts: [],
};
