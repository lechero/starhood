import type { Vec3 } from '../lib/astro/kepler';
import { HullBuilder, ice, red, white } from './aurora/mesh';
import { sides } from './aurora/shell';
import { block as fitting, spin, wing as foil, type Rib } from './aurora/surfaces';
import { jungFighter, type Corner } from './canon-craft';
import { fighterGuns, gunLength } from './fleet-arsenal';
import { ease, fillet, stops } from './jung/kit';

// The Jung fighter from the author's five-view sheet. Positions are typed in
// thousandths of the length, as measured in canon-craft.ts: station from the
// nose, distance from the centreline, height above the waterline through the
// nose tip. The frame is 14 units long with the cockpit ahead of the origin,
// like the other fighters, nose towards +X.
const U = 0.014,
  origin = 560,
  waterline = 30;
export const jungFrame = { unit: U, origin, waterline };
const P = (s: number, y: number, z: number): Vec3 => [(origin - s) * U, y * U, (z - waterline) * U];
// Grey upper works over a red belly, as drawn. The belly starts at the belt.
const ash = 0x858a92,
  cinder = 0x4a4e57,
  rust = 0xa8361f,
  soot = 0x0d1016,
  glass = 0x161b24,
  ember = 0xff6a2a,
  belt = -12;

type P2 = [y: number, z: number];
// Station, half width, top and bottom, then the offset from the centreline,
// the half width of the flat deck, the height of the shoulder, the half width
// of the flat keel and the height of the bilge.
type Knot = [
  s: number,
  half: number,
  top: number,
  bottom: number,
  y?: number,
  deck?: number,
  shoulder?: number,
  keel?: number,
  bilge?: number,
];
const fill = ([s, half, top, bottom, y = 0, deck, shoulder, keel, bilge]: Knot) => {
  const quarter = 0.25 * (top - bottom);
  return [
    s,
    half,
    top,
    bottom,
    y,
    deck ?? 0.6 * half,
    shoulder ?? top - quarter,
    keel ?? 0.6 * half,
    bilge ?? bottom + quarter,
  ];
};

// Cells round each corner of a section.
const K = 3;
const between = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
// A corner drawn as a curve that leaves one edge and joins the next, taking
// the given share of each.
const turn = (a: P2, p: P2, c: P2, before: number, after: number): P2[] => {
  const start = between(p, a, before),
    end = between(p, c, after);
  return Array.from({ length: K + 1 }, (_, i) => {
    const t = i / K;
    return between(between(start, p, t), between(p, end, t), t);
  });
};
// Plating as drawn: flat keel, bilge, upright side, chamfered shoulder and
// flat deck, with every corner turned. The flats still touch the measured
// width, crown and keel. The side carries a point at the split, where the
// belly paint ends. The ring starts on the keel and runs up the port side.
function section(k: number[], split: number | undefined, soft: number): P2[] {
  const [, half, top, bottom, , deck, shoulder, keel, bilge] = k;
  const mid = split ?? (bilge + shoulder) / 2,
    low = Math.min(mid, bilge),
    high = Math.max(mid, shoulder);
  const path: P2[] = [
    [0, bottom],
    [keel, bottom],
    [half, low],
    [half, mid],
    [half, high],
    [deck, top],
    [0, top],
  ];
  const port = [
    path[0],
    ...turn(path[0], path[1], path[2], soft, soft / 2),
    ...turn(path[1], path[2], path[3], soft / 2, soft),
    path[3],
    ...turn(path[3], path[4], path[5], soft, soft / 2),
    ...turn(path[4], path[5], path[6], soft / 2, soft),
    path[6],
  ];
  return [
    ...port,
    ...port
      .slice(1, -1)
      .reverse()
      .map(([y, z]): P2 => [-y, z]),
  ];
}
// Cells from the keel to the crown on one side, and the first cell of each
// part of the section.
const H = 4 * K + 6,
  zone = { side: 2 * K + 2, shoulder: 3 * K + 3, deck: 3 * K + 6 };

const cap = (b: HullBuilder, ring: Vec3[], paint: number, glow = 0) => {
  for (let i = 1; i < ring.length - 1; i += 2)
    b.quad(ring[0], ring[i], ring[i + 1], ring[(i + 2) % ring.length], paint, glow);
};

// The paint of one cell: its station, how far round from the keel it is, and
// which side it is on. Nothing returned leaves the cell its plain paint.
type Coat = (s: number, cell: number, side: number) => number | undefined;
type Plating = {
  belly?: number;
  cap?: number;
  // The share of each edge that goes into its corners.
  soft?: number;
  step?: number;
  // More stations to cut the shell at.
  marks?: number[];
  coat?: Coat;
  bevel?: number;
};
// A plated body as one shell, with its ends bevelled and closed.
function body(b: HullBuilder, knots: Knot[], paint: number, o: Plating = {}) {
  const full = knots.map(fill),
    soft = o.soft ?? 0.62,
    e = o.bevel ?? 3,
    first = full[0][0],
    last = full.at(-1)![0];
  const ring = (s: number, inset = 0): Vec3[] => {
    const k = ease(full, s),
      centre = (k[2] + k[3]) / 2,
      wide = Math.max(0.05, 1 - inset / k[1]),
      deep = Math.max(0.05, 1 - (2 * inset) / (k[2] - k[3]));
    return section(k, o.belly === undefined ? undefined : belt, soft).map(([y, z]) =>
      P(s, k[4] + y * wide, centre + (z - centre) * deep),
    );
  };
  const marks = [...new Set([...stops(full, o.step ?? 24), ...(o.marks ?? [])])]
    .filter((s) => s > first + e + 0.5 && s < last - e - 0.5)
    .sort((a, c) => a - c);
  const ends: [number, number][] = [
    [0, e],
    [e, 0],
  ];
  const at = [...ends.map(([d]) => first + d), ...marks, ...ends.map(([d]) => last - d).reverse()];
  const rings = [
    ...ends.map(([d, inset]) => ring(first + d, inset)),
    ...marks.map((s) => ring(s)),
    ...ends.map(([d, inset]) => ring(last - d, inset)).reverse(),
  ];
  b.shell(rings, (j, i) => {
    const cell = i < H ? i : 2 * H - 1 - i;
    return (
      o.coat?.((at[j] + at[j + 1]) / 2, cell, i < H ? 1 : -1) ??
      (o.belly !== undefined && cell < H / 2 ? o.belly : paint)
    );
  });
  cap(b, rings[0], o.cap ?? paint);
  cap(b, rings.at(-1)!, o.cap ?? paint);
  return {
    half: (s: number) => ease(full, s)[1],
    // The height of the upper plating at a distance from the centreline.
    top(s: number, y: number) {
      const k = ease(full, s),
        down = section(k, undefined, soft)
          .slice(0, H + 1)
          .reverse(),
        out = Math.abs(y - k[4]);
      for (let i = 1; i < down.length; i++)
        if (down[i][0] >= out) {
          const [a, c] = [down[i - 1], down[i]];
          return a[1] + (c[1] - a[1]) * ((out - a[0]) / (c[0] - a[0] || 1));
        }
      return down.at(-1)![1];
    },
  };
}
// A fitting between two stations, two distances out and two heights. Slivers
// stay plain boxes.
function block(b: HullBuilder, [s0, s1]: number[], [y0, y1]: number[], [z0, z1]: number[], paint: number, glow = 0) {
  const [x, y, z] = P((s0 + s1) / 2, (y0 + y1) / 2, (z0 + z1) / 2),
    l = Math.abs(s1 - s0) * U,
    w = Math.abs(y1 - y0) * U,
    h = Math.abs(z1 - z0) * U;
  if (Math.min(w, h) < 0.06) b.box(x, y, z, l, w, h, paint, glow);
  else fitting(b, x, y, z, l, w, h, paint, { glow, n: 8 });
}
// An open duct: a wall with a rolled lip round a rectangular mouth, and the
// dark throat inside it down to a floor.
function duct(
  b: HullBuilder,
  [mouth, back, floor]: number[],
  y: number,
  [z0, z1]: number[],
  w: number,
  wall: number,
  paint: number,
  radius = 10,
) {
  const aft = Math.sign(back - mouth),
    r = wall / 2;
  const ring = (depth: number, inset: number) =>
    fillet(
      [
        [y - w + inset, z0 + inset],
        [y + w - inset, z0 + inset],
        [y + w - inset, z1 - inset],
        [y - w + inset, z1 - inset],
      ],
      Math.max(1, radius - inset),
      4,
    ).map(([v, z]) => P(mouth + aft * depth, v, z));
  const rings = [
    ring(Math.abs(back - mouth), 0),
    ring(r, 0),
    ring(0.29 * r, 0.29 * r),
    ring(0, r),
    ring(0.29 * r, 1.71 * r),
    ring(r, wall),
    ring(Math.abs(floor - mouth), wall),
  ];
  b.shell(rings, (j) => (j < 4 ? paint : soot));
  cap(b, rings.at(-1)!, soot);
}

const mix = (a: Corner, b: Corner, t: number): Corner => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
// A rib of a wing, canard or fin from its drawn corners. The thickness is
// the whole depth of the section at its fullest.
const rib = (side: number, le: Corner, te: Corner, t: number): Rib => ({
  le: P(le[0], side * le[1], le[2]),
  te: P(te[0], side * te[1], te[2]),
  t: t * U,
});

function fuselage(b: HullBuilder) {
  // Gun block behind an open shroud, with the chin fairing under it.
  const guns = body(
    b,
    [
      [10, 26, 14, -37],
      [22, 29, 15, -40],
      [143, 38, 23, -50],
    ],
    ash,
    { belly: rust, cap: soot },
  );
  duct(b, [0, 15, 12], 0, [-38, 15], 26, 8.5, rust, 9);
  for (const [x, y, z] of fighterGuns.jung) {
    // Barrel, muzzle ring and the lit bore.
    spin(
      b,
      [x + gunLength - 0.19, y, z],
      [
        [0.098, 0],
        [0.098, 0.115],
        [0.098, 0.115],
        [0.114, 0.125],
        [0.114, 0.17],
        [0.114, 0.17],
        [0.084, 0.17],
        [0.084, 0.17],
        [0.08, 0.145],
        [0, 0.145],
      ],
      (k) => (k >= 7 ? ember : cinder),
      { n: 14, glow: (k) => (k >= 7 ? 1.8 : 0) },
    );
  }
  // Chin fairing, deepest under the gun block.
  const chin = [
    [40, 14, -46],
    [95, 18, -73],
    [128, 18, -73],
    [150, 14, -50],
  ];
  const keel = stops(chin, 14).map((s) => {
    const [, w, bottom] = ease(chin, s);
    return fillet(
      [
        [-w * 0.6, bottom],
        [w * 0.6, bottom],
        [w, -36],
        [-w, -36],
      ],
      5,
      K,
    ).map(([y, z]) => P(s, y, z));
  });
  b.shell(keel, rust);
  cap(b, keel[0], rust);
  cap(b, keel.at(-1)!, rust);
  // Sight on the gun block.
  block(b, [70, 92], [-3, 3], [17, 25], cinder);
  block(b, [70, 76], [-9, 9], [17, 25], cinder);

  body(
    b,
    [
      [143, 28, 21, -47],
      [157, 28, 22, -47],
    ],
    cinder,
    { bevel: 1 },
  );
  // Collar that carries the canards, under a grey chevron.
  const collar = body(
    b,
    [
      [157, 52, 27, -48],
      [215, 52, 33, -47],
      [236, 36, 38, -46],
    ],
    rust,
  );
  for (const s of sides)
    for (let i = 0; i < 6; i++) {
      // The arm sweeps back and out from the centreline, laid on the deck.
      const edge = (u: number, aft: boolean): Vec3 => {
        const at = aft ? 165 + 47 * u : 165 + 31 * u,
          out = aft ? 9 + 21 * u : 30 * u;
        return P(at, s * out, collar.top(at, out) + 0.7);
      };
      b.quad(edge(i / 6, false), edge(i / 6, true), edge((i + 1) / 6, true), edge((i + 1) / 6, false), ash);
    }

  // Wedge forebody, widening aft to the shoulders.
  const wedge = body(
    b,
    [
      [236, 33, 38, -45],
      [318, 44, 50, -43],
      [528, 77, 62, -47],
      [645, 77, 40, -50],
    ],
    ash,
    { belly: rust },
  );
  // The slots drawn along both flanks.
  for (const s of sides)
    for (const [from, to, on] of [
      [62, 84, guns],
      [95, 112, guns],
      [258, 282, wedge],
      [292, 312, wedge],
      [322, 348, wedge],
    ] as const) {
      const y = on.half((from + to) / 2);
      block(b, [from, to], [s * (y - 2.4), s * (y + 0.8)], [-8, -2], soot);
    }

  // Canopy: a raked windscreen and a long hood in two frames, on a grey sill.
  const { fore, aft } = jungFighter.canopy;
  const hood = [
    [fore, 3, 52],
    [350, 14, 63],
    [375, 20, 78],
    [400, 25, 92],
    [425, 29, 103],
    [450, 32, 110],
    [475, 34, 113],
    [500, 36, 113],
    [aft, 37, 115],
  ];
  const frames = [
    [398, 405],
    [aft - 7, aft],
  ];
  const marks = [...new Set([...stops(hood, 13), ...frames.flat()])].sort((a, c) => a - c),
    round = 16,
    bow = (v: number) => Math.sign(v) * Math.abs(v) ** 0.8;
  const arches = marks.map((s) => {
    const [, w, top] = ease(hood, s),
      sill = 48 + ((s - fore) / (aft - fore)) * 13;
    return Array.from({ length: round + 1 }, (_, i) => {
      const a = (Math.PI * i) / round;
      return P(s, w * bow(Math.cos(a)), sill + (top - sill) * bow(Math.sin(a)));
    });
  });
  b.shell(
    [arches[0].map(() => P(fore - 6, 0, 48)), ...arches],
    (j, i) => {
      const s = j ? (marks[j - 1] + marks[j]) / 2 : fore;
      return i === 0 || i === round - 1 || frames.some(([from, to]) => s > from && s < to) ? ash : glass;
    },
    { open: true },
  );
  // A rail along each side of the hood, on the deck.
  for (const s of sides) {
    const rail = stops([[362], [aft]], 28).map((at) => {
      const deck = wedge.top(at, 39);
      return fillet(
        [
          [37, deck - 2],
          [41, deck - 2],
          [41, deck + 3],
          [37, deck + 3],
        ],
        1.6,
        2,
      ).map(([y, z]) => P(at, s * y, z));
    });
    b.shell(rail, rust);
    cap(b, rail[0], rust);
  }

  // Spine behind the canopy, between the two side pods.
  body(
    b,
    [
      [aft, 40, 115, 36, 0, 26, 96, 40, 36],
      [600, 40, 118, 36, 0, 26, 98, 40, 36],
      [664, 40, 124, 36, 0, 30, 104, 40, 36],
    ],
    ash,
  );
  for (const s of sides)
    body(
      b,
      [
        [528, 32, 32, -42, s * 88],
        [545, 36, 38, -47, s * 86],
        [645, 36, 38, -47, s * 86],
      ],
      ash,
      { belly: rust },
    );

  // Centre section. Its raked front carries the two intake grilles, set into
  // the shoulders that slope from the spine to the pods: four slats under a
  // red lintel.
  const slats = [0.12, 0.2, 0.29, 0.4, 0.49, 0.6, 0.69, 0.8, 0.89, 0.94].map((v) => 640 + 24 * v);
  body(
    b,
    [
      [640, 120, 42, -55, 0, 40, 38, 80, -30],
      [664, 120, 124, -55, 0, 40, 40, 80, -30],
      [700, 120, 127, -55, 0, 40, 40, 80, -30],
      [760, 120, 123, -60, 0, 40, 40, 80, -32],
      [778, 113, 122, -62, 0, 40, 40, 78, -34],
    ],
    ash,
    {
      belly: rust,
      marks: [...slats, 668],
      bevel: 2,
      coat(s, cell) {
        if (cell < zone.shoulder - 1 || cell > zone.shoulder + 2 || s < slats[0] || s > 668) return;
        if (s > slats.at(-1)!) return rust;
        return slats.findIndex((v) => v > s) % 2 ? soot : cinder;
      },
    },
  );

  body(
    b,
    [
      [778, 98, 108, -60, 0, 40, 40, 70, -34],
      [798, 98, 102, -58, 0, 44, 40, 70, -34],
      [805, 98, 78, -56, 0, 60, 40, 70, -34],
    ],
    cinder,
    { bevel: 1.5, step: 9 },
  );
  // Three boxed drives. The outer pair flare towards their nozzles and wear
  // a red band over the top and down the outer side.
  body(
    b,
    [
      [805, 63, 77, -45, 0, 55, 66, 55, -34],
      [925, 63, 77, -45, 0, 55, 66, 55, -34],
    ],
    ash,
    { step: 40 },
  );
  for (const s of sides)
    body(
      b,
      [
        [805, 44.5, 68, -40, s * 102.5, 36, 56, 36, -30],
        [900, 49, 68, -40, s * 107, 40, 56, 40, -30],
        [925, 49, 68, -40, s * 107, 40, 56, 40, -30],
      ],
      ash,
      {
        step: 40,
        marks: [826],
        coat: (at, cell, side) =>
          at < 826 && (cell >= zone.shoulder || (side === s && cell >= zone.side - K)) ? rust : undefined,
      },
    );
  const nozzle = (y: number, w: number, top: number, bottom: number, core: number[]) => {
    duct(b, [937, 920, 926.5], y, [bottom, top], w, 9, ash, 12);
    block(b, [925.5, 929], [y - core[0], y + core[0]], [core[1], core[2]], ember, 1.8);
    block(b, [927.5, 931], [y - core[0] * 0.5, y + core[0] * 0.5], [core[1] + 8, core[2] - 8], white, 2.2);
  };
  nozzle(0, 63, 75, -45, [30, -8, 52]);
  for (const s of sides) nozzle(s * 107, 49, 68, -40, [24, -18, 30]);

  // Keel strakes, canted outboard and deepest under the drives. Each is a
  // blade with its round edge in the hull and its fine edge along the foot.
  for (const s of sides)
    foil(
      b,
      [
        [730, -56],
        [900, -88],
        [928, -46],
      ].map(([at, foot]) => rib(s, [at, 80, -32], [at, 81 + (-40 - foot) * 0.55, foot], 7)),
      rust,
      { tip: 0, root: rust, end: rust, m: 6, cut: 0.7 },
    );
}

function surfaces(b: HullBuilder) {
  const { wing, kink, canard, fin } = jungFighter;
  for (const s of sides) {
    // Gull wing: the root panel droops to the break, the outer panel rises.
    // Grey above and red below, with the tip cut square as drawn.
    const [rootLe, rootTe, tipLe, tipTe] = wing;
    const along = (out: number, up: number, t: number) => {
      const share = (out - rootLe[1]) / (tipLe[1] - rootLe[1]),
        le = mix(rootLe, tipLe, share),
        te = mix(rootTe, tipTe, (out - rootTe[1]) / (tipTe[1] - rootTe[1]));
      return rib(s, [le[0], le[1], up], [te[0], te[1], up], t);
    };
    foil(
      b,
      [along(118, rootLe[2], 16), along(kink[0], kink[1], 12), rib(s, tipLe, tipTe, 5)],
      (_span, _chord, upper) => (upper ? ash : rust),
      { tip: 0, end: ash, m: 9, cut: 0.5 },
    );
    const lamp = mix(tipLe, tipTe, 0.3);
    block(b, [lamp[0] - 10, lamp[0] + 10], [s * (lamp[1] - 3), s * (lamp[1] + 2)], [13, 19.5], s > 0 ? red : ice, 2);

    foil(
      b,
      [rib(s, mix(canard[0], canard[2], -0.05), mix(canard[1], canard[3], -0.05), 6), rib(s, canard[2], canard[3], 3)],
      ash,
      { tip: 0, end: ash, m: 7, cut: 0.5 },
    );

    // Tail fin, canted outboard, with a red leading edge. Its foot stands in
    // the hull.
    foil(
      b,
      [
        rib(s, [fin[0][0], fin[0][1] - 4, 88], [fin[1][0], fin[1][1] - 4, 44], 8),
        rib(s, fin[0], fin[1], 8),
        rib(s, fin[2], fin[3], 5),
      ],
      (_span, chord) => (chord < 0.2 ? rust : ash),
      { tip: 0, end: ash, m: 10, cut: 0.6 },
    );
    block(b, [fin[3][0] - 14, fin[3][0] - 4], [s * (fin[3][1] - 1.5), s * (fin[3][1] + 1.5)], [238, 247], white, 1.6);
  }
}

// Without its wings, canards and tail fins the body can be laid against the
// stations measured from the sheet.
export function jungFighterGeometry(bare = false) {
  const b = new HullBuilder();
  fuselage(b);
  if (!bare) surfaces(b);
  return b.geometry();
}
