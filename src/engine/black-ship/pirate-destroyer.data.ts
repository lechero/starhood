import type { HullSpec } from '../new-species/spec';

// The pirate destroyer. The builder is in pirate-destroyer.ts. One metre is 0.65 units.
const pd = { size: 'S', mount: 'turret', part: 'pd-kinetic', group: 'Point defense', arc: 80 } as const;
const gun = { size: 'M', mount: 'turret', part: 'rail-s', group: 'Guns', arc: 80 } as const;
const seat = { size: 'M', mount: 'turret', group: 'Gun seats', arc: 80 } as const;
export const spec: HullSpec = {
  color: 0x6e4a38,
  plume: 0x35d6c4,
  lips: -200,
  drives: [
    [0, -3.2, 34],
    [29.4, -5.2, 23],
  ],
  outline: [
    [53, 18, -68],
    [26, 89, -31],
    [29, 83, -33],
    [175, 79, -39],
    [175, 77, -39],
    [175, 77, -39],
    [175, 80, -39],
    [175, 84, -39],
    [83, 91, -60],
    [123, 108, -100],
    [100, 30, -46],
  ],
  views: [
    { label: 'Bow plate', pose: [150, 0, 0, 0.5, 1.1, 190] },
    { label: 'Frames and guns', pose: [20, 20, 0, 0.9, 0.85, 250] },
    { label: 'Three teal engines', pose: [-170, 0, 0, 2.6, 1.15, 210] },
  ],
  guest: 'tbs-pirate-fighter',
  mounts: [
    { id: 'gun-one', name: 'Fore starboard rail gun', ...gun, at: [140.65, -25.16, 17.94], up: [0, 0, 1] },
    { id: 'gun-two', name: 'Fore port rail gun', ...gun, at: [101.94, 25.16, 17.94], up: [0, 0, 1] },
    {
      id: 'gun-three',
      name: 'Outer port gun',
      ...gun,
      at: [63.23, 55.48, 17.94],
      up: [0, 0, 1],
      part: 'autocannon-50',
    },
    {
      id: 'gun-four',
      name: 'Outer starboard gun',
      ...gun,
      at: [63.23, -55.48, 17.94],
      up: [0, 0, 1],
      part: 'autocannon-50',
    },
    {
      id: 'laser-port',
      name: 'Port light laser',
      ...gun,
      at: [24.52, 25.16, 17.94],
      up: [0, 0, 1],
      part: 'laser-m',
      group: 'Light lasers',
    },
    { id: 'laser-starboard', name: 'Starboard light laser', ...gun, at: [-14.19, -25.16, 17.94], up: [0, 0, 1], part: 'laser-m', group: 'Light lasers' }, // prettier-ignore
    { id: 'rack-bow', name: 'Bow missile cells', size: 'M', mount: 'bay', at: [140.65, 25.16, 11.61], up: [0, 0, 1], part: 'cells-m', group: 'Missile cells' }, // prettier-ignore
    { id: 'rack-port', name: 'Port missile cells', size: 'M', mount: 'bay', at: [63.23, 25.16, 11.61], up: [0, 0, 1], part: 'cells-m', group: 'Missile cells' }, // prettier-ignore
    { id: 'rack-starboard', name: 'Starboard missile cells', size: 'M', mount: 'bay', at: [-91.61, -25.16, 16.13], up: [0, 0, 1], part: 'cells-m', group: 'Missile cells' }, // prettier-ignore
    {
      id: 'hangar',
      name: 'Raider bay',
      size: 'M',
      mount: 'bay',
      // On a steel foot, so that no plate of the deck comes up through the floor.
      at: [-91.61, 25.16, 12.37],
      up: [0, 0, 1],
      part: 'shuttle-bay',
    },
    { id: 'pd-one', name: 'Bow port point defense', ...pd, at: [182.58, 15.48, 16.45], up: [0, 0, 1], arc: 180 },
    { id: 'pd-two', name: 'Bow starboard point defense', ...pd, at: [182.58, -19.35, 16.45], up: [0, 0, 1], arc: 180 },
    { id: 'pd-three', name: 'Keel port point defense', ...pd, at: [182.58, 15.48, -36.77], up: [0, 0, -1], arc: 180 },
    {
      id: 'pd-four',
      name: 'Keel starboard point defense',
      ...pd,
      at: [182.58, -19.35, -36.77],
      up: [0, 0, -1],
      arc: 180,
    },
    { id: 'pd-five', name: 'Stern fore point defense', ...pd, at: [-138.06, 28.39, 27.74], up: [0, 0, 1], arc: 180 },
    {
      id: 'pd-six',
      name: 'Stern aft point defense',
      ...pd,
      at: [-154.84, 28.39, 28.39],
      up: [0, 0, 1],
      facing: [-1, 0, 0],
      arc: 180,
    },
    {
      id: 'pd-seven',
      name: 'Stern keel starboard point defense',
      ...pd,
      at: [-141.94, -19.35, -31.61],
      up: [0, 0, -1],
      facing: [-1, 0, 0],
      arc: 180,
    },
    {
      id: 'pd-eight',
      name: 'Stern keel port point defense',
      ...pd,
      at: [-141.94, 19.35, -31.61],
      up: [0, 0, -1],
      facing: [-1, 0, 0],
      arc: 180,
    },
    {
      id: 'clamp',
      name: 'Boarding clamp',
      size: 'M',
      mount: 'external',
      at: [182.58, -1.94, -35.62],
      up: [0, 0, -1],
      part: 'clamp-s',
    },
    { id: 'free-one', name: 'Middle starboard gun seat', ...seat, at: [63.23, -25.16, 17.94], up: [0, 0, 1] },
    { id: 'free-two', name: 'Middle port gun seat', ...seat, at: [-14.19, 55.48, 17.94], up: [0, 0, 1] },
    { id: 'free-three', name: 'Aft port gun seat', ...seat, at: [-52.9, 25.16, 17.94], up: [0, 0, 1] },
    { id: 'free-four', name: 'Aft starboard gun seat', ...seat, at: [-52.9, -55.48, 17.94], up: [0, 0, 1] },
    // The shield of a gunship in a room for a larger one.
    { id: 'shield', name: 'Shield room', size: 'M', mount: 'internal', at: [-120, 0, 0], part: 'shield-s' },
    { id: 'core', name: 'Reactor room', size: 'M', mount: 'internal', at: [-150, 0, 0], part: 'reactor-m' },
    { id: 'ftl', name: 'FTL drive room', size: 'M', mount: 'internal', at: [-135, 0, 5], part: 'ftl-m' },
  ],
};
