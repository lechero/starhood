import type { HullSpec } from './spec';

// The bus that runs on the roads inside a carrier. She has wheels and no
// drive, and nothing to mount a part on. One metre is 44.4 units.
export const spec: HullSpec = {
  color: 0xffd7a1,
  plume: 0x9fd0ff,
  lips: -200,
  drives: [],
  outline: [
    [146, -72, -147],
    [163, 150, -142],
    [164, 155, -165],
    [168, 156, -142],
    [164, 156, -142],
    [164, 156, -142],
    [164, 166, -142],
    [164, 164, -142],
    [164, 156, -165],
    [163, 154, -142],
    [146, -107, -147],
  ],
  views: [
    { label: 'Benches', pose: [-60, 20, -10, 1.1, 1.25, 260] },
    { label: 'Front', pose: [170, 0, 0, 0.45, 1.25, 230] },
  ],
  mounts: [],
};
