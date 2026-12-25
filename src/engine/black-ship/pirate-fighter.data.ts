import type { HullSpec } from '../new-species/spec';

// The pirate fighter. The builder is in pirate-fighter.ts. One metre is 22.2 units.
export const spec: HullSpec = {
  color: 0x9a6a45,
  plume: 0x57c3ff,
  lips: -200,
  drives: [[28.9, 1.1, 20]],
  outline: [
    [47, -11, -23],
    [87, 43, -61],
    [98, 58, -68],
    [106, 108, -78],
    [243, 112, -82],
    [309, 83, -85],
    [316, 116, -85],
    [316, 116, -83],
    [311, 123, -80],
    [134, 164, -60],
    [129, 59, -53],
  ],
  views: [
    { label: 'Eyes of a spider', pose: [150, 0, 10, 0.5, 1.05, 170] },
    { label: 'Pipes and plates', pose: [0, 20, 10, 1.1, 0.9, 260] },
    { label: 'Two blue engines', pose: [-170, 0, 10, 2.6, 1.15, 200] },
  ],
  mounts: [
    // As many guns as a Navy fighter, and no shield: one to one she loses.
    {
      id: 'gun-port',
      name: 'Port gun',
      size: 'XS',
      mount: 'fixed',
      at: [13.33, 76, 9.78],
      up: [0, 0, 1],
      part: 'coil-xs',
      group: 'Guns',
    },
    { id: 'gun-starboard', name: 'Starboard gun', size: 'XS', mount: 'fixed', at: [13.33, -76, 9.78], up: [0, 0, 1], part: 'coil-xs', group: 'Guns' }, // prettier-ignore
    { id: 'wing-inner', name: 'Inner missile lug', size: 'XS', mount: 'external', at: [-44.44, 73.33, -7.85], up: [0, 0, -1], part: 'pylon', mirror: true }, // prettier-ignore
    { id: 'wing-outer', name: 'Outer missile lug', size: 'XS', mount: 'external', at: [-44.44, 102.22, -9.65], up: [0, 0, -1], part: 'pylon', mirror: true }, // prettier-ignore
    { id: 'free-back', name: 'Back lug', size: 'XS', mount: 'external', at: [-15.56, -23.33, 35.65], up: [0, 0, 1] },
    { id: 'free-keel', name: 'Keel lug', size: 'XS', mount: 'external', at: [-40, 0, -31.79], up: [0, 0, -1] },
    { id: 'shield', name: 'Shield box', size: 'XS', mount: 'internal', at: [0, 0, 0] },
    { id: 'core', name: 'Power cell box', size: 'XS', mount: 'internal', at: [-70, 0, 0], part: 'cell-xs' },
  ],
};
