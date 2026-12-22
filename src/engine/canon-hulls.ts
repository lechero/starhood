import type { Vec3 } from '../lib/astro/kepler';
import { black, gold, HullBuilder, ice, navy, pearl, silver, slate, steel, white } from './aurora/mesh';
import { sides } from './aurora/shell';
import { canonGuns, gunReach } from './fleet-arsenal';
import type { CanonHull } from './canon-fleet';

// Hulls drawn on the author's concept sheets. Each is 400 units long, bow at
// x = 200, with +Y to port. Positions below are thousandths of the length, so
// they read straight off the stations in canon-fleet.ts.
const U = 0.4;
const at = (s: number) => 200 - s * U;
const cobalt = 0x24489a,
  royal = 0x3865bd,
  bone = 0xdde4ec,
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

const builders: Record<CanonHull, (b: HullBuilder) => void> = { defender, intrepid, cruiser, scout };
export function canonGeometry(hull: CanonHull) {
  const b = new HullBuilder();
  builders[hull](b);
  return b.geometry();
}
