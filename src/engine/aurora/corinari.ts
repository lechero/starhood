import type { Vec3 } from '../../lib/astro/kepler';
import { shutDoors } from '../craft/bay-kit';
import { corinariFrame as sheet } from '../craft/corinari-sheet';
import {
  between,
  close,
  flowing,
  intake,
  leg,
  loft,
  mirrored,
  near,
  onSheet,
  pen,
  plank,
  plating,
  plug,
  section,
  stationsOf,
  trace,
  type Flat,
  type Pen,
  type Profile,
  type Side,
  type Spar,
} from '../craft/hulls/eagle-kit';
import {
  cockpit,
  jet,
  lamp,
  numerals,
  openBay,
  openCockpit,
  roundel,
  sides,
  type Cockpit,
  type On,
} from '../craft/others-kit';
import { corinari as plan } from '../craft/plans/corinari';
import { gunLength } from '../gun-points';
import { black, HullBuilder, ice, navy, red, silver, slate, steel } from './mesh';
import { block, coarse, spin } from './surfaces';

// The Corinari, the strike fighter of Aurora's allies from Corinair, after the
// author's own drawing. A blunt nose widens into a low shell with a crest along
// it, and short wings droop from its sides. Each wing carries an engine right
// through it, and a fin outboard of that. Every table below is laid out as on
// a sheet: aft from the nose, out to port and up, in thousandths of a
// half-span. docs/craft/corinari.md says what was measured and what is ours.
const bone = 0xd9d2c0,
  ash = 0x8d9297,
  coal = 0x30353d,
  marigold = 0xf0a11f,
  ember = 0x9c3d1c;
const at = onSheet(sheet),
  r = sheet.unit;
type Knots = readonly (readonly number[])[];
const on = (knots: Knots, s: number, smooth = false): Flat => {
  const [, y, z] = (smooth ? flowing : between)(knots, s);
  return [y, z];
};

// ---- The body ---------------------------------------------------------------

/** Where the shell starts behind the cockpit, and where its roof ends. */
const mouthOf = 490,
  stern = 1268;
// The belly is a flat tray that rises a little from a low keel to both sides.
// Its front is an arrowhead, and behind that its flanks fall from the edge of
// the hull.
const slope = 0.15,
  keelHalf = 16,
  low = -46,
  arrow = 374;
const floorAt = (y: number) => low + slope * Math.max(0, y - keelHalf);
const keel: Knots = [
  [0, 0, 0],
  [95, 0, -22],
  [146, 0, -40],
  [200, 0, low],
  [1028, 0, low],
  [1062, 0, -33],
  [stern, 0, 94],
];
const tray: Knots = [
  [0, 0, 0],
  [95, 0.5, -22],
  [146, 3, -39.6],
  [arrow, 203, floorAt(203)],
  [1028, 231, floorAt(231)],
  [1062, 236, 0],
  [stern, 322, 97],
];
const bilge: Knots = [
  [0, 0, 0],
  [95, 1, -21.7],
  [146, 50, -16],
  [212, 97, -12],
  [285, 145, -11],
  [arrow, 203.5, floorAt(203) + 0.5],
  [arrow + 0.01, 244, 46],
  [512, 248, 46],
  [739, 250, 50],
  [1028, 254, 62],
  [stern, 338, 99],
];
/** The edge all round her, where the leading edge of the wing comes out of the nose. */
const chine: Knots = [
  [0, 0, 0],
  [12, 15, 4],
  [40, 37, 13],
  [90, 80, 21],
  [140, 120, 28],
  [190, 151, 34],
  [240, 179, 37],
  [290, 203, 40],
  [340, 226, 44],
  [arrow, 244.2, 46.2],
  [430, 262, 52],
  [447, 269, 56],
  [600, 285, 66],
  [1028, 326, 90],
  [stern, 348, 102],
];
/** The top of the band along that edge, the round of the deck, the foot of the cockpit, and the middle line. */
const band: Knots = [
  [0, 0, 0],
  [12, 11, 8],
  [40, 30, 20],
  [90, 69, 33],
  [140, 106, 46],
  [190, 136, 57],
  [240, 163, 67],
  [290, 186, 75],
  [340, 206, 82],
  [arrow, 218, 87],
  [430, 228, 91],
  [mouthOf, 230, 91],
  [530, 226, 90],
  [1028, 280, 100],
  [stern, 330, 100],
];
const deck: Knots = [
  [0, 0, 0],
  [12, 5, 9],
  [40, 15, 25],
  [90, 36, 45],
  [140, 58, 63],
  [190, 88, 79],
  [240, 118, 88],
  [290, 142, 94],
  [340, 165, 101],
  [arrow, 180, 107],
  [430, 188, 114],
  [mouthOf, 190, 118],
  [530, 188, 114],
  [1028, 190, 116],
  [stern, 200, 101],
];
const ridge: Knots = [
  [0, 0, 0],
  [12, 2, 10],
  [40, 5, 27],
  [90, 8, 51],
  [144, 12, 74],
  [200, 38, 94],
  [255, 50, 104],
  [320, 55, 111],
  [arrow, 57, 118],
  [430, 70, 125],
  [mouthOf, 110, 134],
  [530, 110, 126],
  [1028, 110, 124],
  [stern, 110, 99],
];
const spine: Knots = [
  [0, 0, 0],
  [12, 0, 10.5],
  [40, 0, 29],
  [90, 0, 53],
  [144, 0, 77],
  [200, 0, 98],
  [255, 0, 107],
  [320, 0, 114],
  [arrow, 0, 120],
  [430, 0, 126],
  [mouthOf, 0, 130],
  [530, 0, 126],
  [1028, 0, 124],
  [stern, 0, 98],
];
const marksOf = (...tables: Knots[]) =>
  [...new Set(tables.flatMap((table) => table.map((row) => row[0])))].sort((a, c) => a - c);

/** Nose, belly and the deck the shell stands on, in one skin. */
function under(b: HullBuilder) {
  const half = (s: number) =>
    trace(
      [
        on(keel, s),
        on(tray, s),
        on(bilge, s),
        on(chine, s, true),
        on(band, s, true),
        on(deck, s, true),
        on(ridge, s, true),
        on(spine, s, true),
      ],
      [-1, 0, 0, 0, 0.2, 0.42, 0.3, -1],
      4,
      false,
    );
  // The keel strip is level, and the tray rises from it to both sides.
  const keeled = (s: number): Flat[] => {
    const [first, ...rest] = half(s),
      wide = Math.min(keelHalf, rest[0][0] * 0.5);
    return [first, [wide, first[1]], ...rest];
  };
  const stations = stationsOf(marksOf(keel, tray, bilge, chine, ridge), 40);
  const rings = stations.map((s) => section(s, mirrored(keeled(s))));
  const n = rings[0].length;
  loft(b, at, rings, (i, s) => {
    const row = Math.min(i, n - 1 - i);
    if (row < 2) return s > 146 ? ash : coal;
    if (row < 6) return coal;
    return s < 46 ? marigold : s < 52 ? coal : bone;
  });
  plug(b, at, rings.at(-1)!, navy, { aft: true });
}

// The shell over the engines' plumbing: a foot on the wing, a steep side, a
// broad shoulder and the crest.
const foot: Knots = [
    [mouthOf, 275, 66],
    [660, 295, 79],
    [960, 325, 98],
    [stern, 350, 108],
  ],
  side: Knots = [
    [mouthOf, 240, 80],
    [660, 262, 92],
    [960, 297, 110],
    [1180, 325, 114],
    [stern, 338, 109],
  ],
  brow: Knots = [
    [mouthOf, 226, 118],
    [712, 257, 131],
    [960, 285, 138],
    [1190, 308, 134],
    [1230, 314, 126],
    [stern, 322, 109],
  ],
  roof: Knots = [
    [mouthOf, 186, 144],
    [712, 205, 149],
    [960, 222, 151],
    [1160, 234, 147],
    [1210, 238, 135],
    [stern, 244, 108],
  ],
  crestFoot: Knots = [
    [mouthOf, 118, 158],
    [712, 118, 161],
    [1060, 119, 165],
    [1130, 120, 156],
    [1200, 121, 130],
    [stern, 122, 105],
  ],
  crestTop: Knots = [
    [mouthOf, 61, 169],
    [712, 62, 171],
    [1060, 63, 177],
    [1120, 64, 165],
    [1200, 66, 131],
    [stern, 67, 103],
  ];
const shellHalf = (s: number) =>
  trace(
    [
      on(foot, s),
      on(side, s, true),
      on(brow, s, true),
      on(roof, s, true),
      on(crestFoot, s, true),
      on(crestTop, s, true),
      [0, on(crestTop, s, true)[1]],
    ],
    [-1, 0, 0.14, 0.3, 0, 0.1, -1],
    4,
    false,
  );
const across = (half: Flat[]): Flat[] => [
  ...half,
  ...half
    .slice(0, -1)
    .reverse()
    .map(([y, z]): Flat => [-y, z]),
];
function shell(b: HullBuilder) {
  const stations = stationsOf(marksOf(foot, side, brow, roof, crestTop), 44);
  // The lip is as thick as a plate, and the dark behind it is an intake.
  const inner = (s: number, drop: number, sunk = 0) =>
    section(s, across(shellHalf(mouthOf).map(([y, z]): Flat => [y * (1 - drop / 300), Math.max(60, z - drop - sunk)])));
  const lip = [inner(537, 8, 90), inner(534, 8), inner(mouthOf + 4, 6), inner(mouthOf - 1, 4.6), inner(mouthOf - 1, 1)];
  const rings = [
    ...lip,
    ...stations.map((s) => section(s, across(shellHalf(s)))),
    section(
      stern + 1.5,
      across(shellHalf(stern)).map(([y, z]): Flat => [y, z - 9]),
    ),
  ];
  const n = rings[0].length;
  loft(
    b,
    at,
    rings,
    (i, s, y) => {
      if (s < mouthOf - 0.9) return steel;
      if (s > stern) return navy;
      const row = Math.min(i, n - 2 - i);
      return Math.abs(y) < 64 ? bone : row < 1 ? coal : row < 3 ? ash : bone;
    },
    { open: true },
  );
}

// ---- Wings, engines and fins ---------------------------------------------------

/** The leading edge is a blunt band, and behind it the wing is a thin, flat plate. */
const slab: Profile = (c) => (c < 0.1 ? 0.8 + 2 * c : c < 0.72 ? 1 : 1 - (0.84 * (c - 0.72)) / 0.28);
/** The first rib is inside the hull, and the second is where the wing leaves it. */
const wingHeel: Spar = { le: [446, 226, 54], te: [stern, 318, 98], t: 26 },
  wingRoot: Spar = { le: [447, 270, 70], te: [stern, 348, 106], t: 35 },
  wingTip: Spar = { le: [983, 1000, -128], te: [1270, 1107, -171], t: 15 };
const along = (a: Vec3, c: Vec3, t: number) => a.map((v, i) => v + (c[i] - v) * t) as Vec3;
/** A place on the wing, as shares of its span and its chord. */
const onWing = (span: number, chord: number): Flat => {
  const [s, y] = along(along(wingRoot.le, wingTip.le, span), along(wingRoot.te, wingTip.te, span), chord);
  return [s, y];
};
function wing(b: HullBuilder, starboard: boolean) {
  plank(
    b,
    at,
    [wingHeel, wingRoot, wingTip],
    slab,
    (span, c, up) =>
      !up ? coal : span > 0.965 ? coal : c > 0.8 ? ash : span > 0.9 ? marigold : span > 0.885 ? ember : bone,
    { starboard, m: 9, cut: 62, marks: [0.1, 0.8], spans: [0.885, 0.9, 0.965], tip: 5, edge: bone },
  );
}

// The engine goes right through the wing: a round mouth behind the leading
// edge, half a barrel on the wing and a shorter one below it. The drawing hides
// where it blows, so the nozzle that stands on the wing is ours.
const engine = { y: 494, z: 20, yaw: 0.292 };
const cowl: Knots = [
  // Station, half width, height above the wing, depth below it, and how much of the slant of the mouth is left.
  [667, 118, 118, 118, 1],
  [672, 121.5, 121.5, 121, 1],
  [690, 124, 125, 122, 0.95],
  [770, 127, 130, 120, 0.8],
  [865, 128, 132, 106, 0.5],
  [925, 128, 132, 74, 0.3],
  [990, 127, 131, 28, 0.12],
  [1035, 126, 125, 16, 0.05],
  [1085, 121, 108, 12, 0],
  [1140, 113, 88, 10, 0],
];
/** How far the wing falls from the middle of the engine to a place beside it. */
const fall = (u: number) => -0.3 * u;
const cowlRing = (s: number, k = 1, aft = 0): Vec3[] => {
  const [, w, up, down, slant] = flowing(cowl, s),
    n = close() ? 48 : near() ? 32 : 16,
    // The mouth is level. Further aft the barrel stands square on the wing.
    lean = Math.min(1, Math.max(0, (s - 700) / 260));
  return Array.from({ length: n }, (_, i): Vec3 => {
    const a = (2 * Math.PI * i) / n - Math.PI / 2,
      u = Math.cos(a) * w * k,
      v = Math.sin(a) * (Math.sin(a) > 0 ? up : down) * k;
    return [
      s + aft + Math.sin(engine.yaw) * u * slant,
      engine.y + u * (1 - (1 - Math.cos(engine.yaw)) * slant),
      engine.z + v + fall(u) * lean,
    ];
  });
};
function nacelle(b: HullBuilder, s: number) {
  const starboard = s < 0,
    ring = cowlRing(667).length;
  const stations = stationsOf(
    cowl.map((row) => row[0]),
    46,
  );
  loft(
    b,
    at,
    [...stations.map((x) => cowlRing(x)), cowlRing(1140), cowlRing(1140, 0.965, 3), cowlRing(1140, 0.9, 1)],
    (i, x, y) =>
      x > 1139.5
        ? steel
        : i < ring / 4 || i >= (3 * ring) / 4
          ? coal
          : x - Math.sin(engine.yaw) * (Math.abs(y) - engine.y) < 690
            ? marigold
            : bone,
    { starboard },
  );
  const lip = cowlRing(667);
  intake(b, at, lip, { starboard, throat: 796, fan: { y: engine.y, z: engine.z, r: 108 }, trim: silver });
  plug(
    b,
    at,
    cowlRing(1140, 0.93, -74).map(([x, y, z]): Vec3 => [x, s * y, z]),
    navy,
    { aft: true },
  );
  // A flat-bottomed nozzle, so that the exhaust clears the wing behind it.
  const n = close() ? 20 : near() ? 12 : 8;
  const dee = (k: number, x: number): Vec3[] => {
    const base = 63 + (1 - k) * 20;
    return [
      ...Array.from({ length: n + 1 }, (_, i): Vec3 => {
        const a = (Math.PI * i) / n;
        const u = 86 * k * Math.cos(a);
        return [x, engine.y + u, base + fall(u) + 37 * k * Math.sin(a) ** 0.85];
      }),
      ...[-0.5, 0, 0.5].map((v): Vec3 => [x, engine.y + 86 * k * v, base + fall(86 * k * v)]),
    ];
  };
  const pass = (rings: [number, number][], paint: number, glow = 0) =>
    loft(
      b,
      at,
      rings.map(([k, x]) => dee(k, x)),
      paint,
      { starboard, glow },
    );
  pass(
    [
      [1, 1126],
      [1.03, 1146],
      [1, 1158],
    ],
    slate,
  );
  pass(
    [
      [1, 1158],
      [0.95, 1160],
      [0.91, 1156],
    ],
    marigold,
  );
  pass(
    [
      [0.91, 1156],
      [0.88, 1126],
      [0.84, 1096],
    ],
    navy,
  );
  pass(
    [
      [0.84, 1096],
      [0.8, 1078],
      [0.5, 1074],
    ],
    0x248eff,
    1,
  );
  pass(
    [
      [0.5, 1074],
      [0.01, 1074],
    ],
    ice,
    1.9,
  );
  if (!near()) return;
  for (const u of [-0.6, -0.2, 0.2, 0.6]) {
    const top = 66 + 37 * 0.86 * (1 - u * u) ** 0.42,
      [x, y, z] = at(1122, s * (engine.y + 86 * u * 0.86), (66 + top) / 2 + fall(86 * u * 0.86));
    b.box(x, y, z, 54 * r, 3.4 * r, (top - 66) * r, steel);
  }
}

// Fins on the wings, outboard of the engines. They lean out and their noses point in.
const finRoot: Spar = { le: [937, 662, -32], te: [1225, 718, -36], t: 17 },
  finTip: Spar = { le: [1030, 789, 184], te: [1252, 857, 201], t: 9 };
function fin(b: HullBuilder, s: number) {
  const starboard = s < 0,
    split = 0.72;
  const part = ({ le, te, t }: Spar, from: number, to: number, k = 1): Spar => ({
    le: along(le, te, from),
    te: along(le, te, to),
    t: t * k,
  });
  const coat = (rest: number) => (span: number, c: number) =>
    span > 0.86 ? marigold : span > 0.82 ? ember : c < 0.08 && rest === bone ? coal : rest;
  plank(
    b,
    at,
    [part(finRoot, 0, split), part(finTip, 0, split)],
    (c) => (c < 0.3 ? 0.35 + 0.65 * Math.sqrt(c / 0.3) : 1),
    coat(bone),
    { starboard, m: 7, cut: 34, marks: [0.08], spans: [0.82, 0.86], tip: 3, edge: coal },
  );
  plank(
    b,
    at,
    [part(finRoot, split + 0.016, 1, 0.9), part(finTip, split + 0.016, 1, 0.9)],
    (c) => 1.04 - 0.9 * c,
    coat(ash),
    { starboard, m: 3, cut: 40, spans: [0.82, 0.86], tip: 3, edge: coal },
  );
  const [x, y, z] = along(finTip.le, finTip.te, 0.5);
  block(b, ...at(x, s * y, z + 4), 0.34, 0.06, 0.05, s > 0 ? red : 0x3dff9a, { n: 8, glow: 2 });
}

// ---- The cockpit ------------------------------------------------------------------

/** One row of the canopy: a station, its half width, and the levels of its crown and its sill. */
const pane = (s: number, half: number, crown: number, sill: number) => [
  at(s, 0, 0)[0],
  half * r,
  (crown - sill) * r,
  (sill + sheet.rise) * r,
];
const pit: Cockpit = {
  canopy: [
    pane(500, 8, 131, 126),
    pane(460, 28, 146, 127),
    pane(405, 43, 160, 120),
    pane(334, 51, 164, 112),
    pane(299, 51, 160, 108),
    pane(255, 46, 149, 103),
    pane(205, 36, 128, 94),
    pane(170, 24, 104, 84),
    pane(146, 6, 82, 77),
  ],
  clear: [at(342, 0, 0)[0], at(152, 0, 0)[0]],
  bows: [at(299, 0, 0)[0], at(255, 0, 0)[0]],
  seats: [[at(292, 0, 0)[0], 0]],
  floor: at(0, 0, 30)[2],
  scale: 1.35,
  board: 0.6,
  trim: bone,
  frame: coal,
  helmet: marigold,
};
/** The face of the crest, between the two slits. The canopy ends at its foot. */
function hood(b: HullBuilder) {
  const rows: [s: number, half: Flat[]][] = [
    [
      466,
      [
        [84, 122],
        [60, 126],
        [30, 127],
        [0, 127],
      ],
    ],
    [
      478,
      [
        [110, 124],
        [102, 141],
        [55, 149],
        [0, 149],
      ],
    ],
    [
      489.2,
      [
        [116.5, 124],
        [116.5, 156],
        [60, 167.4],
        [0, 167.4],
      ],
    ],
    [
      500,
      [
        [116.5, 124],
        [116.5, 156],
        [60, 167.4],
        [0, 167.4],
      ],
    ],
  ];
  loft(
    b,
    at,
    rows.map(([s, half]) => section(s, across(trace(half, [-1, 0, 0.1, -1], 4, false)))),
    bone,
    { open: true },
  );
}

// ---- Guns and gear ------------------------------------------------------------------

/** A cannon in the root of each wing, where the leading edge is thickest. */
function cannon(b: HullBuilder, [x, y, z]: Vec3) {
  const muzzle = x + gunLength;
  spin(
    b,
    [muzzle, y, z],
    [
      [0.1, -0.5],
      [0.105, -0.2],
      [0.09, -0.16],
      [0.09, -0.16],
      [0.076, -0.15],
      [0.072, -0.05],
      [0.084, -0.04],
      [0.084, 0],
      [0.06, 0],
      [0.05, -0.02],
      [0.045, -0.09],
      [0, -0.09],
    ],
    (k) => (k < 3 ? coal : k < 5 ? steel : k < 8 ? ember : k < 10 ? silver : ice),
    { n: 16, glow: (k) => (k > 9 ? 1.7 : 0) },
  );
}

const legs: { top: Vec3; foot: Vec3; brace?: Vec3; size?: number }[] = [
  ...sides.map((s) => ({
    top: [-2.72, s * 1.72, 0.1] as Vec3,
    foot: [-2.95, s * 1.74, -1.575] as Vec3,
    brace: [-1.9, s * 1.72, 0.05] as Vec3,
  })),
  { top: [3.4, 0, 0], foot: [3.32, 0, -1.575], brace: [2.7, 0, -0.1] as Vec3, size: 0.92 },
];
/** Her three legs, down on the shoes that every clamp of Aurora expects. */
export function corinariGear() {
  const b = new HullBuilder();
  for (const { top, foot: shoe, ...o } of legs) leg(b, top, shoe, o);
  return b.geometry();
}

/** Where her jets blow on the port side: the two engines, and the small ones that turn her. */
export const corinariJets = {
  main: at(1158, engine.y, 78),
  lift: at(780, 530, -104),
  down: at(1046, 232, 148),
  retro: at(470, 292, 66),
  side: at(930, 622, 30),
} satisfies Record<string, Vec3>;
function lights(b: HullBuilder, s: number) {
  const mirror = ([x, y, z]: Vec3): Vec3 => [x, s * y, z];
  jet(b, mirror(corinariJets.lift), 'z', -1);
  jet(b, mirror(corinariJets.down), 'z', 1);
  jet(b, mirror(corinariJets.retro), 'x', 1, 0.07);
  jet(b, mirror(corinariJets.side), 'y', s, 0.09);
  // Red to port and green to starboard, and a white one at the stern.
  lamp(b, at(1100, s * 1047, -147), 0.22, 0.05, 0.05, s > 0 ? red : 0x3dff9a, 2);
  lamp(b, at(stern - 2, s * 200, 101), 0.05, 0.5, 0.05, 0xe7fbff, 1.4);
}

// ---- Joints and paint ----------------------------------------------------------------

const flip = (path: Flat[], s: number): Flat[] => path.map(([x, y]): Flat => [x, s * y]);
/** What the drawing shows on her skin: vents, grilles, hatches and the joints between her plates. */
function joints(top: Pen, below: Pen) {
  for (const s of sides) {
    // Two vents across each shoulder, widest where the side turns down.
    for (const [path, wide] of [
      [
        [
          [682, 140],
          [650, 182],
          [622, 216],
          [606, 246],
          [600, 253],
          [590, 260],
        ],
        11,
      ],
      [
        [
          [628, 156],
          [598, 192],
          [575, 222],
          [564, 243],
          [559, 250],
          [548, 257],
        ],
        8,
      ],
    ] as [Flat[], number][]) {
      const edge = (k: number) =>
        flip(path, s).map(([x, y], i): Flat => [x + k * wide * [0, 0.6, 1, 0.9, 0.7, 0][i], y]);
      top.plate(edge(0.5), edge(-0.5), black, { lift: 1.2, step: 7, wide: 12 });
    }
  }
  if (!near()) return;
  const draw = (ink: Pen, path: Flat[], width = 2.2, paint: number = coal, step = 16) => {
    for (const s of sides) ink.line(flip(path, s), width, paint, { step });
  };
  // The nose: two bands round the deck, a grille beside the canopy, the cover
  // of the nose cone and a hatch in front of the cockpit.
  draw(top, [
    [418, 72],
    [419, 130],
    [420, 200],
    [423, 226],
  ]);
  draw(top, [
    [331, 62],
    [338, 105],
    [341, 168],
    [352, 210],
  ]);
  for (const [x, y, aft] of [
    [347, 122, -4],
    [325, 138, 2],
  ])
    for (const s of sides)
      top.plate(
        flip(
          [
            [x + aft, 62],
            [x - 4, 84],
            [x, y],
          ],
          s,
        ),
        flip(
          [
            [x + aft + 7, 62],
            [x + 3, 84],
            [x + 1, y],
          ],
          s,
        ),
        black,
        { lift: 1.1, step: 9 },
      );
  draw(top, [
    [214, 56],
    [158, 42],
    [131, 60],
    [121, 94],
  ]);
  draw(top, [
    [186, 104],
    [148, 78],
    [140, 92],
    [176, 122],
    [186, 104],
  ]);
  top.line(
    [
      [34, 0],
      [132, 0],
    ],
    2,
    coal,
  );
  // The shell: a cover over each side of the plumbing, and one on the crest.
  for (const x of [760, 1010])
    draw(top, [
      [x, 0],
      [x, 60],
      [x + 1, 116],
      [x + 4, 214],
      [x + 6, 250],
    ]);
  draw(top, [
    [760, 166],
    [1010, 172],
  ]);
  draw(
    top,
    [
      [800, 30],
      [800, 46],
      [960, 46],
      [960, 30],
      [800, 30],
    ],
    1.8,
    ash,
  );
  // The flap along the trailing edge with its ribs, and the joint of the leading edge.
  for (const [from, to] of [
    [0.02, 0.06],
    [0.52, 0.96],
  ]) {
    draw(top, [onWing(from, 0.8), onWing(to, 0.8)]);
    draw(below, [onWing(from, 0.8), onWing(to, 0.8)], 2.2, black);
  }
  draw(top, [onWing(0.53, 0.8), onWing(0.53, 0.985)]);
  draw(top, [onWing(0.5, 0.1), onWing(0.96, 0.1)], 2, ash);
  draw(top, [onWing(0.02, 0.1), onWing(0.13, 0.1)], 2, ash);
  draw(top, [onWing(0.68, 0.14), onWing(0.68, 0.78)], 1.8, ash);
  // Hoops round the barrel of the engine, slanted as its mouth is.
  for (const hoop of [
    [
      [690, 420],
      [684, 468],
      [731, 534],
      [786, 576],
      [806, 594],
    ],
    [
      [846, 400],
      [857, 474],
      [946, 540],
      [1000, 574],
      [1030, 592],
    ],
  ] as Flat[][])
    draw(top, hoop, 2.2, coal, 7);
  // Below: the doors of the gear, and the outline of the fairing beside each engine.
  for (const s of sides) {
    below.line(
      flip(
        [
          [152, 0],
          [152, 1],
          [214, 17],
          [262, 17],
          [262, 0],
        ],
        s,
      ),
      2,
      coal,
    );
    below.line(
      flip(
        [
          [900, 204],
          [1006, 204],
          [1006, 224],
          [900, 221],
          [900, 204],
        ],
        s,
      ),
      2,
      coal,
    );
  }
  draw(below, [onWing(0.5, 0.2), onWing(0.56, 0.52), onWing(0.5, 0.78)], 2, black);
  draw(
    below,
    [
      [218, 18],
      [268, 78],
      [330, 156],
    ],
    1.8,
    coal,
  );
}

// Her colors. The drawing has none, so these are ours.
function livery(top: Pen, port: Pen, starboard: Pen) {
  // The pilot looks over a dark panel, so that the nose does not blind them.
  for (const s of sides)
    top.plate(
      flip(
        [
          [52, 1.6],
          [140, 1.6],
        ],
        s,
      ),
      flip(
        [
          [52, 5],
          [96, 12],
          [140, 15],
        ],
        s,
      ),
      coal,
      { lift: 0.5, step: 9, wide: 6 },
    );
  for (const s of sides) {
    // A flash behind each vent, and two bars on the wing beside the fin.
    for (const [from, paint] of [
      [694, marigold],
      [724, ember],
    ])
      top.plate(
        flip(
          [
            [from, 136],
            [from - 34, 184],
            [from - 58, 222],
          ],
          s,
        ),
        flip(
          [
            [from + (paint === ember ? 9 : 22), 136],
            [from - 34 + (paint === ember ? 9 : 22), 184],
            [from - 58 + (paint === ember ? 9 : 22), 222],
          ],
          s,
        ),
        paint,
        { lift: 0.9, step: 10 },
      );
    // The two small windows in the outer flank of each engine.
    const flank = s > 0 ? port : starboard;
    for (const x of [852, 886])
      flank.plate(
        [
          [x, 84],
          [x + 20, 81],
        ],
        [
          [x + 4, 56],
          [x + 24, 53],
        ],
        black,
        { lift: 1.2, step: 8, wide: 8 },
      );
    // Strips that a wingman flies by.
    top.line(
      flip(
        [
          [1016, 196],
          [1096, 200],
        ],
        s,
      ),
      6,
      ice,
      { lift: 1.5, glow: 1.2 },
    );
  }
}

/** The Corinari fighter. A parked row asks for a coarser build: see surfaces.ts. */
export function corinariGeometry(detail = 1, openBays = false) {
  return coarse(detail, () => airframe(openBays));
}

function airframe(openBays: boolean) {
  const b = new HullBuilder();
  under(b);
  shell(b);
  hood(b);
  openCockpit(b, pit);
  if (openBays) for (const bay of plan.bays) openBay(b, bay);
  for (const s of sides) {
    wing(b, s < 0);
    nacelle(b, s);
  }
  const skin = plating(b.geometry(), sheet),
    ink = (side: Side) => pen(b, at, skin, side);
  joints(ink('top'), ink('under'));
  livery(ink('top'), ink('port'), ink('starboard'));
  const marks: On = {
    z: (x, y) => ((skin('top', (sheet.nose - x) / r, y / r) ?? 0) + sheet.rise) * r,
  };
  for (const s of sides) {
    fin(b, s);
    const [u, v] = at(858, s * 218, 0);
    numerals(b, marks, '21', [u, v], 0.42, s, coal);
    const [p, q] = onWing(0.62, 0.42),
      disc = at(p, s * q, 0);
    roundel(b, marks, [disc[0], disc[1]], 0.27, 0.36, coal);
    roundel(b, marks, [disc[0], disc[1]], 0.001, 0.14, marigold);
    lights(b, s);
  }
  cockpit(b, pit);
  for (const gun of plan.guns) cannon(b, gun);
  if (!openBays) for (const bay of plan.bays) shutDoors(b, bay);
  return b.geometry();
}
