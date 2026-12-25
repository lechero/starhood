import type { HullSpec } from '../new-species/spec';

// The container of biowaste. The builder is in waste-container.ts. She has no
// drive and nothing to mount a part on: the hauler holds on to her stern.
// One metre is 10 units.
export const spec: HullSpec = {
  color: 0x9aa648,
  plume: 0x58b7ff,
  lips: -200,
  drives: [],
  outline: [
    [150, 150, -150],
    [150, 150, -150],
    [150, 150, -150],
    [150, 152, -150],
    [150, 157, -150],
    [150, 157, -150],
    [150, 157, -150],
    [150, 150, -150],
    [150, 151, -150],
    [150, 150, -150],
    [150, 150, -150],
  ],
  views: [
    { label: 'Doors', pose: [190, 20, -10, 0.5, 1.25, 240] },
    { label: 'Relief valve', pose: [50, 0, 60, 0.9, 0.8, 170] },
    { label: 'Stern', pose: [-190, 0, 0, 2.6, 1.3, 250] },
  ],
  mounts: [],
};
