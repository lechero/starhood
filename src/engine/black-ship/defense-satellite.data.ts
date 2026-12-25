import type { HullSpec } from '../new-species/spec';

// The defense satellite of Wood Shaft. The builder is in defense-satellite.ts.
// One metre is 10 units. It has no drive: gas jets hold it where it was put.
export const spec: HullSpec = {
  color: 0x7f9ac0,
  plume: 0x58b7ff,
  lips: -200,
  drives: [],
  outline: [
    [375, 93, 87],
    [375, 66, 43],
    [375, 27, -37],
    [114, -35, -77],
    [184, 310, -222],
    [178, 375, -375],
    [180, 310, -364],
    [115, 42, -57],
    [375, 72, -8],
    [375, 38, 13],
    [375, -7, -13],
  ],
  views: [
    { label: 'Turret', pose: [0, 0, 130, 0.7, 1, 190] },
    { label: 'Solar wing', pose: [140, 0, 16, 0.8, 0.8, 260] },
    { label: 'Eye', pose: [0, 0, -120, 0.5, 1.7, 150] },
  ],
  mounts: [
    { id: 'gun', name: 'Turret seat', size: 'S', mount: 'turret', at: [0, 0, 150], part: 'coil-s' },
    { id: 'cell', name: 'Cell locker', size: 'XS', mount: 'internal', at: [0, 0, 20], part: 'cell-xs' },
  ],
};
