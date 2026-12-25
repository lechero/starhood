import type { HullSpec } from '../new-species/spec';

// The Tilgor Alliance fighter. The builder is in tilgor-fighter.ts. One metre
// is 20 units.
export const spec: HullSpec = {
  color: 0xdfe6ee,
  plume: 0x4fb0ff,
  lips: -183,
  drives: [
    [0, 1, 26],
    [146.4, -30, 16, -165],
  ],
  outline: [
    [4, -7, -13],
    [37, 18, -29],
    [54, 47, -34],
    [67, 68, -37],
    [101, 75, -38],
    [391, 72, -103],
    [407, 55, -117],
    [409, 48, -118],
    [406, 41, -114],
    [395, 34, -103],
    [94, 22, -17],
  ],
  views: [
    { label: 'Long window', pose: [60, 0, 14, 0.7, 1.05, 170] },
    { label: 'Arm and pod', pose: [-60, 110, -10, 0.8, 1.2, 230] },
    { label: 'Three engines', pose: [-170, 0, -8, 2.7, 1.2, 230] },
  ],
  mounts: [
    { id: 'gun', name: 'Pod gun', size: 'XS', mount: 'fixed', at: [-50, 146.4, -47.4], up: [0, 0, -1], part: 'pulse-xs', mirror: true }, // prettier-ignore
    { id: 'belly', name: 'Belly pylon', size: 'XS', mount: 'external', at: [-10, 16, -14], up: [0, 0, -1], part: 'pylon', mirror: true }, // prettier-ignore
    { id: 'flare', name: 'Flare box', size: 'XS', mount: 'external', at: [-110, 0, 18.8], part: 'decoys-xs' },
    { id: 'shield', name: 'Shield room', size: 'XS', mount: 'internal', at: [-40, 0, 0], part: 'shield-xs' },
    { id: 'core', name: 'Power cell', size: 'XS', mount: 'internal', at: [-90, 0, 2], part: 'cell-xs' },
    { id: 'mind', name: 'Helper', size: 'XS', mount: 'internal', at: [30, 0, 0], part: 'mind-xs' },
  ],
};
