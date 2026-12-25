import type { HullSpec } from '../new-species/spec';

// The Seagull Mark I. The builder is in seagull.ts. One metre is 26.7 units,
// so the missiles under her wings are a quarter of her length.
export const spec: HullSpec = {
  color: 0xdfe2dc,
  plume: 0x58b7ff,
  lips: -200,
  drives: [
    [0, 23.5, 14],
    [0, -12.3, 13],
  ],
  outline: [
    [11, 6, -16],
    [57, 51, -57],
    [131, 72, -68],
    [133, 79, -72],
    [214, 83, -72],
    [337, 81, -75],
    [413, 102, -68],
    [476, 102, -70],
    [436, 101, -70],
    [34, 93, -64],
    [40, 99, -67],
  ],
  views: [
    { label: 'Nose', pose: [150, 0, 0, 0.6, 1.15, 200] },
    { label: 'Two engines', pose: [-160, 0, 6, 2.6, 1.15, 190] },
    { label: 'Gun', pose: [90, 43, -4, 0.9, 1.2, 160] },
  ],
  mounts: [
    { id: 'gun', name: 'Wing root gun', size: 'XS', mount: 'fixed', at: [92, 43.2, -11.2], part: 'coil-xs', mirror: true }, // prettier-ignore
    { id: 'wing', name: 'Wing pylon', size: 'XS', mount: 'external', at: [-48, 98, 5.2], up: [0, 0, -1], part: 'pylon', mirror: true }, // prettier-ignore
    { id: 'flare', name: 'Flare box', size: 'XS', mount: 'external', at: [64, 0, -28.7], up: [0, 0, -1], part: 'decoys-xs' }, // prettier-ignore
    { id: 'mind', name: 'Drone mind', size: 'XS', mount: 'internal', at: [100, 0, 0], part: 'mind-xs' },
    { id: 'shield', name: 'Light shield', size: 'XS', mount: 'internal', at: [30, 0, 0], part: 'shield-xs' },
    { id: 'core', name: 'Power cell', size: 'XS', mount: 'internal', at: [-30, 0, 0], part: 'cell-xs' },
  ],
};
