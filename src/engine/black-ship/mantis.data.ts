import type { HullSpec } from '../new-species/spec';

// The Mantis tank. The builder is in mantis.ts. One metre is 40 units. She
// walks and has no drive. The guns in her arms are under lids. The mount is
// on her back.
export const spec: HullSpec = {
  color: 0x8b7cc8,
  plume: 0x7a5cff,
  lips: -200,
  drives: [],
  outline: [
    [144, 160, 126],
    [155, 135, -33],
    [150, 62, -18],
    [172, 86, -37],
    [105, 104, -50],
    [225, 114, -175],
    [118, 101, -52],
    [194, 97, -55],
    [119, 90, -48],
    [83, 77, -25],
    [9, 28, 21],
  ],
  views: [
    { label: 'Arms', pose: [130, 0, 0, 0.5, 1.2, 210] },
    { label: 'Back', pose: [-30, 0, 10, 2.4, 0.85, 290] },
  ],
  mounts: [{ id: 'gun', name: 'Back gun', size: 'XS', mount: 'turret', at: [10, 0, 45.6], part: 'coil-xs', arc: 150 }],
};
