import type { HullSpec } from '../new-species/spec';

// The Aquilon Mark II. The builder is in aquilon.ts. One metre is 10.5 units.
// The catalog has no torpedo cradle for a small bay, so each bay holds a
// missile box until there is one.
export const spec: HullSpec = {
  color: 0x5f7c9c,
  plume: 0x58b7ff,
  lips: -200,
  drives: [
    [20.8, 43.2, 17],
    [54.7, 10, 9, -155],
  ],
  outline: [
    [92, 4, -36],
    [130, 35, -58],
    [133, 81, -127],
    [125, 89, -127],
    [124, 108, -127],
    [284, 127, -127],
    [376, 152, -127],
    [388, 152, -127],
    [386, 153, -127],
    [103, 145, -68],
    [93, 145, 71],
  ],
  views: [
    { label: 'Split nose', pose: [150, 0, -4, 0.55, 1.2, 230] },
    { label: 'Bomb bay', pose: [0, 0, -30, 0.8, 1.95, 260] },
    { label: 'Four engines', pose: [-170, 0, 25, 2.6, 1.1, 230] },
  ],
  mounts: [
    { id: 'bay-fore', name: 'Forward bomb bay', size: 'S', mount: 'bay', at: [58.6, 0, -28], up: [0, 0, -1], part: 'rack-s' }, // prettier-ignore
    { id: 'bay-aft', name: 'After bomb bay', size: 'S', mount: 'bay', at: [-66.6, 0, -28], up: [0, 0, -1], part: 'rack-s' }, // prettier-ignore
    { id: 'gun', name: 'Nose gun', size: 'XS', mount: 'fixed', at: [177, 28.4, -9.3], part: 'coil-xs', mirror: true },
    { id: 'turret', name: 'Back turret', size: 'XS', mount: 'turret', at: [44.2, 0, 43.2], part: 'coil-xs', arc: 180 },
    { id: 'wing-inner', name: 'Inner wing pylon', size: 'XS', mount: 'external', at: [-58, 78, -1.6], up: [0, 0, -1], part: 'pylon', mirror: true }, // prettier-ignore
    { id: 'wing-outer', name: 'Outer wing pylon', size: 'XS', mount: 'external', at: [-66, 104, -1.6], up: [0, 0, -1], part: 'pylon', mirror: true }, // prettier-ignore
    { id: 'flare', name: 'Flare box', size: 'XS', mount: 'external', at: [-42, 56, 16], part: 'decoys-xs', mirror: true }, // prettier-ignore
    { id: 'shield', name: 'Shield room', size: 'XS', mount: 'internal', at: [80, 0, 4], part: 'shield-xs' },
    { id: 'core', name: 'Power cell', size: 'XS', mount: 'internal', at: [-130, 0, 4], part: 'cell-xs' },
    { id: 'mind', name: 'Helper', size: 'XS', mount: 'internal', at: [100, 0, 8], part: 'mind-xs' },
    { id: 'free', name: 'Tail mount', size: 'S', mount: 'external', at: [-148.5, 0, -27.4], up: [0, 0, -1] },
  ],
};
