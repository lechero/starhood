import type { HullSpec } from './spec';

// 50 m, so 8 units to the metre.
export const spec: HullSpec = {
  color: 0xe6bd62,
  plume: 0x4fe3cd,
  lips: -200,
  drives: [[0, 1.6, 110]],
  outline: [
    [6, 8, -4],
    [11, 13, -9],
    [22, 24, -20],
    [62, 93, -55],
    [96, 67, -79],
    [122, 87, -76],
    [155, 87, -75],
    [162, 87, -94],
    [139, 97, -94],
    [65, 104, -67],
    [72, 76, -68],
  ],
  views: [
    { label: 'Cockpit', pose: [90, 0, 16, 0.6, 1, 200] },
    { label: 'Engine', pose: [-140, 0, 6, -2.5, 1.1, 260] },
  ],
  mounts: [
    {
      id: 'chin-gun',
      name: 'Chin gun',
      size: 'S',
      mount: 'turret',
      at: [32, 0, -31.5],
      up: [0, 0, -1],
      part: 'rail-s',
    },
    {
      id: 'vane-rack',
      name: 'Vane rack',
      size: 'XS',
      mount: 'external',
      at: [-60, 48, -5],
      up: [0, 0, -1],
      part: 'pylon',
      mirror: true,
    },
    { id: 'sensors', name: 'Sensor array', size: 'M', mount: 'external', at: [-36, 0, 32.5], part: 'sensor-suite' },
    { id: 'reactor', name: 'Reactor', size: 'S', mount: 'internal', at: [-128, 0, 2], part: 'reactor-s' },
    { id: 'warp-drive', name: 'Warp drive', size: 'S', mount: 'internal', at: [-60, 0, 0], part: 'ftl-s' },
    { id: 'shield', name: 'Shield generator', size: 'S', mount: 'internal', at: [0, 0, 0], part: 'shield-s' },
    // Free: a stud on the skid, for flares or a second seeker.
    { id: 'skid-stud', name: 'Skid fitting', size: 'XS', mount: 'external', at: [-90, 0, -38.2], up: [0, 0, -1] },
  ],
};
