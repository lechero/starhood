import type { HullSpec } from '../new-species/spec';

// The civil defense fighter. The builder is in civil-fighter.ts. One metre is
// 23.5 units, so the missiles on her back are large beside her.
export const spec: HullSpec = {
  color: 0xa8433c,
  plume: 0xff8a2e,
  lips: -200,
  drives: [
    [0, -2.8, 7],
    [16.5, -2.8, 7],
    [32.9, -2.8, 7],
  ],
  outline: [
    [39, 1, -25],
    [71, 25, -52],
    [84, 56, -55],
    [91, 66, -55],
    [136, 51, -55],
    [153, 115, -55],
    [237, 105, -53],
    [293, 105, -88],
    [293, 115, -88],
    [110, 111, -42],
    [102, 12, -26],
  ],
  views: [
    { label: 'Cockpit', pose: [100, 0, 10, 0.7, 1.1, 190] },
    { label: 'Launch tubes', pose: [-30, 0, 25, 0.8, 0.75, 220] },
    { label: 'Engines', pose: [-180, 0, 0, 2.7, 1.2, 200] },
  ],
  mounts: [
    {
      id: 'gun',
      name: 'Wing root gun',
      size: 'XS',
      mount: 'fixed',
      at: [51.8, 45.2, -12.7],
      part: 'coil-xs',
      mirror: true,
    },
    {
      id: 'tube',
      name: 'Launch tube',
      size: 'XS',
      mount: 'external',
      at: [-48.2, 12.5, 11.3],
      part: 'pylon',
      mirror: true,
    },
    { id: 'shield', name: 'Shield', size: 'XS', mount: 'internal', at: [-70, 0, -8], part: 'shield-xs' },
    { id: 'core', name: 'Power cell', size: 'XS', mount: 'internal', at: [-140, 0, -4], part: 'cell-xs' },
    { id: 'mind', name: 'Drone mind', size: 'XS', mount: 'internal', at: [60, 0, -6], part: 'mind-xs' },
    { id: 'free', name: 'Belly mount', size: 'XS', mount: 'external', at: [-23.5, 0, -21.5], up: [0, 0, -1] },
  ],
};
