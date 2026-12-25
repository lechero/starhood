import type { HullSpec } from '../new-species/spec';

// The pirate heavy freighter. The builder is in pirate-heavy-freighter.ts. One metre is 0.2 units.
// She has the guns of a destroyer of the line, and hangars as well.
const pd = { size: 'S', mount: 'turret', part: 'pd-kinetic', group: 'Point defense' } as const;
export const spec: HullSpec = {
  color: 0x8a5a3a,
  plume: 0xff8a2c,
  lips: -200,
  drives: [
    [12.1, -23.6, 21],
    [35.7, -23.6, 19],
  ],
  outline: [
    [57, -102, -106],
    [114, 9, -106],
    [176, 36, -107],
    [176, 39, -107],
    [168, 48, -107],
    [176, 44, -107],
    [134, 113, -107],
    [138, 219, -107],
    [139, 169, -106],
    [126, 63, -98],
    [114, -31, -85],
  ],
  alive: { flickers: true },
  views: [
    { label: 'Ramp', pose: [150, 0, -20, 0.5, 1.1, 190] },
    { label: 'Boilers', pose: [40, 40, -10, 1.0, 0.95, 230] },
    { label: 'Mountain', pose: [-90, 0, 40, 0.8, 1.05, 220] },
  ],
  guest: 'tbs-pirate-fighter',
  mounts: [
    // No freight part is larger than L, so each hold takes a large frame.
    {
      id: 'hold',
      name: 'Deck hold',
      size: 'L',
      mount: 'bay',
      at: [111.43, 0, 3.57],
      up: [0, 0, 1],
      step: [-90, 0, 0],
      part: 'cargo-frame-l',
      count: 2,
    },
    { id: 'hold-side', name: 'Side hold', size: 'L', mount: 'bay', at: [111.43, 21, 3.86], up: [0, 0, 1], step: [-42, 0, 0], part: 'cargo-frame-l', count: 3, mirror: true }, // prettier-ignore
    {
      id: 'hangar',
      name: 'Hangar',
      size: 'L',
      mount: 'bay',
      at: [85.71, 0, -43.1],
      up: [0, 0, -1],
      part: 'fighter-bay',
    },
    { id: 'hangar-aft', name: 'Second hangar', size: 'L', mount: 'bay', at: [44, 0, -43.1], up: [0, 0, -1], part: 'fighter-bay' }, // prettier-ignore
    {
      id: 'landing',
      name: 'Landing bay',
      size: 'L',
      mount: 'bay',
      at: [2.86, 0, -43.1],
      up: [0, 0, -1],
      part: 'shuttle-bay',
    },
    { id: 'gun-port', name: 'Port rail battery', size: 'L', mount: 'turret', at: [-45.71, 40.71, 32.79], up: [0, 0, 1], arc: 40, part: 'rail-l', group: 'Guns' }, // prettier-ignore
    { id: 'gun-starboard', name: 'Starboard rail battery', size: 'L', mount: 'turret', at: [-45.71, -37.14, 32.79], up: [0, 0, 1], arc: 50, part: 'rail-l', group: 'Guns' }, // prettier-ignore
    { id: 'gun-aft', name: 'Aft laser', size: 'L', mount: 'turret', at: [-145.71, 0, 33.14], up: [0, 0, 1], facing: [-1, 0, 0], arc: 80, part: 'laser-l', group: 'Guns' }, // prettier-ignore
    { id: 'gun-keel', name: 'Fore keel rail battery', size: 'L', mount: 'turret', at: [134.29, 0, -45.29], up: [0, 0, -1], arc: 180, part: 'rail-l', group: 'Guns' }, // prettier-ignore
    { id: 'gun-keel-aft', name: 'Aft keel laser', size: 'L', mount: 'turret', at: [-65.7, 0, -45.29], up: [0, 0, -1], arc: 180, part: 'laser-l', group: 'Guns' }, // prettier-ignore
    { id: 'deck-fore', name: 'Fore deck rail gun', size: 'M', mount: 'turret', at: [135.71, 36.43, 4.71], facing: [0, 1, 0], arc: 90, part: 'rail-m', count: 2, step: [-20, 0, 0], mirror: true, group: 'Guns' }, // prettier-ignore
    { id: 'deck-aft', name: 'Aft deck rail gun', size: 'M', mount: 'turret', at: [52.86, 36.43, 4.71], facing: [0, 1, 0], arc: 90, part: 'rail-m', count: 2, step: [-40, 0, 0], mirror: true, group: 'Guns' }, // prettier-ignore
    { id: 'rack-stern', name: 'Stern missile cells', size: 'M', mount: 'bay', at: [-118, 20, -42.78], up: [0, 0, -1], part: 'cells-m', count: 3, step: [-12, 0, 0.36], mirror: true, group: 'Missiles' }, // prettier-ignore
    {
      id: 'rack',
      name: 'Missile cells',
      size: 'M',
      mount: 'bay',
      at: [-92.86, 0, -43.45],
      up: [0, 0, -1],
      part: 'cells-m',
    },
    { id: 'pd-one', name: 'Bow port point defense', ...pd, at: [152.86, 35.71, 5.43], up: [0, 0, 1], arc: 180 },
    { id: 'pd-two', name: 'Bow starboard point defense', ...pd, at: [152.86, -35.71, 5.43], up: [0, 0, 1], arc: 180 },
    { id: 'pd-three', name: 'Middle port point defense', ...pd, at: [65.71, 35.71, 5.43], up: [0, 0, 1], arc: 180 },
    {
      id: 'pd-four',
      name: 'Middle starboard point defense',
      ...pd,
      at: [65.71, -35.71, 5.43],
      up: [0, 0, 1],
      arc: 180,
    },
    { id: 'pd-five', name: 'Aft port point defense', ...pd, at: [-17.14, 30, 5.43], up: [0, 0, 1], arc: 180 },
    { id: 'pd-six', name: 'Aft starboard point defense', ...pd, at: [-17.14, -30, 5.43], up: [0, 0, 1], arc: 180 },
    { id: 'pd-seven', name: 'Terrace point defense', ...pd, at: [-55.71, 4.29, 69], up: [0, 0, 1], arc: 90 },
    {
      id: 'pd-eight',
      name: 'Stern port point defense',
      ...pd,
      at: [-130, 28.57, 48.6],
      up: [0, 0, 1],
      facing: [-1, 0, 0],
      arc: 180,
    },
    { id: 'pd-nine', name: 'Stern starboard point defense', ...pd, at: [-144.29, -30, 31.6], up: [0, 0, 1], facing: [-1, 0, 0], arc: 90 }, // prettier-ignore
    { id: 'pd-ten', name: 'Summit point defense', ...pd, at: [-92.86, 2.86, 90.43], up: [0, 0, 1], arc: 180 },
    {
      id: 'free-one',
      name: 'Fore port lug',
      size: 'M',
      mount: 'external',
      at: [-50, 28.57, -44.29],
      up: [0, 0, -1],
      group: 'Lugs',
    },
    {
      id: 'free-two',
      name: 'Fore starboard lug',
      size: 'M',
      mount: 'external',
      at: [-50, -28.57, -44.29],
      up: [0, 0, -1],
      group: 'Lugs',
    },
    {
      id: 'free-three',
      name: 'Aft port lug',
      size: 'M',
      mount: 'external',
      at: [-135.71, 28.57, -44.29],
      up: [0, 0, -1],
      group: 'Lugs',
    },
    {
      id: 'free-four',
      name: 'Aft starboard lug',
      size: 'M',
      mount: 'external',
      at: [-135.71, -28.57, -44.29],
      up: [0, 0, -1],
      group: 'Lugs',
    },
    { id: 'works', name: 'Workshop', size: 'M', mount: 'internal', at: [-70, 0, 10], part: 'fabricator-m' },
    { id: 'shield', name: 'Shield room', size: 'L', mount: 'internal', at: [-90, 0, 40], part: 'shield-l' },
    { id: 'core', name: 'Reactor hall', size: 'L', mount: 'internal', at: [-110, 0, -10], part: 'reactor-l' },
    {
      id: 'core-two',
      name: 'Second reactor hall',
      size: 'L',
      mount: 'internal',
      at: [-135, 0, -10],
      part: 'reactor-l',
    },
    { id: 'ftl', name: 'FTL drive room', size: 'L', mount: 'internal', at: [-60, 0, -20], part: 'ftl-l' },
  ],
};
