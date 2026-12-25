import type { HullSpec } from '../new-species/spec';

// The Mantis tank. The builder is in mantis.ts. One metre is 33.3 units. She
// has no drive that pushes her, only treads and the engines that lift her. The
// cannon and the coil guns point where their turrets do, so their mounts are
// fixed, and the turrets belong to the hull.
export const spec: HullSpec = {
  color: 0x6d4fb0,
  plume: 0x7a5cff,
  lips: -200,
  drives: [],
  outline: [
    [136, -92, -95],
    [247, -8, -139],
    [247, 4, -167],
    [250, 52, -167],
    [250, 79, -154],
    [246, 85, -137],
    [250, 79, -139],
    [250, 79, -161],
    [247, 100, -161],
    [247, -6, -139],
    [137, -51, -92],
  ],
  views: [
    { label: 'Three-sided cannon', pose: [60, 0, 10, 0.45, 1.15, 260] },
    { label: 'Shield of House Astor', pose: [0, 98, -30, 1.57, 1.4, 210] },
    { label: 'Roof guns', pose: [-50, 0, 34, 0.8, 0.8, 220] },
  ],
  mounts: [
    { id: 'cannon', name: 'Main cannon', size: 'S', mount: 'fixed', at: [26.7, 0, 1.6], part: 'cannon-tri-s' },
    { id: 'coil-inner', name: 'Inner coil gun', size: 'XS', mount: 'fixed', at: [66, 67.7, 1.5], part: 'coil-xs', mirror: true, group: 'Coil gun turrets' }, // prettier-ignore
    { id: 'coil-outer', name: 'Outer coil gun', size: 'XS', mount: 'fixed', at: [66, 86.3, 1.5], part: 'coil-xs', mirror: true, group: 'Coil gun turrets' }, // prettier-ignore
    { id: 'pulse', name: 'Pulse laser', size: 'XS', mount: 'turret', at: [-33, 66, 16.7], facing: [0.8, 0.6, 0], arc: 60, part: 'pulse-xs', mirror: true }, // prettier-ignore
    { id: 'roof', name: 'Roof turret', size: 'XS', mount: 'turret', at: [-11.7, 0, 34], part: 'pd-xs', arc: 180 },
    { id: 'pod', name: 'Missile pod', size: 'XS', mount: 'external', at: [-109, 0, 34], up: [-0.17, 0, 0.985], facing: [0.985, 0, 0.17], part: 'dart-pod-xs' }, // prettier-ignore
    { id: 'shield', name: 'Shield generator', size: 'XS', mount: 'internal', at: [-120, 0, -34], part: 'shield-xs' },
    { id: 'core', name: 'Power cell', size: 'XS', mount: 'internal', at: [-150, 0, -34], part: 'cell-xs', count: 2, step: [0, 24, 0] }, // prettier-ignore
    { id: 'flare', name: 'Smoke and flares', size: 'XS', mount: 'external', at: [-155, 56, -3.4], part: 'decoys-xs', mirror: true }, // prettier-ignore
  ],
};
