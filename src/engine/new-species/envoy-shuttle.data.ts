import type { HullSpec } from './spec';

// The diplomatic shuttle, unarmed. The builder is in shuttles.ts. One metre is 18.2 units.
export const spec: HullSpec = {
  color: 0xdfe8ef,
  plume: 0x9fd0ff,
  lips: -200,
  drives: [
    [63.6, 36, 13],
    [64.5, -15.5, 12, 7.3],
  ],
  outline: [
    [8, -18, -32],
    [76, 45, -72],
    [101, 83, -84],
    [204, 95, -88],
    [202, 96, -136],
    [111, 97, -136],
    [191, 123, -136],
    [203, 134, -136],
    [205, 135, -69],
    [200, 131, -27],
    [190, 122, 58],
  ],
  views: [
    { label: 'Windows', pose: [0, 40, 10, 1.1, 1.2, 230] },
    { label: 'Cockpit', pose: [140, 0, 10, 0.5, 1.15, 220] },
    { label: 'Engines', pose: [-140, 0, 10, 2.6, 1.15, 230] },
  ],
  mounts: [{ id: 'shield', name: 'Shield room', size: 'S', mount: 'internal', at: [-110, 0, 10], part: 'shield-s' }],
};
