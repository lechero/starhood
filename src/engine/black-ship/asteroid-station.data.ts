import type { HullSpec } from '../new-species/spec';

// The hidden station of House Cayston. She is a rock and has no drives: the
// rule is in station-kit.ts. asteroid-station.ts has the shape of the rock and
// lays a bed or a foot under every mount of this list. One metre is 0.167 units.
export const spec: HullSpec = {
  color: 0xc08a68,
  plume: 0x58b7ff,
  lips: -200,
  drives: [],
  views: [
    { label: 'The cut in the rock', pose: [24, 60, 0, 1.35, 1.25, 330] },
    { label: 'Two small berths', pose: [-157, 74, 0, 1.75, 1.3, 120] },
    { label: 'Where the shuttle went in', pose: [42, -12, 108, 1.2, 0.5, 90] },
  ],
  outline: [
    [60, 32, -50],
    [219, 181, -231],
    [280, 223, -259],
    [293, 241, -256],
    [286, 248, -239],
    [256, 239, -251],
    [307, 265, -263],
    [306, 249, -250],
    [302, 256, -248],
    [249, 206, -219],
    [45, 25, -44],
  ],
  mounts: [
    // They hold Noir Navio by the keel. The hull has more claws along the cut.
    { id: 'berth', name: 'Ship clamps', size: 'XL', mount: 'external', at: [7.5, 45, -43.67], part: 'berth-xl' },
    // The catalog has no ship clamps of size L, so both stand empty.
    {
      id: 'berth-small',
      name: 'Small berth',
      size: 'L',
      mount: 'external',
      at: [-157.33, 41.67, 15.5],
      group: 'Small berths',
      count: 2,
      step: [0, 0, -46.667],
    },
    {
      id: 'sensor',
      name: 'Passive sensor',
      size: 'M',
      mount: 'external',
      at: [10.04, 68.81, 80.94],
      up: [0.08, 0.25, 0.96],
      part: 'sensor-suite',
    },
    {
      id: 'stores-aft',
      name: 'After store',
      size: 'L',
      mount: 'bay',
      at: [-93.33, -34.17, -46],
      part: 'cargo-frame-l',
    },
    { id: 'stores-fore', name: 'Forward store', size: 'L', mount: 'bay', at: [55, -34.17, -46], part: 'cargo-frame-l' },
    { id: 'reactor', name: 'Reactor cave', size: 'L', mount: 'internal', at: [33.33, -80, 0], part: 'reactor-l' },
    // Free: she had no guns, as far as we know.
    {
      id: 'free-fore-high',
      name: 'Upper forward ring',
      size: 'S',
      mount: 'turret',
      at: [106.92, 60.58, 73.68],
      up: [0.5, 0.42, 0.76],
      group: 'Free rings on the rock',
    },
    {
      id: 'free-aft-high',
      name: 'Upper after ring',
      size: 'S',
      mount: 'turret',
      at: [-69.82, 57.89, 85.14],
      up: [0.36, 0.48, 0.8],
      group: 'Free rings on the rock',
    },
    {
      id: 'free-fore-low',
      name: 'Lower forward ring',
      size: 'S',
      mount: 'turret',
      at: [106.91, 74.3, -97.44],
      up: [0.48, 0.43, -0.76],
      group: 'Free rings on the rock',
    },
    {
      id: 'free-aft-low',
      name: 'Lower after ring',
      size: 'S',
      mount: 'turret',
      at: [-69.8, 57.15, -90.34],
      up: [0.4, 0.2, -0.89],
      group: 'Free rings on the rock',
    },
  ],
};
