import type { HullSpec } from '../new-species/spec';

// The Ykanti frigate. The builder is in ykanti-frigate.ts. One metre is 1.43 units.
export const spec: HullSpec = {
  color: 0x6f9be6,
  plume: 0x8b6cff,
  lips: -200,
  drives: [
    [0, 6.6, 9],
    [5.7, -3.3, 9],
  ],
  outline: [
    [1, -3, -4],
    [9, 11, -15],
    [13, 17, -19],
    [19, 23, -24],
    [32, 35, -36],
    [59, 54, -54],
    [168, 54, -54],
    [101, 54, -54],
    [61, 55, -54],
    [111, 121, -35],
    [27, 30, -21],
  ],
  views: [
    { label: 'Neck', pose: [110, 0, 0, 0.6, 1.05, 200] },
    { label: 'Pods and guns', pose: [-30, 20, 6, 0.9, 0.95, 220] },
    { label: 'Tail of three feathers', pose: [-160, 0, 16, 2.5, 1.1, 210] },
  ],
  mounts: [
    // The catalog has no particle beam under 90 m, so plasma takes its place.
    { id: 'particle', name: 'Back plasma turret', size: 'M', mount: 'turret', at: [-4.29, 0, 21.71], up: [0, -0.005, 1], arc: 110, part: 'plasma-m' }, // prettier-ignore
    { id: 'laser-fore', name: 'Fore keel laser', size: 'M', mount: 'turret', at: [-11.43, 0, -21.43], up: [0, 0.005, -1], arc: 110, part: 'laser-m', group: 'Keel lasers' }, // prettier-ignore
    { id: 'laser-aft', name: 'Aft keel laser', size: 'M', mount: 'turret', at: [-94.29, 0, -21.43], up: [0, 0.005, -1], facing: [-1, 0, 0], arc: 110, part: 'laser-m', group: 'Keel lasers' }, // prettier-ignore
    {
      id: 'missile',
      name: 'Missile cells',
      size: 'M',
      mount: 'bay',
      at: [-45.71, 0, 21.71],
      up: [0, -0.005, 1],
      step: [-48.571, 0, 0],
      part: 'cells-m',
      count: 2,
    },
    { id: 'pd-neck', name: 'Neck point defense', size: 'S', mount: 'turret', at: [40, 4.43, 13.05], up: [0, 0.276, 0.961], arc: 180, part: 'pdl', mirror: true }, // prettier-ignore
    { id: 'pd-tail', name: 'Tail point defense', size: 'S', mount: 'turret', at: [-142.86, 12, 12.18], up: [0, -0.592, 0.806], facing: [-1, 0, 0], arc: 30, part: 'pdl', mirror: true }, // prettier-ignore
    { id: 'pd-throat', name: 'Throat point defense', size: 'S', mount: 'turret', at: [40, 4.43, -13.44], up: [0, 0.276, -0.961], arc: 180, part: 'pdl', mirror: true }, // prettier-ignore
    { id: 'pd-quarter', name: 'Quarter point defense', size: 'S', mount: 'turret', at: [-151.43, 7, -14.44], up: [0, 0.38, -0.925], facing: [-1, 0, 0], arc: 180, part: 'pdl', mirror: true }, // prettier-ignore
    { id: 'free', name: 'Keel bed', size: 'M', mount: 'external', at: [-52.86, 0, -21.43], up: [0, 0.005, -1] },
    { id: 'shield', name: 'Shield room', size: 'M', mount: 'internal', at: [-30, 0, 0], part: 'shield-m' },
    { id: 'core', name: 'Reactor room', size: 'M', mount: 'internal', at: [-80, 0, 0], part: 'reactor-m' },
    { id: 'ftl', name: 'FTL drive room', size: 'M', mount: 'internal', at: [-130, 0, 0], part: 'ftl-m' },
  ],
};
