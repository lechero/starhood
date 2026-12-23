// Small craft drawn by Ryk Brown's artists, measured from the published
// sheets, or from a cover where no sheet exists. This file holds our own
// measurements. The drawings stay on the author's site.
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

type Pixel = [x: number, y: number];
// A craft known from one painting: where its landmarks fall on the picture,
// and the one size the author has given in words.
export type CoverRead = {
  source: string;
  statement: string;
  metres: number;
  scale: 'drawn' | 'inferred';
  squareFeet: number;
  nose: Pixel;
  // The top deck: the front of the glazing on the port edge, the port corner
  // at the stern, and the starboard corner at the stern.
  deck: { fore: Pixel; aft: Pixel; far: Pixel };
  // The chine straight below the port stern corner of the deck.
  chine: Pixel;
  door: { top: Pixel; bottom: Pixel };
  hatch: Pixel;
  // Where the pod on the roof starts and ends across the picture.
  dorsal: [fore: number, aft: number];
  pod: Pixel;
};

// The Seiiki has no sheet. She is on the cover of Part 2 Episode 2, seen from
// off her port bow and from above, and in no other published picture. These
// are pixels of the 1600 by 2560 original.
// The size is the author's: about 2,000 square feet for the main deck and the
// suite above the cargo bay. At 24 m the model's decks come to that. A door
// 2 m high on the cover would make her a quarter shorter, so the floor area
// governs and the door stands 2.4 m.
export const seiiki: CoverRead = {
  source: 'https://frontierssaga.com/wp-content/uploads/2016/09/Rescue-2560x1600-300dpi.jpg',
  statement: 'https://frontierssaga.com/community/general-discussion/approximate-size-of-seiiki-mirai/',
  metres: 24,
  scale: 'inferred',
  squareFeet: 2000,
  nose: [38, 1050],
  deck: { fore: [289, 868], aft: [1169, 1016], far: [874, 821] },
  chine: [1169, 1251],
  door: { top: [665, 1036], bottom: [665, 1180] },
  hatch: [675, 887],
  dorsal: [356, 712],
  pod: [1465, 1433],
};

// Reads the painting as a parallel view. The port edge of the deck runs fore
// and aft, its stern edge runs across the beam, and the flank stands upright.
// Their slopes give the angle of the view off the beam and above the deck,
// and from those the true lengths, in pixels. The painting has perspective,
// so the nose reads large and these are good to about a fifth.
export function coverView({ deck, chine, door, hatch, dorsal }: CoverRead) {
  const aft = [deck.aft[0] - deck.fore[0], deck.aft[1] - deck.fore[1]],
    port = [deck.aft[0] - deck.far[0], deck.aft[1] - deck.far[1]];
  const run = aft[1] / aft[0],
    cross = port[1] / port[0];
  const elevation = Math.asin(Math.sqrt(run * cross)),
    azimuth = Math.atan(Math.sqrt(run / cross));
  const length = aft[0] / Math.cos(azimuth);
  // A point on the deck, as fractions along it and across it from port.
  const place = ([x, y]: Pixel) => {
    const u = x - deck.fore[0],
      v = y - deck.fore[1],
      det = aft[1] * port[0] - aft[0] * port[1];
    return [(v * port[0] - u * port[1]) / det, (v * aft[0] - u * aft[1]) / det];
  };
  // The pod stands on the centreline, half the beam further from the eye.
  const along = (x: number) => (x + port[0] / 2 - deck.fore[0]) / aft[0];
  return {
    azimuth,
    elevation,
    beam: port[0] / Math.sin(azimuth) / length,
    side: (chine[1] - deck.aft[1]) / Math.cos(elevation) / length,
    door: (door.bottom[1] - door.top[1]) / Math.cos(elevation) / length,
    doorway: (door.top[0] - deck.fore[0]) / aft[0],
    hatch: place(hatch),
    dorsal: dorsal.map(along),
  };
}
