import type { HullSpec } from '../new-species/spec';

// The pirate light freighter. The builder is in pirate-light-freighter.ts. One metre is 1.54 units.
export const spec: HullSpec = {
  color: 0x7a5a42,
  plume: 0xffdf9a,
  lips: -200,
  drives: [
    [0, -9.2, 20],
    [32.3, -9.2, 19],
  ],
  outline: [
    [18, -5, -33],
    [43, 17, -52],
    [60, 26, -60],
    [77, 53, -66],
    [90, 69, -68],
    [105, 66, -69],
    [168, 82, -68],
    [170, 114, -69],
    [169, 160, -70],
    [142, 35, -63],
    [109, 7, -53],
  ],
  views: [
    { label: 'Tower', pose: [-90, 0, 40, 0.7, 1.05, 190] },
    { label: 'Buttresses', pose: [-20, 30, 10, 1.1, 0.85, 230] },
    { label: 'Engines', pose: [-170, 0, 0, 2.6, 1.15, 200] },
  ],
  mounts: [
    // The large cargo frame of 120 m is wider than her keel, so the holds are of the middle size.
    {
      id: 'hold-fore',
      name: 'Fore hold',
      size: 'M',
      mount: 'bay',
      at: [52.31, 0, -25.23],
      up: [0, 0, -1],
      part: 'cargo-frame',
      group: 'Holds',
    },
    {
      id: 'hold-aft',
      name: 'Aft hold',
      size: 'M',
      mount: 'bay',
      at: [-15.38, 0, -26.15],
      up: [0, 0, -1],
      part: 'brig',
      group: 'Holds',
    },
    { id: 'gun-bow', name: 'Bow chain gun', size: 'S', mount: 'turret', at: [144.62, 0, 8.92], up: [0, 0, 1], arc: 90, part: 'chain-gun', group: 'Chain guns' }, // prettier-ignore
    { id: 'gun-port', name: 'Port chain gun', size: 'S', mount: 'turret', at: [83.08, 17.54, 12.46], up: [0, 0, 1], arc: 60, part: 'chain-gun', group: 'Chain guns' }, // prettier-ignore
    { id: 'gun-starboard', name: 'Starboard chain gun', size: 'S', mount: 'turret', at: [66.15, -20, 13.23], up: [0, 0, 1], arc: 60, part: 'chain-gun', group: 'Chain guns' }, // prettier-ignore
    { id: 'gun-aft', name: 'Aft chain gun', size: 'S', mount: 'turret', at: [-141.54, 0, 29.85], up: [0, 0, 1], facing: [-1, 0, 0], arc: 80, part: 'chain-gun', group: 'Chain guns' }, // prettier-ignore
    {
      id: 'rack',
      name: 'Missile box',
      size: 'S',
      mount: 'external',
      at: [-64.62, 0, -26.15],
      up: [0, 0, -1],
      part: 'rack-s',
    },
    { id: 'free-deck', name: 'Deck lug', size: 'M', mount: 'external', at: [112.31, 0, 10.46], up: [0, 0, 1] },
    { id: 'free-keel', name: 'Keel lug', size: 'M', mount: 'external', at: [-113.85, 0, -28], up: [0, 0, -1] },
    { id: 'drive', name: 'Extra drive room', size: 'M', mount: 'internal', at: [-130, 0, 0], part: 'ftl-m' },
    { id: 'shield', name: 'Shield room', size: 'M', mount: 'internal', at: [-30, 0, 0], part: 'shield-m' },
    { id: 'core', name: 'Reactor room', size: 'M', mount: 'internal', at: [-90, 0, 0], part: 'reactor-m' },
  ],
};
