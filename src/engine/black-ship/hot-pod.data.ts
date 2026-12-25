import type { HullSpec } from '../new-species/spec';

// The hot drop pod. The builder is in hot-pod.ts. One metre is 33.3 units.
// Nothing sits on her outside: it would be torn off on the way in.
export const spec: HullSpec = {
  color: 0x8b7cc8,
  plume: 0x7a5cff,
  lips: -190,
  drives: [[0, 0, 44]],
  outline: [
    [123, 120, -120],
    [134, 134, -134],
    [155, 155, -155],
    [165, 165, -165],
    [169, 169, -169],
    [172, 172, -172],
    [177, 177, -177],
    [187, 187, -187],
    [208, 208, -208],
    [208, 208, -208],
    [130, 130, -130],
  ],
  views: [
    { label: 'Teeth', pose: [150, 0, 0, 0.45, 1.25, 230] },
    { label: 'Engine', pose: [-160, 0, 0, 2.7, 1.25, 260] },
  ],
  mounts: [
    { id: 'core', name: 'Cell of the cutter', size: 'XS', mount: 'internal', at: [-100, 0, 0], part: 'cell-xs' },
  ],
};
