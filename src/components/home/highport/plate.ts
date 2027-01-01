// What is where in the Highport picture, in its own pixels. That picture is
// public/highport-plate.webp: the painting with its cranes, and the bridge the
// big one stood on, taken out. The dock scene moves over it, so the arms, lamps and traffic have to know where
// the sun stands, how the horizon curves, and which outlines a load passes
// behind.

export type Point = readonly [x: number, y: number];

export const PLATE = { width: 1672, height: 941 } as const;
/** What an upright phone can show of it: the copies that scripts/homepage-phone-pictures.ts cuts out. The
 * still and the plate begin so far from the left that `object-position: 5%` means the same place in both. */
export const UPRIGHT = '(max-aspect-ratio: 2/3)';
export const PHONE = { x: 35, y: 0, width: 972, height: 941 } as const;
export const PHONE_SKY = { x: 506, y: 0, width: 660, height: 700 } as const;
export const SUN: Point = [122, 604];

// The limb of the Earth is one circle, through three points of the painting.
export const LIMB = { x: 723.326, y: 5336.486, r: 4769.627 };
export const horizon = (x: number) => LIMB.y - Math.sqrt(LIMB.r ** 2 - (x - LIMB.x) ** 2);

/** How far the eye is from the picture, in pixels of the picture. */
export const EYE = 2600;
/** How much lower a thing stands for each step towards the viewer. */
export const TILT = 0.3;
const MID = { x: PLATE.width / 2, y: PLATE.height / 2 };
/** The place in the scene that shows up at x, y in the picture when it is z in front of it. y counts down. */
export function inScene(x: number, y: number, z: number): [x: number, y: number, z: number] {
  const w = 1 - z / EYE;
  return [MID.x + (x - MID.x) * w, MID.y + (y - MID.y) * w - TILT * z, z];
}

/** The ring of Highport from its far end over the sunrise to the tower. */
export const RING: Point[] = [
  [330, 556],
  [430, 545],
  [520, 534],
  [616, 525],
  [766, 521],
  [900, 522],
  [1060, 524],
  [1200, 527],
  [1330, 531],
  [1470, 540],
];

/** Red lamps on the masts. */
export const BEACONS: Point[] = [
  [616, 503],
  [766, 489],
  [1190, 500],
  [1383, 487],
  [1629, 491],
  [1526, 410],
  [355, 815],
  [213, 857],
  [137, 869],
  [65, 880],
];

/** Valves that let off steam, and the way it goes: 1 to the right, -1 to the left. */
export const VENTS: [x: number, y: number, way: number][] = [
  [1152, 742, 1],
  [300, 866, 1],
  [236, 812, -1],
  [1300, 806, 1],
  [530, 846, -1],
];

/** The blue jets under the ship. */
export const JETS: Point[] = [
  [730, 806],
  [789, 802],
];

/** Running lights, along the back of the ship and along the pier. */
export const LIGHTS: Point[][] = [
  [
    [478, 688],
    [524, 671],
    [604, 671],
    [690, 675],
    [790, 702],
    [826, 702],
  ],
  [
    [604, 872],
    [760, 862],
    [960, 850],
    [1140, 842],
  ],
  [
    [386, 862],
    [520, 858],
  ],
];

export interface Outline {
  /** How far in front of the middle of the ship it stands. */
  z: number;
  points: Point[];
}

// Loads and tools behind one of these are hidden by it.
export const OUTLINES = {
  ship: {
    z: 12,
    points: [
      [462, 692],
      [520, 672],
      [690, 676],
      [790, 703],
      [826, 703],
      [827, 698],
      [862, 697],
      [864, 704],
      [912, 710],
      [913, 704],
      [934, 704],
      [937, 692],
      [949, 690],
      [944, 686],
      [900, 684],
      [900, 676],
      [915, 672],
      [965, 676],
      [966, 680],
      [1000, 684],
      [1010, 690],
      [1012, 698],
      [1055, 702],
      [1058, 711],
      [1090, 719],
      [1091, 734],
      [1157, 735],
      [1172, 745],
      [1300, 762],
      [1300, 848],
      [1150, 860],
      [830, 836],
      [700, 800],
      [590, 768],
      [500, 722],
    ],
  },
  aft: {
    z: 12,
    points: [
      [1279, 758],
      [1296, 765],
      [1298, 762],
      [1325, 761],
      [1334, 772],
      [1368, 780],
      [1384, 786],
      [1384, 782],
      [1391, 781],
      [1392, 771],
      [1415, 770],
      [1416, 780],
      [1455, 777],
      [1672, 772],
      [1672, 941],
      [1279, 941],
    ],
  },
  west: {
    z: 12,
    points: [
      [0, 921],
      [12, 915],
      [24, 908],
      [41, 906],
      [42, 900],
      [110, 893],
      [143, 888],
      [215, 882],
      [235, 881],
      [235, 941],
      [0, 941],
    ],
  },
  pier: {
    z: 12,
    points: [
      [314, 881],
      [335, 873],
      [345, 872],
      [346, 838],
      [356, 825],
      [367, 838],
      [368, 873],
      [380, 864],
      [430, 862],
      [432, 868],
      [440, 862],
      [525, 860],
      [525, 941],
      [314, 941],
    ],
  },
} satisfies Record<string, Outline>;

// Everything built, loosely: the clouds drift behind it and the lamps are on it.
export const BUILT: Point[][] = [
  OUTLINES.ship.points,
  [
    [0, 905],
    [60, 874],
    [235, 866],
    [240, 750],
    [298, 750],
    [304, 800],
    [314, 872],
    [345, 868],
    [345, 806],
    [368, 806],
    [372, 860],
    [518, 854],
    [520, 796],
    [596, 796],
    [602, 858],
    [1000, 826],
    [1150, 826],
    [1150, 941],
    [0, 941],
  ],
  [
    [1176, 604],
    [1256, 604],
    [1296, 750],
    [1340, 756],
    [1400, 760],
    [1424, 720],
    [1424, 660],
    [1600, 636],
    [1600, 676],
    [1672, 634],
    [1672, 941],
    [1090, 941],
    [1090, 832],
    [1154, 830],
  ],
  [
    [1206, 598],
    [1480, 560],
    [1480, 590],
    [1206, 622],
  ],
  [
    [1488, 560],
    [1566, 560],
    [1566, 790],
    [1488, 790],
  ],
  [
    [1440, 400],
    [1672, 470],
    [1672, 610],
    [1480, 596],
    [1268, 620],
    [1268, 584],
    [1440, 556],
  ],
];

/** The part of a picture that `object-fit: cover` shows in a box, in its own pixels. */
export function coverCrop(box: { width: number; height: number }, focus: { x: number; y: number }) {
  const scale = Math.max(box.width / PLATE.width, box.height / PLATE.height);
  const width = box.width / scale,
    height = box.height / scale;
  return { x: (PLATE.width - width) * focus.x, y: (PLATE.height - height) * focus.y, width, height, scale };
}
