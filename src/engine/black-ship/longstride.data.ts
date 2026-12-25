import type { HullSpec } from '../new-species/spec';

// Longstride into Perfection. The builder is in longstride.ts. One unit is
// 17.5 m, so a heavy turret is five units long and a window is not drawn.
export const spec: HullSpec = {
  color: 0x6f9be6,
  plume: 0x4f9dff,
  lips: -196,
  drives: [
    [0, -0.6, 14, -200],
    [17.8, -0.6, 12],
    [8.9, 14.9, 12],
    [8.9, -16, 12],
  ],
  outline: [
    [34, -7, -10],
    [44, 15, -30],
    [47, 24, -36],
    [49, 31, -41],
    [51, 38, -46],
    [94, 55, -62],
    [233, 83, -93],
    [205, 83, -93],
    [181, 107, -85],
    [224, 143, -96],
    [22, 21, -24],
  ],
  views: [
    { label: 'The beam in its slot', pose: [60, 0, -2, 0.5, 1, 170] },
    { label: 'Pods and feathers', pose: [-90, 40, 10, 1, 1.0, 230] },
    { label: 'Seven engines', pose: [-180, 0, 0, 2.6, 1.15, 190] },
  ],
  guest: 'tbs-needle',
  mounts: [
    {
      id: 'bow',
      name: 'Slot particle beam',
      size: 'XL',
      mount: 'fixed',
      at: [40.57, 0, -3.09],
      up: [0, 0, 1],
      part: 'particle-xl',
    },
    { id: 'particle', name: 'Neck particle turret', size: 'L', mount: 'turret', at: [134.29, 13.26, 8.62], up: [0, 0, 1], step: [-20, 0, 1.445], arc: 100, part: 'particle-l', count: 6, mirror: true }, // prettier-ignore
    { id: 'laser-fore', name: 'Fore heavy laser', size: 'L', mount: 'turret', at: [1.14, 5.26, 21.54], up: [0, 0.06, 0.998], step: [-12.571, 3.543, 3.599], arc: 100, part: 'laser-l', count: 2, mirror: true }, // prettier-ignore
    { id: 'laser-aft', name: 'Aft heavy laser', size: 'L', mount: 'turret', at: [-172.57, 9.77, 27.39], up: [0, 0.156, 0.988], step: [11.429, 0.286, 0.929], facing: [-1, 0, 0], arc: 80, part: 'laser-l', count: 2, mirror: true }, // prettier-ignore
    { id: 'laser-keel-one', name: 'Keel heavy laser one', size: 'L', mount: 'turret', at: [-14.86, 17.26, -27.76], up: [0, 0.156, -0.988], arc: 100, part: 'laser-l', group: 'Keel heavy lasers', mirror: true }, // prettier-ignore
    { id: 'laser-keel-two', name: 'Keel heavy laser two', size: 'L', mount: 'turret', at: [-49.14, 24.69, -32.04], up: [0, 0.159, -0.987], arc: 100, part: 'laser-l', group: 'Keel heavy lasers', mirror: true }, // prettier-ignore
    { id: 'laser-keel-three', name: 'Keel heavy laser three', size: 'L', mount: 'turret', at: [-140.57, 19.89, -30.72], up: [0, 0.23, -0.973], facing: [-1, 0, 0], arc: 100, part: 'laser-l', group: 'Keel heavy lasers', mirror: true }, // prettier-ignore
    { id: 'laser-keel-four', name: 'Keel heavy laser four', size: 'L', mount: 'turret', at: [-170.29, 14.57, -28.39], up: [0, 0.284, -0.959], facing: [-1, 0, 0], arc: 100, part: 'laser-l', group: 'Keel heavy lasers', mirror: true }, // prettier-ignore
    { id: 'missile-inner', name: 'Inner missile cells', size: 'M', mount: 'bay', at: [-37.71, 2.86, 33.36], up: [0, 0.009, 1], step: [-8, 0, 0], part: 'cells-m', count: 6, mirror: true }, // prettier-ignore
    { id: 'missile-outer', name: 'Outer missile cells', size: 'M', mount: 'bay', at: [-37.71, 6.29, 33.34], up: [0, 0.011, 1], step: [-8, 0, 0], part: 'cells-m', count: 6, mirror: true }, // prettier-ignore
    { id: 'pd-neck-inner', name: 'Inner neck point defense', size: 'S', mount: 'turret', at: [137.14, 10.74, 7.16], up: [0, -0.564, 0.826], step: [-9.351, -0.052, 0.678], arc: 180, part: 'pdl', count: 12, mirror: true }, // prettier-ignore
    { id: 'pd-neck-outer', name: 'Outer neck point defense', size: 'S', mount: 'turret', at: [137.14, 15.77, 7.16], up: [0, 0.576, 0.817], step: [-9.351, 0.052, 0.678], arc: 180, part: 'pdl', count: 12, mirror: true }, // prettier-ignore
    { id: 'pd-neck-keel', name: 'Lower neck point defense', size: 'S', mount: 'turret', at: [137.14, 13.26, -13.51], up: [0, 0, -1], step: [-9.351, 0, -0.477], arc: 150, part: 'pdl', count: 12, mirror: true }, // prettier-ignore
    { id: 'pd-deck', name: 'Deck point defense', size: 'S', mount: 'turret', at: [-32, 9.43, 33.11], up: [0, 0.171, 0.985], step: [-6.095, 0, 0], arc: 180, part: 'pdl', count: 10, mirror: true }, // prettier-ignore
    { id: 'pd-keel-inner', name: 'Inner keel point defense', size: 'S', mount: 'turret', at: [-30.86, 3.43, -37.12], up: [0, 0.012, -1], step: [-5.818, 0, 0], arc: 180, part: 'pdl', count: 12, mirror: true }, // prettier-ignore
    { id: 'pd-keel-outer', name: 'Outer keel point defense', size: 'S', mount: 'turret', at: [-30.86, 9.43, -36.79], up: [0, 0.23, -0.973], step: [-5.818, 0, 0], arc: 180, part: 'pdl', count: 12, mirror: true }, // prettier-ignore
    {
      id: 'hangar',
      name: 'Needle deck',
      size: 'XL',
      mount: 'bay',
      at: [-68.57, 18.86, -33.17],
      up: [0.035, 0.093, -0.995],
      part: 'fighter-deck',
      mirror: true,
    },
    {
      id: 'free',
      name: 'Back turret bed',
      size: 'L',
      mount: 'turret',
      at: [-51.43, 0, 33.37],
      up: [0, -0.006, 1],
      step: [-16, 0, 0],
      arc: 100,
      count: 2,
    },
    { id: 'shield', name: 'Shield hall', size: 'XL', mount: 'internal', at: [-70, 20, 0], part: 'shield-twin-xl', mirror: true }, // prettier-ignore
    { id: 'core', name: 'Reactor hall', size: 'XL', mount: 'internal', at: [-50, 0, 0], step: [-34, 0, 0], part: 'reactor-xl', count: 3 }, // prettier-ignore
    { id: 'heat', name: 'Heat bank', size: 'L', mount: 'internal', at: [-60, 32, 0], step: [-20, 0, 0], part: 'heat-bank-l', count: 3, mirror: true }, // prettier-ignore
    { id: 'ftl', name: 'FTL drive hall', size: 'XL', mount: 'internal', at: [-150, 0, 0], part: 'ftl-xl' },
  ],
};
