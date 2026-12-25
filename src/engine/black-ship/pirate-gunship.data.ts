import type { HullSpec } from '../new-species/spec';

// The pirate gunship. The builder is in pirate-gunship.ts. One metre is 4.44 units.
export const spec: HullSpec = {
  color: 0x6d7252,
  plume: 0x57c3ff,
  lips: -200,
  drives: [
    [14.4, -5.3, 14],
    [-41, -5.3, 11, -200],
  ],
  outline: [
    [51, 3, -43],
    [97, 39, -78],
    [134, 72, -91],
    [162, 103, -95],
    [192, 125, -103],
    [194, 106, -106],
    [187, 87, -106],
    [191, 80, -107],
    [175, 69, -92],
    [134, 50, -49],
    [133, 21, -48],
  ],
  views: [
    { label: 'Bridge and tiles', pose: [110, 0, 10, 0.55, 1.0, 190] },
    { label: 'Guns where there was room', pose: [-20, 20, 10, 1.0, 0.85, 240] },
    { label: 'Four blue engines', pose: [-170, 0, 0, 2.6, 1.15, 190] },
  ],
  mounts: [
    { id: 'gun-back', name: 'Back chain gun', size: 'S', mount: 'turret', at: [17.78, -26.67, 34.67], up: [0, 0, 1], arc: 90, part: 'chain-gun', group: 'Guns' }, // prettier-ignore
    { id: 'gun-aft', name: 'Aft back gun', size: 'S', mount: 'turret', at: [-40, 24, 34.67], up: [0, 0, 1], arc: 90, part: 'coil-s', group: 'Guns' }, // prettier-ignore
    { id: 'gun-port', name: 'Port deck gun', size: 'S', mount: 'turret', at: [22.22, 63.11, 17.33], up: [0, 0, 1], arc: 50, part: 'autocannon-50', group: 'Guns' }, // prettier-ignore
    { id: 'gun-starboard', name: 'Starboard deck gun', size: 'S', mount: 'turret', at: [-75.56, -62.22, 19.56], up: [0, 0, 1], arc: 60, part: 'autocannon-50', group: 'Guns' }, // prettier-ignore
    { id: 'gun-keel', name: 'Keel gun', size: 'S', mount: 'turret', at: [48.89, 0, -41.33], up: [0, 0, -1], arc: 90, part: 'autocannon-50', group: 'Guns' }, // prettier-ignore
    {
      id: 'rack',
      name: 'Missile box',
      size: 'S',
      mount: 'external',
      at: [-22.22, 26.67, -38.24],
      up: [0, 0, -1],
      part: 'rack-s',
      mirror: true,
    },
    {
      id: 'clamp',
      name: 'Boarding clamp',
      size: 'S',
      mount: 'external',
      at: [-84.44, 0, -36.44],
      up: [0, 0, -1],
      part: 'clamp-s',
    },
    {
      id: 'free-bow',
      name: 'Bow gun seat',
      size: 'S',
      mount: 'turret',
      at: [142.22, -15.11, 23.56],
      up: [0, 0, 1],
      arc: 80,
      group: 'Gun seats',
    },
    {
      id: 'free-back',
      name: 'Back gun seat',
      size: 'S',
      mount: 'turret',
      at: [75.56, -20.44, 30.22],
      up: [0, 0, 1],
      arc: 60,
      group: 'Gun seats',
    },
    { id: 'free-aft', name: 'Aft gun seat', size: 'S', mount: 'turret', at: [-93.33, -19.56, 32.44], up: [0, 0, 1], facing: [-1, 0, 0], arc: 80, group: 'Gun seats' }, // prettier-ignore
    // A fighter's shield in a room made for a larger one.
    { id: 'shield', name: 'Shield room', size: 'S', mount: 'internal', at: [40, 0, 0], part: 'shield-xs' },
    { id: 'core', name: 'Reactor room', size: 'S', mount: 'internal', at: [-90, 0, 0], part: 'reactor-s' },
    { id: 'ftl', name: 'FTL drive room', size: 'S', mount: 'internal', at: [-40, 0, 0], part: 'ftl-s' },
  ],
};
