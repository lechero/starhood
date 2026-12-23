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
  glass,
  fillet,
  mirror,
  ease,
  ring,
  plate,
  slab,
  pillar,
  turret,
  muzzles,
  nozzle,
  porthole,
  windows,
  type P2,
} from './kit';

// The Jung gunboat. The books name the class and draw it nowhere, so the
// shape is ours: a short armored wedge with a glazed crew station, a heavy
// rail gun in a pod on each sponson, and drives too big for the hull.
// Everything is in thousandths of the length, measured from the bow face.

// Station, half beam, deck and keel of the hull. The prow overhangs the
// chin, the beam grows all the way aft, and the keel rises under the drives.
const hull = [
  [1.6, 22, 32, 14],
  [10, 26, 38, 7],
  [34, 34, 46, -4],
  [66, 43, 53, -10],
  [150, 62, 67, -10],
  [172, 66, 70, -14],
  [200, 71, 73, -62],
  [232, 77, 75, -92],
  [262, 82, 76, -102],
  [300, 87, 77, -106],
  [640, 103, 78, -106],
  [760, 108, 80, -94],
  [860, 110, 84, -64],
  [905, 108, 86, -42],
  [925, 106, 86, -30],
];
// Flat keel, flared chine, upright belt, chamfered shoulder and flat deck.
const armor =
  (grow = 0) =>
  ([, beam, deck, keel]: number[]) => {
    const half = beam + grow,
      top = deck + grow,
      bottom = keel - grow,
      h = top - bottom;
    return fillet(
      mirror([
        [half * 0.58, bottom],
        [half, bottom + h * 0.27],
        [half, top - Math.min(22, h * 0.3)],
        [half - Math.min(20, half * 0.3), top],
      ]),
      4,
      3,
    );
  };
// Ring points of each flat of an eight-cornered section.
const chamfer = (starboard: boolean): [number, number] => (starboard ? [19, 20] : [11, 12]);
const wall = (starboard: boolean): [number, number] => (starboard ? [23, 24] : [7, 8]);
const deck: [number, number] = [15, 16];
const underside: [number, number] = [27, 4];

// The house on the deck: station, half beam and roof. Its forward end is
// the crew station, and the roof steps up twice toward the stern.
const house = [
  [178, 30, 80],
  [204, 46, 104],
  [214, 48, 104],
  [336, 54, 104],
  [342, 54, 104.5],
  [354, 58, 112],
  [638, 58, 112],
  [650, 76, 122],
  [850, 76, 122],
];
// The roof carries a corner a third of the way out, which splits the
// windscreen into three panes.
const cabin = ([, half, top]: number[]) => {
  const inset = Math.min(15, half * 0.3);
  return fillet(
    mirror([
      [half, 58],
      [half, top - Math.min(18, (top - 62) * 0.6)],
      [half - inset, top],
      [(half - inset) * 0.36, top],
    ]),
    2.4,
    3,
  );
};
const panes: [number, number][] = [
  [11, 12],
  [15, 16],
  [19, 20],
];

// The drive block overhangs the transom and stands wider than the hull.
const drive = [
  [824, 100, 82, 56],
  [864, 113, 132, 40],
  [950, 113, 132, 38],
  [978, 110, 128, 40],
];
const brow = ([, half, top, bottom]: number[]) =>
  fillet(
    mirror([
      [half - 8, bottom],
      [half, bottom + 12],
      [half, top - 18],
      [half - 16, top],
    ]),
    4,
    3,
  );

// A gun pod: station, half width and half height about its own axis.
const pod = [
  [368, 15, 14],
  [380, 23, 22],
  [406, 27, 26],
  [640, 27, 26],
  [664, 25, 24],
  [676, 20, 19],
];
const cell =
  (grow = 0) =>
  ([, w, h]: number[]) =>
    fillet(
      [
        [w * 0.5, -h - grow],
        [w + grow, -h * 0.45],
        [w + grow, h * 0.45],
        [w * 0.5, h + grow],
        [-w * 0.5, h + grow],
        [-w - grow, h * 0.45],
        [-w - grow, -h * 0.45],
        [-w * 0.5, -h - grow],
      ],
      3,
      2,
    );
const podY = 162,
  podZ = -26;
// The rail gun runs forward from the pod to its muzzle.
const railTip = 140;

// A sponson from inside the hull wall (0) to inside the pod (1): leading
// and trailing edges, mid height and thickness.
const span = (u: number) => ({
  y: 80 + 70 * u,
  le: 384 + 40 * u,
  te: 696 - 44 * u,
  mid: -20 - 6 * u,
  thick: 46 - 12 * u,
});
const wing = (u: number): P2[] => {
  const { le, te, mid, thick } = span(u),
    c = te - le;
  return fillet(
    [
      [le, mid - thick * 0.17],
      [le, mid + thick * 0.17],
      [le + c * 0.2, mid + thick / 2],
      [te - c * 0.12, mid + thick / 2],
      [te, mid + thick * 0.24],
      [te, mid - thick * 0.24],
      [te - c * 0.12, mid - thick / 2],
      [le + c * 0.2, mid - thick / 2],
    ],
    3,
    2,
  );
};

const put = ([s, y, z]: Vec3): Vec3 => [at(s), y * U, z * U];
// Stations for a swept surface: close together where the knots are, and
// far apart along the long straight runs.
function marks(knots: number[][], fine: number, coarse: number, from = knots[0][0], to = knots.at(-1)![0]) {
  const out = [from];
  for (let i = 1; i < knots.length; i++) {
    const a = Math.max(from, knots[i - 1][0]),
      c = Math.min(to, knots[i][0]);
    if (c <= a) continue;
    const n = Math.ceil((c - a) / (knots[i][0] - knots[i - 1][0] > 100 ? coarse : fine));
    for (let j = 1; j <= n; j++) out.push(a + ((c - a) * j) / n);
  }
  return out;
}
type Loft = {
  cap?: number;
  fine?: number;
  coarse?: number;
  y?: number;
  z?: number;
  from?: number;
  to?: number;
};
function loft(b: HullBuilder, knots: number[][], shape: (k: number[]) => P2[], paint: number, o: Loft = {}) {
  b.skin(
    marks(knots, o.fine ?? 10, o.coarse ?? 60, o.from, o.to).map((s) => ring(s, shape(ease(knots, s)), o.y, o.z)),
    paint,
    o.cap ?? paint,
  );
}
// A raised panel on a flat face: four corners as station, offset and
// height, lifted by the given step.
function panel(b: HullBuilder, corners: Vec3[], [ds, dy, dz]: Vec3, paint: number, rim = paint, glow = 0) {
  const foot = corners.map(put),
    top = corners.map(([s, y, z]) => put([s + ds, y + dy, z + dz]));
  b.quad(top[0], top[1], top[2], top[3], paint, glow);
  for (let i = 0; i < 4; i++) {
    const n = (i + 1) % 4;
    b.quad(top[i], top[n], foot[n], foot[i], rim);
  }
}
// A raised strip that follows a swept deck or keel: column k of the knots
// gives its height at each station.
function tread(
  b: HullBuilder,
  knots: number[][],
  k: number,
  s0: number,
  s1: number,
  y: number,
  w: number,
  lift: number,
  paint: number,
  rim = paint,
  glow = 0,
) {
  const rows = marks(knots, 8, 60, s0, s1).map((s) => {
    const z = ease(knots, s)[k];
    return [-1, 1].map((e) => ({
      foot: put([s, y + (e * w) / 2, z]),
      top: put([s, y + (e * w) / 2, z + lift]),
    }));
  });
  b.patch(
    rows.map((r) => r.map((p) => p.top)),
    paint,
    glow,
  );
  for (const row of [rows[0], rows.at(-1)!]) b.patch([row.map((p) => p.top), row.map((p) => p.foot)], rim);
  for (const e of [0, 1]) b.patch([rows.map((r) => r[e].top), rows.map((r) => r[e].foot)], rim);
}
// A docking ring on the roof, with its hatch, latches and marker lamps.
function dock(b: HullBuilder, s: number, z: number, r: number) {
  const turn = (rows: number[][], paint: number) =>
    b.lathe(
      at(s),
      0,
      z * U,
      rows.map(([radius, d]) => [radius * U, d * U]),
      paint,
      0,
      'z',
      20,
    );
  turn(
    [
      [r * 1.34, -0.6],
      [r * 1.28, 2.8],
      [r * 1.02, 3.6],
      [r * 0.96, 1.6],
    ],
    ash,
  );
  turn(
    [
      [r * 0.96, 1.6],
      [r * 0.9, 2.4],
      [r * 0.3, 2.4],
      [r * 0.26, 3],
      [0, 3],
    ],
    crimson,
  );
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    b.box(at(s) + r * 1.2 * U * Math.cos(a), r * 1.2 * U * Math.sin(a), (z + 2.4) * U, 5 * U, 5 * U, 4.8 * U, gun);
  }
  for (const e of [-1, 1]) b.box(at(s + e * r * 1.62), 0, (z + 0.8) * U, 3.2 * U, 5 * U, 1.6 * U, flame, 1.5);
}

// The chin twin under the prow and the waist twin on each flank.
const chin = { s: 112, z: -13.4, size: 24 };
const waist = { s: 560, y: 104, z: 29, size: 23 };
// The two rail guns and the chin twin bear on the bow, in model units.
export const gunboatMuzzles: Vec3[] = [
  ...sides.map((side) => put([railTip, side * podY, podZ])),
  ...muzzles(chin.s, 0, chin.z, chin.size, { normal: [0, -1] }),
];

export function gunboatGeometry() {
  const b = new HullBuilder();
  const beam = (s: number) => ease(hull, s)[1];

  loft(b, hull, armor(), lead, { cap: gun });
  // The prow wears a heavier cap that comes to a blunt edge.
  loft(b, hull, armor(1.2), gun, { from: 0, to: 20 });

  // Crimson along both deck edges, broken at the hull joints.
  const joints = [24, 62, 68, 118, 124, 172, 180, 262, 270, 376, 384, 520, 528, 660, 668, 776, 784, 834];
  for (const starboard of [false, true])
    for (let i = 0; i < joints.length; i += 2)
      plate(b, hull, armor(), joints[i], joints[i + 1], chamfer(starboard), crimson, {
        lift: 0.6,
        cap: blood,
        step: 14,
      });
  // Armor on the fore deck, with a joint between each plate and a hatch.
  for (const [from, to] of [
    [24, 62],
    [68, 118],
    [124, 172],
  ])
    plate(b, hull, armor(), from, to, deck, ash, {
      lift: 0.4,
      cap: gun,
      step: 14,
    });
  for (const s of [65, 121, 176])
    tread(b, hull, 2, s - 1.4, s + 1.4, 0, 2 * (beam(s) - Math.min(20, beam(s) * 0.3)) - 7, 1.6, gun);
  tread(b, hull, 2, 130, 162, 0, 30, 2.2, crimson, blood);

  // The belly is crimson from the chin to the drives.
  for (const [from, to] of [
    [196, 262],
    [270, 432],
    [440, 632],
    [640, 760],
    [768, 896],
  ])
    plate(b, hull, armor(), from, to, underside, crimson, {
      lift: 0.6,
      cap: blood,
      step: to - from > 150 ? 60 : 10,
    });
  // Two strakes along the keel, and the boarding hatch between them.
  for (const side of sides) tread(b, hull, 3, 286, 770, side * 40, 7, -4.6, gun, soot);
  slab(b, 548, 612, 0, 46, -111.4, -107, gun, { round: 3, bevel: 4 });
  slab(b, 556, 604, 0, 34, -112.6, -108, soot, { round: 2, bevel: 2 });
  for (const s of [563, 597]) slab(b, s - 2, s + 2, 0, 22, -113.6, -112, ash, { round: 0.5, bevel: 0.6 });
  for (const s of [540, 620])
    slab(b, s - 2, s + 2, 0, 6, -108.6, -107, flame, {
      round: 0.5,
      bevel: 0.4,
      glow: 1.5,
    });

  // A raised strip on the hull wall: stations, heights and how far it
  // stands off.
  const strip = (
    side: number,
    s0: number,
    s1: number,
    z0: number,
    z1: number,
    out: number,
    paint: number,
    rim = paint,
    glow = 0,
  ) =>
    panel(
      b,
      [
        [s0, z0],
        [s1, z0],
        [s1, z1],
        [s0, z1],
      ].map(([s, z]): Vec3 => [s, side * beam(s), z]),
      [0, side * out, 0],
      paint,
      rim,
      glow,
    );
  for (const side of sides) {
    // A side armor block ahead of the sponson, with a row of ports in it.
    strip(side, 286, 372, 10, 50, 1.6, ash, gun);
    for (const s of [302, 320, 338, 356]) {
      const face = beam(286) + ((beam(372) - beam(286)) * (s - 286)) / 86 + 1.6;
      porthole(b, s, side * (face - 0.1), 30, 3.4, s === 338 ? flame : lamp);
    }
    // A radiator let into the flank abaft the sponson.
    strip(side, 732, 822, 4, 44, 0.8, pit);
    for (const [s0, s1, z0, z1] of [
      [728, 826, 0, 4],
      [728, 826, 44, 48],
      [728, 732, 4, 44],
      [822, 826, 4, 44],
    ])
      strip(side, s0, s1, z0, z1, 2.8, gun);
    for (let i = 0; i < 5; i++) strip(side, 732, 822, 7 + i * 7.6, 10.4 + i * 7.6, 2, soot, gun);
    // The crew door under the crew station.
    strip(side, 218, 254, 2, 42, 2.2, gun);
    strip(side, 223, 249, 6, 38, 3.2, soot, pit);
    strip(side, 233, 239, 30, 33, 3.8, lamp, lamp, 1.4);
    // Thruster blocks at the bow and the quarter.
    for (const [s, z] of [
      [150, 28],
      [892, 8],
    ]) {
      slab(b, s - 9, s + 9, side * (beam(s) + 2), 9, z - 8, z + 8, gun, {
        round: 2.4,
        bevel: 3,
      });
      slab(b, s - 4, s + 4, side * (beam(s) + 6), 3, z - 4, z + 4, pit, {
        round: 1.6,
        bevel: 0.8,
      });
      for (const e of [-1, 1])
        slab(b, s - 4, s + 4, side * (beam(s) + 2.5), 5, z + e * 8.6 - 1, z + e * 8.6 + 1, pit, {
          round: 0.6,
          bevel: 0.8,
        });
    }
  }

  // The house, with the crew station glazed across the front and down
  // both sides.
  loft(b, house, cabin, lead, { cap: gun, fine: 6 });
  for (const range of panes)
    plate(b, house, cabin, 181, 203, range, glass, {
      lift: 0.5,
      cap: ash,
      step: 4,
    });
  for (const starboard of [false, true]) {
    for (const [from, to] of [
      [183, 203],
      [207, 236],
      [240, 268],
      [272, 300],
      [304, 332],
    ])
      plate(b, house, cabin, from, to, wall(starboard), glass, {
        lift: 0.5,
        cap: ash,
        step: to - from > 24 ? 30 : 4,
      });
    plate(b, house, cabin, 366, 632, chamfer(starboard), ash, {
      lift: 0.4,
      cap: gun,
      step: 120,
    });
  }
  windows(b, house, 366, 596, 87, 14, { size: 3.6, skip: 4 });
  windows(b, house, 676, 832, 95, 9, { size: 3.6, skip: 5 });
  // A hatch and a sensor housing on the crew station roof.
  slab(b, 246, 280, 0, 28, 103.4, 105.8, crimson, { round: 1.4, bevel: 2 });
  slab(b, 294, 328, 0, 20, 103.4, 108, ash, { round: 1.6, bevel: 5 });
  slab(b, 302, 320, 0, 11, 107.4, 109, soot, { round: 1, bevel: 2 });

  // A conduit along the foot of the house on each side deck.
  for (const side of sides) slab(b, 362, 634, side * 63.4, 5.6, 76.4, 81.6, gun, { round: 1.4, bevel: 3 });

  // The dorsal twin fires over the crew station.
  slab(b, 388, 462, 0, 76, 111.4, 114, ash, { round: 1.4, bevel: 5 });
  turret(b, 425, 0, 114, 27);
  dock(b, 540, 112, 15);
  slab(b, 582, 624, 0, 32, 111.4, 113.8, crimson, { round: 1.4, bevel: 2 });
  turret(b, 470, 0, -106.6, 26, { normal: [0, -1] });

  // The reactor hump between the fins, with its vent on top.
  pillar(
    b,
    [
      { z: 118, s0: 676, s1: 842, y: 0, w: 66 },
      { z: 138, s0: 688, s1: 836, y: 0, w: 56 },
      { z: 152, s0: 710, s1: 824, y: 0, w: 40 },
    ],
    ash,
    { cap: soot },
  );
  slab(b, 732, 804, 0, 26, 151.6, 153.4, ember, {
    round: 1.2,
    bevel: 1,
    glow: 1.3,
  });
  for (let i = 0; i < 6; i++)
    slab(b, 735 + i * 11.6, 741 + i * 11.6, 0, 29, 152.6, 154.8, gun, {
      round: 0.6,
      bevel: 1,
    });

  // Two short fins, canted outboard, with crimson leading edges.
  for (const side of sides) {
    const fin = [
      { z: 108, s0: 706, s1: 848, y: side * 56, w: 19 },
      { z: 150, s0: 742, s1: 848, y: side * 64, w: 15.5 },
      { z: 178, s0: 770, s1: 846, y: side * 69.4, w: 13 },
      { z: 190, s0: 786, s1: 842, y: side * 71.6, w: 11.5 },
    ];
    pillar(b, fin, lead, { cap: ash, round: 3.4 });
    pillar(
      b,
      fin.map((l, i) => ({
        ...l,
        z: l.z + (i === 3 ? 0.8 : 0),
        s0: l.s0 - 1.2,
        s1: l.s0 + 13,
        w: l.w + 2.4,
      })),
      crimson,
      { cap: blood, round: 3 },
    );
    slab(b, 808, 834, side * 71.6, 4, 190.4, 191.8, ember, {
      round: 0.5,
      glow: 1.8,
    });
  }

  // The sponsons and their gun pods.
  for (const side of sides) {
    const y = side * podY;
    b.skin(
      [0, 0.34, 0.67, 1].map((u) => wing(u).map(([s, z]): Vec3 => put([s, side * span(u).y, z]))),
      lead,
    );
    // Armor over each sponson, crimson under it and an intake in its
    // leading edge.
    const face = (u0: number, u1: number, c0: number, c1: number, up: number) =>
      [
        [u0, c0],
        [u0, c1],
        [u1, c1],
        [u1, c0],
      ].map(([u, c]): Vec3 => {
        const { y: out, le, te, mid, thick } = span(u),
          chord = te - le;
        return [le + chord * 0.2 + chord * 0.68 * c, side * out, mid + (up * thick) / 2];
      });
    panel(b, face(0.42, 0.78, 0.08, 0.92, 1), [0, 0, 1.4], ash, gun);
    panel(b, face(0.42, 0.78, 0.08, 0.92, -1), [0, 0, -1.4], crimson, blood);
    panel(
      b,
      [
        [0.42, -1],
        [0.42, 1],
        [0.78, 1],
        [0.78, -1],
      ].map(([u, e]): Vec3 => [span(u).le, side * span(u).y, span(u).mid + e * 3]),
      [-1.2, 0, 0],
      pit,
      gun,
    );

    loft(b, pod, cell(), lead, { cap: gun, y, z: podZ });
    loft(b, pod, cell(1), crimson, {
      cap: blood,
      y,
      z: podZ,
      from: 371,
      to: 412,
    });
    loft(b, pod, cell(1), crimson, {
      cap: blood,
      y,
      z: podZ,
      from: 650,
      to: 674.6,
    });
    // The pod's outer face is armored, and its tail is a heat vent.
    plate(b, pod, cell(), 426, 636, side > 0 ? [5, 6] : [17, 18], ash, {
      lift: 0.4,
      cap: gun,
      y,
      z: podZ,
      step: 220,
    });
    slab(b, 672, 681, y, 28, podZ - 13, podZ + 13, soot, {
      round: 3,
      bevel: 1.4,
    });
    for (const e of [-1, 0, 1])
      slab(b, 678, 682.4, y, 20, podZ + e * 7 - 1.6, podZ + e * 7 + 1.6, gun, {
        round: 0.5,
        bevel: 0.4,
      });
    // A cooling grille along the top of the pod.
    slab(b, 440, 620, y, 18, podZ + 25, podZ + 28, gun, {
      round: 0.8,
      bevel: 3,
    });
    for (let i = 0; i < 5; i++)
      slab(b, 452 + i * 33, 474 + i * 33, y, 12, podZ + 27, podZ + 29.4, soot, {
        round: 0.5,
        bevel: 1.4,
      });

    // The rail gun: a breech sleeve, two rails with a slot between them,
    // three hoops and the muzzle block.
    slab(b, 342, 378, y, 24, podZ - 13, podZ + 13, gun, { round: 3, bevel: 4 });
    for (const e of [-1, 1])
      slab(b, railTip + 10, 356, y, 11.6, podZ + e * 5.6 - 3.2, podZ + e * 5.6 + 3.2, soot, { round: 1, bevel: 1.5 });
    slab(b, railTip + 14, 356, y, 6.4, podZ - 3, podZ + 3, pit, { round: 0.5 });
    for (const s of [200, 250, 300])
      slab(b, s - 5, s + 5, y, 16, podZ - 11.6, podZ + 11.6, ash, {
        round: 2,
        bevel: 1.4,
      });
    slab(b, railTip + 0.8, railTip + 26, y, 17.6, podZ - 12.6, podZ + 12.6, gun, { round: 2.6, bevel: 2 });
    slab(b, railTip, railTip + 3, y, 6.4, podZ - 7.4, podZ + 7.4, pit, {
      round: 1,
      bevel: 0.6,
    });

    // A waist twin on a pad on the flank, above the sponson.
    slab(b, waist.s - 30, waist.s + 30, side * (waist.y - 6), 12, waist.z - 26, waist.z + 26, gun, {
      round: 3,
      bevel: 7,
    });
    turret(b, waist.s, side * waist.y, waist.z, waist.size, {
      normal: [side, 0],
    });
  }

  // The chin twin hangs from a pedestal under the prow.
  slab(b, 82, 142, 0, 54, chin.z, -9, gun, { round: 2, bevel: 5 });
  turret(b, chin.s, 0, chin.z, chin.size, { normal: [0, -1] });

  // The drive block: two large nozzles between two small ones.
  loft(b, drive, brow, lead, { cap: soot });
  plate(b, drive, brow, 870, 972, deck, ash, { lift: 0.4, cap: gun, step: 30 });
  plate(b, drive, brow, 930, 972, [31, 0], ash, {
    lift: 0.4,
    cap: gun,
    step: 30,
  });
  for (const starboard of [false, true]) {
    plate(b, drive, brow, 870, 972, chamfer(starboard), crimson, {
      lift: 0.6,
      cap: blood,
      step: 30,
    });
    plate(b, drive, brow, 874, 968, wall(starboard), ash, {
      lift: 0.4,
      cap: gun,
      step: 30,
    });
  }
  for (const side of sides) {
    nozzle(b, 1000, side * 33, 85, 58, 64, 26, ash);
    nozzle(b, 1000, side * 88, 85, 40, 46, 26, ash);
    // Radiator ribs on the roof of the block.
    for (let i = 0; i < 5; i++)
      slab(b, 882 + i * 17, 890 + i * 17, side * 60, 58, 130, 135.4, gun, {
        round: 0.8,
        bevel: 1.6,
      });
  }
  slab(b, 878, 960, 0, 34, 130, 135, soot, { round: 1.2, bevel: 4 });

  // The transom under the drives is blank. Four gussets carry the overhang.
  for (const y of [-78, -30, 30, 78])
    pillar(
      b,
      [
        { z: 42, s0: 920, s1: 968, y, w: 9 },
        { z: 20, s0: 920, s1: 944, y, w: 9 },
        { z: -14, s0: 920, s1: 929, y, w: 9 },
      ],
      gun,
      { round: 2 },
    );
  return b.geometry();
}
