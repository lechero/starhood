import { fieldHangar } from '../bay-rows';
import type { HullSpec } from '../new-species/spec';

// The Cayston corvette. The builder is in cayston-corvette.ts. One metre is half a unit.
export const spec: HullSpec = {
  color: 0xb9705c,
  plume: 0x58b7ff,
  lips: -200,
  drives: [
    [24, 9.5, 16],
    [24, -14.5, 16],
    [0, 9.5, 16],
    [0, -14.5, 16],
  ],
  outline: [
    [22, 15, -28],
    [117, 64, -79],
    [121, 70, -79],
    [119, 71, -80],
    [121, 70, -78],
    [120, 66, -79],
    [123, 79, -81],
    [117, 70, -80],
    [117, 70, -80],
    [106, 57, -70],
    [84, 48, -60],
  ],
  views: [
    { label: 'Muzzle', pose: [180, 0, 0, 0.5, 1.3, 130] },
    { label: 'Bridge and masts', pose: [6, 0, 34, 0.9, 1.05, 130] },
    { label: 'Engines', pose: [-180, 0, 0, 2.6, 1.15, 150] },
  ],
  bays: fieldHangar(800, { s: 592, y: 92, z: -12, w: 42, h: 17, deep: 40, rim: 3 }),
  guest: 'tbs-raptor',
  mounts: [
    { id: 'spine', name: 'Spinal rail gun', size: 'XL', mount: 'fixed', at: [110.6, 0, -9.25], part: 'rail-xl' }, // prettier-ignore
    { id: 'laser-bow', name: 'Forward heavy laser', size: 'L', mount: 'turret', at: [133, 0, 28.5], part: 'laser-l' },
    { id: 'laser-deck', name: 'Bridge heavy laser', size: 'L', mount: 'turret', at: [73, 0, 28.5], part: 'laser-l' },
    { id: 'laser-stern', name: 'After heavy laser', size: 'L', mount: 'turret', at: [-102, 0, 28.5], facing: [-1, 0, 0], part: 'laser-l' }, // prettier-ignore
    { id: 'plasma', name: 'Broadside plasma cannon', size: 'L', mount: 'fixed', at: [91, 21.5, -12.7], facing: [0, 1, 0], part: 'plasma-l', count: 2, step: [-125, 0, 0], mirror: true }, // prettier-ignore
    { id: 'pd-flank', name: 'Flank point defense', size: 'S', mount: 'turret', at: [158, 48, 13.5], up: [0, 1, 0], part: 'pd-kinetic', count: 3, step: [-146, 0, 0], mirror: true }, // prettier-ignore
    { id: 'pd-keel', name: 'Keel point defense', size: 'S', mount: 'turret', at: [14, 23, -33], up: [0, 0, -1], part: 'pd-kinetic', mirror: true }, // prettier-ignore
    { id: 'counter', name: 'Counter missile bed', size: 'S', mount: 'bay', at: [20, 28, 26.8], part: 'counter-tubes', count: 2, step: [-12, 0, 0], mirror: true }, // prettier-ignore
    { id: 'antenna', name: 'Antenna deck', size: 'M', mount: 'external', at: [-37, 0, 31.5], part: 'sensor-suite' },
    { id: 'shuttle', name: 'Shuttle bay', size: 'M', mount: 'bay', at: [-96, 0, -6], part: 'shuttle-bay', builtIn: true }, // prettier-ignore
    { id: 'free', name: 'Quarterdeck bed', size: 'M', mount: 'external', at: [-143, 17, 26.5], mirror: true },
    // One old shield is too small for 800 m, so she has two.
    {
      id: 'shield',
      name: 'Shield room',
      size: 'M',
      mount: 'internal',
      at: [40, 0, 4],
      part: 'shield-m',
      count: 2,
      step: [-130, 0, 0],
    },
    { id: 'core', name: 'Reactor room', size: 'M', mount: 'internal', at: [-60, 0, 0], part: 'reactor-m' },
    { id: 'ftl', name: 'FTL drive chamber', size: 'L', mount: 'internal', at: [-140, 0, 0], part: 'ftl-l' },
  ],
};
