import type { Vec3 } from '../../lib/astro/kepler';
import { HullBuilder } from '../aurora/mesh';
import {
  at,
  U,
  sides,
  pale,
  ash,
  lead,
  gun,
  soot,
  pit,
  crimson,
  blood,
  ember,
  flame,
  lamp,
  glass,
  fillet,
  mirror,
  ease,
  sweep,
  plate,
  slab,
  pillar,
  blade,
  turret,
  muzzles,
  nozzle,
  windows,
  type P2,
} from './kit';

// The Jung picket frigate, Starhood's own design: a slender spindle hull
// standing inside an octagonal listening hoop, with a sensor boom ahead of
// the bow and a dish under the keel. Everything is in thousandths of the
// length, measured from the tip of the boom.

const P = (s: number, y: number, z: number): Vec3 => [at(s), y * U, z * U];
const cross = (a: Vec3, c: Vec3): Vec3 => [
  a[1] * c[2] - a[2] * c[1],
  a[2] * c[0] - a[0] * c[2],
  a[0] * c[1] - a[1] * c[0],
];
const unit = (a: Vec3): Vec3 => {
  const d = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / d, a[1] / d, a[2] / d];
};
// A circle of points about a centre and across a direction, in model units.
// An even count keeps a mirrored pair of circles mirrored point for point.
function circle(c: Vec3, n: Vec3, r: number, count: number, out = 0): Vec3[] {
  const u = unit(cross(Math.abs(n[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], n)),
    v = cross(n, u);
  return Array.from({ length: count }, (_, i) => {
    const a = ((i + 0.5) * Math.PI * 2) / count,
      p = Math.cos(a) * r,
      q = Math.sin(a) * r;
    return [
      c[0] + n[0] * out + u[0] * p + v[0] * q,
      c[1] + n[1] * out + u[1] * p + v[1] * q,
      c[2] + n[2] * out + u[2] * p + v[2] * q,
    ];
  });
}
// A straight tapered rod between two points, in thousandths.
function rod(b: HullBuilder, a: Vec3, c: Vec3, r0: number, r1: number, paint: number, count = 4) {
  const from = P(...a),
    to = P(...c),
    along = unit([to[0] - from[0], to[1] - from[1], to[2] - from[2]]);
  b.skin([circle(from, along, r0 * U, count), circle(to, along, r1 * U, count)], paint);
}
// A lens or a lamp in a raised bezel, facing along a direction. The centre
// and the direction are in model units, the radius and height in thousandths.
function lens(b: HullBuilder, c: Vec3, n: Vec3, r: number, h: number, tint = glass, glow = 0) {
  const disc = (radius: number, out: number) => circle(c, n, radius * r * U, 10, out * h * U);
  b.skin([disc(1.36, -0.3), disc(1.3, 0.72), disc(1.05, 0.88), disc(0.95, 0.4)], gun, soot);
  b.skin([disc(0.95, 0.45), disc(0.58, 0.86), disc(0.16, 1)], tint, tint, glow);
}
// A shape turned about an upright axis on the keel line: radius and height
// pairs from one end to the other.
function turned(b: HullBuilder, s: number, z: number, profile: number[][], paint: number, cap = paint, count = 28) {
  b.skin(
    profile.map(([r, d]) => circle(P(s, 0, z + d), [0, 0, 1], r * U, count)),
    paint,
    cap,
  );
}

// Station, half beam, deck and keel of the spindle hull.
const spindle = [
  [150, 13, 24, -14],
  [158, 16.5, 27, -18.5],
  [200, 27.5, 36, -31],
  [255, 37.5, 43, -43],
  [272, 39.5, 44, -46],
  [340, 44.5, 44, -51],
  [400, 46, 44, -52],
  [660, 46, 44, -52],
  [760, 42, 44, -46],
  [850, 35.5, 42, -38],
  [925, 30, 38, -29],
];
// Slab sides between a drawn-in keel and chamfered deck edges.
const frame = ([, half, top, bottom]: number[]) => {
  const c = Math.min(8, half * 0.32);
  return fillet(
    mirror([
      [half * 0.5, bottom],
      [half, bottom + (top - bottom) * 0.24],
      [half, top - c * 1.1],
      [half - c, top],
    ]),
    2.2,
    3,
  );
};
// Ring points of each face of a frame, between its rounded corners.
const bilge = (starboard: boolean): [number, number] => (starboard ? [6 * 4 + 3, 7 * 4] : [3, 4]);
const wall = (starboard: boolean): [number, number] => (starboard ? [5 * 4 + 3, 6 * 4] : [1 * 4 + 3, 2 * 4]);
const chamfer = (starboard: boolean): [number, number] => (starboard ? [4 * 4 + 3, 5 * 4] : [2 * 4 + 3, 3 * 4]);
const keel: [number, number] = [7 * 4 + 3, 0];
// A band between two heights on the upright side, and a panel on the deck.
// Both follow the hull, so plates laid on them stay conformal.
const belt =
  (side: number, z0: number, z1: number) =>
  ([, half]: number[]): P2[] => [
    [side * half, z0 - 1],
    [side * half, z0],
    [side * half, z1],
    [side * half, z1 + 1],
  ];
const panel =
  (w: number) =>
  ([, , top]: number[]): P2[] => [
    [-w / 2 - 1, top],
    [-w / 2, top],
    [w / 2, top],
    [w / 2 + 1, top],
  ];

// The armored waist that carries the hoop and the bridge.
const collar = [
  [390, 47.5, 47, -54.5],
  [398, 50, 54, -57],
  [650, 50, 54, -57],
  [658, 47.5, 47, -54.5],
];

// The drive block, larger than the transom all round.
const drive = [
  [874, 41, 37, -35],
  [882, 46, 42, -40],
  [962, 46, 42, -40],
  [988, 42, 37, -35],
];
const yoke = ([, half, top, bottom]: number[]) =>
  fillet(
    mirror([
      [half - 6, bottom],
      [half, bottom + 8],
      [half, top - 12],
      [half - 11, top],
    ]),
    3,
    3,
  );

// The sensor boom ahead of the bow: station and half width, on its own axis.
const boomZ = 5;
const boom = [
  [30, 3.2],
  [100, 4.2],
  [156, 5],
];

// The listening hoop is an octagon across the keel with flats at the top,
// the bottom and both sides: its station, the outer and inner flats and half
// its depth along the keel.
const hoopAt = 450,
  rim = 150,
  bore = 122,
  deep = 16,
  lip = 4.5,
  well = 3.5;
const tan8 = Math.tan(Math.PI / 8);
// A point on flat k of the hoop. u runs from -1 at one corner to 1 at the
// next, r is the distance of the flat from the axis and d is aft of the plane.
const onHoop = (k: number, u: number, r: number, d: number): Vec3 => {
  const c = ((k + 1) * Math.PI) / 4,
    t = u * r * tan8;
  return [at(hoopAt + d), (r * Math.cos(c) - t * Math.sin(c)) * U, (r * Math.sin(c) + t * Math.cos(c)) * U];
};
const span = (profile: number[][], k: number, u: number) => profile.map(([d, r]) => onHoop(k, u, r, d));
// The hoop section grown outward, for the bands and joints that wrap it.
const girth = (grow: number, round: number, k = 2) =>
  fillet(
    [
      [-deep - grow, bore - grow],
      [deep + grow, bore - grow],
      [deep + grow, rim + grow],
      [-deep - grow, rim + grow],
    ],
    round,
    k,
  );
// A block standing on a face of the hoop from depth d0 to d1, drawn in at
// its outer end.
function stud(
  b: HullBuilder,
  k: number,
  [u0, u1]: number[],
  [r0, r1]: number[],
  [d0, d1]: number[],
  paint: number,
  draw = 0,
) {
  const du = draw / (((r0 + r1) / 2) * tan8);
  const base = [
    [u0, r0],
    [u1, r0],
    [u1, r1],
    [u0, r1],
  ].map(([u, r]) => onHoop(k, u, r, d0));
  const top = [
    [u0 + du, r0 + draw],
    [u1 - du, r0 + draw],
    [u1 - du, r1 - draw],
    [u0 + du, r1 - draw],
  ].map(([u, r]) => onHoop(k, u, r, d1));
  b.quad(top[0], top[1], top[2], top[3], paint);
  for (let e = 0; e < 4; e++) b.quad(base[e], base[(e + 1) % 4], top[(e + 1) % 4], top[e], paint);
}

function hoop(b: HullBuilder) {
  const shell = [[-deep, bore + lip], ...girth(0, 3, 3), [-deep, rim - lip]];
  const floor = -deep + well;
  const rows = 3,
    cols = 12,
    edge = 0.86,
    pitchR = (rim - bore - 2 * lip - 0.6) / rows,
    pitchU = (2 * edge) / cols;
  for (let k = 0; k < 8; k++) {
    const banded = k % 2 === 0,
      tier = Math.round(Math.sin(((k + 1) * Math.PI) / 4) * 2) + 2;
    b.patch([span(shell, k, -1), span(shell, k, 1)], lead);
    // The well in the forward face that holds the sensor tiles.
    for (const r of [bore + lip, rim - lip]) {
      const side = [
        [-deep, r],
        [floor, r],
      ];
      b.patch([span(side, k, -1), span(side, k, 1)], gun);
    }
    const bed = [
      [floor, bore + lip],
      [floor, rim - lip],
    ];
    b.patch([span(bed, k, -1), span(bed, k, 1)], pit);
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < cols; j++) {
        const off = Math.abs(j - (cols - 1) / 2) - 0.5;
        if (banded && off < 2) continue;
        const r0 = bore + lip + 0.6 + i * pitchR,
          u0 = -edge + j * pitchU + 0.006;
        const tone = (i * 3 + off * 2 + tier) % 7 === 0 ? gun : (i + off) % 2 ? soot : glass;
        stud(b, k, [u0, u0 + pitchU - 0.012], [r0, r0 + pitchR - 0.6], [floor, -deep + 0.9], tone, 0.45);
      }
    // Armor plates on the outer flat.
    for (const [u0, u1] of banded
      ? [
          [-0.82, -0.37],
          [0.37, 0.82],
        ]
      : [
          [-0.82, -0.05],
          [0.05, 0.82],
        ]) {
      const foot = [-10.5, -9.5, 9.5, 10.5].map((d) => [d, rim]),
        top = foot.map(([d], i) => [d, rim + (i % 3 ? 1.1 : 0)]);
      b.patch([span(foot, k, u0), span(top, k, u0 + 0.008), span(top, k, u1 - 0.008), span(foot, k, u1)], ash);
    }
    // A cable run round the after face, with junction boxes on it.
    const run = [
      [deep, 128],
      [deep + 1, 129.2],
      [deep + 1, 143],
      [deep, 144.2],
    ];
    b.patch([span(run, k, -1), span(run, k, 1)], gun);
    for (const u of banded ? [-0.6, 0.6] : [-0.56, 0, 0.56])
      stud(b, k, [u - 0.07, u + 0.07], [131, 141], [deep + 0.4, deep + 2.6], ash, 0.5);
    // A crimson band where a strut lands.
    if (banded)
      b.skin(
        [
          span(girth(0.5, 3.5), k, -0.32),
          span(girth(1.3, 3.5), k, -0.29),
          span(girth(1.3, 3.5), k, 0.29),
          span(girth(0.5, 3.5), k, 0.32),
        ],
        crimson,
        blood,
      );
    // The joint at each corner, with an ember lamp on both faces.
    const joint = girth(1.6, 4);
    b.skin([span(joint, (k + 7) % 8, 0.87), span(joint, k, -1), span(joint, k, -0.87)], gun, soot);
    for (const face of sides)
      lens(b, onHoop(k, -1, (rim + bore) / 2, face * (deep + 1.4)), [-face, 0, 0], 2.6, 1.8, ember, 1.7);
  }
}

// Four struts carry the hoop from the collar in an X.
function struts(b: HullBuilder) {
  const section = (phi: number, rho: number, s0: number, s1: number, t: number): Vec3[] =>
    fillet(
      [
        [s0, -t / 2],
        [s1, -t / 2],
        [s1, t / 2],
        [s0, t / 2],
      ],
      Math.min(t, s1 - s0) * 0.3,
      2,
    ).map(([s, v]) => [
      at(s),
      (rho * Math.cos(phi) - v * Math.sin(phi)) * U,
      (rho * Math.sin(phi) + v * Math.cos(phi)) * U,
    ]);
  for (let j = 0; j < 4; j++) {
    // The upper pair leave the hull at the deck edge, the lower at the bilge.
    const phi = ((2 * j + 1) * Math.PI) / 4,
      exit = j < 2 ? 67 : 57,
      waist = exit + 13;
    b.skin(
      [
        section(phi, exit - 16, 420, 494, 20),
        section(phi, exit + 2, 422, 492, 18),
        section(phi, waist, 430, 482, 12.5),
        section(phi, 125, 437, 465, 10),
      ],
      lead,
      gun,
    );
    // A raised spine on both faces.
    const thick = (rho: number) => 14.1 - (2.5 * (rho - waist)) / (125 - waist);
    b.skin([section(phi, waist + 5, 449, 461, thick(waist + 5)), section(phi, 117, 447, 457, thick(117))], ash, gun);
  }
}

// The sensor cluster at the tip of the boom: a faceted head with dark lenses
// and two whip aerials.
function cluster(b: HullBuilder) {
  const girdle = (s: number, r: number): Vec3[] =>
    Array.from({ length: 8 }, (_, i) => {
      const a = Math.PI / 8 + (i * Math.PI) / 4;
      return P(s, r * Math.cos(a), boomZ + r * Math.sin(a));
    });
  const rings = [girdle(3, 5.6), girdle(10, 12.5), girdle(24, 16), girdle(33, 11), girdle(40, 5.2)];
  const facet = (j: number, i: number) => [
    rings[j][i],
    rings[j][(i + 1) % 8],
    rings[j + 1][(i + 1) % 8],
    rings[j + 1][i],
  ];
  // Every facet is its own patch, so every edge is a crease.
  [gun, lead, gun, soot].forEach((paint, j) => {
    for (let i = 0; i < 8; i++) {
      const [p, q, r, s] = facet(j, i);
      b.quad(p, q, r, s, paint);
    }
  });
  for (let i = 1; i < 7; i += 2) b.quad(rings[0][0], rings[0][i], rings[0][i + 1], rings[0][(i + 2) % 8], soot);
  // A lens in the middle of a facet, facing out of it.
  const eye = (j: number, i: number, r: number, h: number) => {
    const f = facet(j, i),
      c = [0, 1, 2].map((n) => (f[0][n] + f[1][n] + f[2][n] + f[3][n]) / 4) as Vec3,
      n = unit(
        cross(
          [f[1][0] - f[0][0], f[1][1] - f[0][1], f[1][2] - f[0][2]],
          [f[3][0] - f[0][0], f[3][1] - f[0][1], f[3][2] - f[0][2]],
        ),
      );
    const out = n[1] * c[1] + n[2] * (c[2] - boomZ * U) < 0 ? -1 : 1;
    lens(b, c, [n[0] * out, n[1] * out, n[2] * out], r, h);
  };
  lens(b, P(3, 0, boomZ), [1, 0, 0], 3.8, 3);
  for (const i of [0, 2, 4, 6]) eye(0, i, 2.4, 1.2);
  for (const i of [3, 5, 7]) eye(1, i, 3.6, 1.5);
  for (const side of sides) rod(b, [28, side * 7, boomZ + 7], [86, side * 31, 47], 1.5, 0.6, ash);
}

// The dish under the keel, on its mast, with a feed horn on four legs.
function dish(b: HullBuilder) {
  const s = 585,
    z = -86;
  pillar(
    b,
    [
      { z: -55, s0: 566, s1: 604, y: 0, w: 22 },
      { z: -68, s0: 574, s1: 596, y: 0, w: 13 },
      { z: -85, s0: 579, s1: 591, y: 0, w: 9 },
    ],
    gun,
    { cap: soot },
  );
  turned(
    b,
    s,
    z,
    [
      [6, 5],
      [9.5, 3],
      [9.5, 0.5],
      [7, -0.5],
    ],
    lead,
  );
  // The bowl is a shell with a lip, and the reflector is a liner inside it.
  turned(
    b,
    s,
    z,
    [
      [4, 3],
      [10, 0],
      [22, -3.5],
      [34, -9.5],
      [42, -15.5],
      [44.5, -18],
      [44.5, -19.6],
      [43, -19.6],
      [41.5, -17.6],
      [33, -11.6],
      [21, -6.2],
      [9, -3],
      [0.6, -2.4],
    ],
    lead,
  );
  turned(
    b,
    s,
    z,
    [
      [0.6, -3.1],
      [9, -3.7],
      [21, -6.9],
      [33, -12.3],
      [40.5, -17.6],
      [40.5, -16.4],
      [33, -11.1],
      [21, -5.7],
      [9, -2.5],
      [0.6, -1.9],
    ],
    pale,
  );
  turned(
    b,
    s,
    z,
    [
      [0.6, -36],
      [3.6, -37],
      [3.6, -41],
      [2, -43],
      [0.6, -43.4],
    ],
    soot,
    soot,
    12,
  );
  const about = (a: number, r: number, d: number): Vec3 => [s - r * Math.cos(a), r * Math.sin(a), z + d];
  for (let i = 0; i < 4; i++) {
    const a = ((2 * i + 1) * Math.PI) / 4;
    rod(b, about(a, 42.5, -19), about(a, 2.6, -38), 0.85, 0.65, gun);
  }
  // Ribs over the back of the bowl.
  for (let i = 0; i < 8; i++) {
    const a = ((2 * i + 1) * Math.PI) / 8;
    rod(b, about(a, 9, 2.6), about(a, 30, -5), 1, 0.9, gun);
    rod(b, about(a, 30, -5), about(a, 44, -16.4), 0.9, 0.8, gun);
  }
}

// One twin mount on the foredeck and one on the after deck: station, deck and size.
const fore = [300, 45.6, 21],
  after = [738, 45.6, 20];
// The foredeck mount bears on the bow, over the boom: two muzzles in model units.
export const picketMuzzles: Vec3[] = muzzles(fore[0], 0, fore[1], fore[2]);

export function picketGeometry() {
  const b = new HullBuilder();

  sweep(b, spindle, frame, lead, { step: 9, cap: gun });
  for (const starboard of [false, true]) {
    // Crimson along both deck edges, broken at the deck joints.
    for (const [from, to] of [
      [166, 204],
      [210, 242],
      [250, 332],
      [340, 386],
      [662, 702],
      [710, 768],
      [776, 832],
      [840, 870],
    ])
      plate(b, spindle, frame, from, to, chamfer(starboard), crimson, { lift: 0.5, cap: blood, step: 9 });
    // The bow cheeks.
    plate(b, spindle, frame, 156, 238, wall(starboard), crimson, { lift: 0.5, cap: blood, step: 9 });
    for (const [from, to] of [
      [246, 384],
      [664, 868],
    ])
      plate(b, spindle, frame, from, to, bilge(starboard), gun, { lift: 0.45, cap: soot, step: 9 });
  }
  for (const side of sides)
    for (const [from, to] of [
      [246, 386],
      [662, 868],
    ])
      plate(b, spindle, belt(side, -8, -3), from, to, [1, 2], ash, { lift: 0.4, cap: gun, step: 9 });
  for (const side of sides)
    for (const [from, to] of [
      [262, 318],
      [324, 384],
      [680, 746],
      [752, 820],
    ])
      plate(b, spindle, belt(side, -17.5, -11), from, to, [1, 2], gun, { lift: 0.4, cap: soot, step: 9 });
  for (const [from, to] of [
    [204, 384],
    [664, 866],
  ])
    plate(b, spindle, frame, from, to, keel, gun, { lift: 0.45, cap: soot, step: 9 });
  windows(b, spindle, 250, 384, 14, 20, { size: 1.6 });
  windows(b, spindle, 664, 850, 14, 28, { size: 1.6 });

  // The bow face, the boom in its socket and two stays to the cheeks.
  slab(b, 148.8, 151, 0, 18, -8, 18, soot, { round: 2, bevel: 0.5 });
  slab(b, 139, 154, 0, 15, boomZ - 7.5, boomZ + 7.5, lead, { round: 3, bevel: 3 });
  sweep(
    b,
    boom,
    ([, h]) =>
      fillet(
        [
          [-h, -h],
          [h, -h],
          [h, h],
          [-h, h],
        ],
        h * 0.45,
        2,
      ),
    gun,
    { z: boomZ, step: 40, cap: soot },
  );
  slab(b, 97, 104, 0, 12.4, boomZ - 6.2, boomZ + 6.2, ash, { round: 2, bevel: 1.2 });
  slab(b, 58, 63, 0, 10.4, boomZ - 5.2, boomZ + 5.2, ash, { round: 1.6, bevel: 1 });
  for (const side of sides) rod(b, [178, side * 20, 16], [101, side * 4, boomZ + 1.5], 1.1, 0.9, gun);
  cluster(b);

  // The foredeck: a hatch, the gun on its pad and a dark hatch in a coaming.
  for (const s of [246, 336, 706, 772, 836]) {
    const [, half, top] = ease(spindle, s);
    slab(b, s - 0.8, s + 0.8, 0, 2 * half - 19, top - 0.6, top + 0.8, gun, { round: 0.3, bevel: 0.2 });
  }
  plate(b, spindle, panel(26), 210, 240, [1, 2], crimson, { lift: 0.6, cap: blood, step: 9 });
  slab(b, 272, 328, 0, 50, 43, fore[1] + 0.7, gun, { round: 1, bevel: 1 });
  slab(b, 344, 382, 0, 34, 43.4, 45.4, ash, { round: 0.8, bevel: 0.8 });
  slab(b, 348, 378, 0, 26, 44, 46.2, soot, { round: 0.8, bevel: 0.8 });
  // A sensor blister under the forebody.
  turned(
    b,
    318,
    -49,
    [
      [15, 2],
      [15, -1.6],
      [13, -2.6],
    ],
    gun,
  );
  turned(
    b,
    318,
    -49,
    [
      [13, 0],
      [13, -3],
      [11, -6],
      [7, -8.4],
      [0.6, -9.4],
    ],
    glass,
  );

  // The collar, with the hoop mounts and a boat bay on each side.
  sweep(b, collar, frame, lead, { step: 42, cap: gun });
  for (const starboard of [false, true]) {
    for (const [from, to] of [
      [402, 418],
      [500, 646],
    ])
      plate(b, collar, frame, from, to, chamfer(starboard), crimson, { lift: 0.5, cap: blood, step: 42 });
    plate(b, collar, frame, 500, 646, bilge(starboard), gun, { lift: 0.45, cap: soot, step: 42 });
  }
  for (const side of sides) {
    slab(b, 428, 488, side * 50.4, 2.8, -24, 30, gun, { round: 0.8, bevel: 0.8 });
    slab(b, 436, 480, side * 51.3, 2.2, -16, 22, soot, { round: 0.6, bevel: 0.6 });
    for (let i = 0; i < 5; i++)
      slab(b, 440 + i * 8, 444 + i * 8, side * 52, 2, 16, 18, i === 2 ? lamp : flame, {
        round: 0.3,
        bevel: 0.3,
        glow: 1.5,
      });
    slab(b, 546, 610, side * 50.4, 2, -25, 5, crimson, { round: 0.6, bevel: 0.8 });
    slab(b, 550, 606, side * 51, 2, -21, 1, pit, { round: 0.5, bevel: 0.6 });
    for (let i = 0; i < 4; i++)
      slab(b, 555 + i * 13, 562 + i * 13, side * 51.9, 1.6, -18, -14, i === 1 ? lamp : flame, {
        round: 0.4,
        bevel: 0.4,
        glow: 1.6,
      });
    slab(b, 553, 603, side * 51.9, 1.6, -1.6, -0.4, flame, { round: 0.3, bevel: 0.3, glow: 1.4 });
  }
  windows(b, collar, 504, 644, 34, 20, { size: 1.6 });
  // The collar deck ahead of the bridge, and a fairing under the dish mast.
  slab(b, 404, 492, 0, 22, 53.4, 55, gun, { round: 0.6, bevel: 0.6 });
  slab(b, 466, 490, 0, 16, 54.4, 56.2, crimson, { round: 0.7, bevel: 0.7 });
  for (const side of sides) {
    b.skin(
      [
        [6, 1.2],
        [6, 3],
        [4.6, 5.4],
        [2.4, 6.8],
        [0.4, 7.2],
      ].map(([r, d]) => circle(P(414, side * 24, 53.5 + d), [0, 0, 1], r * U, 16)),
      glass,
    );
    b.skin(
      [
        [7.4, 0],
        [7.4, 1.6],
        [6, 2.4],
      ].map(([r, d]) => circle(P(414, side * 24, 53.5 + d), [0, 0, 1], r * U, 16)),
      gun,
    );
  }
  slab(b, 556, 614, 0, 30, -60, -56, gun, { round: 1.4, bevel: 1.6 });

  hoop(b);
  struts(b);
  dish(b);

  // The bridge: a low house with a band of lit windows round its face and
  // sides, and a sensor deck on its roof.
  pillar(
    b,
    [
      { z: 53, s0: 498, s1: 634, y: 0, w: 60 },
      { z: 66, s0: 498, s1: 634, y: 0, w: 60 },
      { z: 69, s0: 502, s1: 631, y: 0, w: 53 },
    ],
    lead,
    { cap: gun, round: 5 },
  );
  slab(b, 496.6, 499, 0, 50, 57, 65, soot, { round: 1, bevel: 0.5 });
  for (let i = 0; i < 7; i++)
    slab(b, 495.6, 498.6, (i - 3) * 6.8, 5.2, 58.6, 63.4, Math.abs(i - 3) === 2 ? flame : lamp, {
      round: 1,
      bevel: 0.4,
      glow: 1.6,
    });
  for (const side of sides) {
    slab(b, 506, 626, side * 30.3, 1.6, 57, 65, soot, { round: 0.5, bevel: 0.6 });
    for (let i = 0; i < 12; i++)
      slab(b, 510 + i * 9.6, 516.4 + i * 9.6, side * 30.9, 1.6, 58.6, 63.4, i === 7 ? flame : lamp, {
        round: 0.5,
        bevel: 0.5,
        glow: 1.6,
      });
    rod(b, [624, side * 21, 68], [634, side * 23, 88], 1.3, 0.6, ash);
  }
  pillar(
    b,
    [
      { z: 67, s0: 522, s1: 612, y: 0, w: 38 },
      { z: 74, s0: 526, s1: 608, y: 0, w: 32 },
    ],
    ash,
    { cap: gun, round: 4 },
  );
  slab(b, 576, 602, 0, 18, 73.4, 75.2, soot, { round: 0.8, bevel: 0.7 });
  turned(
    b,
    544,
    73,
    [
      [9.5, 0],
      [9.5, 1.8],
      [8, 2.6],
    ],
    gun,
    gun,
    20,
  );
  turned(
    b,
    544,
    73,
    [
      [8, 1.4],
      [8, 3.4],
      [6.2, 6.4],
      [3.2, 8.2],
      [0.5, 8.8],
    ],
    glass,
    glass,
    20,
  );
  rod(b, [566, 0, 73], [569, 0, 99], 1.6, 0.7, gun);
  rod(b, [568, -9, 91], [568, 9, 91], 0.7, 0.7, gun);

  // The after deck: a vent, the after gun on its pad and a hatch.
  slab(b, 666, 700, 0, 36, 43.4, 45.4, ash, { round: 0.8, bevel: 0.8 });
  for (let i = 0; i < 5; i++) slab(b, 670 + i * 6, 673.6 + i * 6, 0, 28, 44.6, 46.4, soot, { round: 0.4, bevel: 0.4 });
  slab(b, 712, 764, 0, 50, 43, after[1] + 0.7, gun, { round: 1, bevel: 1 });
  plate(b, spindle, panel(24), 802, 830, [1, 2], crimson, { lift: 0.6, cap: blood, step: 9 });

  // The drive block, with two square nozzles side by side.
  sweep(b, drive, yoke, lead, { step: 30, cap: soot });
  plate(b, drive, yoke, 888, 958, [3 * 4 + 3, 4 * 4], ash, { lift: 0.5, cap: gun, step: 30 });
  slab(b, 900, 946, 0, 30, 42.4, 44.8, soot, { round: 0.8, bevel: 0.8 });
  for (let i = 0; i < 5; i++) slab(b, 904 + i * 8.4, 908 + i * 8.4, 0, 24, 43.6, 45.6, gun, { round: 0.4, bevel: 0.4 });
  slab(b, 978, 996, 0, 3.6, -31, 33, gun, { round: 0.8, bevel: 0.8 });
  for (const side of sides) {
    slab(b, 894, 952, side * 46.2, 2, -16, 14, soot, { round: 0.6, bevel: 0.6 });
    for (let i = 0; i < 4; i++)
      slab(b, 898, 948, side * 46.9, 1.8, -12 + i * 6.6, -9 + i * 6.6, gun, { round: 0.4, bevel: 0.4 });
    nozzle(b, 1000, side * 22, 1, 38, 50, 18, ash);
    // A short fin, canted outboard, with a crimson leading edge.
    blade(
      b,
      [
        { lead: P(884, side * 30, 40), trail: P(952, side * 30, 40), thick: 8 * U },
        { lead: P(928, side * 54, 88), trail: P(962, side * 54, 88), thick: 3.5 * U },
      ],
      unit([0, side * 48, -24]),
      lead,
      crimson,
      0.22,
    );
    slab(b, 880, 954, side * 30, 13, 40.6, 44.6, gun, { round: 1, bevel: 1.2 });
  }

  turret(b, fore[0], 0, fore[1], fore[2]);
  turret(b, after[0], 0, after[1], after[2], { aim: -1 });
  return b.geometry();
}
