import type { HullSpec } from '../new-species/spec';

// The Mauler Mark IV. The builder is in mauler-iv.ts. One metre is 6.7 units.
// Her hold is empty: the catalog has no small berth for twelve Marines.
export const spec: HullSpec = {
  color: 0xc9ccc8,
  plume: 0x58b7ff,
  lips: -188,
  drives: [[28.7, -10, 25]],
  outline: [
    [3, -21, -27],
    [47, 24, -69],
    [159, 98, -82],
    [274, 134, -95],
    [315, 145, -95],
    [224, 145, -95],
    [218, 145, -96],
    [201, 134, -96],
    [229, 88, -82],
    [118, 48, -72],
    [1, 29, 28],
  ],
  views: [
    { label: 'Beak', pose: [160, 0, -8, 0.6, 1.2, 230] },
    { label: 'Shell', pose: [0, 0, 40, 0.8, 0.7, 260] },
    { label: 'Two engines', pose: [-170, 0, 0, 2.6, 1.15, 240] },
  ],
  mounts: [
    { id: 'back', name: 'Back turret', size: 'S', mount: 'turret', at: [85.3, 0, 53.7], part: 'coil-s', arc: 150 },
    { id: 'back-aft', name: 'After back turret', size: 'S', mount: 'turret', at: [-80, 0, 53.7], part: 'coil-s', arc: 150 }, // prettier-ignore
    { id: 'beak', name: 'Beak gun', size: 'S', mount: 'fixed', at: [167.5, 0, -15.8], part: 'plasma-xs' },
    { id: 'flank', name: 'Flank rack', size: 'S', mount: 'external', at: [6, 44, -36.4], up: [0, 0, -1], part: 'rack-s', mirror: true }, // prettier-ignore
    { id: 'pd', name: 'Belly point defense', size: 'S', mount: 'turret', at: [97.3, 0, -39.3], up: [0, 0, -1], part: 'pd-kinetic', arc: 180 }, // prettier-ignore
    { id: 'armor', name: 'Tiles on the shell', size: 'S', mount: 'external', at: [2.7, 0, 58.1], part: 'reactive-s' },
    { id: 'flare-fore', name: 'Forward flare box', size: 'XS', mount: 'external', at: [58, 25, -37.5], up: [0, 0, -1], part: 'decoys-xs', mirror: true }, // prettier-ignore
    { id: 'flare-aft', name: 'After flare box', size: 'XS', mount: 'external', at: [-58, 43, -36.4], up: [0, 0, -1], part: 'decoys-xs', mirror: true }, // prettier-ignore
    { id: 'troops', name: 'Marine hold', size: 'S', mount: 'bay', at: [-64.7, 0, -38], up: [0, 0, -1] },
    { id: 'shield', name: 'Shield room', size: 'S', mount: 'internal', at: [70, 0, 4], part: 'shield-s' },
    { id: 'core', name: 'Reactor', size: 'S', mount: 'internal', at: [-70, 0, 4], part: 'reactor-s' },
    { id: 'mind', name: 'Helper', size: 'XS', mount: 'internal', at: [120, 0, 4], part: 'mind-xs' },
    { id: 'free', name: 'Belly mount', size: 'S', mount: 'external', at: [22, 0, -37.6], up: [0, 0, -1] },
  ],
};
