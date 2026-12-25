import type { HullSpec } from '../new-species/spec';

// The jamming outpost of House Cayston. The builder is in jammer-post.ts. One
// metre is 2.5 units. The catalog has no large jammer, so the largest scanner
// sits on the crown, and a scrambler on the porch does the jamming.
export const spec: HullSpec = {
  color: 0xa86a5c,
  plume: 0x58b7ff,
  lips: -200,
  drives: [],
  outline: [
    [115, 67, -67],
    [12, 28, -15],
    [309, 186, -148],
    [234, 128, -247],
    [500, 251, -281],
    [500, 138, -281],
    [500, 251, -281],
    [238, 179, -121],
    [309, 186, -148],
    [12, 28, -15],
    [115, 67, -67],
  ],
  views: [
    { label: 'Ball of antennas', pose: [0, 0, 10, 0.7, 1.1, 420] },
    { label: 'Crew block', pose: [20, 0, -90, 0.7, 1.45, 210] },
    { label: 'Empty gun seat', pose: [0, 48, -88, 1.3, 1.1, 110] },
  ],
  mounts: [
    { id: 'jammer', name: 'Crown antenna', size: 'L', mount: 'external', at: [0, 0, 55], part: 'sensor-array' },
    { id: 'porch', name: 'Porch', size: 'S', mount: 'external', at: [71.5, 0, -89], part: 'scrambler' },
    { id: 'gun', name: 'Gun seat', size: 'S', mount: 'turret', at: [0, 47.5, -89], facing: [0, 1, 0], arc: 80, mirror: true }, // prettier-ignore
    { id: 'core', name: 'Reactor', size: 'M', mount: 'internal', at: [0, 0, 0], part: 'reactor-m' },
  ],
};
