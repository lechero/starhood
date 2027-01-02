import type { Vec3 } from '../../lib/astro/kepler';
import type { Detail } from '../../lib/flight/ship-model';
import type { Battery, Module } from '../../lib/flight/shipyard';
import type { HullBuilder } from '../aurora/mesh';
import { ease, stops, type P2 } from '../jung/kit';

export { ease, stops, type P2 };

// The class hulls share one frame: keel stations run from 0
// at the stern to 240 at the bow and the model is centred on station 120, so
// local +X is forward, +Y is port and +Z is up. Every drive outlet lies at
// station 2 on the keel plane, where the plumes are drawn. A hull must stay
// inside 242 by 112 by 68 units, the box the chart symbols are framed on.
export const outlet = 2;
export const sides = [-1, 1];
export const at = (s: number) => s - 120;
export const point = (s: number, y: number, z: number): Vec3 => [s - 120, y, z];

// Pale alloy over blue-grey frames, the Earth yards' finish. Each class adds
// its operator's paint.
export const white = 0xe9f1f7,
  pearl = 0xc6d2df,
  silver = 0x9bafc4,
  steel = 0x6a8098,
  slate = 0x435a73,
  navy = 0x22344b,
  carbon = 0x101b2b,
  pit = 0x060b14,
  glass = 0x1b5f80,
  ice = 0x8fe9ff,
  plasma = 0x7ef6ff,
  amber = 0xffac55,
  red = 0xff4a3e,
  green = 0x45ffca,
  lamp = 0xfff2cf;

// How finely a hull is drawn. The symbol is the chart's icon, the flight
// model is a ship seen whole, and the display model is inspected up close.
export type Q = { detail: Detail; step: number; k: number; seg: number; fine: boolean; mid: boolean };
export const quality = (detail: Detail): Q =>
  detail === 'display'
    ? { detail, step: 4, k: 4, seg: 20, fine: true, mid: true }
    : detail === 'flight'
      ? { detail, step: 9, k: 2, seg: 12, fine: false, mid: true }
      : { detail, step: 30, k: 1, seg: 8, fine: false, mid: false };

// What a builder is handed: the mesh, the quality and the visible fit. A live
// hull is drawn without the parts her own model moves.
export type Ctx = Q & { b: HullBuilder; paint: number; battery?: Battery; module?: Module; racks: number; live?: boolean };
// What it hands back: the drive axes across the stern and the running lights.
export type Built = { engines: number[]; lights: Vec3[] };

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
// Darken or lighten a paint, for the shadowed half of a two-tone scheme.
export function shade(hex: number, by: number) {
  const part = (shift: number) => {
    const v = (hex >> shift) & 255;
    return Math.max(0, Math.min(255, Math.round(by < 0 ? v * (1 + by) : v + (255 - v) * by)));
  };
  return (part(16) << 16) | (part(8) << 8) | part(0);
}

// A closed outline through corners, each rounded to its own radius. A corner
// of radius 0 stays one hard point, which also marks where a paint band may
// begin on a flat. The same corners always give the same number of points.
export type Corner = [y: number, z: number, radius?: number];
export function outline(corners: Corner[], radius: number, k: number): P2[] {
  const n = corners.length;
  return corners.flatMap((p, i) => {
    const r = p[2] ?? radius;
    if (r <= 0) return [[p[0], p[1]] as P2];
    const a = corners[(i + n - 1) % n],
      c = corners[(i + 1) % n];
    const reach = (q: Corner): P2 => {
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1,
        t = Math.min(r, 0.46 * d) / d;
      return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    };
    const start = reach(a),
      end = reach(c);
    return Array.from({ length: k + 1 }, (_, j): P2 => {
      const u = j / k,
        v = 1 - u;
      return [
        v * v * start[0] + 2 * u * v * p[0] + u * u * end[0],
        v * v * start[1] + 2 * u * v * p[1] + u * u * end[1],
      ];
    });
  });
}
// A half outline runs up the port side from keel to crown, and is mirrored.
export const mirror = (half: Corner[]): Corner[] => [...half, ...half.map(([y, z, r]): Corner => [-y, z, r]).reverse()];

// A superellipse between a keel and a crown: power 2 is an ellipse and a
// higher power squares the bilge and the shoulder. Point 0 is the keel, a
// quarter of the way round is the port beam and half way is the crown.
export function oval(half: number, top: number, bottom: number, power = 2.6, n = 32): P2[] {
  const mid = (top + bottom) / 2,
    rise = (top - bottom) / 2,
    e = 2 / power;
  return Array.from({ length: n }, (_, i): P2 => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2,
      c = Math.cos(a),
      s = Math.sin(a);
    return [half * Math.sign(c) * Math.abs(c) ** e, mid + rise * Math.sign(s) * Math.abs(s) ** e];
  });
}
// Flat keel, flared chine, upright belt, chamfered shoulder and flat deck:
// the armoured section of a warship, widest at the belt.
export const armored = (
  half: number,
  top: number,
  bottom: number,
  o: { deck?: number; keel?: number; belt?: number; chine?: number; radius?: number; k?: number } = {},
) => {
  const h = top - bottom;
  return outline(
    mirror([
      [half * (o.keel ?? 0.5), bottom],
      [half, bottom + h * (o.chine ?? 0.3)],
      [half, top - h * (o.belt ?? 0.3)],
      [half * (o.deck ?? 0.6), top],
    ]),
    o.radius ?? 2,
    o.k ?? 3,
  );
};
// A rounded rectangle about its own centre.
export const box = (w: number, h: number, radius: number, k = 2, inset = 0): P2[] =>
  outline(
    [
      [-w / 2 + inset, -h / 2 + inset],
      [w / 2 - inset, -h / 2 + inset],
      [w / 2 - inset, h / 2 - inset],
      [-w / 2 + inset, h / 2 - inset],
    ],
    radius,
    k,
  );
export const circle = (r: number, n: number): P2[] =>
  Array.from({ length: n }, (_, i): P2 => [r * Math.cos((i * Math.PI * 2) / n), r * Math.sin((i * Math.PI * 2) / n)]);

export const ring = (s: number, shape: P2[], y = 0, z = 0): Vec3[] => shape.map(([v, w]) => [s - 120, y + v, z + w]);
const centre = (points: Vec3[]): Vec3 =>
  points
    .reduce((sum, p): Vec3 => [sum[0] + p[0], sum[1] + p[1], sum[2] + p[2]], [0, 0, 0])
    .map((v) => v / points.length) as Vec3;
// Close a ring with a flat face. Pass a bulge to dome it along the keel.
export function cap(c: Ctx, edge: Vec3[], paint: number, glow = 0, bulge = 0) {
  const mid = centre(edge);
  if (!bulge) return c.b.shell([edge, edge.map(() => mid)], paint, { glow });
  const half = edge.map((p): Vec3 => [
    mix(p[0], mid[0], 0.45) + bulge * 0.7,
    mix(p[1], mid[1], 0.45),
    mix(p[2], mid[2], 0.45),
  ]);
  c.b.shell([edge, half, edge.map((): Vec3 => [mid[0] + bulge, mid[1], mid[2]])], paint, { glow });
}

type Sweep = { step?: number; y?: number; z?: number; from?: number; to?: number; glow?: number | Coat };
// What paints one cell of a hull: its station and where it lies in the section.
export type Coat = (s: number, y: number, z: number) => number;
// A hull drawn through its knots as one smooth surface. Each knot is a
// station followed by the numbers its section is drawn from. The paint may
// change from cell to cell, which costs no extra plating, and so may the
// glow, for glazing let into a wall. The ends are left open: close them with
// a cap, or let the knots run to a point.
export function sweep(c: Ctx, knots: number[][], shape: (k: number[]) => P2[], paint: number | Coat, o: Sweep = {}) {
  const marks = stops(knots, o.step ?? c.step, o.from, o.to);
  const rings = marks.map((s) => ring(s, shape(ease(knots, s)), o.y, o.z));
  const n = rings[0].length;
  // A coat is asked about the middle of each cell.
  const cell = (coat: Coat) => (j: number, i: number) => {
    const a = rings[j][i],
      d = rings[j + 1][(i + 1) % n];
    return coat((marks[j] + marks[j + 1]) / 2, (a[1] + d[1]) / 2 - (o.y ?? 0), (a[2] + d[2]) / 2 - (o.z ?? 0));
  };
  const glow = o.glow;
  c.b.shell(rings, typeof paint === 'number' ? paint : cell(paint), {
    glow: typeof glow === 'function' ? cell(glow) : glow,
  });
  return rings;
}

// A raised plate laid on a swept surface, between two stations and from one
// point of the section round to another. Its rim drops back to the hull.
export function plate(
  c: Ctx,
  knots: number[][],
  shape: (k: number[]) => P2[],
  from: number,
  to: number,
  [first, last]: [number, number],
  paint: number,
  o: Sweep & { lift?: number; rim?: number } = {},
) {
  const lift = o.lift ?? 0.5;
  const rows = stops(knots, o.step ?? c.step, from, to).map((s) => {
    const section = shape(ease(knots, s)),
      n = section.length;
    const span = (last - first + n) % n;
    return Array.from({ length: span + 1 }, (_, j) => {
      const i = (first + j) % n,
        p = section[i],
        a = section[(i + n - 1) % n],
        b = section[(i + 1) % n];
      const ty = b[0] - a[0],
        tz = b[1] - a[1],
        d = Math.hypot(ty, tz) || 1;
      let ny = tz / d,
        nz = -ty / d;
      if (ny * p[0] + nz * p[1] < 0) {
        ny = -ny;
        nz = -nz;
      }
      const foot: Vec3 = [s - 120, (o.y ?? 0) + p[0], (o.z ?? 0) + p[1]];
      return { foot, top: [foot[0], foot[1] + ny * lift, foot[2] + nz * lift] as Vec3 };
    });
  });
  c.b.patch(
    rows.map((r) => r.map((p) => p.top)),
    paint,
    typeof o.glow === 'number' ? o.glow : 0,
  );
  const rim = o.rim ?? paint;
  for (const row of [rows[0], rows.at(-1)!]) c.b.patch([row.map((p) => p.top), row.map((p) => p.foot)], rim);
  for (const edge of [0, rows[0].length - 1])
    c.b.patch([rows.map((r) => r[edge].top), rows.map((r) => r[edge].foot)], rim);
}

// A block along the keel with every long edge rounded and both ends drawn in.
export function slab(
  c: Ctx,
  s0: number,
  s1: number,
  y: number,
  w: number,
  z0: number,
  z1: number,
  paint: number,
  o: { round?: number; bevel?: number; glow?: number; ends?: number } = {},
) {
  const h = z1 - z0,
    z = (z0 + z1) / 2,
    r = o.round ?? Math.min(w, h) * 0.18,
    e = Math.min(o.bevel ?? r, (s1 - s0) * 0.3),
    k = c.fine ? 2 : 1;
  const rings =
    c.mid && e > 0.05
      ? [
          ring(s0, box(w, h, r, k, e), y, z),
          ring(s0 + e, box(w, h, r, k), y, z),
          ring(s1 - e, box(w, h, r, k), y, z),
          ring(s1, box(w, h, r, k, e), y, z),
        ]
      : [ring(s0, box(w, h, r, k), y, z), ring(s1, box(w, h, r, k), y, z)];
  c.b.shell(rings, paint, { glow: o.glow });
  cap(c, rings[0], o.ends ?? paint, o.glow);
  cap(c, rings.at(-1)!, o.ends ?? paint, o.glow);
}

// A tower skinned upward through plan outlines: each level is a rounded
// rectangle from s0 to s1 and w wide about y, at height z.
export type Level = { z: number; s0: number; s1: number; y?: number; w: number };
export function pillar(
  c: Ctx,
  levels: Level[],
  paint: number | ((level: number) => number),
  o: { round?: number; roof?: number; glow?: number | ((level: number) => number) } = {},
) {
  const k = c.fine ? 3 : c.mid ? 2 : 1;
  const rings = levels.map(({ z, s0, s1, y = 0, w }) =>
    outline(
      [
        [s0, y - w / 2],
        [s1, y - w / 2],
        [s1, y + w / 2],
        [s0, y + w / 2],
      ],
      o.round ?? Math.min(s1 - s0, w) * 0.22,
      k,
    ).map(([s, v]): Vec3 => [s - 120, v, z]),
  );
  const glow = o.glow;
  c.b.shell(rings, typeof paint === 'number' ? paint : (j) => paint(j), {
    glow: typeof glow === 'function' ? (j) => glow(j) : glow,
  });
  cap(c, rings.at(-1)!, o.roof ?? (typeof paint === 'number' ? paint : paint(levels.length - 2)));
}
// A glazed storey of a pillar: tinted glass, lit from inside.
export const glazed =
  (storey: number, glow = 0.42) =>
  (level: number) =>
    level === storey ? glow : 0;

// A round member between two points: a strut, a mast, a barrel or a pipe.
export function tube(
  c: Ctx,
  a: Vec3,
  b: Vec3,
  r: number,
  paint: number,
  o: { r2?: number; glow?: number; seg?: number; open?: boolean; ends?: number } = {},
) {
  const axis: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    length = Math.hypot(...axis) || 1,
    [ax, ay, az] = axis.map((v) => v / length);
  // Any direction that is not along the member, to stand the section on.
  const ref: Vec3 = Math.abs(az) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const u: Vec3 = [ay * ref[2] - az * ref[1], az * ref[0] - ax * ref[2], ax * ref[1] - ay * ref[0]],
    ul = Math.hypot(...u),
    [ux, uy, uz] = u.map((v) => v / ul),
    v: Vec3 = [ay * uz - az * uy, az * ux - ax * uz, ax * uy - ay * ux];
  const n = o.seg ?? Math.max(6, Math.round(c.seg * 0.5));
  const round = (p: Vec3, radius: number) =>
    Array.from({ length: n }, (_, i): Vec3 => {
      const t = (i * Math.PI * 2) / n,
        cos = Math.cos(t) * radius,
        sin = Math.sin(t) * radius;
      return [p[0] + ux * cos + v[0] * sin, p[1] + uy * cos + v[1] * sin, p[2] + uz * cos + v[2] * sin];
    });
  const rings = [round(a, r), round(b, o.r2 ?? r)];
  c.b.shell(rings, paint, { glow: o.glow });
  if (!o.open) {
    cap(c, rings[0], o.ends ?? paint, o.glow);
    cap(c, rings[1], o.ends ?? paint, o.glow);
  }
  return rings;
}

// Turned about an axis along the keel: station and radius from one end to the
// other. A radius of 0 closes the end to a point.
export type Turned = { seg?: number; glow?: number; squash?: number; coat?: (s: number, i: number) => number };
export function turn(c: Ctx, y: number, z: number, profile: number[][], paint: number, o: Turned = {}) {
  const n = o.seg ?? c.seg,
    flat = o.squash ?? 1;
  const rings = profile.map(([s, r]) =>
    Array.from({ length: n }, (_, i): Vec3 => {
      const a = (i * Math.PI * 2) / n;
      return [s - 120, y + r * Math.cos(a), z + r * flat * Math.sin(a)];
    }),
  );
  const coat = o.coat;
  c.b.shell(rings, coat ? (j, i) => coat((profile[j][0] + profile[j + 1][0]) / 2, i) : paint, { glow: o.glow });
  return rings;
}
// Turned about an upright axis: radius and height from the foot up. Used for
// domes, dishes, capstans and round hatches.
export function spin(c: Ctx, s: number, y: number, z: number, profile: number[][], paint: number, o: Turned = {}) {
  const n = o.seg ?? c.seg;
  const rings = profile.map(([r, h]) =>
    Array.from({ length: n }, (_, i): Vec3 => {
      const a = (i * Math.PI * 2) / n;
      return [s - 120 + r * Math.cos(a), y + r * Math.sin(a), z + h];
    }),
  );
  c.b.shell(rings, paint, { glow: o.glow });
  return rings;
}
// A tank or pressure vessel along the keel, with a domed head at each end.
export function drum(
  c: Ctx,
  s0: number,
  s1: number,
  y: number,
  z: number,
  r: number,
  paint: number,
  o: Turned & { head?: number } = {},
) {
  const head = Math.min(o.head ?? r * 0.7, (s1 - s0) / 2),
    arc = c.fine ? [0, 0.38, 0.71, 0.92, 1] : c.mid ? [0, 0.5, 0.87, 1] : [0, 0.7, 1];
  // Quarter circles for the heads, the radius growing as the sine.
  const fore = arc.map((t) => [s0 + head * (1 - Math.sqrt(1 - t * t)), r * t]),
    aft = arc
      .slice(0, -1)
      .reverse()
      .map((t) => [s1 - head * (1 - Math.sqrt(1 - t * t)), r * t]);
  return turn(c, y, z, [...fore, ...aft], paint, o);
}

// A blade through ribs, each a leading and a trailing point with a
// thickness. The section is a lens, sharp at both edges: fins, radiators,
// stabilisers and wings.
export type Rib = { lead: Vec3; trail: Vec3; thick: number };
const lens = [
  [0, 0],
  [0.06, 0.55],
  [0.2, 0.92],
  [0.42, 1],
  [0.7, 0.72],
  [0.9, 0.34],
  [1, 0],
];
export function blade(c: Ctx, ribs: Rib[], up: Vec3, paint: number, edge?: number, band = 0.14) {
  const chords = c.mid ? lens : [lens[0], lens[3], lens[6]];
  const section = ({ lead, trail, thick }: Rib, from = 0, to = 1, lift = 0): Vec3[] => {
    const run = [[from, 0], ...chords.filter(([t]) => t > from && t < to), [to, 0]].map(([t]) => {
      let j = 1;
      while (j < lens.length - 1 && lens[j][0] < t) j++;
      const [c0, t0] = lens[j - 1],
        [c1, t1] = lens[j];
      return [t, t0 + ((t1 - t0) * (t - c0)) / (c1 - c0)];
    });
    const place = ([t, depth]: number[], side: number): Vec3 =>
      lead.map((v, i) => v + (trail[i] - v) * t + up[i] * side * (depth * thick * 0.5 + lift)) as Vec3;
    return [...run.map((p) => place(p, 1)), ...run.reverse().map((p) => place(p, -1))];
  };
  const rings = ribs.map((r) => section(r));
  c.b.shell(rings, paint);
  cap(c, rings[0], paint);
  cap(c, rings.at(-1)!, paint);
  if (edge !== undefined && c.mid)
    c.b.shell(
      ribs.map((r) => section(r, 0, band, 0.06)),
      edge,
    );
}

// A drive bell about one of the engine axes: a gimbal collar, a flared bell
// of alternating petals, a dark throat and the lit injector bed. The lip
// lies at the outlet station, where the plume starts.
export function bell(
  c: Ctx,
  y: number,
  r: number,
  o: { z?: number; root?: number; hot?: number; frame?: number } = {},
) {
  const z = o.z ?? 0,
    root = o.root ?? outlet + r * 2.1,
    span = root - outlet,
    frame = o.frame ?? steel,
    hot = o.hot ?? plasma,
    n = c.fine ? 24 : c.mid ? 12 : 8;
  const along = (t: number) => outlet + span * t;
  // The collar the bell swings on.
  if (c.mid)
    turn(
      c,
      y,
      z,
      [
        [along(1.12), r * 0.6],
        [along(1.04), r * 0.74],
        [along(0.9), r * 0.74],
        [along(0.84), r * 0.56],
      ],
      slate,
      { seg: n },
    );
  turn(
    c,
    y,
    z,
    c.mid
      ? [
          [along(0.98), r * 0.42],
          [along(0.8), r * 0.52],
          [along(0.56), r * 0.72],
          [along(0.3), r * 0.9],
          [along(0.08), r * 0.99],
          [along(0), r],
        ]
      : [
          [along(0.98), r * 0.44],
          [along(0.4), r * 0.84],
          [along(0), r],
        ],
    frame,
    {
      seg: n,
      coat: c.mid
        ? (s, i) => (s < along(0.1) ? carbon : (i >> (c.fine ? 1 : 0)) % 2 ? frame : shade(frame, -0.24))
        : undefined,
    },
  );
  // The throat falls back from the lip to the bed.
  turn(
    c,
    y,
    z,
    [
      [along(0), r * 0.93],
      [along(0.22), r * 0.8],
      [along(0.46), r * 0.58],
    ],
    pit,
    { seg: n },
  );
  turn(
    c,
    y,
    z,
    [
      [along(0.46), r * 0.58],
      [along(0.42), r * 0.4],
      [along(0.4), 0],
    ],
    hot,
    { seg: n, glow: 1.9 },
  );
  if (c.mid)
    turn(
      c,
      y,
      z,
      [
        [along(0.39), r * 0.3],
        [along(0.37), 0],
      ],
      white,
      { seg: n, glow: 2.6 },
    );
  if (!c.fine) return;
  // Stiffening hoops, and the actuator struts between collar and bell.
  for (const t of [0.3, 0.6]) {
    const at0 = along(t),
      radius = r * (t === 0.3 ? 0.905 : 0.7);
    turn(
      c,
      y,
      z,
      [
        [at0 + 0.5, radius],
        [at0 + 0.3, radius + 0.35],
        [at0 - 0.3, radius + 0.35],
        [at0 - 0.5, radius],
      ],
      slate,
      { seg: n },
    );
  }
  for (let j = 0; j < 4; j++) {
    const a = (j * Math.PI) / 2 + Math.PI / 4;
    tube(
      c,
      [along(0.98) - 120, y + r * 0.68 * Math.cos(a), z + r * 0.68 * Math.sin(a)],
      [along(0.5) - 120, y + r * 0.8 * Math.cos(a), z + r * 0.8 * Math.sin(a)],
      r * 0.055,
      silver,
      { seg: 6 },
    );
  }
}

// A row of lit windows along a wall. The wall's half beam at each station is
// read from the caller, so the row follows a tapering hull.
export function windows(
  c: Ctx,
  half: (s: number) => number,
  s0: number,
  s1: number,
  z: number,
  n: number,
  o: { size?: number; tint?: number; skip?: number; both?: boolean } = {},
) {
  if (!c.mid) return;
  const count = c.fine ? n : Math.ceil(n / 3),
    pitch = (s1 - s0) / count,
    skip = o.skip ?? 5;
  for (const side of o.both === false ? [1] : sides)
    for (let i = 0; i < count; i++) {
      if (c.fine && i % skip === skip - 2) continue;
      const s = s0 + (i + 0.5) * pitch;
      c.b.box(
        at(s),
        side * (half(s) + 0.05),
        z,
        pitch * 0.58,
        0.5,
        o.size ?? 1.1,
        i % 7 === 2 ? lamp : (o.tint ?? ice),
        1.5,
      );
    }
}
// A lit strip of glazing: a bridge front or an observation gallery.
export function glazing(
  c: Ctx,
  s0: number,
  s1: number,
  y: number,
  w: number,
  z: number,
  h: number,
  tint = ice,
  glow = 1.1,
) {
  c.b.box(at((s0 + s1) / 2), y, z, s1 - s0, w, h, tint, glow);
}
// A running light or a beacon, lit whatever the sun is doing.
export function beacon(c: Ctx, s: number, y: number, z: number, tint: number, size = 1.2): Vec3 {
  if (c.mid) c.b.box(at(s), y, z, size, size, size, tint, 2.4);
  return [at(s), y, z];
}

// A gun mount: a round barbette, a faceted house narrow at the gun face and
// barrels on the centreline. The normal points out of the surface it sits
// on, across the keel: [0, 1] on a deck, [0, -1] under the keel, [1, 0] on
// the port wall. Aim is 1 for the bow and -1 for the stern. It returns the
// muzzles.
export type Mount = {
  normal?: P2;
  aim?: number;
  paint?: number;
  trim?: number;
  reach?: number;
  barrels?: number;
  bore?: number;
};
export function turret(c: Ctx, s: number, y: number, z: number, size: number, o: Mount = {}): Vec3[] {
  const { normal = [0, 1], aim = 1, reach = 1.7, barrels = 2 } = o,
    paint = o.paint ?? silver,
    trim = o.trim ?? slate,
    bore = o.bore ?? 0.13;
  const local = (f: number, l: number, u: number): Vec3 => [
    at(s) + aim * f * size,
    y + (l * normal[1] + u * normal[0]) * size,
    z + (u * normal[1] - l * normal[0]) * size,
  ];
  const n = c.fine ? 16 : c.mid ? 10 : 6;
  const round = (f: number, l: number, u: number, r: number, across: boolean, m = n) =>
    Array.from({ length: m }, (_, i) => {
      const a = (i * Math.PI * 2) / m,
        p = r * Math.cos(a),
        q = r * Math.sin(a);
      return across ? local(f, l + p, u + q) : local(f + p, l + q, u);
    });
  const base = [round(0, 0, 0, 0.98, false), round(0, 0, 0.16, 0.98, false), round(0, 0, 0.26, 0.8, false)];
  c.b.shell(base, trim);
  const plan = (u: number, grow: number, back: number, nose = 0.95) =>
    outline(
      [
        [nose, -0.34 * grow],
        [Math.min(0.3, nose - 0.2), -0.74 * grow],
        [-back, -0.66 * grow],
        [-back, 0.66 * grow],
        [Math.min(0.3, nose - 0.2), 0.74 * grow],
        [nose, 0.34 * grow],
      ],
      0.14,
      c.fine ? 2 : 1,
    ).map(([f, l]) => local(f, l, u));
  const house = [plan(0.2, 1, 0.9), plan(0.52, 1, 0.9), plan(0.78, 0.72, 0.62, 0.66)];
  c.b.shell(house, paint);
  cap(c, house[2], shade(paint, -0.12));
  if (c.fine) {
    const hood = [plan(0.78, 0.4, 0.34, 0.3), plan(0.9, 0.32, 0.26, 0.22)];
    c.b.shell(hood, trim);
    cap(c, hood[1], trim);
  }
  const offsets = barrels === 1 ? [0] : barrels === 3 ? [-0.36, 0, 0.36] : [-0.3, 0.3];
  return offsets.map((l) => {
    const u = 0.46,
      m = c.fine ? 8 : 6;
    const barrel = c.mid
      ? [
          round(0.7, l, u, bore * 1.3, true, m),
          round(0.8 + reach * 0.34, l, u, bore * 1.3, true, m),
          round(0.8 + reach * 0.4, l, u, bore * 0.8, true, m),
          round(0.8 + reach * 0.92, l, u, bore * 0.8, true, m),
          round(0.8 + reach * 0.94, l, u, bore, true, m),
          round(0.8 + reach, l, u, bore, true, m),
        ]
      : [round(0.7, l, u, bore, true, m), round(0.8 + reach, l, u, bore, true, m)];
    c.b.shell(barrel, navy);
    cap(c, barrel.at(-1)!, pit);
    return local(0.8 + reach, l, u);
  });
}

// A freight container in its cradle: a rounded box with corner posts, ribbed
// walls and doors at the after end. The mark picks the livery.
export function container(c: Ctx, s0: number, s1: number, y: number, w: number, z0: number, z1: number, tone: number) {
  const dark = shade(tone, -0.42);
  slab(c, s0, s1, y, w, z0, z1, tone, { round: 1.1, bevel: 0.7, ends: shade(tone, -0.18) });
  if (!c.mid) return;
  const h = z1 - z0;
  // Corner posts and the top rails the locks close on.
  for (const s of [s0 + 0.9, s1 - 0.9])
    slab(c, s - 0.9, s + 0.9, y, w + 0.7, z0 - 0.2, z1 + 0.35, dark, { round: 0.5, bevel: 0.3 });
  if (!c.fine) return;
  const ribs = Math.max(3, Math.round((s1 - s0) / 3.4));
  for (let i = 1; i < ribs; i++) {
    const s = s0 + ((s1 - s0) * i) / ribs;
    for (const side of sides) c.b.box(at(s), y + side * (w / 2 + 0.12), (z0 + z1) / 2, 0.5, 0.3, h * 0.82, dark);
    c.b.box(at(s), y, z1 + 0.1, 0.5, w * 0.84, 0.3, dark);
  }
  // A lettered panel and a door seam.
  c.b.box(at((s0 + s1) / 2), y, z1 + 0.18, (s1 - s0) * 0.5, w * 0.42, 0.24, tone === white ? slate : white);
  c.b.box(at(s0) - 0.2, y, (z0 + z1) / 2, 0.3, 0.4, h * 0.8, dark);
}

// The class code in block letters on a deck, facing up. The marks are
// plating, so they travel with the exported models and need no font.
export const font: Record<string, string> = {
  A: '010101111101101',
  B: '110101110101110',
  C: '111100100100111',
  D: '110101101101110',
  E: '111100110100111',
  F: '111100110100100',
  G: '111100101101111',
  H: '101101111101101',
  I: '111010010010111',
  K: '101101110101101',
  L: '100100100100111',
  M: '101111101101101',
  N: '110101101101101',
  O: '111101101101111',
  P: '111101111100100',
  R: '111101110101101',
  S: '111100111001111',
  T: '111010010010010',
  U: '101101101101111',
  V: '101101101101010',
  W: '101101101111101',
  X: '101101010101101',
  Y: '101101010010010',
};
/** A letter as few bars: cells in a row or a column are one, whichever asks for fewer. Each is a column, a row, a width and a height. */
export function strokes(rows: string): [number, number, number, number][] {
  const lay = (down: boolean) => {
    const left = [...rows].map((v) => v === '1'), bars: [number, number, number, number][] = [];
    // The long runs first, so that what is left over is short.
    for (let long = down ? 5 : 3; long; long--)
      for (let j = 0; j < 15; j++) {
        const x = j % 3, y = Math.floor(j / 3), run = Array.from({ length: long }, (_, k) => (down ? j + 3 * k : j + k));
        if ((down ? y : x) + long > (down ? 5 : 3) || !run.every((k) => left[k])) continue;
        for (const k of run) left[k] = false;
        bars.push([x, y, down ? 1 : long, down ? long : 1]);
      }
    return bars;
  };
  const across = lay(false), down = lay(true);
  return down.length < across.length ? down : across;
}
export function stencil(c: Ctx, text: string, s: number, y: number, z: number, size: number, tone = white) {
  if (!c.fine) return;
  const cell = size / 5;
  [...text].forEach((letter, i) => {
    if (!font[letter]) return;
    for (const [col, row, w, h] of strokes(font[letter]))
      // Read from astern to the bow, with the heads of the letters to port.
      c.b.box(
        at(s) + ((i - (text.length - 1) / 2) * 4 + col + (w - 1) / 2 - 1) * cell,
        y + (2 - row - (h - 1) / 2) * cell,
        z,
        cell * (w + 0.02),
        cell * (h + 0.02),
        0.12,
        tone,
      );
  });
}
// The same letters on an upright wall, read from outside it: side 1 is the
// port wall and -1 the starboard one.
export function wallStencil(c: Ctx, text: string, s: number, y: number, z: number, size: number, side: number, tone = white) {
  const cell = size / 5;
  [...text.toUpperCase()].forEach((letter, i) => {
    const rows = font[letter];
    if (!rows) return;
    // From port the bow is on the left, so the word runs aft.
    const middle = (i - (text.length - 1) / 2) * 4;
    for (let j = 0; j < 15; j++)
      if (rows[j] === '1')
        c.b.box(at(s) - side * (middle + (j % 3) - 1) * cell, y, z + (2 - Math.floor(j / 3)) * cell, cell * 1.02, 0.12, cell * 1.02, tone);
  });
}
