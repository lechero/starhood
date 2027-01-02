import { Matrix4, Vector3 } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import { black, HullBuilder, ice, navy, type Tone } from '../aurora/mesh';
import { level, spin } from '../aurora/surfaces';

// A hull without a break between her body and her wings: the two Falcons.
// Her upper and her lower side are two height fields over one plan, so a
// crest, a fillet or a chine is a line of arithmetic and the skin stays one
// smooth surface. What lies on the skin asks the same fields where it is.
// +X is forward, +Y port and +Z up.
export type Height = (x: number, y: number) => number;
export type Plan = [x: number, y: number];

/** The higher of two surfaces, with a fillet of about k where they meet. */
export const smax = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + (h * h * k) / 4;
};
export const smin = (a: number, b: number, k: number) => -smax(-a, -b, k);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const smooth = (v: number) => {
  const t = clamp(v);
  return t * t * (3 - 2 * t);
};
/** A rounded rib of unit height: 1 on its crest and 0 from its half width on. */
export const crest = (q: number, square = 2.4, lean = 0.7) =>
  Math.abs(q) >= 1 ? 0 : (1 - Math.abs(q) ** square) ** lean;

const fine = (n: number, least = 2) => Math.max(least, Math.round(n * level()));

export type Zone = 'top' | 'edge' | 'belly';
export type Coat = (x: number, y: number, zone: Zone, lane: number) => number;
export type Blended = {
  /**
   * Where the sections stand, tail first. A station given twice leaves a
   * crease. Given four times it is a wall: the first two are its after side.
   */
  stations: number[];
  /** Walls that are left away, for an intake to open there. */
  mouths?: number[];
  /** Half of the plan at a station. */
  half: (x: number) => number;
  /** How far the side bulges past the plan, between its upper and lower edge. */
  bulge: (x: number) => number;
  /** Two lines along the hull that the skin keeps a seam of cells on: the spine and the body. */
  lanes: (x: number) => [spine: number, body: number];
  top: (x: number, y: number, tail: boolean) => number;
  belly: (x: number, y: number, tail: boolean) => number;
  coat: Coat;
  counts?: [spine: number, body: number, wing: number, edge: number];
  /** How much closer the cells between the two lanes stand at their ends, from 0 to 1. */
  gather?: (x: number) => number;
};

/** The skin itself. It gives back its sections, so that a stern can carry on from the first. */
export function blendedSkin(b: HullBuilder, o: Blended) {
  const [ns, nb, nw, ne] = (o.counts ?? [7, 8, 9, 4]).map((n) => fine(n, 2));
  const shares = (x: number) => {
    const half = o.half(x),
      [spine, body] = o.lanes(x);
    // Close together where the spine stands steep, and again at the edge.
    return [
      ...Array.from({ length: ns }, (_, i) => spine * Math.sin((Math.PI * i) / (2 * ns))),
      ...Array.from({ length: nb }, (_, i) =>
        mix(spine, body, mix(i / nb, (1 - Math.cos((Math.PI * i) / nb)) / 2, o.gather?.(x) ?? 0)),
      ),
      ...Array.from({ length: nw + 1 }, (_, i) => mix(body, half, 1 - (1 - i / nw) ** 1.35)),
    ];
  };
  const seen = new Map<number, number>();
  const times = (x: number) => o.stations.filter((v) => v === x).length;
  const last = ns + nb + nw;
  const rings = o.stations.map((x) => {
    // The second ring at one station is the far side of the crease.
    const turn = seen.get(x) ?? 0;
    seen.set(x, turn + 1);
    const tail = turn < times(x) / 2;
    const ys = shares(x),
      half = ys[last],
      hi = o.top(x, half, tail),
      lo = o.belly(x, half, tail),
      swell = o.bulge(x);
    const side = [
      ...ys.map((y): Vec3 => [x, y, o.belly(x, y, tail)]),
      ...Array.from({ length: ne - 1 }, (_, i): Vec3 => {
        const t = (i + 1) / ne;
        return [x, half + swell * Math.sin(Math.PI * t), mix(lo, hi, (1 - Math.cos(Math.PI * t)) / 2)];
      }),
      ...ys.map((y): Vec3 => [x, y, o.top(x, y, tail)]).reverse(),
    ];
    return [
      ...side,
      ...side
        .slice(1, -1)
        .map(([a, y, z]): Vec3 => [a, -y, z])
        .reverse(),
    ];
  });
  const count = rings[0].length,
    port = 2 * (last + 1) + ne - 1;
  const paint =
    (from: number): Tone =>
    (row, i) => {
      const j = from + row;
      const k = i < port - 1 ? i : count - 1 - i;
      const zone: Zone = k < last ? 'belly' : k >= last + ne ? 'top' : 'edge';
      const lane = zone === 'belly' ? k : zone === 'top' ? port - 2 - k : last;
      const corner = (axis: 0 | 1) =>
        (rings[j][i][axis] +
          rings[j + 1][i][axis] +
          rings[j][(i + 1) % count][axis] +
          rings[j + 1][(i + 1) % count][axis]) /
        4;
      return o.coat(corner(0), corner(1), zone, lane < ns ? 0 : lane < ns + nb ? 1 : 2);
    };
  // The skin in one piece, or in one more for every mouth.
  let from = 0;
  for (const x of o.mouths ?? []) {
    const to = o.stations.indexOf(x) + 1;
    b.shell(rings.slice(from, to + 1), paint(from));
    from = to + 1;
  }
  b.shell(rings.slice(from), paint(from));
  return rings;
}

/** Stations from tail to nose, no further apart than the step, with every mark among them. */
export function stationsThrough(marks: number[], step: number) {
  const gap = step / level();
  return marks.flatMap((x, i) => {
    if (!i) return [x];
    const from = marks[i - 1],
      n = Math.max(1, Math.ceil((x - from) / gap - 1e-9));
    return Array.from({ length: n }, (_, k) => from + ((x - from) * (k + 1)) / n);
  });
}

// ---- What lies on the skin ----

/** One side of a hull: its height and which way is out of it. */
export type Side = { at: Height; out: 1 | -1 };
const on = ({ at, out }: Side, x: number, y: number, lift: number): Vec3 => [x, y, at(x, y) + out * lift];
const cells = (length: number, cut: number) => Math.max(1, Math.ceil((length * level()) / cut));
const gapOf = (a: Plan, b: Plan) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** A plate that follows the skin over four corners. With a rise it stands proud on a dark skirt. */
export function plate(
  b: HullBuilder,
  side: Side,
  [p, q, r, s]: [Plan, Plan, Plan, Plan],
  paint: number,
  o: { rise?: number; skirt?: number; glow?: number; cut?: number } = {},
) {
  // A skin of few cells strays further from the true surface under a plate.
  const rise = (o.rise ?? 0.015) * (level() < 0.6 ? 2.5 : 1),
    cut = o.cut ?? 0.55;
  const nu = cells(Math.max(gapOf(p, q), gapOf(s, r)), cut),
    nv = cells(Math.max(gapOf(p, s), gapOf(q, r)), cut);
  const plan = (u: number, v: number): Plan => [
    mix(mix(p[0], q[0], u), mix(s[0], r[0], u), v),
    mix(mix(p[1], q[1], u), mix(s[1], r[1], u), v),
  ];
  const rows = Array.from({ length: nv + 1 }, (_, j) =>
    Array.from({ length: nu + 1 }, (_, i) => on(side, ...plan(i / nu, j / nv), rise)),
  );
  // Wound so that it faces out of the hull, whichever way its corners run.
  const turn = (q[0] - p[0]) * (s[1] - p[1]) - (q[1] - p[1]) * (s[0] - p[0]),
    fair = turn * side.out > 0;
  b.patch(fair ? rows : rows.map((row) => [...row].reverse()), paint, o.glow);
  if (o.skirt === undefined) return;
  const rim = [
    ...rows[0],
    ...rows.slice(1).map((row) => row[nu]),
    ...rows[nv].slice(0, -1).reverse(),
    ...rows
      .slice(0, -1)
      .map((row) => row[0])
      .reverse(),
  ];
  const foot = rim.map(([x, y]) => on(side, x, y, -0.03));
  b.patch(fair ? [foot, rim] : [rim, foot], o.skirt);
}

/** A line scribed on the skin: a joint between plates, or a stripe. */
export function scribe(
  b: HullBuilder,
  side: Side,
  line: Plan[],
  width: number,
  paint: number = black,
  o: { rise?: number; glow?: number; cut?: number } = {},
) {
  const points: Plan[] = [line[0]];
  for (let i = 1; i < line.length; i++) {
    const n = cells(gapOf(line[i], line[i - 1]), o.cut ?? 0.5);
    for (let k = 1; k <= n; k++)
      points.push([mix(line[i - 1][0], line[i][0], k / n), mix(line[i - 1][1], line[i][1], k / n)]);
  }
  const rows = points.map((p, i) => {
    const a = points[Math.max(0, i - 1)],
      c = points[Math.min(points.length - 1, i + 1)],
      d = gapOf(a, c) || 1,
      nx = (-(c[1] - a[1]) / d) * (width / 2),
      ny = ((c[0] - a[0]) / d) * (width / 2);
    return [on(side, p[0] + nx, p[1] + ny, o.rise ?? 0.03), on(side, p[0] - nx, p[1] - ny, o.rise ?? 0.03)];
  });
  b.patch(side.out > 0 ? rows : rows.map((row) => row.reverse()), paint, o.glow);
}

/** A sheet whose face looks the way it is told to. The charts shade a model by its winding. */
export function sheet(b: HullBuilder, rows: Vec3[][], toward: Vec3, paint: number, glow = 0) {
  const n = new Vector3(),
    u = new Vector3(),
    v = new Vector3();
  for (let j = 1; j < rows.length; j++)
    for (let i = 1; i < rows[j].length; i++) {
      const [p, q] = [rows[j - 1][i - 1], rows[j][i]];
      u.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
      const [r, t] = [rows[j - 1][i], rows[j][i - 1]];
      v.set(t[0] - r[0], t[1] - r[1], t[2] - r[2]);
      n.add(u.clone().cross(v));
    }
  const fair = n.x * toward[0] + n.y * toward[1] + n.z * toward[2] < 0;
  b.patch(fair ? rows.map((row) => [...row].reverse()) : rows, paint, glow);
}
/** One flat face, by its corners in turn and the way it looks. */
export const facet = (b: HullBuilder, [p, q, r, s]: Vec3[], toward: Vec3, paint: number, glow = 0) =>
  sheet(
    b,
    [
      [p, q],
      [s, r],
    ],
    toward,
    paint,
    glow,
  );
/** A turned part whose profile is listed from the outside in, or about the Y axis. */
export function turned(
  b: HullBuilder,
  at: Vec3,
  profile: number[][],
  paint: number | ((k: number) => number),
  o: { axis?: 'x' | 'y' | 'z'; n?: number; glow?: number | ((k: number) => number) } = {},
) {
  const swap = <T>(f: T | ((k: number) => T)) =>
    typeof f === 'function' ? (k: number) => (f as (k: number) => T)(profile.length - 2 - k) : f;
  spin(b, at, [...profile].reverse(), swap(paint), { ...o, glow: swap(o.glow ?? 0) });
}

/** A flat ring or a disc laid on the skin. */
export function roundel(
  b: HullBuilder,
  side: Side,
  [x, y]: Plan,
  outer: number,
  inner: number,
  paint: number,
  o: { rise?: number; glow?: number; n?: number; from?: number; to?: number } = {},
) {
  const n = Math.max(6, Math.round((o.n ?? 28) * level())),
    from = o.from ?? 0,
    to = o.to ?? 2 * Math.PI;
  const row = (r: number) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = mix(from, to, i / n);
      return on(side, x + r * Math.cos(a), y + r * Math.sin(a), o.rise ?? 0.024);
    });
  b.patch(side.out > 0 ? [row(outer), row(inner)] : [row(inner), row(outer)], paint, o.glow);
}

/** Which way the skin faces, and a place on it for a part built about its own origin, +Z out. */
export function footing(side: Side, x: number, y: number, heading = 0, lift = 0) {
  const d = 0.05,
    n = new Vector3(
      -(side.at(x + d, y) - side.at(x - d, y)) / (2 * d),
      -(side.at(x, y + d) - side.at(x, y - d)) / (2 * d),
      1,
    )
      .multiplyScalar(side.out)
      .normalize();
  const fore = new Vector3(Math.cos(heading), Math.sin(heading), 0);
  fore.addScaledVector(n, -fore.dot(n)).normalize();
  return new Matrix4()
    .makeBasis(fore, new Vector3().crossVectors(n, fore), n)
    .setPosition(new Vector3(...on(side, x, y, lift)));
}
/** A place anywhere, by the way out of it and the way along it. */
export function facing([x, y, z]: Vec3, out: Vec3, along: Vec3) {
  const n = new Vector3(...out).normalize(),
    f = new Vector3(...along);
  f.addScaledVector(n, -f.dot(n)).normalize();
  return new Matrix4().makeBasis(f, new Vector3().crossVectors(n, f), n).setPosition(x, y, z);
}
export const part = (build: (b: HullBuilder) => void) => {
  const made = new HullBuilder();
  build(made);
  return made;
};

/** How high the skin stands over a flat place on it, in the terms of that place. */
export function skinOver(side: Side, place: Matrix4) {
  const e = place.elements;
  const over = (x: number, y: number, z: number) => {
    const at = (k: number) => e[k] * x + e[4 + k] * y + e[8 + k] * z + e[12 + k];
    return (at(2) - side.at(at(0), at(1))) / e[10];
  };
  return (x: number, y: number) => {
    let z = 0;
    for (let i = 0; i < 4; i++) z -= over(x, y, z);
    return z;
  };
}

/** The walls and the floor of an opening in the skin, built about the middle of its mouth, +Z out. */
export function well(
  b: HullBuilder,
  length: number,
  width: number,
  depth: number,
  o: {
    lip?: number;
    wall?: number;
    floor?: number;
    slats?: number;
    slat?: number;
    lean?: number;
    glow?: number;
    /** How high the skin stands at a place in the mouth, so that the lip follows it. */
    skin?: (x: number, y: number) => number;
  } = {},
) {
  const l = length / 2,
    w = width / 2,
    lip = o.lip ?? 0.03,
    skin = o.skin ?? (() => 0);
  const nl = cells(length, 0.4),
    nw = cells(width, 0.4);
  // Once round the mouth, a step at a time.
  const round = (grow: number, z: (x: number, y: number) => number): Vec3[] => {
    const at = (x: number, y: number): Vec3 => [x, y, z(x, y)];
    const [p, q] = [l + grow, w + grow];
    return [
      ...Array.from({ length: nl }, (_, i) => at(mix(-p, p, i / nl), -q)),
      ...Array.from({ length: nw }, (_, i) => at(p, mix(-q, q, i / nw))),
      ...Array.from({ length: nl }, (_, i) => at(mix(p, -p, i / nl), q)),
      ...Array.from({ length: nw + 1 }, (_, i) => at(-p, mix(q, -q, i / nw))),
    ];
  };
  const stands = (by: number) => (x: number, y: number) => skin(x, y) + by;
  const strip = (from: Vec3[], to: Vec3[], paint: number) =>
    from.slice(1).forEach((_, i) => b.quad(from[i], from[i + 1], to[i + 1], to[i], paint));
  // A coaming round the mouth hides the cut edge of the skin.
  const rim = round(0, stands(lip)),
    base = round(0, () => -depth);
  strip(round(0.1, stands(-0.03)), round(0.07, stands(lip)), black);
  strip(round(0.07, stands(lip)), rim, black);
  strip(rim, base, o.wall ?? navy);
  b.quad([-l, -w, -depth], [l, -w, -depth], [l, w, -depth], [-l, w, -depth], o.floor ?? black, o.glow);
  const n = Math.round((o.slats ?? 0) * (level() < 0.6 ? 0.5 : 1)),
    lean = o.lean ?? 0.5;
  for (let i = 0; i < n; i++) {
    const x = -l + ((i + 0.5) * length) / n,
      reach = Math.min(0.3, depth * 0.6),
      t = Math.min(0.05, length / n / 4);
    const edge = (dx: number, sink: number): [Vec3, Vec3] => [
      [x + dx, -w, skin(x, -w) - sink],
      [x + dx, w, skin(x, w) - sink],
    ];
    const [a, c] = edge(reach * lean * 0.5, 0.03),
      [d, e] = edge(-reach * lean * 0.5, 0.03 + reach),
      [f, g] = edge(reach * lean * 0.5 - t, 0.03),
      [h, k] = edge(-reach * lean * 0.5 - t, 0.03 + reach);
    b.quad(f, g, k, h, o.slat ?? navy);
    b.quad(a, c, g, f, o.slat ?? navy);
    b.quad(c, a, d, e, o.slat ?? navy);
  }
}

/** A fan in its ring, seen from behind the blades: a lift fan or an engine. +Z is out. */
export function fan(
  b: HullBuilder,
  radius: number,
  o: {
    blades?: number;
    depth?: number;
    ring?: number;
    blade?: number;
    glow?: number;
    light?: number;
    hub?: number;
    n?: number;
  } = {},
) {
  const depth = o.depth ?? 0.28,
    ring = o.ring ?? black,
    n = o.n ?? 28,
    hub = (o.hub ?? 0.2) * radius;
  if (level() < 0.6) {
    // From afar: a dark ring, and a lit disc sunk in it.
    const at = (r: number, z: number) =>
      Array.from({ length: 9 }, (_, i): Vec3 => {
        const a = (Math.PI * i) / 4;
        return [r * Math.cos(a), r * Math.sin(a), z];
      });
    b.patch([at(radius * 1.1, 0.04), at(radius * 0.97, 0.04), at(radius * 0.94, -depth)], ring);
    b.patch([at(radius * 0.96, -depth * 0.6), at(hub, -depth * 0.6)], o.blade ?? 0x39424f);
    b.patch([at(hub, 0.04), at(0, 0.06)], ice, 0.5);
    return;
  }
  spin(
    b,
    [0, 0, 0],
    [
      [radius * 1.1, -depth],
      [radius * 1.1, 0.02],
      [radius * 1.1, 0.02],
      [radius * 1.04, 0.07],
      [radius, 0.05],
      [radius, 0.05],
      [radius * 0.97, -depth],
    ],
    (k) => (k > 4 ? navy : ring),
    { axis: 'z', n },
  );
  spin(
    b,
    [0, 0, -depth],
    [
      [radius * 0.98, 0],
      [0, 0],
    ],
    o.light ?? black,
    { axis: 'z', n, glow: o.glow ?? 0 },
  );
  const blades = o.blades ?? 20;
  for (let i = 0; i < blades; i++) {
    const a = (2 * Math.PI * i) / blades,
      twist = (r: number) => 0.16 * (1.6 - r / radius) + 0.05;
    const point = (r: number, off: number, z: number): Vec3 => [
      r * Math.cos(a + off / Math.max(r, 0.15)),
      r * Math.sin(a + off / Math.max(r, 0.15)),
      z,
    ];
    const r1 = radius * 0.97;
    facet(
      b,
      [
        point(hub, 0, -0.05),
        point(r1, 0, -0.03),
        point(r1, twist(r1) * radius, -depth * 0.75),
        point(hub, twist(hub) * radius * 0.4, -depth * 0.8),
      ],
      [0, 0, 1],
      o.blade ?? 0x39424f,
    );
  }
  spin(
    b,
    [0, 0, 0],
    [
      [hub * 1.1, -depth],
      [hub * 1.1, -0.06],
      [hub * 0.8, 0.01],
      [hub * 0.35, 0.06],
      [0, 0.07],
    ],
    (k) => (k > 2 ? ice : ring),
    { axis: 'z', n: 12, glow: (k) => (k > 2 ? 0.5 : 0) },
  );
}

/** One emitter of the jump field: a clamped housing with a lit slot sunk in it. +X is along it. */
export function emitter(b: HullBuilder, length: number, width: number, tint: number, coat: number, trim: number) {
  const l = length / 2,
    w = width / 2,
    h = 0.13;
  const ring = (gx: number, gy: number, z: number): Vec3[] => {
    const c = Math.min(gx, gy) * 0.45;
    return [
      [-gx + c, -gy, z],
      [gx - c, -gy, z],
      [gx, -gy + c, z],
      [gx, gy - c, z],
      [gx - c, gy, z],
      [-gx + c, gy, z],
      [-gx, gy - c, z],
      [-gx, -gy + c, z],
    ];
  };
  if (level() < 0.6) {
    const [low, high] = [-0.04, h].map((z): Vec3[] => [
      [-l, -w, z],
      [l, -w, z],
      [l, w, z],
      [-l, w, z],
    ]);
    low.forEach((p, i) => b.quad(p, low[(i + 1) % 4], high[(i + 1) % 4], high[i], coat));
    b.quad(high[0], high[1], high[2], high[3], coat);
    const lit = high.map(([x, y]): Vec3 => [x * 0.76, y * 0.44, h + 0.01]);
    b.quad(lit[0], lit[1], lit[2], lit[3], tint, 1.9);
    return;
  }
  const wall = (from: Vec3[], to: Vec3[], paint: number, glow = 0) =>
    from.forEach((p, i) => b.quad(p, from[(i + 1) % 8], to[(i + 1) % 8], to[i], paint, glow));
  const foot = ring(l + 0.06, w + 0.06, -0.06),
    shoulder = ring(l, w, h),
    lip = ring(l * 0.8, w * 0.52, h + 0.02),
    lens = ring(l * 0.76, w * 0.44, h - 0.07);
  wall(foot, shoulder, coat);
  wall(shoulder, lip, coat);
  wall(lip, lens, black);
  for (let i = 1; i < 7; i += 2) b.quad(lens[0], lens[i], lens[i + 1], lens[(i + 2) % 8], tint, 1.9);
  // Two clamps over the lens, and the feed at its after end.
  for (const s of [-1, 1]) b.box(s * l * 0.4, 0, h + 0.03, 0.07, width * 0.92, 0.07, trim);
  b.box(-l - 0.16, 0, 0.03, 0.26, width * 0.42, 0.11, trim);
  for (const s of [-1, 1]) b.box(-l - 0.14, s * width * 0.14, 0.1, 0.2, 0.05, 0.05, black);
}

/** A ring of sections drawn in about a point, for the stern and what is sunk in it. */
export const drawnIn = (ring: Vec3[], x: number, share: number, z0: number, y0 = 0) =>
  ring.map(([, y, z]): Vec3 => [x, y0 + (y - y0) * share, z0 + (z - z0) * share]);

/** A rib of a wing that bends: its two edges, which way its upper face looks, and how thick it stands. */
export type BentRib = { le: Vec3; te: Vec3; up: Vec3; thick: number };
/**
 * A wing that curls over at its tip into a stabilizer, as one skin. The
 * section is given as its height over and under the middle of the chord.
 */
export function bentWing(
  b: HullBuilder,
  ribs: BentRib[],
  section: { over: (c: number) => number; under: (c: number) => number },
  coat: (rib: number, chord: number, zone: Zone) => number,
  o: { chords?: number; nose?: number; starboard?: boolean } = {},
) {
  const m = fine(o.chords ?? 11, 4),
    ne = fine(4, 2),
    nose = o.nose ?? 0.1;
  const chord = Array.from({ length: m + 1 }, (_, i) => (i / m) ** 1.25);
  const rings = ribs.map(({ le, te, up, thick }) => {
    const at = (c: number, z: number): Vec3 => le.map((v, k) => v + (te[k] - v) * c + up[k] * z * thick) as Vec3;
    const length = Math.hypot(te[0] - le[0], te[1] - le[1], te[2] - le[2]) || 1;
    const ring = [
      ...chord.map((c) => at(c, section.over(c))).reverse(),
      ...Array.from({ length: ne - 1 }, (_, i) => {
        const t = (i + 1) / ne;
        return at(
          (-nose * thick * Math.sin(Math.PI * t)) / length,
          mix(section.over(0), -section.under(0), (1 - Math.cos(Math.PI * t)) / 2),
        );
      }),
      ...chord.map((c) => at(c, -section.under(c))),
    ];
    // The starboard side is the port side in a mirror, wound the other way.
    return o.starboard ? ring.map(([x, y, z]): Vec3 => [x, -y, z]).reverse() : ring;
  });
  const n = rings[0].length;
  b.shell(rings, (j, cell) => {
    const i = o.starboard && cell < n - 1 ? n - 2 - cell : cell;
    if (i === n - 1) return coat(j, 1, 'edge');
    if (i < m) return coat(j, (chord[m - i] + chord[m - i - 1]) / 2, 'top');
    if (i < m + ne) return coat(j, 0, 'edge');
    const k = i - m - ne;
    return coat(j, (chord[k] + chord[k + 1]) / 2, 'belly');
  });
  const end = rings.at(-1)!;
  const middle = end.reduce((s, p): Vec3 => [s[0] + p[0] / n, s[1] + p[1] / n, s[2] + p[2] / n], [0, 0, 0] as Vec3);
  b.shell([end, end.map(() => middle)], black);
}
