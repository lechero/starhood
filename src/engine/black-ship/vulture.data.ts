import type { HullSpec } from '../new-species/spec';

// The Vulture Mark I. The builder is in vulture.ts. One metre is 18.2 units.
export const spec: HullSpec = {
  color: 0x7391b4,
  plume: 0x58b7ff,
  lips: -176,
  drives: [[29.5, 9.8, 20]],
  outline: [
    [4, -6, -16],
    [19, 8, -32],
    [30, 25, -43],
    [62, 58, -57],
    [64, 76, -67],
    [141, 110, -78],
    [218, 115, -84],
    [294, 114, -83],
    [364, 93, -69],
    [425, 67, -27],
    [385, -17, -20],
  ],
  views: [
    { label: 'Second magazine', pose: [-40, 0, 40, 0.8, 0.8, 200] },
    { label: 'Two engines', pose: [-170, 0, 8, 2.7, 1.15, 200] },
    { label: 'Guns', pose: [60, 30, -8, 0.8, 1.35, 180] },
  ],
  mounts: [
    { id: 'gun-inner', name: 'Cheek gun', size: 'XS', mount: 'fixed', at: [80, 17.8, -16.7], part: 'coil-xs', mirror: true }, // prettier-ignore
    { id: 'gun-outer', name: 'Shoulder gun', size: 'XS', mount: 'fixed', at: [12.7, 45.5, -10.2], part: 'coil-xs', mirror: true }, // prettier-ignore
    { id: 'wing-inner', name: 'Inner wing pylon', size: 'XS', mount: 'external', at: [-90, 76, -6.5], up: [0, 0, -1], part: 'pylon', mirror: true }, // prettier-ignore
    { id: 'wing-outer', name: 'Outer wing pylon', size: 'XS', mount: 'external', at: [-126, 113, -7], up: [0, 0, -1], part: 'pylon', mirror: true }, // prettier-ignore
    { id: 'flare', name: 'Flare box', size: 'XS', mount: 'external', at: [-66, 11, -33.6], up: [0, 0, -1], part: 'decoys-xs', mirror: true }, // prettier-ignore
    { id: 'shield', name: 'Shield room', size: 'XS', mount: 'internal', at: [-20, 0, 0], part: 'shield-xs' },
    { id: 'core', name: 'Power cell', size: 'XS', mount: 'internal', at: [-100, 0, 4], part: 'cell-xs' },
    { id: 'mind', name: 'Helper', size: 'XS', mount: 'internal', at: [60, 0, 6], part: 'mind-xs' },
    { id: 'free', name: 'Belly mount', size: 'XS', mount: 'external', at: [-16, 9.5, -33], up: [0, 0, -1], mirror: true }, // prettier-ignore
  ],
};
