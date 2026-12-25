import type { HullSpec } from '../new-species/spec';

// The Needle. The builder is in needle.ts. One metre is 18.2 units.
export const spec: HullSpec = {
  color: 0x6f9be6,
  plume: 0x8b6cff,
  lips: -118.2,
  drives: [[29.5, -0.7, 13]],
  outline: [
    [0, -9, -10],
    [10, -3, -14],
    [13, 2, -16],
    [26, 19, -22],
    [69, 52, -35],
    [97, 36, -33],
    [175, 32, -43],
    [247, 59, -25],
    [308, 117, -16],
    [114, 6, -3],
    [21, 2, 2],
  ],
  views: [
    { label: 'Split beak', pose: [110, 0, 0, 0.6, 1.05, 220] },
    { label: 'Cockpit and shoulders', pose: [20, 0, 10, 0.8, 0.95, 200] },
    { label: 'Tail', pose: [-150, 0, 10, 2.5, 1.05, 220] },
  ],
  mounts: [
    { id: 'gun', name: 'Wing root gun', size: 'XS', mount: 'fixed', at: [40, 18.5, -11.5], part: 'pulse-xs', mirror: true }, // prettier-ignore
    { id: 'wing-inner', name: 'Inner wing pylon', size: 'XS', mount: 'external', at: [-39.98, 52.71, -4.04], up: [0.019, -0.021, -1], part: 'pylon', mirror: true }, // prettier-ignore
    { id: 'wing-outer', name: 'Outer wing pylon', size: 'XS', mount: 'external', at: [-67.22, 76.36, -5.84], up: [0.033, 0, -0.999], part: 'pylon', mirror: true }, // prettier-ignore
    {
      id: 'flare',
      name: 'Flare box',
      size: 'XS',
      mount: 'external',
      at: [-87.27, 0, -9.61],
      up: [-0.088, 0.04, -0.995],
      part: 'decoys-xs',
    },
    { id: 'shield', name: 'Shield', size: 'XS', mount: 'internal', at: [-10, 0, 0], part: 'shield-xs' },
    { id: 'core', name: 'Power cell', size: 'XS', mount: 'internal', at: [-60, 0, 0], part: 'cell-xs' },
    { id: 'mind', name: 'Helper', size: 'XS', mount: 'internal', at: [40, 0, 2], part: 'mind-xs' },
  ],
};
