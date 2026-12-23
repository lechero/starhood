import type { Vec3 } from '../../lib/astro/kepler';
import { HullBuilder } from '../aurora/mesh';
import {
  at,
  U,
  sides,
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
  ease,
  stops,
  ring,
  sweep,
  slab,
  pillar,
  blade,
  turret,
  muzzles,
  nozzle,
  windows,
  type P2,
} from './kit';

// The Jung strike destroyer, a torpedo boat of our own design: a broad flat
// arrowhead that runs in close, fires eight tubes from its blunt bow and
// breaks away. Everything is in thousandths of the length, measured from the
// lip of the torpedo block.

type Corner = [y: number, z: number, radius: number];
// Each corner is rounded by its own radius into four points, so the chines
// stay sharp while the keel and the spine are eased.
const round = (corners: Corner[]): P2[] =>
  corners.flatMap((p, i) => {
    const n = corners.length;
    const reach = (q: Corner): P2 => {
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1,
        t = Math.min(p[2], 0.46 * d) / d;
      return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    };
    const a = reach(corners[(i + n - 1) % n]),
      c = reach(corners[(i + 1) % n]);
    return [0, 1 / 3, 2 / 3, 1].map((u): P2 => {
      const v = 1 - u;
      return [v * v * a[0] + 2 * u * v * p[0] + u * u * c[0], v * v * a[1] + 2 * u * v * p[1] + u * u * c[1]];
    });
  });
const both = (half: Corner[]): Corner[] => [...half, ...half.map(([y, z, r]): Corner => [-y, z, r]).reverse()];

// Station, half beam, spine top, keel, half width of the spine, half height
// of the chine band, height of the spine over the shoulders and the level of
// the chine. The beam grows in a straight line to its widest at station 852.
const hull = [
  [13, 45.6, 27.3, -27.3, 29, 17, 2.5, 0],
  [36, 48.5, 28.6, -28.8, 29, 17, 3, 0],
  [120, 58.93, 33.8, -34.5, 28, 12.5, 6, -0.6],
  [280, 78.83, 43, -43, 27, 4.5, 11, -2.4],
  [420, 96.25, 50, -46.5, 29, 4, 12, -3],
  [600, 118.65, 56, -47, 36, 4, 13, -3],
  [800, 143.53, 58, -47, 44, 4, 13, -3],
  [842, 148.75, 58, -46.6, 45.6, 4, 13, -3],
  [852, 150, 58, -46.4, 46, 4, 13, -3],
  [880, 147.6, 57, -45, 46.6, 4, 12.5, -3],
];
// Flat keel, belly, upright chine band, armored shoulder, the wall of the
// spine and its flat top. The ten flats are numbered from the port belly (0)
// over the spine (4) to the starboard belly (8), then the keel (9).
const section =
  (grow = 0) =>
  ([, half, top, bottom, spine, edge, rise, mid]: number[]) =>
    round(
      both([
        [(half + grow) * 0.58, bottom - grow, 3],
        [half + grow, mid - edge - grow * 0.5, 0.9],
        [half + grow, mid + edge + grow * 0.5, 0.9],
        [spine + rise * 0.3 + grow * 0.6, top - rise + grow, 1.6],
        [spine + grow * 0.4, top + grow, 1.6],
      ]),
    );
const skin = section();

// The two ends of flat n of an outline, and the normal out of it.
const flat = (outline: P2[], n: number) => {
  const a = outline[n * 4 + 3],
    c = outline[((n + 1) * 4) % outline.length],
    d = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1,
    out = (c[1] - a[1]) * (a[0] + c[0]) + (a[0] - c[0]) * (a[1] + c[1]) < 0 ? -1 : 1;
  return { a, c, normal: [(out * (c[1] - a[1])) / d, (out * (a[0] - c[0])) / d] as P2 };
};
// A point on a flat of the hull at a station, sunk a little into the plating.
const perch = (s: number, n: number, t: number, sink = 0) => {
  const { a, c, normal } = flat(skin(ease(hull, s)), n);
  return { y: a[0] + (c[0] - a[0]) * t - normal[0] * sink, z: a[1] + (c[1] - a[1]) * t - normal[1] * sink, normal };
};

type Trim = { lift?: number; cap?: number; glow?: number; step?: number; y?: number; wide?: boolean };
// A raised plate on one flat of a swept hull. Each cut is a station and the
// two edges of the plate across the flat: fractions from its first corner, or
// offsets from the centreline when wide. The edges run straight between cuts,
// so a plate can be a wedge.
function panel(
  b: HullBuilder,
  knots: number[][],
  shape: (k: number[]) => P2[],
  n: number,
  cuts: number[][],
  paint: number,
  o: Trim = {},
) {
  const lift = (o.lift ?? 0.8) * U;
  const rows = stops(cuts, o.step ?? 8).map((s) => {
    let i = 1;
    while (i < cuts.length - 1 && cuts[i][0] < s) i++;
    const p = cuts[i - 1],
      q = cuts[i],
      f = (s - p[0]) / (q[0] - p[0]);
    const { a, c, normal } = flat(shape(ease(knots, s)), n);
    const [t0, t1] = [1, 2].map((j) => {
      const e = p[j] + (q[j] - p[j]) * f;
      return o.wide ? (e - a[0]) / (c[0] - a[0]) : e;
    });
    return [0, 0.5, 1].map((m) => {
      const t = t0 + (t1 - t0) * m;
      const foot: Vec3 = [at(s), ((o.y ?? 0) + a[0] + (c[0] - a[0]) * t) * U, (a[1] + (c[1] - a[1]) * t) * U];
      return { foot, top: [foot[0], foot[1] + normal[0] * lift, foot[2] + normal[1] * lift] as Vec3 };
    });
  });
  b.patch(
    rows.map((r) => r.map((p) => p.top)),
    paint,
    o.glow,
  );
  const rim = o.cap ?? paint;
  for (const row of [rows[0], rows.at(-1)!]) b.patch([row.map((p) => p.top), row.map((p) => p.foot)], rim, o.glow);
  for (const edge of [0, 2]) b.patch([rows.map((r) => r[edge].top), rows.map((r) => r[edge].foot)], rim, o.glow);
}

// The magazine trunk under the forward hull: station, half width and depth
// below the keel.
const trunk = [
  [66, 9, 1],
  [92, 19, 6],
  [372, 25, 6],
  [398, 17, 1],
];
const vault = ([s, half, drop]: number[]) => {
  const bottom = ease(hull, s)[3];
  return round(
    both([
      [half * 0.8, bottom - drop, 1.5],
      [half, bottom - drop + Math.min(3, drop * 0.5), 1.2],
      [half, bottom + 2, 1],
    ]),
  );
};

// An engine pod at each stern corner: station, inner wall, outer wall, top
// and bottom. The outer wall keeps inside the chine, and abaft the transom
// the inner walls open the notch between the pods.
const centre = 115;
const pods = [
  [748, 92, 134.5, 1, -6],
  [766, 86.5, 136.8, 28.6, -32.6],
  [770, 86, 137.3, 30, -34],
  [800, 86, 141, 30, -34],
  [836, 86, 145.5, 30, -34],
  [852, 86, 147.5, 30, -34],
  [878, 59.1, 147.4, 30, -34],
  [882, 60, 147.3, 30, -34],
  [988, 83.6, 146, 29, -33],
];
// A box about its own centre with both outer edges chamfered. Its flats run
// from the bottom (0) up the outer wall (2) and over the top (4) to the
// inner wall (5).
const pod =
  (side: number) =>
  ([, inner, outer, top, bottom]: number[]) => {
    const h = top - bottom;
    return round([
      [inner, bottom, 2.5],
      [outer - Math.min(8, h * 0.2), bottom, 2],
      [outer, bottom + Math.min(9, h * 0.25), 2],
      [outer, top - Math.min(12, h * 0.3), 2],
      [outer - Math.min(11, h * 0.28), top, 2],
      [inner, top, 2.5],
    ]).map(([y, z]): P2 => [side * (y - centre), z]);
  };

// The forward battery: a twin mount canted on each shoulder ahead of the
// bridge. Its four muzzles bear on the bow, in model units.
const calibre = 20,
  battery = perch(300, 2, 0.5, 0.8);
const canted = (side: number) => ({ normal: [side * battery.normal[0], battery.normal[1]] as P2 });
export const strikerMuzzles: Vec3[] = sides.flatMap((side) =>
  muzzles(300, side * battery.y, battery.z, calibre, canted(side)),
);

export function strikerGeometry() {
  const b = new HullBuilder();
  const on = (n: number, cuts: number[][], paint: number, o: Trim = {}) => panel(b, hull, skin, n, cuts, paint, o);
  // A plate on a port flat of the hull and its twin to starboard.
  const twin = (n: number, cuts: number[][], paint: number, o: Trim = {}) => {
    on(n, cuts, paint, o);
    on(
      8 - n,
      cuts.map(([s, a, c]) => [s, 1 - c, 1 - a]),
      paint,
      o,
    );
  };
  // A plate on the spine (4) or the keel (9) between two offsets from the
  // centreline, alone or as a pair either side of it.
  const deck = (n: number, cuts: number[][], paint: number, o: Trim = {}) => on(n, cuts, paint, { ...o, wide: true });
  const decks = (n: number, cuts: number[][], paint: number, o: Trim = {}) => {
    for (const side of sides)
      deck(
        n,
        cuts.map(([s, a, c]) => [s, side * a, side * c]),
        paint,
        o,
      );
  };

  sweep(b, hull, skin, lead, { step: 8, cap: gun });

  // The torpedo block: an armored collar round the blunt bow, with the tube
  // face set deep inside its lip.
  const collar = (s: number, grow: number) => ring(s, section(grow)(ease(hull, s)));
  b.skin(
    [collar(41, -1), collar(36, 2.4), collar(3, 2.4), collar(0, 1.2), collar(0, -3.4), collar(12, -4.6)],
    gun,
    soot,
  );
  panel(
    b,
    hull,
    section(2.4),
    4,
    [
      [6, -19, 19],
      [31, -19, 19],
    ],
    ash,
    { lift: 0.7, wide: true },
  );
  // Eight tubes in two rows of four, each a sleeve with a crimson rim in a
  // square door frame. One upper tube is loaded and shows its warhead.
  for (const z of [-9, 9])
    for (const y of [-25.5, -8.5, 8.5, 25.5]) {
      slab(b, 10, 13.4, y, 14, z - 7, z + 7, gun, { round: 2.2, bevel: 0.5 });
      const spin = (profile: number[][], paint: number) =>
        b.lathe(
          at(10),
          y * U,
          z * U,
          profile.map(([r, d]) => [r * U, d * U]),
          paint,
          0,
          'x',
          18,
        );
      spin(
        [
          [6.2, -0.4],
          [6.2, 6],
        ],
        lead,
      );
      spin(
        [
          [6.2, 6],
          [6.8, 6.3],
          [6.8, 7.5],
          [6.2, 8],
          [5.3, 8],
          [4.9, 7.4],
          [4.9, 5.4],
        ],
        crimson,
      );
      spin(
        [
          [4.9, 5.4],
          [4.9, 0.5],
        ],
        soot,
      );
      spin(
        [
          [4.9, 0.5],
          [0, 0.5],
        ],
        pit,
      );
      if (y === 8.5 && z > 0)
        spin(
          [
            [4.1, 0.5],
            [4.1, 4.4],
            [3.5, 6],
            [2.4, 7.1],
            [1, 7.7],
            [0, 7.8],
          ],
          crimson,
        );
    }
  slab(b, 9.6, 12.6, 0, 66, -1, 1, gun, { round: 0.4, bevel: 0.3 });
  // A crimson wedge down each side of the block, narrowing aft with the chine.
  twin(
    1,
    [
      [46, 0.3, 0.7],
      [150, 0.3, 0.7],
      [246, 0.44, 0.56],
    ],
    crimson,
    { lift: 0.8, cap: blood },
  );

  // Two long magazine hatches behind the block, each in three lids.
  decks(
    4,
    [
      [48, 3, 25.4],
      [204, 3, 25.4],
    ],
    gun,
    { lift: 0.7 },
  );
  for (const s of [52, 102, 152])
    decks(
      4,
      [
        [s, 5, 23.6],
        [s + 46, 5, 23.6],
      ],
      crimson,
      { lift: 1.5, cap: blood },
    );
  deck(
    4,
    [
      [48, -1.6, 1.6],
      [204, -1.6, 1.6],
    ],
    ash,
    { lift: 1.2 },
  );
  // The foredeck between the hatches and the bridge, with a vent and a capstan.
  deck(
    4,
    [
      [212, -21, 21],
      [362, -22, 22],
    ],
    ash,
    { lift: 0.7 },
  );
  deck(
    4,
    [
      [224, -10, 10],
      [256, -10, 10],
    ],
    soot,
    { lift: 1.3 },
  );
  deck(
    4,
    [
      [316, -7, 7],
      [344, -7, 7],
    ],
    gun,
    { lift: 1.5 },
  );

  // Lighter plating on the fore shoulders, then the gun seats.
  twin(
    2,
    [
      [70, 0.78, 0.9],
      [130, 0.12, 0.9],
      [262, 0.12, 0.9],
    ],
    ash,
    { lift: 0.7 },
  );
  twin(
    2,
    [
      [274, 0.05, 0.95],
      [326, 0.05, 0.95],
    ],
    gun,
    { lift: 0.9 },
  );
  for (const side of sides) turret(b, 300, side * battery.y, battery.z, calibre, canted(side));
  // Crimson wedges on the shoulders, each raked back from the spine to the chine.
  for (const [s0, s1] of [
    [340, 462],
    [476, 598],
    [612, 734],
  ])
    twin(
      2,
      [
        [s0, 0.88, 0.92],
        [s0 + 40, 0.08, 0.92],
        [s1, 0.08, 0.92],
      ],
      crimson,
      { lift: 0.8, cap: blood },
    );

  for (const s of [776, 822]) {
    twin(
      2,
      [
        [s, 0.7, 0.93],
        [s + 36, 0.7, 0.93],
      ],
      gun,
      { lift: 0.8 },
    );
    twin(
      2,
      [
        [s + 4, 0.75, 0.88],
        [s + 32, 0.75, 0.88],
      ],
      soot,
      { lift: 1.4 },
    );
  }

  // The bridge: a low armored blister on the spine, with a slit of lit
  // windows under the brow of its roof.
  pillar(
    b,
    [
      { z: 45.5, s0: 364, s1: 455, y: 0, w: 53 },
      { z: 52, s0: 368, s1: 453, y: 0, w: 49 },
      { z: 54.6, s0: 372, s1: 452, y: 0, w: 44 },
    ],
    lead,
    { cap: soot, round: 6 },
  );
  pillar(
    b,
    [
      { z: 54.2, s0: 374.6, s1: 450.6, y: 0, w: 40.4 },
      { z: 57.8, s0: 374.6, s1: 450.6, y: 0, w: 40.4 },
    ],
    pit,
    { round: 4 },
  );
  pillar(
    b,
    [
      { z: 57.4, s0: 373.4, s1: 452.6, y: 0, w: 45 },
      { z: 60, s0: 377, s1: 451, y: 0, w: 41 },
      { z: 62, s0: 385, s1: 447, y: 0, w: 31 },
    ],
    lead,
    { cap: ash, round: 6 },
  );
  for (const y of [-12.2, -6.1, 0, 6.1, 12.2])
    slab(b, 374.1, 375.2, y, 4.8, 55.2, 56.8, lamp, { round: 0.3, bevel: 0.2, glow: 1.6 });
  for (const side of sides)
    for (let i = 0; i < 8; i++)
      slab(b, 381 + i * 7.8, 386.4 + i * 7.8, side * 20.35, 1.1, 55.2, 56.8, i === 2 ? flame : lamp, {
        round: 0.3,
        bevel: 0.3,
        glow: 1.6,
      });
  slab(b, 404, 430, 0, 13, 61.6, 63.2, gun, { round: 0.6, bevel: 0.5 });

  // The after spine: a deck, the gun platform and a radiator grille.
  deck(
    4,
    [
      [458, -22, 22],
      [592, -28.5, 28.5],
    ],
    ash,
    { lift: 0.7 },
  );
  deck(
    4,
    [
      [470, -10, 10],
      [516, -10, 10],
    ],
    soot,
    { lift: 1.3 },
  );
  deck(
    4,
    [
      [536, -15, 15],
      [580, -15, 15],
    ],
    gun,
    { lift: 1.4 },
  );
  deck(
    4,
    [
      [604, -29, 29],
      [684, -32.5, 32.5],
    ],
    gun,
    { lift: 2.4 },
  );
  turret(b, 644, 0, ease(hull, 644)[2] + 1.6, calibre);
  deck(
    4,
    [
      [696, -20, 20],
      [756, -20, 20],
    ],
    soot,
    { lift: 0.8 },
  );
  for (let i = 0; i < 6; i++)
    deck(
      4,
      [
        [700 + i * 9.4, -17.5, 17.5],
        [703.4 + i * 9.4, -17.5, 17.5],
      ],
      ash,
      { lift: 1.6 },
    );
  // Lit windows along the walls of the spine.
  for (const [s0, s1, n] of [
    [214, 356, 17],
    [466, 596, 16],
    [690, 762, 9],
  ])
    for (let i = 0; i < n; i++) {
      if (i % 5 === 3) continue;
      const s = s0 + ((i + 0.5) * (s1 - s0)) / n,
        k = ease(hull, s);
      for (const side of sides)
        b.box(
          at(s),
          side * (k[4] + k[6] * 0.15 + 0.35) * U,
          (k[2] - k[6] * 0.5) * U,
          4.4 * U,
          0.9 * U,
          1.5 * U,
          i % 7 === 2 ? lamp : flame,
          1.7,
        );
    }
  windows(b, hull, 336, 736, -3, 50, { size: 1.4, skip: 6 });

  // One low swept fin on the centreline, crimson along its leading edge.
  deck(
    4,
    [
      [762, -9, 9],
      [879, -9, 9],
    ],
    ash,
    { lift: 1.4 },
  );
  blade(
    b,
    [
      { lead: [at(768), 0, 52 * U], trail: [at(878), 0, 52 * U], thick: 8 * U },
      { lead: [at(856), 0, 97 * U], trail: [at(900), 0, 97 * U], thick: 2.6 * U },
    ],
    [0, 1, 0],
    lead,
    crimson,
    0.16,
  );
  slab(b, 872, 892, 0, 1.4, 96.4, 97.7, ember, { round: 0.3, bevel: 0.3, glow: 1.6 });

  // The engine pods, each with two square drives and a canted winglet.
  for (const side of sides) {
    const shape = pod(side);
    const cap = (n: number, cuts: number[][], paint: number, o: Trim = {}) =>
      panel(b, pods, shape, n, cuts, paint, { ...o, y: side * centre });
    sweep(b, pods, shape, lead, { step: 10, cap: soot, y: side * centre });
    // Crimson caps over the top and the outer chamfer, in two lengths.
    for (const [s0, s1] of [
      [778, 876],
      [896, 970],
    ])
      for (const n of [3, 4])
        cap(
          n,
          [
            [s0, 0.08, 0.92],
            [s1, 0.08, 0.92],
          ],
          crimson,
          { lift: 0.8, cap: blood },
        );
    cap(
      4,
      [
        [751, 0.22, 0.8],
        [764, 0.22, 0.8],
      ],
      soot,
      { lift: 1.4 },
    );
    // Frames round the pod abaft the transom and ahead of the drives.
    for (const s of [884, 976])
      for (let n = 0; n < 6; n++)
        cap(
          n,
          [
            [s, 0.02, 0.98],
            [s + 6, 0.02, 0.98],
          ],
          gun,
          { lift: 1.3 },
        );
    // A rubbing strake and a lamp row along the outer wall, lamps on the
    // inner wall of the notch, and a plate under the pod.
    cap(
      2,
      [
        [800, 0.66, 0.76],
        [968, 0.66, 0.76],
      ],
      ash,
      { lift: 1 },
    );
    for (let i = 0; i < 7; i++)
      cap(
        2,
        [
          [806 + i * 22, 0.36, 0.4],
          [811 + i * 22, 0.36, 0.4],
        ],
        i === 4 ? lamp : flame,
        { lift: 0.7, glow: 1.6 },
      );
    for (let i = 0; i < 4; i++)
      cap(
        5,
        [
          [900 + i * 18, 0.46, 0.5],
          [905 + i * 18, 0.46, 0.5],
        ],
        flame,
        { lift: 0.7, glow: 1.6 },
      );
    cap(
      0,
      [
        [800, 0.1, 0.9],
        [968, 0.1, 0.9],
      ],
      gun,
      { lift: 0.8 },
    );
    for (const y of [100.3, 129.3]) nozzle(b, 1000, side * y, -2, 28, 28, 18, ash);
    blade(
      b,
      [
        { lead: [at(904), side * 131 * U, 27 * U], trail: [at(974), side * 131 * U, 27 * U], thick: 5 * U },
        { lead: [at(950), side * 146.5 * U, 62 * U], trail: [at(984), side * 146.5 * U, 62 * U], thick: 2 * U },
      ],
      [0, 0.914, -0.405 * side],
      lead,
      crimson,
      0.16,
    );
  }

  // The stern notch: the fifth drive in a housing on the centreline, level
  // with the others, under a louvred radiator and a ledge.
  slab(b, 868, 893, 0, 46, -20, 16, lead, { round: 4, bevel: 3 });
  nozzle(b, 906, 0, -2, 24, 20, 16, ash);
  slab(b, 878.4, 881.8, 0, 70, 21, 44.4, soot, { round: 1.6, bevel: 0.6 });
  for (let i = 0; i < 5; i++)
    slab(b, 879.6, 883, 0, 64, 23.2 + i * 4.2, 25.4 + i * 4.2, gun, { round: 0.5, bevel: 0.4 });
  slab(b, 877, 883.6, 0, 82, 47.6, 52, ash, { round: 1.2, bevel: 1 });

  // Under the hull: belly armor with a crimson wedge each side.
  for (const [s0, s1] of [
    [60, 250],
    [262, 440],
    [452, 600],
    [612, 736],
  ])
    twin(
      0,
      [
        [s0, 0.1, 0.9],
        [s1, 0.1, 0.9],
      ],
      gun,
      { lift: 0.7 },
    );
  twin(
    0,
    [
      [470, 0.18, 0.22],
      [510, 0.18, 0.82],
      [594, 0.18, 0.82],
    ],
    crimson,
    { lift: 1.4, cap: blood },
  );
  // The magazine trunk, with loading doors along its bottom and a gun at
  // its after end.
  sweep(b, trunk, vault, gun, { step: 12, cap: soot });
  for (const s of [106, 166, 226])
    panel(
      b,
      trunk,
      vault,
      5,
      [
        [s, -11, 11],
        [s + 50, -11, 11],
      ],
      soot,
      { lift: 0.7, wide: true },
    );
  turret(b, 318, 0, ease(hull, 318)[3] - 5.2, 14, { normal: [0, -1] });
  // The boat bay in the keel: a crimson frame round a dark well with its
  // landing lights.
  deck(
    9,
    [
      [440, -29, 29],
      [546, -29, 29],
    ],
    crimson,
    { lift: 0.8, cap: blood },
  );
  deck(
    9,
    [
      [444, -25, 25],
      [542, -25, 25],
    ],
    pit,
    { lift: 1.5 },
  );
  decks(
    9,
    [
      [450, 20, 22],
      [536, 20, 22],
    ],
    flame,
    { lift: 2.1, glow: 1.5 },
  );
  for (const y of [-12, -4, 4, 12])
    deck(
      9,
      [
        [450, y - 2.5, y + 2.5],
        [456, y - 2.5, y + 2.5],
      ],
      lamp,
      { lift: 2.1, glow: 1.6 },
    );
  // The after keel gun on its seat, and the engineering hatches.
  deck(
    9,
    [
      [630, -19, 19],
      [670, -19, 19],
    ],
    ash,
    { lift: 0.8 },
  );
  turret(b, 650, 0, ease(hull, 650)[3] + 0.6, 14, { normal: [0, -1] });
  decks(
    9,
    [
      [700, 14, 52],
      [772, 14, 52],
    ],
    gun,
    { lift: 0.8 },
  );
  decks(
    9,
    [
      [708, 20, 46],
      [764, 20, 46],
    ],
    soot,
    { lift: 1.4 },
  );
  return b.geometry();
}
