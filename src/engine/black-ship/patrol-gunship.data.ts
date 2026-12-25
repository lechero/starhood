import type { HullSpec } from '../new-species/spec';

// The patrol gunship. The builder is in patrol-gunship.ts, with the coat of
// House Cayston beside that of the Navy. One metre is 3.3 units. One small
// shield covers less than half of her, so she carries two.
export const spec: HullSpec = {
  color: 0xc4b48a,
  plume: 0xff8a2e,
  lips: -200,
  drives: [
    [13.3, -10.3, 13],
    [40, -10.3, 13],
    [0, 13, 13],
    [26.7, 13, 13],
  ],
  outline: [
    [8, -6, -23],
    [163, 162, -66],
    [143, 131, -97],
    [250, 124, -95],
    [299, 139, -103],
    [315, 141, -107],
    [312, 137, -103],
    [294, 126, -103],
    [249, 103, -97],
    [162, 66, -76],
    [128, 60, -53],
  ],
  views: [
    { label: 'Bridge', pose: [150, 0, 15, 0.55, 1.15, 200] },
    { label: 'Belly', pose: [0, 0, -35, 0.9, 2, 260] },
    { label: 'Seven engines', pose: [-185, 0, 0, 2.6, 1.15, 220] },
  ],
  mounts: [
    { id: 'gun-fore', name: 'Forward gun', size: 'S', mount: 'turret', at: [50, 53.3, 56.3], part: 'coil-s', mirror: true }, // prettier-ignore
    { id: 'gun-aft', name: 'After gun', size: 'S', mount: 'turret', at: [-66.7, 57.3, 54.3], facing: [-1, 0, 0], part: 'coil-s', mirror: true }, // prettier-ignore
    { id: 'laser', name: 'Collar laser', size: 'S', mount: 'turret', at: [110, 0, 43.7], part: 'pulse-s', arc: 100 },
    { id: 'rack', name: 'Belly rack', size: 'S', mount: 'external', at: [26.7, 32.7, -39.3], up: [0, 0, -1], part: 'rack-s', mirror: true }, // prettier-ignore
    { id: 'pd', name: 'Belly point defense', size: 'S', mount: 'turret', at: [88.7, 26.7, -39], up: [0, 0, -1], part: 'pd-kinetic', mirror: true, arc: 180 }, // prettier-ignore
    { id: 'brig', name: 'Boarding bay and cells', size: 'S', mount: 'bay', at: [-50, 0, -39.3], up: [0, 0, -1], part: 'brig' }, // prettier-ignore
    { id: 'shield', name: 'Forward shield room', size: 'S', mount: 'internal', at: [80, 0, -4], part: 'shield-s' },
    { id: 'shield-aft', name: 'After shield room', size: 'S', mount: 'internal', at: [-90, 0, -4], part: 'shield-s' },
    { id: 'core', name: 'Reactor', size: 'S', mount: 'internal', at: [-120, 0, -4], part: 'reactor-s' },
    { id: 'jump', name: 'Jump drive', size: 'S', mount: 'internal', at: [-20, 0, -4], part: 'ftl-s' },
    { id: 'mind', name: 'Ship mind', size: 'S', mount: 'internal', at: [40, 0, -4], part: 'ai-core' },
    { id: 'free', name: 'After belly turret', size: 'S', mount: 'turret', at: [-111.3, 28, -39.7], up: [0, 0, -1], mirror: true }, // prettier-ignore
  ],
};
