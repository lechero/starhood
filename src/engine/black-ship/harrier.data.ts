import type { HullSpec } from '../new-species/spec';

// The Harrier Mark II. The builder is in harrier.ts. One metre is 8.3 units.
// Her hold is empty: the catalog has no small berth for eight Marines.
export const spec: HullSpec = {
  color: 0x9aa7b5,
  plume: 0x58b7ff,
  lips: -200,
  drives: [
    [25.8, 27.1, 19],
    [25.8, -18.8, 19],
  ],
  outline: [
    [19, 10, -26],
    [86, 59, -69],
    [140, 76, -75],
    [138, 92, -73],
    [416, 107, -70],
    [416, 105, -70],
    [416, 106, -70],
    [410, 123, -86],
    [131, 176, -92],
    [106, 109, -88],
    [107, 110, -89],
  ],
  views: [
    { label: 'Nose and guns', pose: [150, 0, -6, 0.6, 1.25, 230] },
    { label: 'Four engines', pose: [-175, 0, 4, 2.6, 1.15, 240] },
    { label: 'Marine hold', pose: [0, 0, -25, 0.9, 2, 240] },
  ],
  mounts: [
    { id: 'nose', name: 'Chin turret', size: 'S', mount: 'turret', at: [139.2, 0, -30], up: [0, 0, -1], part: 'coil-s', arc: 150 }, // prettier-ignore
    { id: 'gun', name: 'Cheek gun', size: 'S', mount: 'fixed', at: [105, 44.6, -9.6], part: 'coil-s', mirror: true },
    { id: 'wing-inner', name: 'Inner wing rack', size: 'S', mount: 'external', at: [-8, 76.6, -5.2], up: [0, 0, -1], part: 'rack-s', mirror: true }, // prettier-ignore
    { id: 'wing-outer', name: 'Outer wing rack', size: 'S', mount: 'external', at: [-14, 134.6, -4.6], up: [0, 0, -1], part: 'rack-s', mirror: true }, // prettier-ignore
    { id: 'flare-top', name: 'Upper flare box', size: 'XS', mount: 'external', at: [-52, 24, 35.6], part: 'decoys-xs', mirror: true }, // prettier-ignore
    { id: 'flare-belly', name: 'Belly flare box', size: 'XS', mount: 'external', at: [-92, 10, -26.8], up: [0, 0, -1], part: 'decoys-xs', mirror: true }, // prettier-ignore
    { id: 'troops', name: 'Marine hold', size: 'S', mount: 'bay', at: [5, 0, -28.2], up: [0, 0, -1] },
    { id: 'shield', name: 'Shield room', size: 'S', mount: 'internal', at: [60, 0, 4], part: 'shield-s' },
    { id: 'core', name: 'Reactor', size: 'S', mount: 'internal', at: [-70, 0, 4], part: 'reactor-s' },
    { id: 'mind', name: 'Helper', size: 'XS', mount: 'internal', at: [110, 0, 4], part: 'mind-xs' },
    { id: 'free', name: 'Wing top mount', size: 'S', mount: 'external', at: [4, 108, 8.6], mirror: true },
  ],
};
