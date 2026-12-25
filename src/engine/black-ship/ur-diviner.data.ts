import type { HullSpec } from '../new-species/spec';

// The ship of the Ur Diviners. The builder is in ur-diviner.ts. Like the MAC
// platform she is taller than she is long: 400 units are her 1,000 m from tip
// to tip, `deep` in the size table is her 700 m from front to back, and so she
// lies between 140 and -140 along the keel. One metre is 0.4 units. The six
// lights on her back stand in the list of drives, though nobody knows what
// they do. Nothing of hers is in the catalog, and both rooms are empty.
export const spec: HullSpec = {
  color: 0x9a7cff,
  plume: 0x58a6ff,
  lips: -124,
  drives: [
    [0, 12, 5],
    [0, -12, 5],
    [25.6, 12, 5, -121],
    [25.6, -12, 5, -121],
  ],
  outline: [
    [196, 196, -196],
    [237, 237, -237],
    [319, 281, -334],
    [354, 313, -353],
    [340, 340, -340],
    [485, 500, -500],
    [341, 341, -341],
    [352, 347, -334],
    [319, 266, -322],
    [261, 234, -263],
    [192, 192, -192],
  ],
  alive: { turns: true },
  views: [
    { label: 'Sign on her face', pose: [122, 0, 0, 0.35, 1.35, 190] },
    { label: 'Cage and spike', pose: [0, 0, 130, 0.8, 1.1, 210] },
    { label: 'Six lights', pose: [-122, 0, 0, 2.8, 1.3, 150] },
  ],
  mounts: [
    { id: 'hollow-fore', name: 'Forward hollow', size: 'M', mount: 'internal', at: [50, 0, 0] },
    { id: 'hollow-aft', name: 'After hollow', size: 'M', mount: 'internal', at: [-50, 0, 0] },
  ],
};
