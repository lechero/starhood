import type { HullSpec } from '../new-species/spec';

// The Raptor Mark I. The builder is in raptor.ts. One metre is 20 units.
export const spec: HullSpec = {
  color: 0x9fb2c6,
  plume: 0x58b7ff,
  lips: -190,
  drives: [[37.2, 5.6, 17]],
  outline: [
    [8, -6, -17],
    [29, 12, -32],
    [44, 26, -76],
    [76, 61, -45],
    [81, 78, -48],
    [112, 76, -49],
    [445, 91, -49],
    [438, 96, -82],
    [395, 96, -43],
    [165, 114, -34],
    [133, 51, 5],
  ],
  views: [
    { label: 'Hood', pose: [60, 0, 16, 0.7, 1.05, 190] },
    { label: 'Hawk missiles', pose: [-90, 90, -14, 0.9, 1.9, 230] },
    { label: 'Engines', pose: [-160, 0, 6, 2.6, 1.15, 200] },
  ],
  mounts: [
    { id: 'gun', name: 'Nose gun', size: 'XS', mount: 'fixed', at: [84, 20.4, -12], part: 'coil-xs', mirror: true },
    { id: 'wing-inner', name: 'Inner wing pylon', size: 'XS', mount: 'external', at: [-92, 74, -8], up: [0, 0, -1], part: 'pylon', mirror: true }, // prettier-ignore
    { id: 'wing-outer', name: 'Outer wing pylon', size: 'XS', mount: 'external', at: [-106, 110, -7.2], up: [0, 0, -1], part: 'pylon', mirror: true }, // prettier-ignore
    { id: 'mine', name: 'Mine bed', size: 'XS', mount: 'external', at: [-90, 0, 37.2], part: 'mine-clip' },
    { id: 'flare', name: 'Flare box', size: 'XS', mount: 'external', at: [-122, 0, -17.6], up: [0, 0, -1], part: 'decoys-xs' }, // prettier-ignore
    { id: 'shield', name: 'Shield room', size: 'XS', mount: 'internal', at: [10, 0, 0], part: 'shield-xs' },
    { id: 'core', name: 'Power cell', size: 'XS', mount: 'internal', at: [-60, 0, 4], part: 'cell-xs' },
    { id: 'mind', name: 'Helper', size: 'XS', mount: 'internal', at: [36, 0, 8], part: 'mind-xs' },
  ],
};
