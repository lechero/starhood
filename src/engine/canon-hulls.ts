import type { Vec3 } from '../lib/astro/kepler';
import { black, gold, HullBuilder, ice, navy, pearl, silver, slate, steel, white } from './aurora/mesh';
import { sides } from './aurora/shell';
import {
  bastionGuns,
  bastionReach,
  bastionSpacing,
  canonGuns,
  citadelGuns,
  citadelReach,
  citadelSpacing,
  gunReach,
} from './fleet-arsenal';
import type { CanonHull } from './canon-fleet';

// Hulls drawn on the author's concept sheets. Each is 400 units long, bow at
// x = 200, with +Y to port. Positions below are thousandths of the length, so
// they read straight off the stations in canon-fleet.ts.
const U = 0.4;
const at = (s: number) => 200 - s * U;
const cobalt = 0x24489a,
  royal = 0x3865bd,
  bone = 0xdde4ec,
  ink = 0x2b467c,
  gunmetal = 0x7f8b99,
  iron = 0x4c5968;

type Knot = [s: number, half: number, top: number, bottom: number];

// Monotone between knots, so flat decks stay flat.
function ease(knots: number[][], s: number) {
  let i = 1;
  while (i < knots.length - 1 && knots[i][0] < s) i++;
  const a = knots[i - 1],
    b = knots[i],
    t = Math.min(1, Math.max(0, (s - a[0]) / (b[0] - a[0])));
  const slope = (j: number, k: number) => {
    const l = knots[j - 1],
      m = knots[j],
      r = knots[j + 1];
    if (!l || !r) return (b[k] - a[k]) / (b[0] - a[0]);
    const p = (m[k] - l[k]) / (m[0] - l[0]),
      q = (r[k] - m[k]) / (r[0] - m[0]);
    return p * q > 0 ? (2 * p * q) / (p + q) : 0;
  };
  const d = b[0] - a[0];
  return a.map((_, k) => {
    if (!k) return s;
    const u = 1 - t;
    return (
      a[k] * u * u * (1 + 2 * t) + b[k] * t * t * (1 + 2 * u) + d * t * u * (u * slope(i - 1, k) - t * slope(i, k))
    );
  });
}

// Plate sections: flat deck, chamfered shoulder, upright side, tucked keel.
const plate = (s: number, half: number, top: number, bottom: number, y = 0, deck = 0.58, keel = 0.5): Vec3[] => {
  const h = top - bottom,
    hi = top - h * 0.27,
    lo = bottom + h * 0.3;
  return (
    [
      [-half * keel, bottom],
      [half * keel, bottom],
      [half, lo],
      [half, hi],
      [half * deck, top],
      [-half * deck, top],
      [-half, hi],
      [-half, lo],
    ] as const
  ).map(([v, z]): Vec3 => [at(s), (y + v) * U, z * U]);
};
function plated(b: HullBuilder, knots: Knot[], paint: number, y = 0, deck?: number, keel?: number) {
  b.loft(
    knots.map(([s, w, t, k]) => plate(s, w, t, k, y, deck, keel)),
    paint,
    slate,
  );
}

// Round sections share one patch, so the plating stays smooth around the hull.
// The chine sets where the beam is widest and n squares off the shoulders.
const oval = (s: number, half: number, top: number, bottom: number, chine: number, n: number, y = 0): Vec3[] =>
  Array.from({ length: 33 }, (_, i) => {
    const a = (i * Math.PI) / 16,
      c = Math.cos(a),
      v = Math.sin(a);
    const z = chine + (v > 0 ? top - chine : chine - bottom) * Math.sign(v) * Math.abs(v) ** (2 / n);
    return [at(s), (y + half * Math.sign(c) * Math.abs(c) ** (2 / n)) * U, z * U];
  });
function skin(b: HullBuilder, knots: number[][], from: number, to: number, paint: number, n = 2.6, y = 0, swell = 0) {
  const steps = Math.max(2, Math.ceil((to - from) / 13));
  const rings = Array.from({ length: steps + 1 }, (_, i) => {
    const [s, w, top, bottom, chine] = ease(knots, from + ((to - from) * i) / steps);
    return oval(s, w + swell, top + swell, bottom - swell, chine, n, y);
  });
  b.patch(rings, paint);
  for (const ring of [rings[0], rings.at(-1)!]) {
    const z = (ring[8][2] + ring[24][2]) / 2;
    b.patch([ring, ring.map((): Vec3 => [ring[0][0], y * U, z])], paint);
  }
}

const block = (
  b: HullBuilder,
  s0: number,
  s1: number,
  y: number,
  w: number,
  z0: number,
  z1: number,
  paint: number,
  glow = 0,
) => b.box(at((s0 + s1) / 2), y * U, ((z0 + z1) / 2) * U, (s1 - s0) * U, w * U, (z1 - z0) * U, paint, glow);

// Raised deck armor with a sloping edge.
function hatch(
  b: HullBuilder,
  s0: number,
  s1: number,
  y: number,
  half: number,
  z: number,
  rise: number,
  paint: number,
) {
  const ring = (inset: number, h: number): Vec3[] => [
    [at(s0 + inset), (y - half + inset) * U, h * U],
    [at(s1 - inset), (y - half + inset) * U, h * U],
    [at(s1 - inset), (y + half - inset) * U, h * U],
    [at(s0 + inset), (y + half - inset) * U, h * U],
  ];
  b.loft([ring(0, z - 6), ring(0, z), ring(rise, z + rise)], paint);
}

function drive(b: HullBuilder, y: number, z: number, r: number, depth: number, glow: number, end = 1000) {
  const bell = (profile: number[][], paint: number, light = 0) =>
    b.lathe(at(end), y * U, z * U, profile, paint, light, 'x', 24);
  const R = r * U;
  bell(
    [
      [R * 0.8, 0],
      [R, 0],
      [R, depth * 0.3],
      [R * 1.12, depth * 0.42],
      [R * 1.12, depth],
      [R * 0.7, depth * 1.2],
    ],
    iron,
  );
  bell(
    [
      [R * 0.8, 0],
      [R * 0.56, depth * 0.55],
      [0, depth * 0.55],
    ],
    slate,
  );
  bell(
    [
      [R * 0.74, 0.3],
      [R * 0.5, depth * 0.5],
      [0, depth * 0.5],
    ],
    glow,
    2,
  );
  for (const x of [0.1, 0.55, 0.85])
    bell(
      [
        [R * 1.17, depth * x],
        [R * 1.17, depth * (x + 0.08)],
      ],
      gunmetal,
    );
}

// A twin mount in model units. The barrels end at gunReach ahead of the pivot.
function turret(b: HullBuilder, [x, y, z]: Vec3, size: number, paint: number, trim: number, aft = false) {
  const f = aft ? -1 : 1;
  b.lathe(
    x,
    y,
    z,
    [
      [size * 0.95, -size],
      [size * 0.95, size * 0.12],
      [size * 0.8, size * 0.24],
      [0, size * 0.24],
    ],
    iron,
    0,
    'z',
    20,
  );
  const ring = (u: number, w: number, h: number): Vec3[] => [
    [x + f * u * size, y - w * size, z + 0.2 * size],
    [x + f * u * size, y + w * size, z + 0.2 * size],
    [x + f * u * size, y + w * 0.7 * size, z + h * size],
    [x + f * u * size, y - w * 0.7 * size, z + h * size],
  ];
  b.loft([ring(-0.85, 0.5, 0.65), ring(-0.35, 0.72, 0.92), ring(0.35, 0.72, 0.86), ring(0.85, 0.42, 0.56)], paint);
  b.box(x - f * size * 0.2, y, z + size * 0.93, size * 0.6, size * 0.2, size * 0.1, trim, 1.4);
  for (const s of sides) {
    const barrel = (from: number, to: number, r: number, color: number) =>
      b.lathe(
        x + f * from * size,
        y + s * 0.26 * size,
        z + 0.5 * size,
        [
          [0, 0],
          [r * size, 0],
          [r * size, f * (to - from) * size],
          [0, f * (to - from) * size],
        ],
        color,
        0,
        'x',
        10,
      );
    barrel(0.6, 1.35, 0.15, iron);
    barrel(1.35, gunReach, 0.085, gunmetal);
    barrel(gunReach - 0.28, gunReach - 0.05, 0.125, iron);
  }
}

// Lit ports in a shallow dark strip along the side.
function ports(b: HullBuilder, s0: number, s1: number, y: number, z: number, n: number, light = ice) {
  const out = Math.sign(y);
  block(b, s0, s1, y, 2.4, z - 3, z + 3, black);
  for (let i = 0; i < n; i++) {
    const s = s0 + ((i + 0.5) * (s1 - s0)) / n;
    const w = ((s1 - s0) / n) * 0.27;
    if (i % 5 !== 3) block(b, s - w, s + w, y + out * 1.2, 0.8, z - 1.2, z + 1.2, i % 7 === 2 ? gold : light, 1.5);
  }
}

// Exposed pistons in the notch ahead of the aft armor.
function machinery(b: HullBuilder, s: number, y: number, z0: number, z1: number) {
  block(b, s - 24, s + 24, y * 0.86, Math.abs(y) * 0.2, z0, z1, slate);
  for (const u of [-12, 12]) {
    b.lathe(
      at(s + u),
      y * U,
      z0 * U,
      [
        [0, 0],
        [3.4, 0],
        [3.4, (z1 - z0) * 0.24],
        [2.3, (z1 - z0) * 0.26],
        [2.3, (z1 - z0) * 0.4],
        [0, (z1 - z0) * 0.4],
      ],
      gunmetal,
      0,
      'z',
      14,
    );
  }
  for (let i = 0; i < 6; i++) {
    const z = z0 + ((z1 - z0) * (i + 0.5)) / 6;
    block(b, s - 20, s + 20, y + Math.sign(y), 9, z - 2, z + 1.5, i % 2 ? iron : gunmetal);
  }
}

// The castle, side armor and engine block shared by both Defender builds.
function stern(b: HullBuilder, heavy: boolean) {
  const crown = heavy ? 130 : 122;
  // The later build stops short so its docking spar stands clear.
  const end = heavy ? 966 : 1000;
  plated(
    b,
    [
      ...((heavy
        ? [
            [646, 140, 106, -84],
            [674, 140, 130, -86],
          ]
        : [
            [575, 118, 79, -84],
            [600, 137, 87, -86],
            [650, 144, 105, -86],
            [664, 144, 112, -86],
            [674, 128, 116, -86],
          ]) as Knot[]),
      [720, 128, crown, -88],
      [925, 128, crown, -90],
      [heavy ? 942 : 952, 118, crown - 4, heavy ? -66 : -80],
      [heavy ? 956 : 972, 94, crown - 8, -44],
      ...((heavy ? [] : [[980, 88, crown - 14, -40]]) as Knot[]),
    ],
    silver,
    0,
    0.66,
  );
  for (const s of sides) {
    // One slab a side. Its lower half hangs clear of the core like a skirt.
    const slab = (u: number, out: number, top: number, foot: number): Vec3[] =>
      [
        [96, top - 4],
        [out * 0.8, top - 10],
        [out, top - 52],
        [out, foot + 24],
        [out * 0.9, foot],
        [96, foot + 8],
      ].map(([y, z]): Vec3 => [at(u), s * y * U, z * U]);
    b.loft(
      heavy
        ? [slab(690, 150, 122, -50), slab(762, 184, 134, -88), slab(800, 178, 134, -88), slab(930, 148, 126, -76)]
        : [slab(700, 146, 118, -44), slab(768, 177, 126, -74), slab(806, 174, 126, -76), slab(958, 137, 122, -68)],
      heavy ? gunmetal : pearl,
      slate,
    );
    b.loft(
      [
        slab(heavy ? 742 : 748, heavy ? 180 : 171, 136, 66),
        slab(790, heavy ? 185 : 177, 138, 70),
        slab(905, heavy ? 155 : 152, 134, 70),
      ],
      steel,
      slate,
    );
    machinery(b, heavy ? 672 : 690, s * 138, -46, 62);
    for (let i = 0; i < 5; i++)
      block(b, 800 + i * 27, 816 + i * 27, s * (164 - i * 5), 14, 0, 46, i % 2 ? iron : slate);
    ports(b, 806, 872, s * (heavy ? 171 : 168), -24, 8);
    drive(b, s * 34, heavy ? 44 : 36, 26, 13, ice, end);
    drive(b, s * 78, heavy ? 34 : 26, 19, 11, ice, end);
    block(b, end - 54, end - 16, s * 78, 44, 4, 64, iron);
    block(b, 905, 938, s * 74, 40, -84, -34, slate);
    for (let i = 0; i < 3; i++) block(b, 908 + i * 10, 914 + i * 10, s * 74, 34, -88, -84, gunmetal);
    block(b, 700, 706, s * 104, 6, 96, 104, 0xff6248, 2);
  }
  block(b, end - 60, end - 15, 0, 128, -4, 98, iron);
}

// UES Defender: a sharp wedge with a raised bridge, a ribbed spine and guns
// along the waist.
function defender(b: HullBuilder) {
  plated(
    b,
    [
      [0, 3, 21, 17],
      [25, 37, 34, -12],
      [50, 51, 44, -34],
      [100, 80, 62, -50],
      [150, 91, 74, -56],
      [185, 104, 80, -58],
      [212, 104, 80, -58],
      [232, 86, 78, -60],
      [300, 94, 76, -62],
      [340, 101, 76, -62],
      [500, 101, 76, -62],
      [580, 104, 78, -66],
    ],
    silver,
    0,
    0.5,
    0.6,
  );
  stern(b, false);
  // Chin armor, waist collar and the long keel magazine.
  plated(
    b,
    [
      [66, 26, -10, -66],
      [100, 44, -12, -85],
      [278, 44, -14, -86],
      [296, 36, -20, -62],
    ],
    slate,
  );
  plated(
    b,
    [
      [488, 100, 56, -40],
      [506, 116, 66, -52],
      [585, 124, 70, -60],
      [612, 118, 66, -56],
    ],
    pearl,
    0,
    0.76,
  );
  plated(
    b,
    [
      [418, 52, -30, -66],
      [462, 70, -30, -118],
      [754, 72, -30, -120],
      [800, 60, -40, -92],
    ],
    slate,
  );
  const dome = [
    [98, 6, 58, 40, 50],
    [128, 38, 88, 40, 56],
    [165, 54, 106, 40, 60],
    [200, 58, 114, 40, 62],
    [232, 50, 110, 40, 62],
    [262, 26, 92, 40, 60],
  ];
  skin(b, dome, 98, 262, pearl, 2.3);
  skin(b, dome, 158, 170, navy, 2.3, 0, 0.8);
  for (let i = -3; i <= 3; i++) block(b, 157, 159, i * 12, 5, 86 - Math.abs(i) * 4, 92 - Math.abs(i) * 4, ice, 1.6);
  skin(
    b,
    [
      [236, 30, 78, 40, 60],
      [280, 38, 83, 40, 62],
      [560, 38, 83, 40, 62],
      [600, 30, 82, 40, 62],
    ],
    236,
    600,
    pearl,
    3,
  );
  for (let i = 0; i < 11; i++) block(b, 292 + i * 25, 296 + i * 25, 0, 66, 76, 84.4, i % 4 ? steel : navy);
  // The glazed glacis rises to the castle deck.
  hatch(b, 612, 676, 0, 62, 92, 4, steel);
  hatch(b, 712, 938, 0, 66, 122, 5, pearl);
  for (const s of sides) {
    hatch(b, 724, 818, s * 31, 26, 126, 3, silver);
    hatch(b, 830, 926, s * 31, 26, 126, 3, silver);
    hatch(b, 728, 926, s * 92, 20, 119, 4, steel);
    // Waist armor, with the small-craft bays tucked underneath.
    plated(
      b,
      [
        [150, 4, 34, -6],
        [174, 14, 40, -20],
        [206, 16, 40, -22],
        [226, 4, 30, -10],
      ],
      gunmetal,
      s * 88,
    );
    plated(
      b,
      [
        [284, 4, 26, -24],
        [330, 11, 34, -34],
        [440, 11, 34, -34],
        [486, 6, 28, -26],
      ],
      steel,
      s * 91,
    );
    for (const [s0, s1, z] of [
      [300, 340, 44],
      [352, 480, 44],
    ])
      ports(b, s0, s1, s * 101, z, Math.round((s1 - s0) / 9));
    ports(b, 176, 206, s * 104, 8, 4);
    for (let i = 0; i < 6; i++) {
      block(b, 345 + i * 22, 361 + i * 22, s * 70, 10, 52, 71, i % 2 ? steel : slate);
      block(b, 476 + i * 44, 508 + i * 44, s * 71, 6, -106, -56, i % 2 ? iron : steel);
    }
    block(b, 34, 60, s * 34, 5, -2, 2, ice, 1.6);
    block(b, 512, 588, s * 121, 8, -6, 0, gold, 0.9);
  }
  for (const mount of canonGuns.defender) turret(b, mount, 5.2, gunmetal, gold);
  for (const s of [460, 505, 548]) for (const y of sides) turret(b, [at(s), y * 62 * U, 80 * U], 3.2, steel, ice);
}

// UES Intrepid: the same engine block behind three stepped armor boxes.
function intrepid(b: HullBuilder) {
  plated(
    b,
    [
      [0, 7, -30, -49],
      [22, 50, 48, -72],
      [80, 84, 76, -76],
      [128, 104, 104, -92],
    ],
    silver,
    0,
    0.42,
    0.7,
  );
  plated(
    b,
    [
      [122, 104, 104, -94],
      [160, 104, 112, -94],
      [330, 106, 110, -92],
      [350, 106, 105, -80],
      [418, 106, 92, -80],
    ],
    silver,
    0,
    0.62,
  );
  stern(b, true);
  // Belt, waist and hangar boxes. Each overlaps the one ahead.
  plated(
    b,
    [
      [386, 118, 88, -78],
      [404, 142, 90, -98],
      [424, 151, 82, -112],
      [572, 151, 82, -112],
      [584, 144, 78, -104],
    ],
    gunmetal,
    0,
    0.8,
  );
  plated(
    b,
    [
      [560, 140, 86, -100],
      [578, 150, 100, -112],
      [660, 148, 104, -116],
      [676, 138, 118, -100],
    ],
    silver,
    0,
    0.82,
  );
  plated(
    b,
    [
      [428, 60, -60, -110],
      [448, 78, -60, -134],
      [664, 78, -60, -135],
      [860, 62, -60, -120],
      [905, 50, -60, -101],
    ],
    slate,
  );
  plated(
    b,
    [
      [18, 34, -44, -72],
      [60, 66, -44, -76],
      [120, 76, -50, -95],
      [328, 78, -50, -95],
      [350, 76, -50, -80],
    ],
    slate,
  );
  hatch(b, 140, 252, 0, 30, 110, 4, pearl);
  hatch(b, 262, 380, 0, 30, 104, 4, pearl);
  hatch(b, 836, 892, 0, 46, 136, 9, silver);
  hatch(b, 588, 656, 0, 52, 101, 5, navy);
  hatch(b, 598, 646, 0, 42, 104, 4, steel);
  hatch(b, 706, 932, 0, 82, 130, 6, gunmetal);
  hatch(b, 420, 566, 0, 34, 81, 4, pearl);
  for (const s of sides) {
    hatch(b, 136, 326, s * 46, 11, 107, 4, steel);
    plated(
      b,
      [
        [192, 6, 74, 6],
        [214, 18, 84, -14],
        [380, 18, 76, -16],
        [400, 14, 66, -10],
      ],
      gunmetal,
      s * 107,
    );
    // Recessed gun trays on the castle deck.
    hatch(b, 730, 806, s * 36, 18, 137, 3, navy);
    for (const u of [744, 782]) {
      b.lathe(
        at(u),
        s * 36 * U,
        139 * U,
        [
          [4.6, 0],
          [4.2, 1.2],
          [2.6, 2.4],
          [0, 2.8],
        ],
        steel,
        0,
        'z',
        20,
      );
    }
    block(b, 736, 800, s * 36, 3, 139, 141, ice, 1.2);
    hatch(b, 418, 566, s * 78, 9, 81, 3, steel);
    ports(b, 36, 96, s * 78, -14, 7);
    ports(b, 220, 384, s * 126, 46, 18);
    ports(b, 432, 562, s * 151, 24, 14);
    ports(b, 586, 656, s * 150, 34, 8);
    for (let i = 0; i < 4; i++) {
      // Launch doors along the armor belt.
      const u = 430 + i * 34;
      block(b, u, u + 27, s * 150, 5, -62, -14, slate);
      block(b, u + 3, u + 24, s * 152, 3, -56, -20, black);
      block(b, u + 4, u + 23, s * 153, 2, -23, -21, gold, 1.5);
    }
    for (let i = 0; i < 5; i++) block(b, 596 + i * 13, 603 + i * 13, s * 150, 6, -70, -4, i % 2 ? iron : steel);
    block(b, 34, 52, s * 55, 6, 20, 26, ice, 1.6);
    block(b, 408, 414, s * 138, 8, 62, 70, 0xff6248, 2);
  }
  // A docking spar runs aft over the drives.
  block(b, 905, 1000, 0, 24, 76, 88, gunmetal);
  block(b, 996, 1000, 0, 14, 79, 85, ice, 1.5);
  b.box(at(824), 0, 145 * U, 0.8, 0.8, 7, pearl);
  for (const mount of canonGuns.intrepid) turret(b, mount, 5.4, gunmetal, gold);
  for (const s of [446, 540]) for (const y of sides) turret(b, [at(s), y * 60 * U, 90 * U], 3.4, steel, ice);
}

// Takaran cruiser: a smooth white hull with a knife bow, two cobalt belts and
// a citadel amidships.
function cruiser(b: HullBuilder) {
  // Half beam, crown, keel and the height of the widest point.
  const hull = [
    [14, 4, 38, 33, 36],
    [26, 48, 39, -7, 30],
    [50, 71, 40, -18, 28],
    [75, 86, 42, -28, 26],
    [100, 98, 46, -36, 24],
    [150, 123, 53, -50, 18],
    [200, 144, 57, -58, 14],
    [260, 162, 62, -66, 10],
    [313, 165, 66, -72, 8],
    [400, 158, 72, -84, 6],
    [446, 156, 72, -88, 6],
    [560, 166, 70, -88, 6],
    [640, 176, 68, -90, 6],
    [720, 172, 64, -94, 6],
    [800, 173, 61, -96, 6],
    [850, 168, 61, -92, 8],
    [900, 154, 61, -78, 12],
    [950, 137, 58, -52, 20],
    [975, 110, 54, -8, 28],
    [986, 86, 48, 8, 30],
  ];
  skin(b, hull, 14, 313, bone);
  skin(b, hull, 313, 446, cobalt, 2.6, 0, 2.4);
  skin(b, hull, 446, 760, bone);
  skin(b, hull, 760, 836, cobalt, 2.6, 0, 2.4);
  skin(b, hull, 836, 986, bone);
  // Ventral blisters.
  skin(
    b,
    [
      [96, 20, -20, -40, -30],
      [128, 62, -10, -71, -36],
      [158, 82, -10, -89, -40],
      [225, 78, -10, -88, -42],
      [286, 34, -20, -72, -46],
    ],
    96,
    286,
    royal,
    2.2,
  );
  skin(
    b,
    [
      [578, 50, -30, -80, -50],
      [622, 108, -20, -103, -52],
      [672, 124, -20, -125, -56],
      [735, 124, -20, -120, -58],
      [800, 104, -20, -108, -58],
      [866, 50, -30, -96, -60],
    ],
    578,
    866,
    royal,
    2.2,
  );
  skin(
    b,
    [
      [862, 120, 0, -86, -30],
      [905, 132, 26, -76, -20],
      [955, 122, 30, -50, -8],
      [984, 84, 26, -14, 6],
    ],
    862,
    984,
    cobalt,
    2.6,
  );
  // The hump behind the bow and its slatted deck.
  skin(
    b,
    [
      [172, 30, 56, 20, 40],
      [214, 74, 66, 20, 44],
      [256, 92, 72, 20, 46],
      [312, 98, 74, 20, 48],
    ],
    172,
    312,
    white,
    3.2,
  );
  plated(
    b,
    [
      [322, 98, 74, 50],
      [350, 106, 77, 50],
      [430, 106, 88, 50],
      [444, 102, 80, 50],
    ],
    navy,
    0,
    0.86,
  );
  for (let i = 0; i < 5; i++)
    block(b, 352 + i * 15, 359 + i * 15, 0, 170, 74 + i * 2, 80 + i * 2, i % 3 ? cobalt : royal);
  hatch(b, 448, 536, 0, 104, 79, 6, bone);
  hatch(b, 462, 522, 0, 42, 84, 4, white);
  hatch(b, 552, 712, 0, 104, 84, 9, bone);
  hatch(b, 572, 694, 0, 72, 92, 8, white);
  hatch(b, 716, 752, 0, 72, 70, 5, steel);
  block(b, 537, 551, 0, 206, 60, 76, slate);
  for (const [s, base, tall] of [
    [490, 88, 40],
    [635, 100, 60],
  ]) {
    const mast = (r: number[][], paint: number, glow = 0) => b.lathe(at(s), 0, base * U, r, paint, glow, 'z', 14);
    mast(
      [
        [4.2, -1],
        [3.8, 2.6],
        [2.2, 3.6],
        [2.4, 7],
        [1, 8],
        [0.45, tall * U],
        [0, tall * U],
      ],
      pearl,
    );
    mast(
      [
        [2.5, 4.6],
        [2.5, 5.6],
      ],
      ice,
      1.6,
    );
  }
  for (let i = -4; i <= 4; i++) block(b, 569.4, 572, i * 14, 8, 94, 97, ice, 1.7);
  for (const s of sides) {
    // Fairings lead into the gun sponsons and taper off again behind them.
    const pod = (u: number, inn: number, out: number, top: number, foot: number): Vec3[] =>
      [
        [inn, top],
        [out - 16, top],
        [out, top - 16],
        [out, foot + 22],
        [out - 26, foot],
        [inn, foot],
      ].map(([y, z]): Vec3 => [at(u), s * y * U, z * U]);
    b.loft([pod(438, 120, 158, 60, -40), pod(476, 120, 182, 70, -56), pod(534, 120, 184, 72, -60)], bone, slate);
    b.loft([pod(536, 110, 195, 76, -64), pod(608, 110, 196, 76, -68)], white, slate);
    b.loft([pod(610, 120, 186, 70, -64), pod(664, 120, 178, 66, -66), pod(740, 120, 172, 58, -64)], bone, slate);
    // Arched hangar door in the side of the sponson.
    block(b, 552, 594, s * 195, 5, -48, 34, steel);
    block(b, 558, 588, s * 197, 3, -44, 26, navy);
    for (let i = 0; i < 5; i++) block(b, 560, 586, s * 198.4, 1.4, -40 + i * 13, -31 + i * 13, slate);
    block(b, 558, 588, s * 199, 1.4, 28, 31, ice, 1.8);
    for (let i = 0; i < 3; i++) {
      block(b, 626 + i * 40, 658 + i * 40, s * (184 - i * 4), 5, -34, 28, i === 1 ? white : pearl);
      block(b, 768 + i * 22, 782 + i * 22, s * 176, 5, -40 + i * 6, 40 - i * 3, i % 2 ? navy : royal);
      block(b, 328 + i * 38, 356 + i * 38, s * 162, 6, -44, 34, i % 2 ? royal : navy);
    }
    ports(b, 250, 306, s * 163, 14, 7);
    ports(b, 452, 530, s * 184, 20, 9);
    ports(b, 846, 888, s * 164, 14, 5);
    hatch(b, 850, 976, s * 66, 26, 58, 5, white);
    hatch(b, 640, 706, s * 142, 18, 66, 4, pearl);
    for (const [u, y, z] of [
      [268, 76, 72],
      [858, 66, 64],
    ])
      turret(b, [at(u), s * y * U, z * U], 3, bone, ice);
    drive(b, s * 24, 22, 17, 9, ice);
    drive(b, s * 64, 22, 14, 8, ice);
    block(b, 984, 989, s * 106, 5, 34, 40, 0xff6248, 2);
  }
  hatch(b, 846, 972, 0, 26, 56, 4, steel);
  for (const mount of canonGuns.cruiser) turret(b, mount, 4.6, pearl, ice);
  turret(b, [at(930), 0, 63 * U], 4.2, pearl, ice, true);
}

// EDF FTL scout: a smooth crew pod bolted to a rack of field generators.
function scout(b: HullBuilder) {
  const pod = [
    [0, 3, -1, -9, -5],
    [10, 32, 6, -25, -6],
    [25, 52, 12, -33, -8],
    [50, 81, 17, -40, -10],
    [100, 116, 22, -47, -12],
    [150, 142, 24, -52, -14],
    [200, 164, 25, -54, -15],
    [250, 179, 24, -56, -16],
    [325, 188, 21, -56, -17],
    [400, 180, 14, -55, -18],
    [450, 166, 6, -50, -19],
    [480, 132, 0, -42, -20],
    [496, 80, -8, -32, -20],
  ];
  skin(b, pod, 0, 496, white, 2.1);
  // Pressure hull above it, with a shallow keel line down the back.
  const canopy = [
    [82, 2, 24, 0, 10],
    [104, 34, 38, 0, 10],
    [150, 72, 58, 0, 10],
    [200, 104, 80, 0, 10],
    [250, 126, 91, 0, 10],
    [330, 140, 98, 0, 10],
    [400, 136, 100, 0, 10],
    [470, 120, 98, 0, 12],
    [504, 104, 94, 0, 14],
  ];
  skin(b, canopy, 82, 504, bone, 1.85);
  skin(b, canopy, 118, 134, navy, 1.85, 0, 1.4);
  skin(b, canopy, 122, 130, ice, 1.85, 0, 1.8);
  skin(
    b,
    [
      [230, 3, 88, 70, 80],
      [300, 16, 101, 70, 82],
      [470, 20, 103, 70, 84],
    ],
    230,
    470,
    white,
    2,
  );
  // Core and the four domed generators.
  plated(
    b,
    [
      [488, 96, 92, -42],
      [520, 176, 96, -66],
      [962, 176, 96, -68],
      [986, 156, 88, -58],
    ],
    steel,
    0,
    0.6,
    0.6,
  );
  const module = (y: number, half: number, z0: number, z1: number, from: number, paint: number, tilt = 0) => {
    const ring = (s: number, inset: number): Vec3[] =>
      [
        [y - half + inset, z0],
        [y + half - inset, z0],
        [y + half - inset, z1 - inset],
        [y - half + inset, z1 - inset],
      ].map(([v, z]): Vec3 => [at(s), v * U, (z - (Math.abs(v) - Math.abs(y)) * tilt) * U]);
    b.loft([ring(from, 7), ring(from + 14, 0), ring(972, 0), ring(990, 6)], paint, slate);
  };
  module(0, 51, 60, 116, 488, pearl);
  module(0, 51, -90, -40, 516, silver);
  for (const u of [579, 687, 796, 904]) {
    const dome = (profile: number[][], paint: number, glow = 0) =>
      b.lathe(at(u), 0, 116 * U, profile, paint, glow, 'z', 32);
    dome(
      [
        [19.8, -0.4],
        [19.8, 0.7],
        [18.8, 0.9],
      ],
      iron,
    );
    dome(
      Array.from({ length: 8 }, (_, i) => {
        const a = (i * Math.PI) / 14;
        return [18.6 * Math.cos(a), 0.6 + 6.2 * Math.sin(a)];
      }),
      white,
    );
    dome(
      [
        [19.3, 0.9],
        [19, 1.15],
      ],
      ice,
      1.3,
    );
  }
  for (const s of sides) {
    // Neck braces fan out from the pod to the wing roots.
    const brace = (u: number, inn: number, out: number, top: number, foot: number): Vec3[] =>
      [
        [inn, foot],
        [out, (top + foot) / 2 - 8],
        [out, (top + foot) / 2 + 8],
        [inn, top],
      ].map(([y, z]): Vec3 => [at(u), s * y * U, z * U]);
    b.loft([brace(415, 100, 150, 34, -8), brace(486, 92, 168, 78, -26), brace(560, 100, 206, 80, -32)], gunmetal);
    b.loft([brace(430, 80, 116, 84, 40), brace(492, 60, 124, 104, 40), brace(536, 60, 150, 100, 40)], pearl);
    // Wing blades: a broad facet with a thinner plate above.
    const blade = (u: number, tip: number, t: number, z: number): Vec3[] =>
      [
        [150, z - t],
        [tip, z - 3],
        [tip, z + 3],
        [150, z + t],
      ].map(([y, v]): Vec3 => [at(u), s * y * U, v * U]);
    b.loft([blade(470, 171, 16, 2), blade(545, 226, 26, 2), blade(634, 292, 24, 0), blade(975, 243, 18, 0)], silver);
    b.loft([blade(600, 204, 30, 8), blade(700, 254, 24, 6), blade(966, 226, 18, 6)], white);
    block(b, 640, 648, s * 289, 4, -4, 4, s === 1 ? 0xff5145 : 0x58ff9b, 2);
    module(s * 112, 36, 40, 108, 520, white, 0.12);
    module(s * 112, 36, -82, -34, 520, silver, -0.12);
    module(s * 185, 23, 24, 84, 512, pearl, 0.35);
    module(s * 185, 23, -66, -22, 540, gunmetal, -0.35);
    // Ribbed coil housings and the cross-ties between the modules.
    for (const v of [-19, 0, 19]) {
      block(b, 598, 966, s * (112 + v), 9, 104 - v * 0.12 - 2, 112 - v * 0.12, v ? silver : steel);
      block(b, 598, 966, s * (112 + v), 9, -87 + v * 0.12, -78 + v * 0.12, iron);
    }
    for (let i = 0; i < 4; i++) {
      const u = 545 + i * 112;
      block(b, u, u + 30, s * 74, 30, 84, 98, i % 2 ? iron : steel);
      block(b, u, u + 30, s * 156, 22, 66, 82, i % 2 ? iron : steel);
      block(b, u + 12, u + 18, s * 74, 32, 97, 100, ice, 0.9);
      block(b, u, u + 54, s * 176, 12, -14, 16, slate);
    }
    for (let i = 0; i < 6; i++) block(b, 692 + i * 9, 696 + i * 9, s * 156, 26, 82, 86, gunmetal);
    for (let i = 0; i < 6; i++) block(b, 852 + i * 9, 856 + i * 9, s * 156, 26, 80, 84, gunmetal);
    drive(b, s * 112, 72, 26, 9, ice);
    drive(b, s * 112, -56, 19, 7, ice);
    block(b, 960, 992, s * 112, 60, 44, 100, iron);
    block(b, 960, 992, s * 112, 46, -78, -34, iron);
  }
  drive(b, 0, 40, 30, 9, ice);
  block(b, 960, 992, 0, 74, 4, 76, iron);
}

// Half a cross section, listed from keel to deck, mirrored into a full ring.
// Lean rakes the section, moving it aft with height.
const frame = (s: number, half: number[][], lean = 0): Vec3[] =>
  [...half, ...half.map(([y, z]) => [-y, z]).reverse()].map(([y, z]): Vec3 => [at(s + lean * z), y * U, z * U]);

// A twin battery with its barrels at the pivot. The ventral pair hangs from
// the keel in a flatter housing.
function battery(b: HullBuilder, [x, y, z]: Vec3, aim: number, barrels: boolean, stretch = 1) {
  const low = z < 0,
    up = low ? -U : U;
  const ring = ([u, w, roof]: number[]): Vec3[] =>
    [
      [-w, low ? -12 : -34],
      [w, low ? -12 : -34],
      [w * 0.92, roof - 10],
      [w * 0.62, roof],
      [-w * 0.62, roof],
      [-w * 0.92, roof - 10],
    ].map(([v, h]) => [x + aim * u * stretch * U, y + v * U, z + up * h]);
  const plan = low
    ? [
        [62, 38, 1],
        [34, 72, 8],
        [-34, 80, 9],
        [-74, 48, 0],
      ]
    : [
        [67, 27, -11],
        [48, 33, 4],
        [22, 46, 5],
        [3, 31, -9],
        [-14, 31, -9],
        [-44, 50, 3],
        [-66, 40, -15],
      ];
  b.loft(plan.map(ring), low ? silver : royal, low ? steel : cobalt);
  const lid = (u: number, v: number, h: number, l: number, w: number, t: number, paint: number, glow = 0) =>
    b.box(x + aim * u * U, y + v * U, z + up * h, l * U, w * U, t * U, paint, glow);
  if (low) {
    lid(0, 0, 9, 60, 62, 4, steel);
    lid(6, 0, 11, 26, 34, 3, white);
  } else {
    lid(-6, 0, -5, 34, 40, 12, cobalt);
    for (const s of sides) lid(-6, s * 9, 2, 24, 13, 3, black);
    for (const s of sides) lid(-37, s * 17, 1, 12, 4, 4, ice, 1.5);
  }
  if (!barrels) return;
  for (const s of sides) {
    const barrel = (from: number, to: number, r: number, color: number) =>
      b.lathe(
        x + aim * from,
        y + s * citadelSpacing,
        z,
        [
          [0, 0],
          [r, 0],
          [r, aim * (to - from)],
          [0, aim * (to - from)],
        ],
        color,
        0,
        'x',
        12,
      );
    barrel(16, 28, 2.1, iron);
    barrel(28, citadelReach, 1.3, gunmetal);
    barrel(citadelReach - 4, citadelReach - 0.8, 1.8, iron);
  }
}

// An octagonal flank mount with one long gun pointing outboard.
function blister(b: HullBuilder, s: number, y: number, z: number, r: number) {
  const out = Math.sign(y);
  const ring = (k: number, d: number): Vec3[] =>
    Array.from({ length: 8 }, (_, i) => {
      const a = ((i + 0.5) * Math.PI) / 4;
      return [at(s + k * r * Math.cos(a)), (y + out * d) * U, (z + k * r * Math.sin(a)) * U];
    });
  b.loft([ring(1, -6), ring(1, 3), ring(0.8, 8)], royal);
  b.loft([ring(0.4, 7), ring(0.32, 13)], cobalt);
  b.loft([ring(0.08, 12), ring(0.05, 40)], gunmetal);
}

// Takaran capital ship: a slab-sided citadel. Blue cheeks and broad flanks
// stand out from a white gun deck, over a deep ventral hull.
function avendahl(b: HullBuilder, barrels: boolean) {
  const body = (s: number, half: number, top: number, foot: number) =>
    frame(s, [
      [half - 12, foot],
      [half, foot + 14],
      [half, top - 16],
      [half - 14, top],
    ]);
  b.loft([body(12, 84, 50, -28), body(24, 103, 54, -40), body(38, 115, 60, -44), body(256, 117, 62, -56)], bone, pearl);
  // Blue sensor face across the bow.
  block(b, 0, 14, 0, 44, -12, 34, royal);
  block(b, 7, 14, 0, 156, -22, 24, cobalt);
  for (let i = 0; i < 3; i++) block(b, 5.6, 8, 0, 138 - i * 10, 12 - i * 13, 17 - i * 13, navy);
  block(b, -0, 1.4, 0, 30, 8, 12, ice, 1.8);
  // Chin, with two launch bays under the bow.
  const chin = (s: number, half: number, foot: number) =>
    frame(s, [
      [half * 0.84, foot],
      [half, foot + 18],
      [half + 4, -36],
      [half - 4, -28],
    ]);
  b.loft([chin(58, 106, -48), chin(70, 116, -112), chin(92, 124, -121), chin(112, 128, -122)], bone, steel);
  b.loft([chin(112, 130, -122), chin(180, 136, -125), chin(256, 138, -128)], cobalt, navy);
  block(b, 63, 90, 0, 46, -110, -92, white);
  block(b, 60, 90, 0, 190, -92, -86, pearl);
  for (const s of sides) {
    block(b, 65, 90, s * 54, 60, -109, -92, black);
    for (let i = 0; i < 4; i++) block(b, 64.2, 66, s * (31 + i * 15), 7, -96, -94, i === 1 ? gold : ice, 1.8);
    block(b, 63.6, 66, s * 54, 58, -109, -106, ice, 1.2);
  }

  // Ventral hull. The depth tapers off at both ends.
  const belly = (s: number, k: number, f: number) =>
    frame(
      s,
      [
        [126, -146],
        [136, -116],
        [150, -109],
        [168, -94],
        [170, -58],
      ].map(([y, z]) => [y * k, -57 + (z + 57) * f]),
    );
  b.loft(
    [
      belly(237, 0.94, 0.2),
      belly(260, 1, 1),
      belly(714, 1, 1.02),
      belly(730, 0.99, 0.82),
      belly(746, 0.97, 0.2),
      belly(755, 0.94, 0.1),
    ],
    pearl,
    slate,
  );

  // The white gun deck runs most of the length, rounded at both ends.
  const deck = (s: number, half: number, top: number) =>
    frame(s, [
      [half, 36],
      [half, Math.max(41, top - 38)],
      [half - 7, top - 18],
      [half - 24, top],
    ]);
  b.loft(
    [
      deck(41, 30, 80),
      deck(50, 64, 87),
      deck(66, 90, 96),
      deck(94, 111, 101),
      deck(140, 124, 101),
      deck(366, 125, 101),
      deck(374, 125, 87),
      deck(800, 125, 87),
      deck(846, 112, 87),
      deck(872, 84, 87),
    ],
    white,
    silver,
  );
  hatch(b, 302, 366, 0, 98, 100, 12, pearl);
  hatch(b, 412, 462, 0, 94, 86, 13, pearl);
  hatch(b, 458, 638, 0, 97, 86, 12, bone);
  hatch(b, 472, 630, 0, 80, 97, 11, white);
  hatch(b, 96, 256, 0, 60, 100, 3, bone);
  block(b, 252, 300, 0, 34, 98, 103, steel);
  block(b, 376, 410, 0, 34, 84, 90, steel);
  block(b, 640, 664, 0, 34, 84, 90, steel);
  // Raised deck under the stern battery.
  const riser = (s: number, half: number, top: number) =>
    frame(s, [
      [half, 78],
      [half, top - 8],
      [half - 10, top],
    ]);
  b.loft(
    [
      riser(660, 90, 87),
      riser(675, 98, 97),
      riser(692, 98, 106),
      riser(706, 92, 130),
      riser(850, 92, 130),
      riser(873, 80, 116),
    ],
    pearl,
    silver,
  );
  // Command tower, narrow at the front, with a lit bridge deck.
  const tower = (s: number, half: number, foot: number, top: number) =>
    frame(s, [
      [half, foot],
      [half, top - 5],
      [half * 0.84, top],
    ]);
  b.loft(
    [tower(487, 27, 104, 122), tower(528, 47, 104, 130), tower(572, 60, 104, 130), tower(599, 62, 104, 124)],
    cobalt,
    navy,
  );
  b.loft([tower(496, 20, 126, 140), tower(520, 34, 126, 143), tower(568, 44, 126, 143)], royal, cobalt);
  block(b, 536, 562, 0, 42, 140, 149, royal);
  block(b, 485.8, 488, 0, 44, 111, 116, ice, 2);
  block(b, 494.8, 497, 0, 32, 131, 136, ice, 2);
  for (const s of sides) {
    for (let i = 0; i < 7; i++) {
      const u = 577 + i * 3.6;
      block(b, u, u + 2.2, s * 62.4, 1.4, 112, 115, i % 4 === 2 ? gold : ice, 1.7);
    }
    block(b, 540, 558, s * 13, 7, 148, 151, ice, 1.4);
  }

  for (const s of sides) {
    // Side armor. Each section runs from the roof line down to the foot.
    const slab = (u: number, out: number): Vec3[] => {
      const reach = out - 100;
      return [
        [100, 66],
        [100 + reach * 0.62, 62],
        [100 + reach * 0.86, 55],
        [out, 42],
        [out, -48],
        [100 + reach * 0.88, -64],
        [100 + reach * 0.5, -66],
        [100, -66],
      ].map(([y, z]): Vec3 => [at(u), s * y * U, z * U]);
    };
    const cheek = (u: number, out: number): Vec3[] =>
      [
        [100, 52],
        [out - 12, 52],
        [out, 40],
        [out, -44],
        [out - 12, -54],
        [100, -54],
      ].map(([y, z]): Vec3 => [at(u), s * y * U, z * U]);
    b.loft([cheek(60, 118), cheek(95, 167), cheek(252, 172)], royal, cobalt);
    for (let i = 0; i < 4; i++) block(b, 174 + i * 19, 185 + i * 19, s * 172, 4, -40, 36, i % 2 ? navy : cobalt);
    hatch(b, 112, 236, s * 142, 16, 51, 5, cobalt);
    blister(b, 112, s * 165, 2, 32);
    block(b, 44, 56, s * 116, 5, -36, 42, white);
    // Exposed machinery between the cheek and the ventral hull.
    for (let i = 0; i < 6; i++) block(b, 176 + i * 12, 183 + i * 12, s * 137, 7, -103, -62, i % 3 ? iron : gunmetal);
    block(b, 172, 250, s * 140, 3, -78, -75, ice, 1.2);

    b.loft([slab(248, 170), slab(275, 193), slab(300, 219), slab(326, 231), slab(694, 231)], bone, slate);
    b.loft([slab(694, 231), slab(706, 228), slab(728, 212), slab(752, 168), slab(772, 142)], royal, navy);
    // Recessed flight bay with three lit decks.
    block(b, 310, 374, s * 230, 6, -46, 40, black);
    for (const u of [306, 378]) block(b, u - 4, u + 4, s * 231, 8, -50, 44, steel);
    block(b, 302, 382, s * 231, 8, 38, 44, steel);
    block(b, 302, 382, s * 231, 8, -52, -45, steel);
    for (let i = 0; i < 3; i++) {
      const z = -40 + i * 27;
      block(b, 311, 373, s * 232, 5, z, z + 3, slate);
      block(b, 312, 371, s * 234.2, 1, z + 3, z + 4.4, ice, 1.6);
      for (let j = 0; j < 7; j++)
        if ((i + j) % 4 !== 2)
          block(
            b,
            313 + j * 8.6,
            318 + j * 8.6,
            s * 233.6,
            1,
            z + 8,
            z + 17,
            j % 3 === i ? gold : steel,
            j % 3 === i ? 0.9 : 0,
          );
    }
    // Twin gun ports, then the blue panel and its two mounts.
    for (const z of [22, -24]) block(b, 285, 292, s * 202, 6, z - 6, z + 6, black);
    block(b, 392, 580, s * 231, 5, -46, 40, cobalt);
    for (const u of [454, 541]) blister(b, u, s * 228, 3, 36);
    for (let i = 0; i < 4; i++)
      block(b, 588 + i * 26, 609 + i * 26, s * 231, 5, -42 + (i % 2) * 8, 36, i % 2 ? pearl : silver);
    ports(b, 590, 688, s * 234, -34, 14);
    // Roof plates and the ledge under the flank.
    hatch(b, 338, 470, s * 160, 24, 63, 5, white);
    hatch(b, 482, 676, s * 160, 24, 63, 5, white);
    hatch(b, 498, 520, s * 208, 8, 56, 4, royal);
    hatch(b, 560, 582, s * 208, 8, 56, 4, royal);
    const ledge = (u: number, out: number): Vec3[] =>
      [
        [130, -58],
        [out, -58],
        [out - 14, -76],
        [130, -80],
      ].map(([y, z]): Vec3 => [at(u), s * y * U, z * U]);
    b.loft([ledge(262, 168), ledge(300, 206), ledge(330, 218), ledge(690, 218), ledge(740, 178)], silver, slate);
    // Blue strake, pump house and small boat hangars along the ventral hull.
    for (const [from, to] of [
      [266, 420],
      [430, 612],
      [694, 716],
    ])
      block(b, from, to, s * 169, 4, -94, -76, cobalt);
    block(b, 620, 686, s * 163, 16, -110, -72, navy);
    for (const u of [638, 668])
      b.lathe(
        at(u),
        s * 172 * U,
        -95 * U,
        [
          [0, -6],
          [3.6, -6],
          [3.6, 2],
          [2.4, 4],
          [2.4, 7],
          [0, 7],
        ],
        gunmetal,
        0,
        'z',
        14,
      );
    for (const u of [326, 362, 478, 512, 546]) {
      block(b, u, u + 26, s * 133, 8, -140, -122, slate);
      block(b, u + 4, u + 22, s * 137, 1.4, -137, -127, ice, 1.3);
    }
    ports(b, 398, 466, s * 134, -130, 8);
  }

  // Aft body, its blue belt and the hood over the drives.
  const aft = (s: number, half: number, top: number, foot: number, lean = 0) =>
    frame(
      s,
      [
        [half - 30, foot],
        [half, foot + 34],
        [half, 44],
        [half - 16, 64],
        [half - 36, top],
      ],
      lean,
    );
  b.loft(
    [aft(764, 140, 84, -66), aft(800, 148, 88, -66), aft(850, 158, 94, -80), aft(890, 158, 108, -82)],
    bone,
    slate,
  );
  b.loft([aft(885, 162, 114, -78, -0.08), aft(936, 162, 114, -60)], cobalt, navy);
  const hood = (s: number, half: number, top: number, foot: number) =>
    frame(
      s,
      [
        [0.88, 0],
        [1, 0.2],
        [1, 0.6],
        [0.9, 0.82],
        [0.72, 1],
      ].map(([y, h]) => [y * half, foot + (top - foot) * h]),
    );
  b.loft(
    [
      hood(934, 158, 114, -48),
      hood(950, 150, 119, -12),
      hood(963, 134, 114, 20),
      hood(975, 90, 113, 46),
      hood(989, 56, 108, 70),
      hood(1000, 24, 105, 88),
    ],
    white,
    pearl,
  );
  // Thrust slots step up the undercut and fire astern.
  for (let i = 0; i < 6; i++) {
    const s = 938 + i * 9.4,
      z = -34 + i * 19,
      w = [272, 262, 246, 214, 156, 104][i];
    block(b, s - 16, s + 3, 0, w, z - 10, z + 8, navy);
    block(b, s, s + 4, 0, w - 14, z - 6, z + 3, ice, 2);
    for (let j = -3; j <= 3; j++) block(b, s, s + 5.4, (j * w) / 7, 4, z - 8, z + 6, iron);
  }
  for (const s of sides) {
    for (let i = 0; i < 3; i++) block(b, 896 + i * 13, 904 + i * 13, s * 162, 4, -40 + i * 4, 8, navy);
    block(b, 806, 862, s * 154, 6, -34, 34, pearl);
    ports(b, 812, 856, s * 158, 10, 7);
    block(b, 926, 933, s * 162, 5, 38, 44, 0xff6248, 2);
    hatch(b, 802, 862, s * 128, 8, 72, 8, silver);
  }
  citadelGuns.forEach((gun, i) => battery(b, gun, i < 2 ? 1 : -1, barrels, i === 3 ? 0.75 : 1));
}

// A twin turret in a low house, on a deck (up = 1) or hung beneath one (-1).
function bastion(b: HullBuilder, [x, y, z]: Vec3, up: number) {
  const ring = (u: number, w: number, roof: number): Vec3[] =>
    [
      [-w, -9],
      [w, -9],
      [w, roof - 4],
      [w * 0.8, roof],
      [-w * 0.8, roof],
      [-w, roof - 4],
    ].map(([v, h]) => [x + u * U, y + v * U, z + up * h * U]);
  b.loft([ring(-33, 20, 4), ring(-24, 29, 8.5), ring(26, 29, 8.5), ring(33, 27, 6)], white, steel);
  const lid = (u: number, v: number, h: number, l: number, w: number, t: number, paint: number, glow = 0) =>
    b.box(x + u * U, y + v * U, z + up * h * U, l * U, w * U, t * U, paint, glow);
  for (const s of sides) {
    lid(-6, s * 12, 9, 26, 3, 2.4, steel);
    lid(33.4, s * 13.5, 0, 3, 13, 11, iron);
    const tube = (from: number, to: number, r: number, paint: number, bore = 0) =>
      b.lathe(
        x + from * U,
        y + s * bastionSpacing,
        z,
        [
          [0, 0],
          [r, 0],
          [r, (to - from) * U],
          [bore, (to - from) * U],
          ...(bore
            ? [
                [bore, (to - from) * U - 1],
                [0, (to - from) * U - 1],
              ]
            : []),
        ],
        paint,
        0,
        'x',
        12,
      );
    tube(33, 52, 2, iron);
    tube(52, bastionReach / U, 1.62, gunmetal, 1.05);
  }
  lid(-12, 0, 8.6, 9, 7, 2, ice, 1.3);
  // Loading drum behind the house.
  b.lathe(
    x - 50 * U,
    y - 14 * U,
    z - up * 3 * U,
    [
      [0, 0],
      [4.6 * U, 0],
      [4.6 * U, 20 * U],
      [0, 20 * U],
    ],
    gunmetal,
    0,
    'x',
    10,
  );
}

// A ball mount half sunk in the plating, facing up or outboard.
function globe(b: HullBuilder, s: number, y: number, z: number, out = 0) {
  const r = 13.7 * U,
    lift = out ? 0 : 1;
  const c: Vec3 = [at(s), (y - out * 6) * U, (z - lift * 6) * U];
  const ball = (k: number, a0: number, a1: number, n: number) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = a0 + ((a1 - a0) * i) / n;
      return [k * r * Math.sin(a), -k * r * Math.cos(a)];
    });
  b.lathe(...c, ball(1, 0, Math.PI, 7), pearl, 0, 'x', 14);
  b.lathe(...c, ball(1.03, 1.5, 1.72, 1), slate, 0, 'x', 14);
  for (const v of sides)
    b.box(
      c[0] + 18 * U,
      c[1] + (out * 8 + lift * v * 4) * U,
      c[2] + (lift * 8 + (out ? v * 4 : 0)) * U,
      12 * U,
      2.2 * U,
      2.2 * U,
      iron,
    );
}

// Takaran battleship: a narrow spine carrying four slab wings of guns. Boxed
// casemates run beside the bow, and a second battery deck rides the stern.
function battleship(b: HullBuilder, guns: boolean) {
  // One side piece, listed from the inner foot round to the inner roof.
  const side = (u: number, s: number, points: number[][]): Vec3[] =>
    points.map(([y, z]): Vec3 => [at(u), s * y * U, z * U]);
  const box = (u: number, half: number, top: number, foot: number, cut = 5) =>
    frame(u, [
      [half - cut, foot],
      [half, foot + cut],
      [half, top - cut],
      [half - cut, top],
    ]);

  // Forward hull, tapering to a blunt nose.
  b.loft(
    [
      box(0, 35, -2, -30),
      box(39, 45, 15, -37),
      box(64, 46, 18, -38),
      box(104, 47, 20, -40),
      box(356, 60, 26, -44),
      box(392, 66, 34, -60),
    ],
    bone,
    pearl,
  );
  block(b, 66, 73, 0, 84, 14, 20.4, ink);
  block(b, 86, 93, 0, 88, 15, 21.6, steel);
  block(b, -0, 2, 0, 44, -20, -16, ice, 1.8);
  for (const s of sides) block(b, 8, 34, s * 41, 3, -20, -17, black);
  // Chin launcher under the nose. The mouth is a dark recess in a blue frame.
  b.loft([box(12, 27, -36, -72, 2), box(24, 28, -36, -75, 2), box(64, 29, -36, -76, 2)], ink, black);
  for (const s of sides) block(b, 7, 14, s * 23, 8, -73, -36, ink);
  block(b, 7, 14, 0, 50, -76, -70, ink);
  block(b, 7, 14, 0, 50, -41, -35, ink);
  for (let i = 0; i < 3; i++) block(b, 10.6, 13, 0, 26, -66 + i * 9, -64 + i * 9, i === 1 ? gold : ice, 1.3);
  b.loft([box(64, 26, -36, -75, 3), box(180, 34, -36, -75, 3), box(330, 56, -36, -84, 3)], silver, slate);

  // The long gun deck overhangs the hull. A dark gap keeps the two apart.
  block(b, 118, 380, 0, 78, 16, 44, slate);
  b.loft(
    [
      frame(99, [
        [42, 30],
        [42, 56],
        [38, 59],
      ]),
      frame(110, [
        [46, 30],
        [46, 63],
        [40, 69],
      ]),
      frame(376, [
        [62, 40],
        [62, 78],
        [55, 84],
      ]),
      frame(420, [
        [64, 44],
        [64, 82],
        [56, 88],
      ]),
    ],
    pearl,
    bone,
  );
  // Blast apron ahead of the dorsal turret, then the four blocks behind it.
  b.quad(
    [at(118), -34 * U, 70.4 * U],
    [at(118), 34 * U, 70.4 * U],
    [at(212), 38 * U, 75 * U],
    [at(212), -38 * U, 75 * U],
    silver,
  );
  for (const y of [-43, -14.5, 14.5, 43]) block(b, 370, 404, y, 25, 78, 89.5, Math.abs(y) > 20 ? ink : bone);
  for (const s of sides) {
    for (let i = 0; i < 6; i++)
      block(b, 128 + i * 38, 158 + i * 38, s * (49 + i * 2.2), 5, 46, 51, i % 3 === 1 ? iron : silver);
    ports(b, 300, 364, s * 60, 62, 9);
  }

  // Midships: the neck rises to the bridge, with blue armor hung either side.
  const neck = (u: number, top: number, wide = 1) =>
    frame(u, [
      [66 * wide, -44],
      [78 * wide, 6],
      [75 * wide, 44],
      [64 * wide, top - 5],
      [57 * wide, top],
    ]);
  b.loft(
    [
      neck(376, 82, 0.8),
      neck(384, 84, 0.96),
      neck(410, 87),
      neck(438, 96),
      neck(466, 106),
      neck(548, 106),
      neck(562, 104),
    ],
    bone,
    slate,
  );
  block(b, 466, 470, 0, 112, 104, 107, steel);
  for (const s of sides) {
    // Overhanging roof edge, a dark slot under it, then the panels.
    b.loft(
      [
        side(424, s, [
          [60, 58],
          [82, 58],
          [80, 72],
          [60, 82],
        ]),
        side(446, s, [
          [60, 58],
          [90, 58],
          [86, 80],
          [60, 94],
        ]),
        side(560, s, [
          [60, 58],
          [92, 58],
          [87, 84],
          [60, 100],
        ]),
      ],
      pearl,
      steel,
    );
    block(b, 470, 542, s * 90, 3, 70, 73, black);
    block(b, 430, 556, s * 82, 14, 52, 58, slate);
    b.loft(
      [
        side(408, s, [
          [70, 16],
          [92, 16],
          [92, 48],
          [70, 50],
        ]),
        side(424, s, [
          [70, 8],
          [93, 8],
          [93, 52],
          [70, 54],
        ]),
        side(500, s, [
          [70, 8],
          [93, 8],
          [93, 52],
          [70, 54],
        ]),
        side(510, s, [
          [70, 18],
          [92, 18],
          [92, 50],
          [70, 52],
        ]),
      ],
      ink,
      navy,
    );
    block(b, 460, 502, s * 93.4, 1.6, 9, 20, pearl);
    b.loft(
      [
        side(378, s, [
          [64, -4],
          [90, -4],
          [90, 38],
          [64, 40],
        ]),
        side(402, s, [
          [64, -14],
          [91, -14],
          [91, 42],
          [64, 44],
        ]),
      ],
      ink,
      navy,
    );
    block(b, 516, 536, s * 86, 12, -12, 50, silver);
    for (let i = 0; i < 4; i++) block(b, 517 + i * 4.6, 519.4 + i * 4.6, s * 92, 2, -8, 46, iron);
    block(b, 376, 508, s * 80, 26, -36, 6, bone);
    ports(b, 420, 500, s * 93, -16, 11);
    // Blue ledge stepping down to the lower hull.
    b.loft(
      [
        side(376, s, [
          [60, -72],
          [88, -72],
          [86, -54],
          [60, -50],
        ]),
        side(414, s, [
          [60, -72],
          [92, -72],
          [88, -52],
          [60, -48],
        ]),
        side(440, s, [
          [60, -56],
          [93, -56],
          [90, -40],
          [60, -34],
        ]),
        side(520, s, [
          [60, -52],
          [93, -52],
          [90, -38],
          [60, -34],
        ]),
      ],
      ink,
      navy,
    );
    block(b, 382, 410, s * 84, 14, -98, -66, silver);
  }
  // Lower hull under the neck, curving up at the back, and the ventral mount.
  const lower = (u: number, half: number, foot: number) =>
    frame(u, [
      [half * 0.8, foot],
      [half, Math.min(-50, foot + 16)],
      [half, -36],
    ]);
  b.loft(
    [
      lower(306, 56, -100),
      lower(316, 58, -105),
      lower(374, 60, -105),
      lower(379, 74, -105),
      lower(478, 74, -105),
      lower(492, 74, -88),
      lower(508, 72, -66),
      lower(520, 70, -52),
    ],
    pearl,
    silver,
  );
  const keel = (u: number, half: number, foot: number) =>
    frame(u, [
      [half - 6, foot],
      [half, foot + 7],
      [half, -98],
    ]);
  b.loft(
    [keel(289, 50, -112), keel(300, 52, -127), keel(455, 53, -141), keel(472, 50, -124), keel(478, 46, -108)],
    bone,
    steel,
  );
  for (const s of sides) block(b, 310, 366, s * 53, 2, -118, -112, ink);

  // Bow casemates: hollow blue frames with ball mounts along the roof.
  for (const s of sides) {
    const rail = (u: number, out: number, foot = -37, top = 8.5): Vec3[] =>
      side(u, s, [
        [50, foot],
        [out, foot],
        [out, top],
        [50, top],
      ]);
    b.loft([rail(44, 85), rail(303, 107)], bone, black);
    b.loft([rail(43.4, 86.6, -5, 9.4), rail(303.6, 108.6, -5, 9.4)], ink);
    b.quad(
      [at(58), s * 53 * U, 9.8 * U],
      [at(58), s * 80 * U, 9.8 * U],
      [at(298), s * 100 * U, 9.8 * U],
      [at(298), s * 62 * U, 9.8 * U],
      pearl,
    );
    for (const [y, w] of [
      [54, 7],
      [84.5, 5],
    ])
      block(b, 38, 46, s * y, w, -38, 9.4, ink);
    for (const [z0, z1] of [
      [-38, -32],
      [4, 9.6],
    ])
      block(b, 38, 46, s * 69, 36, z0, z1, ink);
    for (let i = 0; i < 4; i++)
      block(b, 42.6, 45, s * 69, 22 - i * 3, -28 + i * 8, -26.4 + i * 8, i === 2 ? gold : ice, 1.3);
    ports(b, 176, 284, s * 102, -20, 12);
    // Hangers down to the wing below.
    for (const u of [150, 262]) block(b, u - 20, u + 20, s * 84, 26, -48, -34, iron);

    // Gun wings. The outer face is one blue plate, clipped at each corner.
    const wing = (u: number, inner: number, out: number, foot: number, top: number, cut = 3) =>
      side(u, s, [
        [inner, foot],
        [out - cut, foot],
        [out, foot + cut],
        [out, top - cut],
        [out - cut, top],
        [inner, top],
      ]);
    b.loft(
      [
        wing(86, 72, 190, -105, -54),
        wing(101, 72, 197, -112, -44),
        wing(122, 72, 203, -112, -44),
        wing(292, 72, 203, -112, -44),
        wing(303, 72, 199, -112, -44),
        wing(334, 72, 188, -106, -68),
      ],
      bone,
      silver,
    );
    b.loft(
      [
        wing(758, 78, 201, 8, 64),
        wing(773, 78, 209, 6, 75),
        wing(792, 78, 218, 6, 75),
        wing(957, 78, 218, 6, 75),
        wing(974, 78, 209, 6, 75),
        wing(1000, 78, 196, 8, 48),
      ],
      bone,
      silver,
    );
    const face = (u: number, out: number, foot: number, top: number) =>
      side(u, s, [
        [out - 9, foot],
        [out, foot + 3],
        [out, top - 3],
        [out - 9, top],
      ]);
    b.loft(
      [
        face(108, 200, -112.6, -43.4),
        face(122, 206, -112.6, -43.4),
        face(292, 206, -112.6, -43.4),
        face(330, 191, -107, -65),
      ],
      ink,
      navy,
    );
    b.loft(
      [face(778, 213, 5.4, 75.6), face(792, 221, 5.4, 75.6), face(957, 221, 5.4, 75.6), face(996, 200, 7.4, 51)],
      ink,
      navy,
    );
    // Blue edge along the front, a hatch line across the deck and a back plate.
    block(b, 99, 108, s * 134, 122, -46, -43, ink);
    block(b, 771, 780, s * 144, 128, 73, 76, ink);
    for (const [u0, u1, y, z] of [
      [126, 166, 116, -43],
      [262, 296, 150, -43],
      [806, 840, 116, 76],
      [932, 962, 150, 76],
    ])
      block(b, u0, u1, s * y, 44, z - 2, z + 1.2, silver);
    ports(b, 88, 98, s * 120, -78, 1);
    for (const [u, z] of [
      [84.4, -80],
      [756.6, 36],
    ]) {
      block(b, u, u + 6, s * 128, 84, z - 9, z + 9, slate);
      for (let i = 0; i < 6; i++)
        block(b, u - 1, u + 3, s * (93 + i * 14), 7, z - 2, z + 2, i % 4 === 1 ? gold : ice, 1.5);
    }
    // Vents across the back of the stern wing.
    for (let i = 0; i < 4; i++) block(b, 994, 1000, s * (100 + i * 26), 18, 16, 40, i % 2 ? iron : slate);
    block(b, 996, 1000, s * 139, 88, 25, 29, 0xff6248, 1.6);
  }

  // Aft hull behind the bridge.
  const hull = (u: number, wide = 1, top = 103) =>
    frame(u, [
      [72 * wide, -46],
      [82 * wide, -20],
      [82 * wide, 62],
      [62 * wide, top],
    ]);
  b.loft([hull(546), hull(735), hull(760, 1.04, 100)], silver, slate);
  // Bridge block, with one blue window slope facing forward.
  const bridge = (u: number, half: number, top: number, base = 64) =>
    frame(u, [
      [base, 98],
      [half + (base - half) * 0.3, 98 + (top - 98) * 0.7],
      [half, top],
    ]);
  b.loft(
    [bridge(527, 44, 105, 58), bridge(608, 46, 139.6), bridge(752, 46, 139.6), bridge(762, 50, 106)],
    pearl,
    silver,
  );
  const pane = (u: number, half: number, z: number): Vec3 => [at(u), half * U, z * U];
  b.quad(pane(536, -40, 110), pane(536, 40, 110), pane(602, 43, 138.4), pane(602, -43, 138.4), ink);
  for (let i = -4; i <= 4; i++) block(b, 558, 563, i * 8.6, 5.4, 119, 122.6, i % 3 ? ice : gold, 1.8);
  block(b, 640, 644, 0, 90, 138, 140.4, steel);
  for (const s of sides) {
    block(b, 660, 736, s * 26, 18, 138, 141, bone);
    ports(b, 640, 740, s * 55, 118, 14);
    // Shoulder armor: blue along the top edge, one broad gray panel below.
    const pod = (u: number, k: number, points: number[][]) =>
      side(
        u,
        s,
        points.map(([y, z]) => [70 + (y - 70) * k, z]),
      );
    const low = [
        [70, -1],
        [94, -1],
        [103, 14],
        [104, 80],
        [70, 80],
      ],
      high = [
        [70, 80],
        [104.6, 79],
        [86, 103.6],
        [70, 103.6],
      ];
    b.loft([pod(545, 0.86, low), pod(552, 1, low), pod(672, 1, low), pod(698, 0.94, low)], pearl, silver);
    b.loft([pod(543, 0.9, high), pod(690, 1, high), pod(698, 0.97, high)], ink, navy);
    b.loft(
      [
        pod(
          702,
          0.86,
          low.map(([y, z]) => [y, Math.max(z, 22)]),
        ),
        pod(
          722,
          0.78,
          low.map(([y, z]) => [y, Math.max(z, 26)]),
        ),
      ],
      bone,
      slate,
    );
    b.loft([pod(700, 0.92, high), pod(726, 0.86, high)], ink, navy);
    block(b, 700, 760, s * 74, 34, 86, 100, bone);
    hatch(b, 566, 680, s * 74, 9, 102, 3, silver);
    for (let i = 0; i < 5; i++) block(b, 728 + i * 6, 731 + i * 6, s * 83, 5, -14, 74, i % 2 ? iron : gunmetal);
    // Lower shelf with the blue blister that covers its after half.
    b.loft(
      [
        side(516, s, [
          [60, -72],
          [112, -72],
          [112, -52],
          [60, -42],
        ]),
        side(524, s, [
          [60, -73],
          [122, -73],
          [122, -48],
          [60, -42],
        ]),
        side(735, s, [
          [60, -73],
          [122, -73],
          [122, -48],
          [60, -42],
        ]),
        side(752, s, [
          [60, -73],
          [116, -73],
          [114, -52],
          [60, -42],
        ]),
      ],
      bone,
      steel,
    );
    b.loft(
      [
        side(596, s, [
          [84, -70],
          [122, -70],
          [122, -52],
          [84, -42],
        ]),
        side(610, s, [
          [84, -72],
          [128, -72],
          [124, -48],
          [84, -36],
        ]),
        side(700, s, [
          [84, -72],
          [128, -72],
          [124, -48],
          [84, -36],
        ]),
      ],
      ink,
      pearl,
    );
    b.loft(
      [
        side(706, s, [
          [84, -70],
          [127, -70],
          [123, -50],
          [84, -38],
        ]),
        side(746, s, [
          [84, -68],
          [118, -68],
          [116, -54],
          [84, -42],
        ]),
      ],
      ink,
      navy,
    );
    ports(b, 530, 590, s * 122, -61, 7);
  }
  // Ventral fin hanging from the shelf, raked at both ends.
  const fin = (u: number, half: number, foot: number) =>
    frame(u, [
      [half, foot],
      [half + (118 - half) * 0.55, foot + (-73 - foot) * 0.55],
      [118, -71],
    ]);
  b.loft(
    [fin(514, 112, -74), fin(544, 48, -123), fin(720, 52, -105), fin(733, 74, -92), fin(743, 110, -75)],
    silver,
    slate,
  );
  const strip = (u: number, z: number) => box(u, 27, -100, z, 2);
  b.loft([strip(580, -122), strip(690, -110.5)], steel);
  for (let i = 0; i < 5; i++)
    block(b, 590 + i * 20, 602 + i * 20, 0, 40, -122.5 + i * 2.05, -112, i === 2 ? ink : slate);

  // Stern: a root for the wings, ribbed engine decks and the battery on top.
  b.loft([box(748, 88, 92, -4), box(770, 92, 92, 2), box(968, 92, 90, 4), box(976, 84, 84, 10)], silver, slate);
  for (const [half, foot, top, paint, end] of [
    [82, -17, 8, bone, 957],
    [76, -20, -14, slate, 954],
    [80, -36, -19, ink, 953],
    [72, -42, -34, slate, 953],
    [78, -59, -40, silver, 956],
    [70, -63, -57, slate, 953],
    [74, -80, -62, bone, 944],
  ])
    b.loft(
      [box(744, half, top, foot, 1.5), box(end - 6, half, top, foot, 1.5), box(end, half - 4, top - 1, foot + 1, 1.5)],
      paint,
      slate,
    );
  for (const s of sides)
    for (let i = 0; i < 8; i++)
      block(b, 772 + i * 22, 782 + i * 22, s * 81, 3, -34, -22, i % 2 ? navy : ice, i % 2 ? 0 : 0.8);
  const crest = (u: number, top: number) =>
    frame(u, [
      [78, 74],
      [78, top - 4],
      [75, top],
    ]);
  b.loft([crest(768, 130), crest(772, 145), crest(966, 145), crest(976, 124)], pearl, silver);
  for (const s of sides) {
    const skirt = (u: number, k = 1): Vec3[] =>
      side(u, s, [
        [70, 76],
        [70 + 16 * k, 76],
        [70 + 28 * k, 91],
        [78.6, 137],
        [70, 137],
      ]);
    b.loft([skirt(824, 0.7), skirt(832), skirt(972), skirt(984, 0.94)], ink, navy);
    block(b, 780, 962, s * 39, 64, 144, 146, white);
    block(b, 778, 824, s * 79, 4, 84, 94, steel);
    block(b, 966, 979, s * 40, 60, 96, 124, navy);
  }
  block(b, 770, 968, 0, 7, 143, 147, ink);
  block(b, 767.4, 770, 0, 130, 108, 126, ink);
  for (const s of sides) {
    drive(b, s * 42, 37, 27, 8, ice, 990);
    drive(b, s * 32, -32, 20, 6, ice, 970);
    block(b, 960, 978, s * 42, 66, 6, 70, iron);
    block(b, 940, 962, s * 32, 50, -58, -8, iron);
  }

  if (!guns) return;
  bastionGuns.forEach((gun, i) => bastion(b, gun, [1, -1, 1, 1, -1, -1, 1, 1, -1, -1][i]));
  for (const s of sides) {
    [287, 236, 184, 138].forEach((u) => globe(b, u, s * 206, -77, s));
    [959, 909, 856, 810].forEach((u) => globe(b, u, s * 221, 41, s));
    [264, 214, 161, 115].forEach((u, i) => globe(b, u, s * (81 - i * 2), 9));
    [942, 892, 839, 793].forEach((u) => globe(b, u, s * 37.7, 146));
  }
}

const builders: Record<CanonHull, (b: HullBuilder, barrels: boolean) => void> = {
  defender,
  intrepid,
  cruiser,
  scout,
  avendahl,
  battleship,
};
// Leave the largest guns off to compare a hull with its stations.
export function canonGeometry(hull: CanonHull, guns = true) {
  const b = new HullBuilder();
  builders[hull](b, guns);
  return b.geometry();
}
