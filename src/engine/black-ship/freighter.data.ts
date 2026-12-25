import type { HullSpec } from '../new-species/spec';

// The freighter Allure of Jass. The builder is in freighter.ts. One metre is
// 1.25 units. A block of cargo is 56 m long, too short for a large bay, so
// each carries one medium mount on its deck.
export const spec: HullSpec = {
  color: 0x5fb08a,
  plume: 0x58b7ff,
  lips: -200,
  drives: [
    [0, -1.3, 24],
    [38.8, -1.3, 23, -197.5],
  ],
  outline: [
    [41, 6, -31],
    [101, 152, -94],
    [96, 59, -90],
    [140, 88, -97],
    [138, 84, -97],
    [138, 88, -97],
    [139, 84, -97],
    [138, 88, -97],
    [24, 54, -63],
    [137, 72, -86],
    [38, 35, -41],
  ],
  views: [
    { label: 'Bridge', pose: [165, 0, 30, 0.6, 1.1, 190] },
    { label: 'Cargo blocks', pose: [0, 40, 0, 1.2, 1.1, 260] },
    { label: 'Three engines', pose: [-185, 0, 0, 2.6, 1.15, 220] },
  ],
  mounts: [
    { id: 'block-fore', name: 'Forward block deck', size: 'M', mount: 'bay', at: [70, 34, 35], mirror: true },
    { id: 'block-middle-port', name: 'Middle block deck, port', size: 'M', mount: 'bay', at: [-6.25, 34, 35], part: 'cargo-frame' }, // prettier-ignore
    { id: 'block-middle-starboard', name: 'Middle block deck, starboard', size: 'M', mount: 'bay', at: [-6.25, -34, 35] }, // prettier-ignore
    { id: 'block-aft-port', name: 'After block deck, port', size: 'M', mount: 'bay', at: [-82.5, 34, 35] },
    { id: 'block-aft-starboard', name: 'After block deck, starboard', size: 'M', mount: 'bay', at: [-82.5, -34, 35], part: 'cargo-frame' }, // prettier-ignore
    {
      id: 'pd',
      name: 'Bridge point defense',
      size: 'S',
      mount: 'turret',
      at: [170, 0, 53],
      part: 'pd-kinetic',
      arc: 180,
    },
    { id: 'pd-aft', name: 'Stern point defense', size: 'S', mount: 'turret', at: [-148.8, 0, 28.8], facing: [-1, 0, 0], part: 'pd-kinetic', arc: 180 }, // prettier-ignore
    { id: 'shield', name: 'Shield room', size: 'M', mount: 'internal', at: [110, 0, -10], part: 'shield-m' },
    { id: 'core', name: 'Reactor', size: 'M', mount: 'internal', at: [-150, 0, 0], part: 'reactor-m' },
    { id: 'jump', name: 'Jump drive', size: 'M', mount: 'internal', at: [-110, 0, 0], part: 'ftl-m' },
    {
      id: 'free',
      name: 'Belly mount',
      size: 'M',
      mount: 'external',
      at: [150, 17, -37.5],
      up: [0, 0, -1],
      mirror: true,
    },
  ],
};
