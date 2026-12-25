import type { HullSpec } from '../new-species/spec';

// The tug of Wood Shaft. The builder is in tug.ts. One metre is 8.889 units.
// Her four arms are part of the hull. The magnet clamp in the middle of them
// is the part that holds, and it looks ahead.
export const spec: HullSpec = {
  color: 0xe08a4a,
  plume: 0x58b7ff,
  lips: -200,
  drives: [
    [0, 0, 60],
    [81.8, -3.6, 26, -177.8],
  ],
  outline: [
    [272, 218, -218],
    [231, 177, -177],
    [258, 205, -205],
    [151, 151, -148],
    [182, 222, -211],
    [275, 163, -211],
    [272, 178, -211],
    [275, 160, -201],
    [264, 143, -143],
    [259, 116, -116],
    [151, 151, -151],
  ],
  views: [
    { label: 'Four arms', pose: [140, 0, 0, 0.6, 1.2, 230] },
    { label: 'Cab', pose: [50, 0, 70, 0.8, 0.95, 130] },
    { label: 'Three engines', pose: [-160, 0, 0, 2.6, 1.2, 230] },
  ],
  mounts: [
    { id: 'grip', name: 'Grip between the arms', size: 'S', mount: 'external', at: [148.4, 0, 0], facing: [0, 0, 1], up: [1, 0, 0], part: 'clamp-s' }, // prettier-ignore
    { id: 'free', name: 'Deck behind the cab', size: 'S', mount: 'external', at: [-40, 0, 71.1] },
    { id: 'core', name: 'Reactor', size: 'S', mount: 'internal', at: [-60, 0, 0], part: 'reactor-s' },
  ],
};
