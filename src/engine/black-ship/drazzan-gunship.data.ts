import type { HullSpec } from '../new-species/spec';

// The Drazzan gunship. The builder is in drazzan-gunship.ts, and the guns and
// boxes lie in the nests it grows round these places. One metre is 7.14 units.
export const spec: HullSpec = {
  color: 0x8a8578,
  plume: 0x7dff9a,
  lips: -186,
  drives: [[25.7, 6.8, 34]],
  seamless: true,
  outline: [
    [19, -36, -38],
    [55, 16, -50],
    [296, 42, -52],
    [343, 56, -53],
    [329, 63, -53],
    [348, 77, -53],
    [324, 111, -60],
    [278, 85, -60],
    [149, 131, -53],
    [184, 168, -34],
    [109, 53, -19],
  ],
  views: [
    { label: 'Split beak', pose: [130, 0, -5, 0.6, 1.1, 200] },
    { label: 'Blades', pose: [20, 90, 0, 1.1, 0.95, 230] },
    { label: 'Engines and fins', pose: [-160, 0, 20, 2.6, 1.15, 230] },
  ],
  mounts: [
    // One above and one below. A pair in front would look like eyes, and a lens
    // that looks aft between the engines would make a face, so both look ahead.
    {
      id: 'crown-laser',
      name: 'Crown laser',
      size: 'S',
      mount: 'turret',
      at: [-20.03, 0, 28.25],
      up: [0, 0, 1],
      arc: 135,
      part: 'pdl',
    },
    {
      id: 'keel-laser',
      name: 'Keel laser',
      size: 'S',
      mount: 'turret',
      at: [-92.72, 0, -20.79],
      up: [-0.06, 0, -1],
      arc: 135,
      part: 'pdl',
    },
    {
      id: 'rack',
      name: 'Missile box',
      size: 'S',
      mount: 'external',
      at: [-10.89, 43.42, -17.88],
      up: [0.01, 0.17, -0.99],
      part: 'rack-s',
      mirror: true,
    },
    {
      id: 'flare',
      name: 'Flare box',
      size: 'XS',
      mount: 'external',
      at: [-73.24, 58.37, 18.01],
      up: [-0.08, 0.41, 0.91],
      part: 'decoys-xs',
      mirror: true,
    },
    // Eight raiders ride here. The catalog has no bay for troops that is this small.
    { id: 'troops', name: 'Raider bay', size: 'S', mount: 'bay', at: [-37.56, 0, -22.41], up: [-0.02, 0, -1] },
    // Her horn is thin armor of her own. A yard can lay more on top of it.
    { id: 'armor', name: 'Armor bed', size: 'S', mount: 'external', at: [66.46, 0.89, -21.85], up: [0.02, 0, -1] },
    { id: 'shield', name: 'Shield chamber', size: 'S', mount: 'internal', at: [10, 0, 2], part: 'shield-s' },
    { id: 'core', name: 'Heart', size: 'S', mount: 'internal', at: [-80, 0, 2], part: 'reactor-s' },
  ],
};
