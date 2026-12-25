import type { MountRow } from '../../lib/fitting/hardpoints';
import type { Vec3 } from '../../lib/astro/kepler';
import { gontCruiser } from './docks';
import type { HullSpec } from './spec';

// The insurrection cruiser. The builder is in gont-cruiser.ts. One metre is
// 0.4 units. All four faces carry the same row of guns, so the rows are
// written once here for the deck, the keel and the two sides.
type Face = {
  id: string;
  name: string;
  up: Vec3;
  /** Half the ship at this face, on the fore and on the after hull. */ fore: number;
  aft: number;
};
const faces: Face[] = [
  { id: 'deck', name: 'Deck', up: [0, 0, 1], fore: 24, aft: 23.2 },
  { id: 'keel', name: 'Keel', up: [0, 0, -1], fore: 24, aft: 25.6 },
  { id: 'side', name: 'Side', up: [0, 1, 0], fore: 29.2, aft: 31.2 },
];
const guns = ({ id, name, up, fore, aft }: Face): MountRow[] => {
  // A station in metres from the bow, and a height over the hull there.
  const seat = (s: number, height: number): Vec3 => {
    const out = (s < 500 ? fore : aft) + height * 0.4;
    return [200 - s * 0.4, up[1] * out, id === 'side' && s > 500 ? -1.2 : up[2] * out];
  };
  const mirror = id === 'side';
  const mini = { size: 'M', mount: 'turret', up, mirror, part: 'mac-mini' } as const,
    chain = { size: 'S', mount: 'turret', up, mirror, part: 'chain-gun' } as const,
    laser = { size: 'S', mount: 'turret', up, mirror, part: 'pdl' } as const,
    astern: Vec3 = [-1, 0, 0];
  return [
    {
      id: `${id}-fore-mac`,
      name: `${name} fore MAC`,
      size: 'L',
      mount: 'turret',
      at: seat(195, 3),
      up,
      mirror,
      part: 'mac',
    },
    {
      id: `${id}-aft-mac`,
      name: `${name} after MAC`,
      size: 'L',
      mount: 'turret',
      at: seat(780, 3),
      up,
      mirror,
      part: 'mac',
    },
    { ...mini, id: `${id}-bow-mini-mac`, name: `${name} bow mini-MAC`, at: seat(64, 3) },
    {
      ...mini,
      id: `${id}-waist-mini-mac`,
      name: `${name} waist mini-MAC`,
      at: seat(300, 3),
      count: 2,
      step: [-32, 0, 0],
    },
    { ...mini, id: `${id}-stern-mini-mac`, name: `${name} stern mini-MAC`, at: seat(905, 3), facing: astern },
    { ...chain, id: `${id}-bow-gun`, name: `${name} bow chain gun`, at: seat(122, 2.6), count: 2, step: [-47.2, 0, 0] },
    { ...chain, id: `${id}-waist-gun`, name: `${name} waist chain gun`, at: seat(340, 2.6) },
    { ...chain, id: `${id}-quarter-gun`, name: `${name} quarter chain gun`, at: seat(705, 2.6), facing: astern },
    { ...chain, id: `${id}-stern-gun`, name: `${name} stern chain gun`, at: seat(930, 2.6), facing: astern },
    { ...laser, id: `${id}-fore-laser`, name: `${name} fore laser`, at: seat(84, 2.6), count: 2, step: [-129.6, 0, 0] },
    { ...laser, id: `${id}-aft-laser`, name: `${name} after laser`, at: seat(860, 2.6), facing: astern },
  ];
};

export const spec: HullSpec = {
  color: 0xd08a52,
  plume: 0x9fd0ff,
  lips: -200,
  drives: [
    [18.4, -1.2, 14],
    [0, 10.8, 6.5, -196],
    [0, -13.2, 6.5, -196],
  ],
  outline: [
    [21, 21, -21],
    [84, 71, -71],
    [76, 63, -63],
    [76, 63, -63],
    [77, 65, -65],
    [63, 48, -48],
    [64, 48, -48],
    [80, 60, -66],
    [83, 60, -66],
    [82, 62, -68],
    [73, 42, -48],
  ],
  views: [
    { label: 'Bow', pose: [170, 0, 0, 0.6, 1.15, 140] },
    { label: 'Waist', pose: [-22, 0, 0, 1.15, 1.1, 130] },
    { label: 'Rebel paint', pose: [110, 20, 0, 1.2, 1.25, 150] },
  ],
  bays: gontCruiser,
  guest: 'tns-envoy-shuttle',
  mounts: [
    {
      id: 'spinal-mac',
      name: 'Spinal cannon',
      size: 'XL',
      mount: 'fixed',
      at: [-52, 0, 0],
      part: 'mac-spinal',
      builtIn: true,
    },
    ...faces.flatMap(guns),
    {
      id: 'reactor',
      name: 'Reactor',
      size: 'L',
      mount: 'internal',
      at: [3.2, 0, 0],
      part: 'reactor-l',
      count: 3,
      step: [-24, 0, 0],
    },
    {
      id: 'shield',
      name: 'Shield room',
      size: 'M',
      mount: 'internal',
      at: [140, 0, -12],
      part: 'shield-m',
      count: 3,
      step: [-120, 0, 0],
    },
    { id: 'ftl', name: 'FTL drive chamber', size: 'L', mount: 'internal', at: [-140, 0, 0], part: 'ftl-l' },
    // Where the plans put shield emitters and the rebels had none left.
    {
      id: 'waist-seat',
      name: 'Empty emitter seat',
      size: 'S',
      mount: 'external',
      at: [1.2, 0, 15.6],
      count: 2,
      step: [-22, 0, 0],
    },
  ],
};
