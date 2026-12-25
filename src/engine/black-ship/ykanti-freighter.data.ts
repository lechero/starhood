import type { HullSpec } from '../new-species/spec';

// The Ykanti freighter. The builder is in ykanti-freighter.ts. One metre is 1.14 units.
export const spec: HullSpec = {
  color: 0x6f9be6,
  plume: 0x8b6cff,
  lips: -200,
  drives: [
    [9.4, 0, 9],
    [4.7, 8.1, 9],
    [4.7, -8.1, 9],
  ],
  outline: [
    [1, -5, -7],
    [18, 19, -27],
    [53, 47, -49],
    [55, 47, -47],
    [144, 73, -57],
    [137, 73, -50],
    [156, 73, -69],
    [117, 30, -30],
    [152, 73, -65],
    [81, 77, -61],
    [34, 31, -31],
  ],
  views: [
    { label: 'Head', pose: [110, 0, 0, 0.6, 1.05, 200] },
    { label: 'Six eggs', pose: [-30, 20, 6, 0.9, 0.95, 260] },
    { label: 'Tail', pose: [-160, 0, 10, 2.5, 1.1, 230] },
  ],
  mounts: [
    // An egg is 56 m long. The large cargo frame of 120 m is as long as two of them, so each holds a small one.
    { id: 'cargo', name: 'Cargo egg', size: 'M', mount: 'bay', at: [21.71, 34.51, 29.26], up: [0, -0.017, 1], step: [-65.143, 0, 0], part: 'cargo-frame', count: 3, mirror: true }, // prettier-ignore
    { id: 'pd-neck', name: 'Neck point defense', size: 'S', mount: 'turret', at: [147.43, 0, 11.29], up: [0, 0, 1], arc: 180, part: 'pdl', group: 'Point defense' }, // prettier-ignore
    { id: 'pd-keel', name: 'Keel point defense', size: 'S', mount: 'turret', at: [104, 0, -22.72], up: [0.057, 0, -0.998], arc: 180, part: 'pdl', group: 'Point defense' }, // prettier-ignore
    { id: 'free', name: 'Head bed', size: 'M', mount: 'external', at: [104, 0, 22.01], up: [0.071, 0, 0.997] },
    { id: 'shield', name: 'Shield room', size: 'M', mount: 'internal', at: [105, 0, 0], part: 'shield-m' },
    { id: 'core', name: 'Reactor room', size: 'M', mount: 'internal', at: [-170, 0, 0], part: 'reactor-m' },
    { id: 'ftl', name: 'FTL drive room', size: 'M', mount: 'internal', at: [80, 0, 0], part: 'ftl-m' },
  ],
};
