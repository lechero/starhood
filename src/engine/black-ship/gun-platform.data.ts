import type { HullSpec } from '../new-species/spec';

// The gun platform of Wood Shaft. The builder is in gun-platform.ts. One metre
// is 3.333 units. It has no drive, and its one large mount takes any large turret.
export const spec: HullSpec = {
  color: 0xc0785a,
  plume: 0x58b7ff,
  lips: -200,
  drives: [],
  outline: [
    [191, 191, 114],
    [296, 209, 79],
    [375, 241, -163],
    [375, 241, -163],
    [375, 250, -193],
    [375, 250, -250],
    [375, 250, -193],
    [375, 241, -163],
    [375, 241, -163],
    [296, 209, 79],
    [191, 191, 114],
  ],
  views: [
    { label: 'Large turret', pose: [0, 0, 100, 0.8, 1, 330] },
    { label: 'Hut on the edge', pose: [0, -130, 85, -1.2, 1.1, 130] },
    { label: 'Power plant', pose: [0, 0, -30, 0.7, 1.75, 330] },
  ],
  mounts: [
    { id: 'gun', name: 'Large turret', size: 'L', mount: 'turret', at: [0, 0, 100], arc: 180, part: 'rail-l' },
    {
      id: 'pd-fore',
      name: 'Forward point defense',
      size: 'S',
      mount: 'turret',
      at: [178, 0, 82.4],
      part: 'pd-kinetic',
      arc: 180,
    },
    { id: 'pd-aft', name: 'After point defense', size: 'S', mount: 'turret', at: [-178, 0, 82.4], facing: [-1, 0, 0], part: 'pd-kinetic', arc: 180 }, // prettier-ignore
    { id: 'core', name: 'Power plant', size: 'M', mount: 'internal', at: [0, 0, -30], part: 'reactor-m' },
  ],
};
