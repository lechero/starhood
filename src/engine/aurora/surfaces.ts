import type { Vec3 } from '../../lib/astro/kepler';
import { ease, stops } from '../jung/kit';
import type { HullBuilder } from './mesh';

// Smooth surfaces for small craft, in model units: nose towards +X, +Y to
// port, +Z up. Each one is a single shell, so it shades as one curve, and it
// is painted cell by cell, so a livery needs no extra plates.
export type P2 = [y: number, z: number];

// A craft drawn in a parked row or far off is built coarser: the same
// surfaces through fewer points. Every count and step below follows this.
let fineness = 1;
export function coarse<T>(level: number, build: () => T): T {
  const before = fineness;
  fineness = level;
  try {
    return build();
  } finally {
    fineness = before;
  }
}
// Fittings too small to see in a parked row ask before they are drawn.
export const level = () => fineness;
// Every ring keeps a point on the keel, the crown and both sides, so a part
// is as wide and as deep as it is asked to be at any level.
const count = (n: number, least = 8) => Math.max(least, 4 * Math.round((n * fineness) / 4));

// How far round a closed section a cell sits: 0 on the keel, 0.5 at the
// widest point of either side, 1 on the crown. Sections start on the keel
// and run up the port side.
export const rise = (i: number, n: number) => 1 - Math.abs((2 * (i + 0.5)) / n - 1);

export type Form = { n?: number; crown?: number; belly?: number; waist?: number };
const bend = (v: number, power: number) => (Math.abs(v) < 1e-9 ? 0 : Math.sign(v) * Math.abs(v) ** (2 / power));
// A rounded section between a keel and a crown. The powers square off the
// shoulders and the bilges: 2 is an ellipse and 5 is nearly a box. The waist
// is the height of the widest point, as a share of the depth.
export function oval(
  half: number,
  top: number,
  bottom: number,
  { n = 24, crown = 2.4, belly = crown, waist = 0.5 }: Form = {},
): P2[] {
  const mid = bottom + (top - bottom) * waist;
  return Array.from({ length: n }, (_, i): P2 => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / n,
      s = Math.sin(a),
      power = s < 0 ? belly : crown;
    return [half * bend(Math.cos(a), power), mid + (s < 0 ? mid - bottom : top - mid) * bend(s, power)];
  });
}

// The paint or the glow of a cell of a body: where it is along the craft,
// how far up the section, and its place in the ring.
export type Cell = (x: number, rise: number, i: number) => number;
export type Skin = Form & {
  y?: number;
  z?: number;
  step?: number;
  shape?: (k: number[]) => P2[];
  glow?: number | Cell;
  // The length of a rounded end, or the paint of a flat one.
  fore?: number;
  aft?: number;
  capFore?: number;
  capAft?: number;
};
const fan = (b: HullBuilder, ring: Vec3[], paint: number, glow = 0) => {
  for (let i = 1; i < ring.length - 1; i += 2)
    b.quad(ring[0], ring[i], ring[i + 1], ring[(i + 2) % ring.length], paint, glow);
};
// A body swept from tail to nose. Each knot is a station x, then the half
// beam, the top and the bottom, then optionally the crown power, the belly
// power and the waist.
export function body(b: HullBuilder, knots: number[][], paint: number | Cell, o: Skin = {}) {
  const shape =
    o.shape ??
    ((k: number[]) =>
      oval(k[1], k[2], k[3], {
        n: count(o.n ?? 24, 8),
        crown: k[4] ?? o.crown,
        belly: k[5] ?? k[4] ?? o.belly ?? o.crown,
        waist: k[6] ?? o.waist,
      }));
  const frames = stops(knots, (o.step ?? 0.5) / fineness).map((x) => ({ x, outline: shape(ease(knots, x)) }));
  const place = (x: number, outline: P2[], scale = 1): Vec3[] => {
    const heights = outline.map((p) => p[1]),
      centre = (Math.min(...heights) + Math.max(...heights)) / 2;
    return outline.map(([y, z]) => [x, (o.y ?? 0) + y * scale, (o.z ?? 0) + centre + (z - centre) * scale]);
  };
  const xs = frames.map((f) => f.x),
    rings = frames.map((f) => place(f.x, f.outline));
  // A rounded end draws the last section in to a point.
  const dome = (length: number, { x, outline }: (typeof frames)[number], into: 'unshift' | 'push') => {
    for (let k = 1; k <= 5; k++) {
      const a = (k * Math.PI) / 10,
        at = x + length * Math.sin(a) * (into === 'push' ? 1 : -1);
      xs[into](at);
      rings[into](place(at, outline, k === 5 ? 0 : Math.cos(a)));
    }
  };
  if (o.aft) dome(o.aft, frames[0], 'unshift');
  if (o.fore) dome(o.fore, frames.at(-1)!, 'push');
  const n = rings[0].length;
  const tone = (cell: number | Cell | undefined) =>
    typeof cell === 'function' ? (j: number, i: number) => cell((xs[j] + xs[j + 1]) / 2, rise(i, n), i) : cell;
  b.shell(rings, tone(paint)!, { glow: tone(o.glow) });
  if (o.capAft !== undefined) fan(b, rings[0], o.capAft);
  if (o.capFore !== undefined) fan(b, rings.at(-1)!, o.capFore);
  return { xs, rings };
}

// A canopy or a blister standing on a sill, open underneath. Each knot is a
// station x, the half width, the height and the level of the sill. A knot
// with no width closes that end to a point.
export function bubble(
  b: HullBuilder,
  knots: number[][],
  paint: number | Cell,
  o: { n?: number; step?: number; y?: number; power?: number; glow?: number | Cell } = {},
) {
  const n = count(o.n ?? 12),
    xs = stops(knots, (o.step ?? 0.3) / fineness);
  const rings = xs.map((x) => {
    const [, half, height, sill] = ease(knots, x);
    return Array.from({ length: n + 1 }, (_, i): Vec3 => {
      const a = (Math.PI * i) / n;
      return [
        x,
        (o.y ?? 0) + half * bend(Math.cos(a), o.power ?? 2.2),
        sill + height * bend(Math.sin(a), o.power ?? 2.2),
      ];
    });
  });
  const tone = (cell: number | Cell | undefined) =>
    typeof cell === 'function' ? (j: number, i: number) => cell((xs[j] + xs[j + 1]) / 2, rise(i, n), i) : cell;
  b.shell(rings, tone(paint)!, { open: true, glow: tone(o.glow) });
  return { xs, rings };
}

// A wing, a fin or a vane through its ribs, from the root out. Each rib is a
// leading and a trailing point and its greatest thickness.
export type Rib = { le: Vec3; te: Vec3; t: number };
// The paint or the glow of a cell of a wing: how far out along the span, how
// far back along the chord, and whether it is on the upper face. On an
// upright fin the upper face is the outboard one.
export type Foil = (span: number, chord: number, upper: boolean) => number;
export type Plane = {
  // The direction of the thickness. Worked out from the ribs when left out.
  up?: Vec3;
  // Points along each face of the section.
  m?: number;
  // The longest cell along the span.
  cut?: number;
  // How far the rounded tip stands beyond the last rib. 0 leaves it open.
  tip?: number;
  // The paint of a flat cap on the root, and on the last rib when the tip is
  // left square.
  root?: number;
  end?: number;
  glow?: number | Foil;
};
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mix = (a: Vec3, b: Vec3, t: number): Vec3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const unit = (v: Vec3): Vec3 => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
// Half the thickness of a symmetrical aerofoil of unit thickness: a round
// leading edge, fullest at three tenths of the chord, and a fine trailing edge.
// A marking laid on a wing uses it to find the skin.
export const foil = (c: number) =>
  5 * (0.2969 * Math.sqrt(c) - 0.126 * c - 0.3516 * c * c + 0.2843 * c ** 3 - 0.1036 * c ** 4);
export function wing(b: HullBuilder, ribs: Rib[], paint: number | Foil, o: Plane = {}) {
  const m = Math.max(4, Math.round((o.m ?? 8) * fineness)),
    chords = Array.from({ length: m + 1 }, (_, k) => (1 - Math.cos((Math.PI * k) / m)) / 2);
  const centre = (r: Rib) => mix(r.le, r.te, 0.5);
  const root = ribs[0],
    last = ribs.at(-1)!;
  let up = o.up;
  if (!up) {
    const [cx, cy, cz] = sub(root.te, root.le),
      [sx, sy, sz] = sub(centre(last), centre(root));
    const normal = unit([cy * sz - cz * sy, cz * sx - cx * sz, cx * sy - cy * sx]);
    const facing = Math.abs(normal[2]) > 0.3 ? normal[2] : normal[1] * (centre(last)[1] || 1);
    up = facing < 0 ? [-normal[0], -normal[1], -normal[2]] : normal;
  }
  // Cut the span so that no cell is longer than the limit.
  const stations: (Rib & { s: number })[] = [{ ...root, s: 0 }];
  let run = 0;
  for (let i = 1; i < ribs.length; i++) {
    const a = ribs[i - 1],
      c = ribs[i],
      gap = Math.hypot(...sub(centre(c), centre(a))),
      pieces = Math.max(1, Math.ceil((gap * fineness) / (o.cut ?? 0.6)));
    for (let k = 1; k <= pieces; k++) {
      const u = k / pieces;
      stations.push({ le: mix(a.le, c.le, u), te: mix(a.te, c.te, u), t: a.t + (c.t - a.t) * u, s: run + gap * u });
    }
    run += gap;
  }
  const reach = o.tip ?? last.t * 0.6;
  if (reach > 0) {
    // Round the tip off: the section thins to nothing as the chord draws in.
    const out = unit(sub(centre(last), centre(stations.at(-2)!))),
      middle = centre(last);
    for (let k = 1; k <= 3; k++) {
      const a = (k * Math.PI) / 6,
        chord = 0.55 + 0.45 * Math.cos(a),
        shift = reach * Math.sin(a);
      const edge = (p: Vec3): Vec3 => middle.map((v, i) => v + (p[i] - v) * chord + out[i] * shift) as Vec3;
      stations.push({ le: edge(last.le), te: edge(last.te), t: k === 3 ? 0 : last.t * Math.cos(a), s: run + shift });
    }
    run += reach;
  }
  const lift = up;
  const rings = stations.map(({ le, te, t }) => {
    const point = (c: number, side: number): Vec3 =>
      le.map((v, i) => v + (te[i] - v) * c + lift[i] * side * t * foil(c)) as Vec3;
    return [...chords.map((c) => point(c, 1)).reverse(), ...chords.slice(1).map((c) => point(c, -1))];
  });
  const tone = (cell: number | Foil | undefined) =>
    typeof cell === 'function'
      ? (j: number, i: number) => {
          const upper = i < m,
            k = upper ? m - i : Math.min(m, i - m + 1);
          return cell((stations[j].s + stations[j + 1].s) / 2 / run, (chords[k] + chords[k - 1]) / 2, upper);
        }
      : cell;
  b.shell(rings, tone(paint)!, { glow: tone(o.glow) });
  if (o.root !== undefined) fan(b, rings[0], o.root);
  if (o.end !== undefined) fan(b, rings.at(-1)!, o.end);
  return { stations, rings, up };
}

// A turned part: a nozzle, a barrel or a dome. Each profile point is a radius
// and a distance along the axis. Two points at one place leave a crease, and
// a radius of nothing closes the part to a point.
export type Turn = (k: number, i: number) => number;
export function spin(
  b: HullBuilder,
  [x, y, z]: Vec3,
  profile: number[][],
  paint: number | Turn,
  o: { axis?: 'x' | 'y' | 'z'; n?: number; glow?: number | Turn; squash?: number } = {},
) {
  const n = count(o.n ?? 24),
    axis = o.axis ?? 'x';
  const rings = profile.map(([r, d]) =>
    Array.from({ length: n }, (_, i): Vec3 => {
      const a = (2 * Math.PI * i) / n,
        u = r * Math.cos(a),
        v = r * Math.sin(a) * (o.squash ?? 1);
      return axis === 'x' ? [x + d, y + u, z + v] : axis === 'y' ? [x + u, y + d, z + v] : [x + u, y + v, z + d];
    }),
  );
  b.shell(rings, paint, { glow: o.glow });
}

// A fitting or a fairing: a block with every edge and both ends rounded off.
export function block(
  b: HullBuilder,
  x: number,
  y: number,
  z: number,
  l: number,
  w: number,
  h: number,
  paint: number,
  o: { glow?: number; round?: number; n?: number; bevel?: number } = {},
) {
  const e = Math.min(o.bevel ?? Math.min(w, h) * 0.3, l * 0.4),
    x0 = x - l / 2,
    x1 = x + l / 2;
  const ring = (at: number, inset: number): Vec3[] =>
    oval(Math.max(0.001, w / 2 - inset), z + Math.max(0.001, h / 2 - inset), z - Math.max(0.001, h / 2 - inset), {
      n: count(o.n ?? 12),
      crown: o.round ?? 4.5,
    }).map(([v, u]) => [at, y + v, u]);
  const rings = [
    ring(x0, e),
    ring(x0 + 0.3 * e, 0.29 * e),
    ring(x0 + e, 0),
    ring(x1 - e, 0),
    ring(x1 - 0.3 * e, 0.29 * e),
    ring(x1, e),
  ];
  b.shell(rings, paint, { glow: o.glow });
  fan(b, rings[0], paint, o.glow);
  fan(b, rings.at(-1)!, paint, o.glow);
}
