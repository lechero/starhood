// Small craft drawn by Ryk Brown's artists, measured from the published
// sheets. This file holds our own measurements. The drawings stay on the
// author's site.
import type { Station } from './canon-fleet';

// A corner of a wing, canard or fin: station from the nose, distance from
// the centreline and height above the waterline, in thousandths of the length.
export type Corner = [s: number, out: number, up: number];
// Root leading edge, root trailing edge, tip leading edge, tip trailing edge.
export type Surface = [Corner, Corner, Corner, Corner];
export type CraftSheet = {
  source: string;
  metres: number;
  // Overall length on the top view, fin tips included.
  pixels: number;
  scale: 'drawn' | 'inferred';
  // Half beam, crown and keel of the body every 25 thousandths from the
  // nose. Wings, canards and tail fins are left out. Keel strakes are in.
  stations: Station[];
  wing: Surface;
  // Where the wing breaks from its drooping root panel to the rising outer
  // panel: distance from the centreline and height.
  kink: [out: number, up: number];
  canard: Surface;
  fin: Surface;
  canopy: { fore: number; aft: number; half: number };
};

// The sheet shows a top, side, front and rear view and one perspective. They
// are perspective renders of one model, not true projections: the near wing
// reaches a third of a length abaft the tail in the side view, and the body
// is 35% deeper for its span in the side view than in the rear view.
// So each figure comes from the view where it lies in the picture plane:
// the planform from the top view, and the profile of everything on the
// centreline from the side view. The end views give only the gull break of
// the wing, the cant of the fins and the layout of the three drives.
// The fins stand off the centreline, towards the side view's camera. Their
// height is the side view's, cut by 13%: the rear view makes them 26% lower.
export const jungFighter: CraftSheet = {
  source:
    'https://frontierssaga.com/wp-content/uploads/2014/03/Development-Drawing-for-Website-Jung-Fighter-03-15-14.jpg',
  // No scale and no figure on the sheet. At 14 m the canopy is 1.0 m wide
  // and 3.0 m long, which seats one pilot.
  metres: 14,
  pixels: 573,
  scale: 'inferred',
  stations: [
    [24, 4, -4],
    [30, 15, -40],
    [31, 17, -48],
    [33, 20, -60],
    [35, 22, -73],
    [38, 23, -72],
    [28, 22, -50],
    [52, 28, -48],
    [52, 30, -47],
    [41, 38, -47],
    [33, 38, -45],
    [37, 42, -42],
    [41, 47, -42],
    [45, 53, -43],
    [49, 63, -43],
    [52, 78, -43],
    [57, 92, -43],
    [60, 103, -45],
    [64, 110, -45],
    [68, 113, -45],
    [72, 113, -45],
    [76, 115, -47],
    [122, 118, -47],
    [122, 118, -47],
    [122, 118, -47],
    [122, 118, -57],
    [122, 120, -57],
    [121, 128, -55],
    [120, 127, -55],
    [120, 125, -53],
    [120, 123, -60],
    [113, 122, -62],
    [98, 100, -63],
    [147, 77, -70],
    [151, 77, -77],
    [154, 77, -83],
    [156, 77, -88],
    [156, 75, -43],
  ],
  wing: [
    [522, 122, 13],
    [701, 122, 13],
    [785, 414, 16],
    [869, 432, 16],
  ],
  kink: [196, -10],
  canard: [
    [163, 45, -32],
    [227, 45, -32],
    [204, 141, -32],
    [236, 141, -32],
  ],
  fin: [
    [791, 57, 118],
    [924, 57, 70],
    [878, 80, 215],
    [1000, 80, 249],
  ],
  canopy: { fore: 318, aft: 529, half: 37 },
};
