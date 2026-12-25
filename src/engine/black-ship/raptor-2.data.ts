import type { HullSpec } from '../new-species/spec';

// The Raptor Mark II. The builder is in raptor-2.ts. One metre is 20 units.
export const spec: HullSpec = {
  color: 0x6f86a4,
  plume: 0x58b7ff,
  lips: -177,
  drives: [[24.4, 6.4, 15]],
  outline: [
    [3, -2, -9],
    [18, 10, -22],
    [33, 30, -31],
    [61, 54, -38],
    [115, 62, -46],
    [170, 59, -47],
    [225, 68, -46],
    [296, 68, -48],
    [366, 72, -39],
    [414, 109, -33],
    [229, -2, -4],
  ],
  views: [
    { label: 'Hood', pose: [70, 0, 12, 0.7, 1, 190] },
    { label: 'Three engines', pose: [-165, 0, 4, 2.7, 1.1, 190] },
    { label: 'Hawk missiles', pose: [-90, 80, -10, 0.9, 1.9, 230] },
  ],
  mounts: [
    { id: 'gun', name: 'Nose gun', size: 'XS', mount: 'fixed', at: [58, 27.2, -9.4], part: 'coil-xs', mirror: true },
    { id: 'wing-inner', name: 'Inner wing pylon', size: 'XS', mount: 'external', at: [-76, 56, -5], up: [0, 0, -1], part: 'pylon', mirror: true }, // prettier-ignore
    { id: 'wing-middle', name: 'Middle wing pylon', size: 'XS', mount: 'external', at: [-110, 86, -5], up: [0, 0, -1], part: 'pylon', mirror: true }, // prettier-ignore
    { id: 'wing-outer', name: 'Outer wing pylon', size: 'XS', mount: 'external', at: [-134, 116, -5.4], up: [0, 0, -1], part: 'pylon', mirror: true }, // prettier-ignore
    { id: 'mine', name: 'Mine bed', size: 'XS', mount: 'external', at: [-68, 0, 26.4], part: 'mine-clip' },
    { id: 'flare', name: 'Flare box', size: 'XS', mount: 'external', at: [-122, 14, -15], up: [0, 0, -1], part: 'decoys-xs', mirror: true }, // prettier-ignore
    { id: 'shield', name: 'Shield room', size: 'XS', mount: 'internal', at: [10, 0, 0], part: 'shield-xs' },
    { id: 'core', name: 'Power cell', size: 'XS', mount: 'internal', at: [-60, 0, 4], part: 'cell-xs' },
    { id: 'mind', name: 'Helper', size: 'XS', mount: 'internal', at: [40, 0, 6], part: 'mind-xs' },
    { id: 'burner', name: 'Afterburner', size: 'XS', mount: 'internal', at: [-130, 0, 6], part: 'burner-xs' },
  ],
};
