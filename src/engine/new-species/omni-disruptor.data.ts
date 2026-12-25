import type { HullSpec } from './spec';

// 100 m, so one metre is 4 units.
export const spec: HullSpec = {
  color: 0xc9ccff,
  plume: 0xc9ccff,
  lips: -188,
  drives: [
    [33.6, 20.8, 54],
    [33.6, -20.8, 54],
  ],
  outline: [
    [1, -21, -23],
    [22, 5, -30],
    [42, 28, -38],
    [59, 48, -47],
    [96, 96, -96],
    [456, 450, -450],
    [426, 426, -426],
    [425, 425, -425],
    [139, 108, -104],
    [139, 108, -104],
    [1, -13, -15],
  ],
  views: [
    { label: 'The ring', pose: [0, 0, 0, 0.5, 1.2, 420] },
    { label: 'Jaws and masts', pose: [-120, 0, 10, 2.5, 1.1, 210] },
  ],
  mounts: [
    {
      id: 'ring-laser',
      name: 'Ring laser',
      size: 'S',
      mount: 'turret',
      at: [0, 182.4, 0],
      up: [0, 1, 0],
      arc: 170,
      part: 'pdl',
      mirror: true,
    },
    {
      id: 'trap-rack',
      name: 'Trap rack',
      size: 'S',
      mount: 'bay',
      at: [-136, 52, -20],
      up: [0, 1, 0],
      part: 'trap-rack',
      mirror: true,
      builtIn: true,
    },
    { id: 'disruptor', name: 'Warp disruptor', size: 'L', mount: 'internal', at: [0, 0, 0], part: 'disruptor' },
    { id: 'reactor', name: 'Reactor', size: 'M', mount: 'internal', at: [-104, 0, 0], part: 'reactor-m' },
    { id: 'warp-drive', name: 'Slow warp drive', size: 'M', mount: 'internal', at: [-148, 0, 0], part: 'ftl-m' },
    { id: 'jaw-mount', name: 'Jaw mount', size: 'S', mount: 'turret', at: [-140, 0, 42.4] },
  ],
};
