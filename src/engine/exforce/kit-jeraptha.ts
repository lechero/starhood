import type { Vec3 } from '../../lib/astro/kepler';
import type { Halo } from './model';
import {
  at,
  ball,
  barrel,
  bell,
  both,
  collar,
  curve,
  ease,
  hoop,
  oval,
  ring,
  spot,
  sweep,
  tube,
  turned,
  U,
  type HullBuilder,
  type P2,
  type P3,
  type Tube,
} from './parts';

// Parts for the ships of the Jeraptha, who are beetles and build beetles: a
// low dark body, a shield over the shoulders and two domed wing cases that
// swing open at the stern. Positions are thousandths of the length, as in
// ./parts: s runs aft from the bow, y to port and z up. Angles are radians.

// ---- Paint. Shells are polished black or deep blue. The body below is paler,
// so the edge of a shell reads against it in the dark.
export const onyx = 0x2b2f3a,
  ink = 0x27324c,
  cobalt = 0x1f3f8f,
  petrol = 0x1b4a63,
  husk = 0x59616f,
  hide = 0x3f4653,
  joint = 0x7d8794,
  cavity = 0x14171d,
  bore = 0x07080c,
  // The drives, and lamps in the same light.
  jade = 0x24d873,
  mint = 0xd9ffe6,
  spark = 0x7dffb0,
  amber = 0xffc46a;

// One of these is the trim of a ship. No two crews pick the same.
export const trims = {
  tangerine: 0xff8a1e,
  lemon: 0xffd92e,
  lime: 0x7bf03a,
  rose: 0xff2f72,
  aqua: 0x1fd8e6,
  gold: 0xf0b23c,
  scarlet: 0xf0301e,
  violet: 0xa75cff,
  pearl: 0xe9eef5,
  copper: 0xd9703a,
} as const;
// Trim is lit a little, so that a line of it still shows on the night side.
const lit = 0.22;

// ---- Shells: a curved cover with a thickness, a painted margin and an inside.

type Point = (t: number, u: number, inset: number) => P3;
// Rows of [t, width, height, margin], t from the front edge (0) to the tip (1).
// Width and height are shares of the largest. Margin lifts the lower edge, in
// shares of the height, and may be left out.
export type Outline = number[][];
export const outlines = {
  // Round and full: a scarab or a ladybird.
  scarab: [[0, 0.8, 0.72], [0.1, 0.92, 0.9], [0.32, 1, 1], [0.6, 0.97, 0.94], [0.8, 0.78, 0.7], [0.92, 0.5, 0.42], [0.98, 0.24, 0.2], [1, 0.08, 0.08]],
  // Long, with parallel sides: a ground beetle.
  ground: [[0, 0.74, 0.7], [0.07, 0.9, 0.9], [0.25, 1, 1], [0.62, 0.99, 0.96], [0.82, 0.84, 0.78], [0.93, 0.56, 0.5], [0.985, 0.26, 0.24], [1, 0.08, 0.1]],
  // Drawn out to a point: a diving beetle.
  diver: [[0, 0.86, 0.8], [0.12, 0.97, 0.95], [0.3, 1, 1], [0.5, 0.94, 0.94], [0.7, 0.75, 0.76], [0.86, 0.46, 0.5], [0.96, 0.18, 0.24], [1, 0.03, 0.1]],
  // Short and square across the end, so the body shows behind: a rove beetle.
  square: [[0, 0.84, 0.78], [0.1, 0.95, 0.94], [0.4, 1, 1], [0.8, 0.99, 0.95], [0.94, 0.93, 0.86], [1, 0.84, 0.74]],
} satisfies Record<string, Outline>;

const padded = (outline: Outline) => outline.map(([t, w, h, m = 0]) => [t, w, h, m]);
// Stations along a shell, closer together at both ends where it curves most.
const run = (n: number, from = 0, to = 1) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return from + (to - from) * (0.45 * t + 0.55 * (0.5 - 0.5 * Math.cos(Math.PI * t)));
  });

type Cover = { paint: number; trim: number; under: number; front?: number; stations: number };
// A closed shell between two edges. `across` lists the shares of the way from
// the first edge to the second, and `band` says which cells take the trim.
function cover(b: HullBuilder, point: Point, across: number[], band: (cell: number) => boolean, o: Cover) {
  const rows = run(o.stations),
    m = across.length;
  // Out along the top and back along the inside. The points at each edge are
  // doubled, which leaves a crisp rim.
  const rings = rows.map((t) => [
    ...across.map((u) => spot(point(t, u, 0))),
    ...[...across].reverse().map((u) => spot(point(t, u, 1))),
  ]);
  const outer = rings.map((r) => r.slice(0, m)),
    inner = rings.map((r) => r.slice(m));
  b.shell(outer, (_, i) => (band(i) ? o.trim : o.paint), { open: true, glow: (_, i) => (band(i) ? lit : 0) });
  b.patch(inner, o.under);
  for (const [i, k] of [
    [0, m - 1],
    [m - 1, 0],
  ])
    b.patch([outer.map((r) => r[i]), inner.map((r) => r[k])], o.trim, lit);
  for (const j of [0, rows.length - 1]) b.patch([outer[j], [...inner[j]].reverse()], o.front ?? o.trim, lit);
}

// A surface that details can be set on: the point at a share of the length and
// of the width, a distance out from it. On a wing case u runs from the seam in
// the middle of the back (0) to the outer edge (1). On a shield it runs from
// the starboard edge (-1) over the crest (0) to the port edge (1).
export type Surface = {
  point: (side: number, t: number, u: number, out?: number) => P3;
  normal: (side: number, t: number, u: number) => P3;
  // The share of the length at a station, for a case that is not swung open.
  t: (s: number) => number;
};
const surface = (points: (side: number) => Point, from: number, to: number): Surface => {
  const normal = (side: number, t: number, u: number): P3 => {
    const p = points(side),
      e = 0.004,
      u0 = Math.max(-1, u - e),
      u1 = Math.min(1, u + e),
      t0 = Math.max(0, t - e),
      t1 = Math.min(1, t + e);
    const a = p(t0, u, 0),
      c = p(t1, u, 0),
      d = p(t, u0, 0),
      f = p(t, u1, 0);
    const v = a.map((x, i) => c[i] - x),
      w = d.map((x, i) => f[i] - x);
    const n = [v[1] * w[2] - v[2] * w[1], v[2] * w[0] - v[0] * w[2], v[0] * w[1] - v[1] * w[0]];
    const sign = p(t, u, 0).reduce((sum, x, i) => sum + (x - p(t, u, 1)[i]) * n[i], 0) < 0 ? -1 : 1,
      length = (Math.hypot(...n) || 1) * sign;
    return n.map((x) => x / length) as P3;
  };
  return {
    point: (side, t, u, out = 0) => {
      const p = points(side)(t, u, 0);
      if (!out) return p;
      const n = normal(side, t, u);
      return p.map((x, i) => x + n[i] * out) as P3;
    },
    normal,
    t: (s) => (s - from) / (to - from),
  };
};

const sin = (a: number, p: number) => Math.abs(Math.sin(a)) ** (2 / p),
  cos = (a: number, p: number) => Math.abs(Math.cos(a)) ** (2 / p);

export type WingCases = {
  // Front edge and tip, closed.
  from: number;
  to: number;
  // Widest half beam, and the height of the crest above the outer edge.
  half: number;
  height: number;
  // Height of the outer edge.
  z: number;
  // How far each case is swung out at the stern, raised at the tip, and rolled
  // so that its outer edge comes up.
  open?: number;
  lift?: number;
  roll?: number;
  // Half the gap down the middle when closed.
  gap?: number;
  outline?: Outline;
  // Shape across the ship: 2 is round, 3 has square shoulders, 1.6 is a roof.
  power?: number;
  thick?: number;
  paint: number;
  trim: number;
  under?: number;
  // Paint of the front edge, if not the trim.
  front?: number;
  // Widths of the painted lines along the outer edge and along the middle seam,
  // as shares of the width. 0 leaves the line out.
  margin?: number;
  seam?: number;
  // Raised ridges along the case, each at a share of its width.
  ridges?: number[];
  ridge?: number;
  stations?: number;
  // Only one side, for a case drawn as a moving part.
  side?: number;
};

// Two domed wing cases, hinged at the front. It returns their surface, to set
// plates, lamps and guns on.
export function wingCases(b: HullBuilder, o: WingCases): Surface {
  const { from, to, half, height, z, open = 0, lift = 0, roll = 0, gap = 0.6, power = 2.2, thick = 2.4 } = o;
  const knots = padded(o.outline ?? outlines.ground);
  const hinge: P3 = [from, half * 0.3, z + height * 0.45];
  const points =
    (side: number): Point =>
    (t, u, inset) => {
      const [, w, h, m] = ease(knots, t);
      const wall = inset * Math.min(thick, 0.4 * w * half, 0.4 * h * height),
        a = (Math.max(0, u) * Math.PI) / 2;
      const y = gap + Math.max(0.2, w * half - gap - wall) * sin(a, power),
        v = z + m * height + Math.max(0.2, (h - m) * height - wall) * cos(a, power);
      // Roll, then swing out, then raise, all about the hinge.
      const ds = (to - from) * t,
        dy = y - hinge[1],
        dz = v - hinge[2];
      const y1 = dy * Math.cos(roll) - dz * Math.sin(roll),
        z1 = dy * Math.sin(roll) + dz * Math.cos(roll);
      const s2 = ds * Math.cos(open) - y1 * Math.sin(open),
        y2 = ds * Math.sin(open) + y1 * Math.cos(open);
      return [
        hinge[0] + s2 * Math.cos(lift) - z1 * Math.sin(lift),
        side * (hinge[1] + y2),
        hinge[2] + s2 * Math.sin(lift) + z1 * Math.cos(lift),
      ];
    };
  const margin = o.margin ?? 0.07,
    seam = o.seam ?? 0.05,
    inner = Array.from({ length: 13 }, (_, i) => seam + ((1 - margin - seam) * i) / 12);
  const across = [...(seam ? [0] : []), ...inner, ...(margin ? [1] : [])];
  const on = surface(points, from, to);
  for (const side of o.side ? [o.side] : [-1, 1]) {
    cover(b, points(side), across, (i) => (!!seam && i === 0) || (!!margin && i === across.length - 2), {
      paint: o.paint,
      trim: o.trim,
      under: o.under ?? hide,
      front: o.front,
      stations: o.stations ?? 26,
    });
    for (const u of o.ridges ?? [])
      tube(
        b,
        run(22, 0.03, 0.93).map((t) => on.point(side, t, u, (o.ridge ?? 1.5) * 0.25)),
        [0.3, 1, 1, 0.9, 0.3].map((r) => r * (o.ridge ?? 1.5)),
        o.paint,
        { n: 5 },
      );
  }
  return on;
}

export type Shield = Omit<WingCases, 'open' | 'lift' | 'roll' | 'gap' | 'seam' | 'ridges' | 'ridge' | 'side'> & { tilt?: number };
// One dome across the whole back: the shield over the shoulders, a helmet, or
// one plate of a millipede. Tilt raises its rear edge.
export function shield(b: HullBuilder, o: Shield): Surface {
  const { from, to, half, height, z, power = 2.2, thick = 2.4, tilt = 0 } = o;
  const knots = padded(o.outline ?? outlines.square);
  const point: Point = (t, u, inset) => {
    const [, w, h, m] = ease(knots, t);
    const wall = inset * Math.min(thick, 0.4 * w * half, 0.4 * h * height),
      a = (u * Math.PI) / 2;
    const v = z + m * height + ((h - m) * height - wall) * cos(a, power),
      ds = (to - from) * t;
    return [
      from + ds * Math.cos(tilt) - (v - z) * Math.sin(tilt),
      Math.sign(u) * (w * half - wall) * sin(a, power),
      z + ds * Math.sin(tilt) + (v - z) * Math.cos(tilt),
    ];
  };
  const margin = o.margin ?? 0.05,
    n = 22,
    inner = Array.from({ length: n + 1 }, (_, i) => (1 - margin) * ((2 * i) / n - 1));
  const across = margin ? [-1, ...inner, 1] : inner;
  cover(b, point, across, (i) => !!margin && (i === 0 || i === across.length - 2), {
    paint: o.paint,
    trim: o.trim,
    under: o.under ?? hide,
    front: o.front,
    stations: o.stations ?? 14,
  });
  // On a shield, side -1 mirrors the port half: pass 1 and a u of either sign, or
  // both sides and a u above 0.
  return surface((side) => (t, u, inset) => point(t, side * u, inset), from, to);
}

// A raised plate laid on a wing case or a shield, between two shares of its
// length and two of its width. It follows the curve below it.
export function shellPlate(
  b: HullBuilder,
  on: Surface,
  side: number,
  [t0, t1]: P2,
  [u0, u1]: P2,
  paint: number,
  o: { lift?: number; rim?: number; glow?: number; steps?: P2; skew?: number } = {},
) {
  const [n, m] = o.steps ?? [10, 6],
    skew = o.skew ?? 0;
  const grid = (out: number) =>
    Array.from({ length: n + 1 }, (_, j) =>
      Array.from({ length: m + 1 }, (_, i) => {
        const u = u0 + ((u1 - u0) * i) / m;
        return spot(on.point(side, t0 + ((t1 - t0) * j) / n + (skew * i) / m, u, out));
      }),
    );
  const top = grid(o.lift ?? 0.9),
    foot = grid(-0.4),
    rim = o.rim ?? paint;
  b.patch(top, paint, o.glow);
  for (const j of [0, n]) b.patch([top[j], foot[j]], rim, o.glow);
  for (const i of [0, m]) b.patch([top.map((r) => r[i]), foot.map((r) => r[i])], rim, o.glow);
}

// Round lamps or windows set on a shell, each at [t, u], on both sides.
export function shellLamps(b: HullBuilder, on: Surface, spots: P2[], r: number, tint: number, frame?: number) {
  const disc = (side: number, t: number, u: number, radius: number, out: number): Vec3[] => {
    const c = on.point(side, t, u, out),
      n = on.normal(side, t, u);
    // Two directions along the surface at the lamp.
    const f = [n[1], -n[0], 0],
      d = Math.hypot(...f) || 1,
      a = f.map((x) => x / d),
      e = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]];
    return Array.from({ length: 8 }, (_, i) => {
      const w = (i * Math.PI * 2) / 8;
      return spot(c.map((x, k) => x + radius * (a[k] * Math.cos(w) + e[k] * Math.sin(w))) as P3);
    });
  };
  both((side) => {
    for (const [t, u] of spots) {
      if (frame !== undefined) b.skin([disc(side, t, u, r * 1.5, -0.4), disc(side, t, u, r * 1.4, r * 0.35)], frame);
      b.skin([disc(side, t, u, r, 0), disc(side, t, u, r * 0.8, r * 0.5)], tint, tint, 1.6);
    }
  });
}

// Pips, as on a die: raised spots of trim at [t, u] on a shield. Every crew has
// a lucky number and paints it over the bow.
export function pips(b: HullBuilder, on: Surface, spots: P2[], r: number, paint: number) {
  for (const [t, u] of spots) {
    const c = on.point(1, t, u),
      n = on.normal(1, t, u);
    const d = Math.hypot(n[0], n[1]) || 1,
      f = d < 1e-6 ? [1, 0, 0] : [n[1] / d, -n[0] / d, 0],
      e = [n[1] * f[2] - n[2] * f[1], n[2] * f[0] - n[0] * f[2], n[0] * f[1] - n[1] * f[0]];
    const disc = (radius: number, out: number) =>
      Array.from({ length: 14 }, (_, i) => {
        const a = (i * Math.PI * 2) / 14;
        return spot(c.map((x, k) => x + n[k] * out + radius * (f[k] * Math.cos(a) + e[k] * Math.sin(a))) as P3);
      });
    b.skin([disc(r, -r * 0.3), disc(r, r * 0.12), disc(r * 0.8, r * 0.22)], paint, paint, lit);
  }
}

// ---- The body: overlapping rings, a smooth trunk, ports along the flank.

// A smooth body through knots of [station, half beam, top, bottom].
export type Trunk = { paint?: number; power?: number; n?: number; step?: number; cap?: number; waist?: number; y?: number; z?: number };
export const trunkShape =
  (o: Trunk = {}) =>
  ([, half, top, bottom]: number[]) =>
    oval(half, top, bottom, o.n ?? 28, o.power ?? 2.3, bottom + (top - bottom) * (o.waist ?? 0.5));
export function trunk(b: HullBuilder, knots: number[][], o: Trunk = {}) {
  sweep(b, knots, trunkShape(o), o.paint ?? husk, { step: o.step ?? 9, cap: o.cap ?? hide, y: o.y, z: o.z });
}

// A raised ring of paint round a trunk between two stations. Grow is its height.
export function stripe(b: HullBuilder, knots: number[][], shape: Trunk, s0: number, s1: number, paint: number, grow = 1, glow = lit) {
  const draw = trunkShape(shape);
  const loop = (s: number, d: number) => {
    const [, half, top, bottom] = ease(knots, s),
      r = ring(s, draw([s, half + d, top + d, bottom - d]), shape.y, shape.z);
    return [...r, r[0]];
  };
  b.patch([loop(s0, -grow), loop(s0, grow), loop((s0 + s1) / 2, grow), loop(s1, grow), loop(s1, -grow)], paint, glow);
}

export type Segments = Trunk & {
  from?: number;
  to?: number;
  count: number;
  trim?: number;
  // Paint of the groove between two rings.
  groove?: number;
  // How far a ring stands out over the next, as a share of its size.
  lap?: number;
  // Which edge stands out: aft on a tail, fore on a nose that telescopes.
  edge?: 'aft' | 'fore';
  // Taper the lengths: each ring is this many times as long as the one before.
  growth?: number;
};
// A body of overlapping rings, as on the belly of a beetle, a segmented nose or
// a millipede. The knots are [station, half beam, top, bottom]. Each ring ends
// in a raised lip, painted in the trim if one is given. It returns the stations
// where the rings meet.
export function segments(b: HullBuilder, knots: number[][], o: Segments): number[] {
  const { count, growth = 1, lap = 0.05, edge = 'aft' } = o,
    from = o.from ?? knots[0][0],
    to = o.to ?? knots.at(-1)![0],
    paint = o.paint ?? husk,
    shape = trunkShape(o);
  const weights = Array.from({ length: count }, (_, i) => growth ** i),
    total = weights.reduce((a, c) => a + c, 0);
  const marks = [from];
  for (const w of weights) marks.push(marks.at(-1)! + ((to - from) * w) / total);
  // The outline at a station, grown by a share of its size about its middle.
  const grown = (s: number, grow: number) => {
    const [, half, top, bottom] = ease(knots, s),
      add = grow * Math.min(half, (top - bottom) / 2);
    return ring(s, shape([s, half + add, top + add, bottom - add]), o.y, o.z);
  };
  for (let i = 0; i < count; i++) {
    const [a, c] = [marks[i], marks[i + 1]],
      d = c - a;
    // Measured from the tucked end of the ring to its lip.
    const s = (t: number) => (edge === 'aft' ? a + d * t : c - d * t);
    b.skin([grown(s(-0.04), -lap), grown(s(0.06), -lap * 0.2), grown(s(0.4), lap * 0.45), grown(s(0.78), lap * 0.85)], paint, o.groove ?? cavity);
    b.skin([grown(s(0.78), lap * 0.85), grown(s(0.8), lap * 1.15), grown(s(0.97), lap * 1.2), grown(s(1), lap)], o.trim ?? paint, o.groove ?? cavity, o.trim ? lit : 0);
  }
  return marks;
}

// Breathing holes: a row of round lit ports along each flank, set in rims.
// The points run from first to last on the port side.
export function spiracles(b: HullBuilder, first: P3, last: P3, n: number, r: number, tint = jade, frame = joint) {
  both((side) => {
    for (let i = 0; i < n; i++) {
      const t = n > 1 ? i / (n - 1) : 0,
        [s, y, z] = first.map((v, k) => v + (last[k] - v) * t);
      const disc = (radius: number, out: number) =>
        Array.from({ length: 8 }, (_, j) => {
          const a = ((j + 0.5) * Math.PI * 2) / 8;
          return spot([s + radius * 1.35 * Math.cos(a), side * (y + out), z + radius * Math.sin(a)]);
        });
      b.skin([disc(r * 1.35, -r * 0.8), disc(r * 1.3, r * 0.4), disc(r, r * 0.45), disc(r * 0.9, 0)], frame, cavity);
      b.skin([disc(r * 0.85, r * 0.05), disc(r * 0.45, r * 0.2)], tint, tint, 1.5);
    }
  });
}

// Where the skin of a trunk or of a ring body is: its height over a point of the
// deck, or its half beam at a height. Belly gives the lower side.
export function trunkTop(knots: number[][], o: Trunk, s: number, y: number, belly = false) {
  const [, half, top, bottom] = ease(knots, s),
    p = o.power ?? 2.3,
    waist = bottom + (top - bottom) * (o.waist ?? 0.5);
  const d = Math.sqrt(1 - Math.min(1, Math.abs(y) / half) ** p) ** (2 / p);
  return belly ? waist - d * (waist - bottom) : waist + d * (top - waist);
}
export function trunkSide(knots: number[][], o: Trunk, s: number, z: number) {
  const [, half, top, bottom] = ease(knots, s),
    p = o.power ?? 2.3,
    waist = bottom + (top - bottom) * (o.waist ?? 0.5);
  const v = Math.min(1, (z - waist) / (z > waist ? top - waist : bottom - waist));
  return half * Math.sqrt(1 - v ** p) ** (2 / p);
}

// Lit ports along both flanks of a trunk, set on its skin at a height.
export function ports(
  b: HullBuilder,
  knots: number[][],
  shape: Trunk,
  s0: number,
  s1: number,
  z: number,
  n: number,
  r: number,
  tint = jade,
  frame = joint,
) {
  for (let i = 0; i < n; i++) {
    const s = s0 + ((i + 0.5) * (s1 - s0)) / n,
      p: P3 = [s, trunkSide(knots, shape, s, z) + r * 0.25, z];
    spiracles(b, p, p, 1, r, tint, frame);
  }
}

// The folded hind wings between the cases are radiators: lit veins that fan out
// over the back from the hinge. `reach` is how far out they stand at the stern.
export function veins(
  b: HullBuilder,
  knots: number[][],
  shape: Trunk,
  o: { from: number; to: number; root?: number; reach: number; n?: number; r?: number; lift?: number; tint?: number; paint?: number },
) {
  const n = o.n ?? 4,
    r = o.r ?? 1.1,
    root = o.root ?? 3;
  both((side) => {
    for (let i = 0; i < n; i++) {
      const out = (o.reach * (i + 0.6)) / n;
      const line = Array.from({ length: 11 }, (_, j): P3 => {
        const t = j / 10,
          s = o.from + (o.to - o.from) * t,
          y = root + (out - root) * t ** 1.2;
        return [s, side * y, trunkTop(knots, shape, s, y) + (o.lift ?? 2)];
      });
      // Every other vein is a dark rib between two lit ones.
      if (i % 2) tube(b, line, r * 1.5, o.paint ?? hide, { n: 5 });
      else tube(b, line, [r * 0.6, r, r], o.tint ?? jade, { n: 5, glow: 1.1 });
    }
  });
}

// ---- Head: eyes, whips, jaws and horns.

// A pair of compound eyes: dark domes on the sides of the head, dotted with lit
// windows. This is where a Jeraptha crew has its bridge.
export function eyes(
  b: HullBuilder,
  [s, y, z]: P3,
  r: number,
  o: { paint?: number; tint?: number; frame?: number; rows?: number; squash?: number } = {},
) {
  const squash = o.squash ?? 0.8,
    rows = o.rows ?? 3;
  ball(b, s, y, z, r, o.paint ?? cavity, { squash });
  ball(b, s, -y, z, r, o.paint ?? cavity, { squash });
  if (o.frame !== undefined) both((side) => hoop(b, s, side * (y + r * 0.05), z, r * 1.0, r * 0.12, o.frame!, { axis: 'y', steps: 18, n: 6 }));
  both((side) => {
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < 5; i++) {
        if ((i + 2 * j) % 5 === 4) continue;
        const a = -0.95 + i * 0.42 + (j % 2) * 0.2,
          e = (j - (rows - 1) / 2) * 0.5;
        const p: P3 = [s + r * Math.sin(a) * Math.cos(e), side * (y + r * Math.cos(a) * Math.cos(e)), z + r * squash * Math.sin(e)];
        turned(b, p[1], p[2], [[p[0] - r * 0.1, r * 0.05], [p[0], r * 0.1], [p[0] + r * 0.1, r * 0.05]], o.tint ?? amber, { n: 6, glow: 1.7 });
      }
  });
}

export type Antennas = {
  r: number;
  paint?: number;
  // Paint of the tip and of the joints.
  trim?: number;
  // Rings along the whip, and the lamellae of a scarab's club at its end.
  joints?: number;
  club?: number;
  steps?: number;
};
// Two whip antennas through the points of the port one. They thin out to the
// tip, and stand on a ball at the root.
export function antennas(b: HullBuilder, path: P3[], o: Antennas) {
  const { r, paint = hide, joints = 5, club = 0 } = o,
    trim = o.trim ?? paint;
  both((side) => {
    const line = curve(path.map(([s, y, z]): P3 => [s, y * side, z]), o.steps ?? 7),
      last = line.length - 1;
    tube(b, line, [r, r * 0.85, r * 0.65, r * 0.5, r * 0.3], paint, { n: 6 });
    ball(b, ...line[0], r * 1.9, trim, { n: 10 });
    for (let i = 1; i <= joints; i++) {
      const k = Math.round((last * i) / (joints + 1)),
        size = r * (1.5 - (0.8 * i) / (joints + 1));
      tube(b, [line[k], line[Math.min(last, k + 1)].map((v, j) => line[k][j] + (v - line[k][j]) * 0.35) as P3], size, trim, { n: 6, glow: lit });
    }
    if (club)
      for (let i = 0; i < 3; i++) {
        const p = line[last - i];
        tube(b, [p, [p[0] - club * 0.5, p[1] + side * club * (0.35 + 0.25 * i), p[2] + club * 0.3]], [r * 0.5, r, r * 0.3], trim, { n: 6, flat: 0.5, glow: lit });
      }
    else ball(b, ...line[last], r * 0.55, trim, { n: 6, glow: 1.2 });
  });
}

export type Jaw = {
  // Radius from the root to the point.
  r: number[];
  paint: number;
  trim?: number;
  // Below 1 makes it a blade that is higher than wide, above 1 the reverse.
  flat?: number;
  // Teeth on the inner edge: [share of the length, reach].
  teeth?: P2[];
  steps?: number;
  n?: number;
};
// Two curved jaws through the points of the port one. Use a path on the keel
// line with `horn` for a single one.
export function jaws(b: HullBuilder, path: P3[], o: Jaw) {
  both((side) => limb(b, path.map(([s, y, z]): P3 => [s, y * side, z]), -side, o));
}
// One horn. Teeth point up, or down with a negative reach.
export function horn(b: HullBuilder, path: P3[], o: Jaw) {
  limb(b, path, 0, o);
}
function limb(b: HullBuilder, path: P3[], inward: number, o: Jaw) {
  const line = curve(path, o.steps ?? 7),
    last = line.length - 1,
    trim = o.trim ?? o.paint;
  // The last sixth is a tip in the trim.
  const cut = Math.round(last * 0.84),
    size = (k: number) => {
      const u = (k / last) * (o.r.length - 1),
        i = Math.min(o.r.length - 2, Math.floor(u));
      return o.r[i] + (o.r[i + 1] - o.r[i]) * (u - i);
    };
  const body: Tube = { n: o.n ?? 12, flat: o.flat };
  tube(b, line.slice(0, cut + 1), line.slice(0, cut + 1).map((_, k) => size(k)), o.paint, body);
  tube(b, line.slice(cut), line.slice(cut).map((_, k) => size(cut + k) * 1.02), trim, { ...body, glow: lit });
  for (const [t, reach] of o.teeth ?? []) {
    const k = Math.round(last * t),
      p = line[k],
      r = size(k);
    const tip: P3 = inward ? [p[0] - Math.abs(reach) * 0.35, p[1] + inward * (r + reach), p[2]] : [p[0] - Math.abs(reach) * 0.4, p[1], p[2] + Math.sign(reach) * (r + Math.abs(reach))];
    tube(b, [p, tip], [r * 0.75, r * 0.5, 0.1], o.paint, { n: 8 });
  }
}

// Two masers slung under the head like jaws: a curved housing at each side and
// a lens barrel that looks forward out of it. The point is the root of the port
// one, and the reach runs from there to the muzzle. It returns both bores.
export function jawMasers(
  b: HullBuilder,
  [s, y, z]: P3,
  size: number,
  reach: number,
  o: { paint: number; metal?: number; trim?: number; lens?: number; splay?: number },
): Vec3[] {
  const out = o.splay ?? size * 0.9;
  return [-1, 1].map((side) => {
    const line = curve([[s + size * 1.6, side * y * 0.55, z + size * 1.1], [s, side * y, z], [s - reach * 0.34, side * (y + out), z], [s - reach * 0.66, side * (y + out * 0.7), z]], 5);
    tube(b, line, [size * 0.9, size * 1.15, size * 1.1, size * 0.85, size * 0.5], o.paint, { n: 10, flat: 0.85 });
    if (o.trim !== undefined) hoop(b, s - reach * 0.3, side * (y + out * 0.97), z, size * 1.02, size * 0.13, o.trim, { steps: 16, n: 5, glow: lit });
    // The barrel leaves the housing on its inner face, dead ahead.
    return barrel(b, s - reach * 0.4, side * (y + out * 0.72), z - size * 0.1, size * 0.44, reach * 0.6, o.metal ?? joint, { lit: o.lens ?? spark });
  });
}

// ---- Limbs, guns and drives.

// A ball with fewer faces than `ball`, for joints and beads.
function knob(b: HullBuilder, [s, y, z]: P3, r: number, paint: number, n = 9, glow = 0) {
  const m = 6;
  turned(b, y, z, Array.from({ length: m + 1 }, (_, i) => [s - r * Math.cos((Math.PI * i) / m), r * Math.sin((Math.PI * i) / m)]), paint, { n, glow });
}

// A pair of folded legs or struts through the points of the port one, with a
// ball at every bend.
export function legs(
  b: HullBuilder,
  path: P3[],
  r: number[],
  o: { paint: number; joint?: number; flat?: number; up?: Vec3 },
) {
  both((side) => {
    const line = path.map(([s, y, z]): P3 => [s, y * side, z]);
    for (let i = 0; i + 1 < line.length; i++) {
      const [p, q] = [line[i], line[i + 1]],
        mid = p.map((v, k) => v + (q[k] - v) * 0.35) as P3;
      const [a, c] = [r[Math.min(i, r.length - 1)], r[Math.min(i + 1, r.length - 1)]];
      tube(b, [p, mid, q], [a * 0.8, a * 1.05, c * 0.75], o.paint, { n: 8, flat: o.flat, up: o.up });
      if (i) knob(b, p, a * 1.05, o.joint ?? joint, 10);
    }
  });
}

// A domed gun mount: a low beetle back on a ring, with barrels out of the front
// under its lip. The normal points out of the hull across the keel, as for a
// turret. It returns the bores.
export function domeTurret(
  b: HullBuilder,
  [s, y, z]: P3,
  size: number,
  o: { normal?: P2; aim?: number; paint: number; trim: number; metal?: number; reach?: number; barrels?: number; lens?: number },
): Vec3[] {
  const [ny, nz] = o.normal ?? [0, 1],
    aim = o.aim ?? 1,
    metal = o.metal ?? joint,
    reach = o.reach ?? 1.8,
    count = o.barrels ?? 2;
  const local = (f: number, l: number, u: number): P3 => [s - aim * f * size, y + (l * nz + u * ny) * size, z + (u * nz - l * ny) * size];
  const plan = (r: number, u: number, long = 1, back = 0) =>
    Array.from({ length: 16 }, (_, i) => {
      const a = (i * Math.PI * 2) / 16;
      return spot(local(r * long * Math.cos(a) - back, r * Math.sin(a), u));
    });
  b.skin([plan(1, -0.35), plan(1, 0.14), plan(0.9, 0.2)], metal);
  b.skin([plan(0.96, 0.14, 1.04), plan(1.02, 0.2, 1.06), plan(0.99, 0.3, 1.06)], o.trim, o.trim, lit);
  b.skin([plan(0.98, 0.3, 1.06), plan(0.9, 0.52, 1.05, 0.03), plan(0.68, 0.72, 1.05, 0.08), plan(0.34, 0.83, 1.05, 0.12), plan(0.02, 0.86, 1, 0.14)], o.paint);
  return Array.from({ length: count }, (_, i) => {
    const l = count > 1 ? (i / (count - 1) - 0.5) * 0.84 : 0,
      line = [0.5, 1 + reach * 0.34, 1 + reach * 0.36, 1 + reach * 0.86, 1 + reach * 0.88, 1 + reach].map((f) => local(f, l, 0.42));
    const thick = [0.19, 0.19, 0.12, 0.12, 0.16, 0.16].map((r) => (r * size * 1.3) / Math.sqrt(count));
    b.skin(
      line.map((p, k) =>
        Array.from({ length: 8 }, (_, j) => {
          const a = (j * Math.PI * 2) / 8;
          return spot([p[0], p[1] + thick[k] * Math.cos(a), p[2] + thick[k] * Math.sin(a)]);
        }),
      ),
      metal,
      o.lens ?? bore,
      0,
    );
    const m = local(1 + reach, l, 0.42);
    if (o.lens) ball(b, m[0] + aim * size * 0.02, m[1], m[2], thick[5] * 0.7, o.lens, { n: 6, glow: 1.5 });
    return [at(m[0]) + aim * (o.lens ? thick[5] * 0.7 * U + 0.05 : 0.1), m[1] * U, m[2] * U] as Vec3;
  });
}

// Launch tubes with dark mouths that look forward, each at [s, y, z] on the port
// side and drawn on both. The station is the mouth.
export function launchers(b: HullBuilder, mouths: P3[], r: number, length: number, o: { paint?: number; trim?: number } = {}) {
  both((side) => {
    for (const [s, y, z] of mouths) {
      band(b, side * y, z, [[s + length, r * 0.7], [s + length * 0.8, r], [s, r], [s, r * 0.76]], o.paint ?? joint, { n: 12 });
      band(b, side * y, z, [[s, r * 0.76], [s + r * 1.4, r * 0.7]], cavity, { n: 12 });
      turned(b, side * y, z, [[s + r * 1.4, r * 0.72], [s + r * 1.5, r * 0.7]], cavity, { n: 12 });
      if (o.trim !== undefined) band(b, side * y, z, [[s + r * 1.1, r * 0.98], [s + r * 1.05, r * 1.12], [s + r * 0.5, r * 1.12], [s + r * 0.45, r * 0.98]], o.trim, { n: 12, glow: lit });
    }
  });
}

// A missile lying in its rack, nose to the bow, with a painted collar. The
// point is its middle.
export function missile(b: HullBuilder, [s, y, z]: P3, length: number, r: number, o: { paint?: number; trim?: number; nose?: number } = {}) {
  const a = s - length / 2,
    e = s + length / 2;
  turned(b, y, z, [[a, r * 0.12], [a + r * 1.1, r * 0.62], [a + r * 2.6, r * 0.96]], o.nose ?? hide, { n: 10 });
  turned(b, y, z, [[a + r * 2.6, r], [e - r * 1.2, r], [e - r * 0.6, r * 0.8], [e, r * 0.8]], o.paint ?? joint, { n: 10, cap: cavity });
  band(b, y, z, [[a + r * 3.2, r * 0.98], [a + r * 3.3, r * 1.08], [a + r * 4.4, r * 1.08], [a + r * 4.5, r * 0.98]], o.trim ?? trims.scarlet, { n: 10, glow: lit });
  // Four short tail fins.
  for (let i = 0; i < 4; i++) {
    const w = Math.PI * (i / 2 + 0.25),
      c = Math.cos(w),
      d = Math.sin(w);
    b.quad(spot([e - r * 3, y + c * r * 0.9, z + d * r * 0.9]), spot([e - r * 1.6, y + c * r * 1.7, z + d * r * 1.7]), spot([e - r * 0.4, y + c * r * 1.7, z + d * r * 1.7]), spot([e - r * 0.6, y + c * r * 0.8, z + d * r * 0.8]), o.nose ?? hide);
  }
}

// A bolt head, clamp or small lamp: a ball with few faces, for use by the dozen.
export const stud = (b: HullBuilder, [s, y, z]: P3, r: number, paint: number, glow = 0) =>
  turned(b, y, z, [[s - r, r * 0.4], [s - r * 0.35, r], [s + r * 0.35, r], [s + r, r * 0.4]], paint, { n: 6, glow });

// A point defence bead: a small ball with one short barrel, for rows of them.
export function bead(b: HullBuilder, s: number, y: number, z: number, r: number, paint: number, metal = joint) {
  knob(b, [s, y, z], r, paint, 8);
  turned(b, y, z + r * 0.15, [[s, r * 0.3], [s - r * 2, r * 0.26]], metal, { n: 6 });
}

// An open ring round a line at y and z, through [station, radius] pairs. Unlike
// `turned` it has no end walls, so it can stand round a drive or a barrel.
export function band(b: HullBuilder, y: number, z: number, profile: number[][], paint: number, o: { squash?: number; glow?: number; n?: number } = {}) {
  const n = o.n ?? 22;
  b.patch(
    profile.map(([s, r]) =>
      Array.from({ length: n + 1 }, (_, i) => {
        const a = ((i + 0.5) * 2 * Math.PI) / n;
        return spot([s, y + r * Math.cos(a), z + r * Math.sin(a) * (o.squash ?? 1)]);
      }),
    ),
    paint,
    o.glow,
  );
}

// The drives: round green bells in a dark frame with a ring of trim. A drive
// off the keel line is drawn on both sides. The station is the lip.
export type Drive = [s: number, y: number, z: number, r: number];
export function drives(
  b: HullBuilder,
  list: Drive[],
  o: { frame?: number; trim?: number; depth?: number; squash?: number; glow?: number; core?: number; vanes?: number; n?: number } = {},
) {
  const squash = o.squash ?? 1,
    n = o.n ?? 22;
  for (const [s, y, z, r] of list)
    for (const side of y ? [-1, 1] : [1]) {
      const v = side * y,
        depth = (o.depth ?? 1.5) * r;
      bell(b, s, v, z, r, depth, o.frame ?? hide, o.glow ?? jade, o.core ?? mint, { n, squash });
      if (o.trim !== undefined)
        band(b, v, z, [[s - depth * 0.34, r * 0.96], [s - depth * 0.32, r * 1.07], [s - depth * 0.2, r * 1.07], [s - depth * 0.18, r * 0.96]], o.trim, { n, squash, glow: lit });
      // Vanes across the throat, from the wall towards the hot core.
      for (let i = 0; i < (o.vanes ?? 6); i++) {
        const a = (i * 2 * Math.PI) / (o.vanes ?? 6) + 0.3,
          c = Math.cos(a),
          d = Math.sin(a) * squash;
        tube(b, [[s - depth * 0.22, v + c * r * 0.8, z + d * r * 0.8], [s - depth * 0.3, v + c * r * 0.4, z + d * r * 0.4]], [r * 0.07, r * 0.04], o.frame ?? hide, { n: 4 });
      }
    }
}
// The halo sprites for the same list, for `drives` in the model record.
export const halos = (list: Drive[], size = 3.2): Halo[] => list.map(([s, y, z, r]) => [y * U, z * U, r * size * U, at(s)]);

// The docking collar on a raised pad, on the keel line. It sits on the back, or
// under the belly with `belly`. The height is that of the hull it stands on.
export function dock(
  b: HullBuilder,
  s: number,
  z: number,
  size: number,
  o: { belly?: boolean; paint?: number; metal?: number; tint?: number; rise?: number } = {},
) {
  const d = o.belly ? -1 : 1,
    rise = (o.rise ?? 0.5) * size;
  const circle = (r: number, u: number) =>
    Array.from({ length: 22 }, (_, i) => {
      const a = (i * Math.PI * 2) / 22;
      return spot([s + r * 1.12 * Math.cos(a), r * Math.sin(a), z + d * u]);
    });
  b.skin([circle(size * 1.75, -size * 0.7), circle(size * 1.6, rise * 0.35), circle(size * 1.25, rise * 0.95), circle(size * 1.12, rise)], o.paint ?? hide);
  collar(b, s, 0, z + d * rise, size, [0, d], o.metal ?? joint, o.tint ?? spark);
}

// ---- Finer work, for the line fleet. Sizes are still thousandths, so a hull
// works them out from metres: a deck is 3.5 m high, a window 1.2 m, a hatch 4 m.

const plus = (p: P3, ...terms: [P3, number][]) =>
  p.map((x, i) => terms.reduce((sum, [d, k]) => sum + d[i] * k, x)) as P3;
const less = (p: P3, q: P3): P3 => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
const dot = (p: P3, q: P3) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
const unit = (p: P3): P3 => {
  const d = Math.hypot(...p) || 1;
  return [p[0] / d, p[1] / d, p[2] / d];
};
// Random numbers that are the same on every load.
export function chance(seed: number) {
  let v = (seed * 7919 + 13) % 2147483647;
  return () => (v = (v * 16807) % 2147483647) / 2147483647;
}
// The same paint, darker below 1 and lighter above it.
export const tone = (paint: number, k: number) =>
  [16, 8, 0].reduce((sum, bits) => sum + (Math.min(255, Math.round(((paint >> bits) & 255) * k)) << bits), 0);

// The skin of a trunk or of a body of rings, to set parts on as on a shell. Here
// u runs from the keel (0) over the flank (0.5) to the crown (1). Give the rings
// to follow their laps, or `clear` to stand level over all of them.
export function skinOf(
  knots: number[][],
  shape: Trunk,
  rings?: { marks: number[]; lap: number; edge?: 'aft' | 'fore'; clear?: boolean },
): Surface {
  const p = shape.power ?? 2.3,
    from = knots[0][0],
    to = knots.at(-1)![0],
    steps = [[0, -0.6], [0.06, -0.2], [0.4, 0.45], [0.78, 0.85], [0.8, 1.15], [0.97, 1.2], [1, 1]];
  const grow = (s: number) => {
    if (!rings) return 0;
    if (rings.clear) return 1.2 * rings.lap;
    const i = Math.max(1, rings.marks.findIndex((m) => m > s)),
      [a, c] = [rings.marks[i - 1], rings.marks[i]],
      x = Math.min(1, Math.max(0, (s - a) / (c - a))),
      t = rings.edge === 'fore' ? 1 - x : x,
      k = Math.max(1, steps.findIndex(([x]) => x >= t)),
      [[t0, g0], [t1, g1]] = [steps[k - 1], steps[k]];
    return rings.lap * (g0 + ((g1 - g0) * (t - t0)) / (t1 - t0));
  };
  const points =
    (side: number): Point =>
    (t, u, inset) => {
      const s = from + (to - from) * t,
        [, half, top, bottom] = ease(knots, s),
        add = grow(s) * Math.min(half, (top - bottom) / 2) - inset * 2,
        low = bottom - add,
        high = top + add,
        waist = low + (high - low) * (shape.waist ?? 0.5),
        a = (Math.min(1, Math.max(0, u)) - 0.5) * Math.PI,
        d = Math.sin(a);
      return [
        s,
        side * ((shape.y ?? 0) + (half + add) * cos(a, p)),
        (shape.z ?? 0) + waist + Math.sign(d) * sin(a, p) * (d > 0 ? high - waist : waist - low),
      ];
    };
  return surface(points, from, to);
}

// A place on a surface with its own three directions: aft along it, across it
// towards the greater u, and out of it.
export type Seat = (aft: number, across: number, out: number) => P3;
export function seat(on: Surface, side: number, t: number, u: number): Seat {
  const e = 0.003,
    c = on.point(side, t, u),
    n = on.normal(side, t, u);
  const run = less(on.point(side, Math.min(1, t + e), u), on.point(side, Math.max(0, t - e), u)),
    a = unit(plus(run, [n, -dot(run, n)]));
  const w: P3 = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]];
  const up = less(on.point(side, t, Math.min(1, u + e)), on.point(side, t, u - e)),
    sign = dot(w, up) < 0 ? -1 : 1;
  return (aft, across, out) => plus(c, [a, aft], [w, sign * across], [n, out]);
}
// How much of t and of u one thousandth is, at a place on a surface.
const shares = (on: Surface, side: number, t: number, u: number): P2 => {
  const e = 0.01,
    [a, c, d, f] = [on.point(side, t - e, u), on.point(side, t + e, u), on.point(side, t, u - e), on.point(side, t, u + e)];
  return [(2 * e) / Math.hypot(...less(a, c)), (2 * e) / Math.hypot(...less(d, f))];
};

// A block that stands on a surface: a hatch, a locker, a sensor box. It draws in
// towards its top, and sinks a little so that no gap shows on a curve.
export function fitting(
  b: HullBuilder,
  on: Surface,
  side: number,
  [t, u]: P2,
  [long, wide, high]: P3,
  paint: number,
  o: { top?: number; taper?: number; sink?: number; glow?: number } = {},
) {
  const put = seat(on, side, t, u),
    k = o.taper ?? 0.8;
  const loop = (h: number, f: number) =>
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => spot(put((x * long * f) / 2, (y * wide * f) / 2, h)));
  const low = loop(-(o.sink ?? high), 1),
    top = loop(high, k);
  for (let i = 0; i < 4; i++) b.quad(low[i], low[(i + 1) % 4], top[(i + 1) % 4], top[i], paint);
  b.quad(top[0], top[1], top[2], top[3], o.top ?? paint, o.glow);
}

// Rows of windows, one pane each, a hair above the surface. About one in four is
// dark. The rows are shares of the width, and the size is [length, height].
export function windows(
  b: HullBuilder,
  on: Surface,
  [t0, t1]: P2,
  rows: number[],
  n: number,
  [long, high]: P2,
  o: { tint?: number; other?: number; dark?: number; seed?: number; lift?: number; glow?: number; side?: number } = {},
) {
  for (const side of o.side ? [o.side] : [-1, 1]) {
    const roll = chance((o.seed ?? 1) + (side > 0 ? 0 : 50));
    for (const u of rows)
      for (let i = 0; i < n; i++) {
        const [skip, hue] = [roll(), roll()];
        if (skip < (o.dark ?? 0.26)) continue;
        const put = seat(on, side, t0 + ((t1 - t0) * (i + 0.5)) / n, u),
          p = (x: number, y: number) => spot(put((x * long) / 2, (y * high) / 2, o.lift ?? 0.35));
        b.quad(p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), hue < 0.2 ? (o.other ?? jade) : (o.tint ?? amber), o.glow ?? 1.5);
      }
  }
}

// Rows of small pits down a wing case, as beetles have. They are vents: dark
// slots about a hatch wide, and now and then one that is lit.
export function pits(
  b: HullBuilder,
  on: Surface,
  [t0, t1]: P2,
  rows: number[],
  n: number,
  [long, high]: P2,
  o: { paint?: number; tint?: number; lit?: number; seed?: number } = {},
) {
  const roll = chance(o.seed ?? 3);
  for (const u of rows)
    for (let i = 0; i < n; i++) {
      const on0 = roll() < (o.lit ?? 0.06),
        t = t0 + ((t1 - t0) * (i + 0.5)) / n;
      both((side) => {
        const put = seat(on, side, t, u),
          p = (x: number, y: number) => spot(put((x * long) / 2, (y * high) / 2, 0.3));
        b.quad(p(-1, -0.6), p(0.6, -1), p(1, 0.6), p(-0.6, 1), on0 ? (o.tint ?? jade) : (o.paint ?? cavity), on0 ? 1.4 : 0);
      });
    }
}

// Armour in rows of plates with narrow gaps, laid like bricks between two shares
// of the length and two of the width. No two are quite the same length or shade.
export function plating(
  b: HullBuilder,
  on: Surface,
  [t0, t1]: P2,
  [u0, u1]: P2,
  o: { rows: number; pitch: number; paint: number; rim?: number; gap?: number; lift?: number; seed?: number; bare?: number; vary?: number; steps?: P2; spread?: number },
) {
  const roll = chance(o.seed ?? 5),
    gap = o.gap ?? 1.2,
    vary = o.vary ?? 0.16;
  for (let r = 0; r < o.rows; r++) {
    const a = u0 + ((u1 - u0) * r) / o.rows,
      c = u0 + ((u1 - u0) * (r + 1)) / o.rows,
      [dt, du] = shares(on, 1, (t0 + t1) / 2, (a + c) / 2);
    let t = t0;
    while (t < t1 - 1e-6) {
      const want = o.pitch * (1 + (o.spread ?? 0.5) * (roll() - 0.5)) * dt,
        end = t1 - t < 1.6 * want ? t1 : t + want;
      const [empty, shade, high] = [roll(), roll(), roll()];
      if (empty >= (o.bare ?? 0))
        both((side) =>
          shellPlate(b, on, side, [t + gap * dt * 0.5, end - gap * dt * 0.5], [a + gap * du * 0.5, c - gap * du * 0.5], tone(o.paint, 1 + vary * (shade - 0.5) * 2), {
            lift: (o.lift ?? 1) * (0.75 + 0.5 * high),
            rim: o.rim,
            steps: o.steps ?? [3, 2],
          }),
        );
      t = end;
    }
  }
}

// A radiator or a vent let into a shell: a raised frame round a dark floor, with
// slats across it. With a glow every other slat is lit.
export function grille(
  b: HullBuilder,
  on: Surface,
  [t0, t1]: P2,
  [u0, u1]: P2,
  n: number,
  o: { frame: number; slat?: number; tint?: number; lift?: number; glow?: number; rim?: number; bend?: number },
) {
  const lift = o.lift ?? 1.4,
    m = o.bend ?? 5,
    [dt, du] = shares(on, 1, (t0 + t1) / 2, (u0 + u1) / 2),
    w = lift * 1.3;
  both((side) => {
    shellPlate(b, on, side, [t0, t1], [u0, u1], cavity, { lift: 0.35, steps: [2, m] });
    const at0 = (x: number, y: number, inset: number, out: number) =>
      spot(on.point(side, t0 + inset * dt + (t1 - t0 - 2 * inset * dt) * x, u0 + inset * du + (u1 - u0 - 2 * inset * du) * y, out));
    // Once round the frame, with more points along the curve than along the case.
    const path: P2[] = [
      [0, 0], [0.5, 0], [1, 0],
      ...Array.from({ length: m }, (_, i): P2 => [1, (i + 1) / m]),
      [0.5, 1], [0, 1],
      ...Array.from({ length: m }, (_, i): P2 => [0, 1 - (i + 1) / m]),
    ];
    b.patch(
      [[-0.2, -0.4], [0, lift], [w, lift], [w * 1.2, 0.2]].map(([inset, out]) => path.map(([x, y]) => at0(x, y, inset, out))),
      o.frame,
    );
    for (let i = 0; i < n; i++) {
      const t = t0 + ((t1 - t0) * (i + 0.8)) / (n + 0.6),
        half = ((t1 - t0) * 0.26) / (n + 0.6),
        hot = !!o.glow && i % 2 === 0;
      const edge = (x: number, out: number) =>
        Array.from({ length: m + 1 }, (_, j) => spot(on.point(side, t + x * half, u0 + w * du + ((u1 - u0 - 2 * w * du) * j) / m, out)));
      b.patch([edge(-1, 0.3), edge(-0.4, lift * 0.75), edge(1, lift * 0.5)], hot ? (o.tint ?? jade) : (o.slat ?? joint), hot ? o.glow : 0);
    }
  });
}

// The scutellum: the small three-cornered plate every beetle wears at the root
// of the seam. It bridges the two wing cases, so it is drawn on the skin of a
// shape of its own: a point for a share of its length and one of its half width.
export function scutellum(b: HullBuilder, [s0, s1]: P2, half: number, [z0, z1]: P2, high: number, paint: number, trim: number) {
  const n = 7,
    m = 8;
  const at0 = (i: number, j: number, inset: number, out: number) => {
    const t = i / n,
      v = (2 * j) / m - 1,
      w = (half - inset) * (1 - t ** 1.5) + 0.2;
    return spot([s0 + inset + (s1 - s0 - inset * 3) * t, v * w, z0 + (z1 - z0) * t + out * (1 - 0.55 * Math.abs(v) ** 2.4)]);
  };
  const grid = (inset: number, out: number) => Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => at0(i, j, inset, out)));
  const [foot, rim, top] = [grid(0, -high), grid(0, high * 0.7), grid(half * 0.13, high)];
  b.patch(top, paint);
  for (const j of [0, m]) {
    b.patch([foot.map((r) => r[j]), rim.map((r) => r[j]), top.map((r) => r[j])], trim, lit);
  }
  b.patch([foot[0], rim[0], top[0]], tone(paint, 0.8));
}

// Overlapping petals round a drive, open at the tips, as round the tail of a
// beetle. The station is that of the tips, and the length runs forward from it.
// Petals are counted from outboard over the top. `skip` leaves some of them out,
// where another drive stands close by.
export function petals(
  b: HullBuilder,
  [s, y, z]: P3,
  r: number,
  length: number,
  n: number,
  o: { paint: number; trim?: number; under?: number; flare?: number; turn?: number; squash?: number; fill?: number; skip?: number[] },
) {
  const root = r * (1 - (o.flare ?? 0.1)),
    squash = o.squash ?? 1,
    fill = o.fill ?? 0.86;
  for (const side of y ? [-1, 1] : [1])
    for (let i = 0; i < n; i++) {
      if (o.skip?.includes(i)) continue;
      const mid = ((i + (o.turn ?? 0.5)) * 2 * Math.PI) / n,
        span = (Math.PI / n) * fill;
      const put = (t: number, v: number, out: number) => {
        // The tip is rounded: its corners stay behind.
        const a = mid + v * span * (1 - 0.3 * t ** 4),
          q = root + (r - root) * t ** 1.6 + out + r * 0.035 * (1 - v * v);
        return spot([s - length + length * t * (1 - 0.1 * t ** 2 * v * v), side * y + side * q * Math.cos(a), z + q * Math.sin(a) * squash]);
      };
      const rows = [0, 0.3, 0.62, 0.88, 1],
        across = [-1, -0.4, 0.4, 1],
        thick = r * 0.045;
      const outer = rows.map((t) => across.map((v) => put(t, v, thick))),
        inner = rows.map((t) => across.map((v) => put(t, v, 0)));
      b.shell(outer, (j) => (j === rows.length - 2 ? (o.trim ?? o.paint) : o.paint), { open: true, glow: (j) => (j === rows.length - 2 && o.trim ? lit : 0) });
      b.patch(inner, o.under ?? hide);
      for (const k of [0, 3]) b.patch([outer.map((p) => p[k]), inner.map((p) => p[k])], o.under ?? hide);
      b.patch([outer.at(-1)!, inner.at(-1)!], o.trim ?? o.paint, o.trim ? lit : 0);
    }
}

// Heat tiles down the throat of each bell that `drives` draws. Every other one is
// burnt darker, and the gaps between them show the metal. Depth is the same share
// of the radius that `drives` was given.
export function lining(b: HullBuilder, list: Drive[], o: { depth?: number; squash?: number; n?: number; paint?: number; burnt?: number } = {}) {
  const squash = o.squash ?? 1,
    n = o.n ?? 18;
  for (const [s, y, z, r] of list)
    for (const side of y ? [-1, 1] : [1]) {
      const depth = (o.depth ?? 1.5) * r;
      const put = (back: number, q: number, a: number) => spot([s - depth * back, side * y + r * q * Math.cos(a), z + r * q * Math.sin(a) * squash]);
      for (let i = 0; i < n; i++)
        for (const [row, [d0, q0, d1, q1]] of [[0.03, 0.842, 0.15, 0.796], [0.165, 0.79, 0.29, 0.746], [0.305, 0.738, 0.47, 0.672]].entries()) {
          const a = ((i + 0.08 + (row % 2) * 0.5) * 2 * Math.PI) / n,
            c = a + (1.68 * Math.PI) / n;
          b.quad(put(d0, q0, a), put(d0, q0, c), put(d1, q1, c), put(d1, q1, a), (i + row) % 2 ? (o.burnt ?? cavity) : (o.paint ?? tone(hide, 0.75)));
        }
    }
}

// The bridge of a Jeraptha ship: a compound eye on each side of the head. Every
// facet is a window in a dark frame, and the crew leaves some of them lit.
export function facetEyes(
  b: HullBuilder,
  [s, y, z]: P3,
  r: number,
  o: { squash?: number; long?: number; rows?: number; n?: number; frame?: number; rim?: number; glass?: number[]; tint?: number; lit?: number; seed?: number } = {},
) {
  const { squash = 0.8, long = 1, rows = 4, n = 14 } = o,
    glass = o.glass ?? [0x17343f, 0x1d4450, 0x122a35],
    roll = chance(o.seed ?? 11);
  const reach = 1.95,
    bars = [0, ...Array.from({ length: rows }, (_, i) => [(i + 0.86) / rows, (i + 1) / rows]).flat()].map((t) => t * reach);
  const turns = Array.from({ length: n }, (_, i) => [i, i + 0.84]).flat().map((v) => (v * 2 * Math.PI) / n);
  const paints = Array.from({ length: rows * n }, () => [roll() < (o.lit ?? 0.34), glass[Math.floor(roll() * glass.length)]] as const);
  both((side) => {
    const rings = bars.map((a) =>
      turns.map((w) => spot([s + r * long * Math.sin(a) * Math.cos(w), side * (y + r * Math.cos(a)), z + r * squash * Math.sin(a) * Math.sin(w)])),
    );
    const cell = (j: number, i: number) => (j % 2 || i % 2 ? undefined : paints[(j / 2) * n + i / 2]);
    b.shell(rings, (j, i) => { const c = cell(j, i); return c ? (c[0] ? (o.tint ?? amber) : c[1]) : (o.frame ?? cavity); }, {
      glow: (j, i) => { const c = cell(j, i); return c ? (c[0] ? 1.35 : 0.12) : 0; },
    });
    // The lid: a brow of trim round the eye, thicker above.
    if (o.rim !== undefined) {
      const ring = (k: number, out: number) =>
        Array.from({ length: 25 }, (_, i) => {
          const w = (i * 2 * Math.PI) / 24,
            q = r * k * (1 + 0.05 * Math.max(0, Math.sin(w)));
          return spot([s + q * long * Math.cos(w), side * (y + out * r), z + q * squash * Math.sin(w)]);
        });
      b.patch([ring(0.9, -0.3), ring(1.12, -0.24), ring(1.14, -0.06), ring(1.04, 0.06), ring(0.94, 0.02)], o.rim, lit);
    }
  });
}

// Folded landing legs through the points of the port one: hip, knee and heel.
// The thigh is a flat blade with a ram behind it, the shin carries a row of
// spines, and the foot ends in two hooks that lock on to a deck.
export function clawedLegs(
  b: HullBuilder,
  [hip, knee, heel]: P3[],
  r: number,
  o: { paint: number; joint?: number; trim?: number; spines?: number; hooks?: number },
) {
  const metal = o.joint ?? joint;
  both((side) => {
    const [h, k, e] = [hip, knee, heel].map(([s, y, z]): P3 => [s, y * side, z]);
    const on = (p: P3, q: P3, t: number, lift: P3 = [0, 0, 0]) => plus(p, [less(q, p), t], [lift, 1]);
    const thigh = curve([h, on(h, k, 0.5, [0, side * r * 0.5, r * 0.3]), k], 3),
      shin = curve([k, on(k, e, 0.45, [0, side * r * 0.35, 0]), e], 3);
    ball(b, ...h, r * 1.5, metal, { n: 10, squash: 0.8 });
    tube(b, thigh, [r * 1.1, r * 1.35, r * 1.2, r * 0.8].map((x) => x), o.paint, { n: 8, flat: 0.62 });
    tube(b, shin, [r * 0.8, r * 0.9, r * 0.66, r * 0.4], o.paint, { n: 7, flat: 0.75 });
    // The knee is a drum on its pin.
    tube(b, [on(k, k, 0, [0, 0, -r * 0.95]), on(k, k, 0, [0, 0, r * 0.95])], r * 0.95, metal, { n: 10, cap: o.trim ?? metal });
    tube(b, [on(h, k, 0.3, [0, side * r * 0.2, -r * 0.9]), on(k, e, 0.32, [0, -side * r * 0.5, -r * 0.4])], [r * 0.34, r * 0.34, r * 0.2, r * 0.2], metal, { n: 6 });
    const along = unit(less(e, k));
    for (let i = 0; i < (o.spines ?? 4); i++) {
      const p = on(k, e, 0.24 + i * 0.17, [0, side * r * 0.5, 0]);
      tube(b, [p, plus(p, [along, r * 0.9], [[0, side, -0.2], r * 0.75])], [r * 0.26, 0.1], metal, { n: 4 });
    }
    for (const v of [-1, 1]) {
      const tip = o.hooks ?? r * 2.2;
      tube(b, [e, plus(e, [along, tip * 0.6], [[0, v, 0.15], tip * 0.3]), plus(e, [along, tip], [[0, v, -0.9], tip * 0.25])], [r * 0.42, r * 0.3, 0.1], o.trim ?? metal, { n: 5 });
    }
  });
}

// A pipe or a cable that lies along a surface through points of [t, u], with a
// saddle over it now and then.
export function conduit(b: HullBuilder, on: Surface, path: P2[], r: number, paint: number, o: { saddles?: number; clip?: number; glow?: number; steps?: number } = {}) {
  const points = curve(path.map(([t, u]): P3 => [t, u, 0]), o.steps ?? 3);
  both((side) => {
    // Both ends go through the skin, so that no pipe stops in the air.
    tube(b, points.map(([t, u], i) => on.point(side, t, u, i && i < points.length - 1 ? r * 0.6 : -r * 1.6)), r, paint, { n: 5, glow: o.glow });
    const n = o.saddles ?? 0;
    for (let i = 0; i < n; i++) {
      const [t, u] = points[Math.round(((i + 0.5) * (points.length - 1)) / n)];
      fitting(b, on, side, [t, u], [r * 2.4, r * 3.6, r * 1.9], o.clip ?? hide, { sink: r });
    }
  });
}

// Where a star carrier takes hold: the docking collar in the middle of a flat
// apron on the keel line. The apron is an eight-sided tray with a raised edge.
// Four latch hooks lock into the clamp, two rows of lamps lead in from ahead and
// from astern, and arrows point the pilot at the ring. The height is that of the
// skin at the keel, and `high` is how far the floor of the tray stands out of it.
export function mooring(
  b: HullBuilder,
  s: number,
  z: number,
  metres: number,
  o: { belly?: boolean; paint?: number; floor?: number; metal?: number; trim: number; tint?: number; lamps?: number; wide?: number; long?: number; high?: number; deep?: number } ,
) {
  const d = o.belly === false ? 1 : -1,
    m = 1000 / metres,
    [long, wide, high, deep] = [(o.long ?? 17) * m, (o.wide ?? 11.5) * m, (o.high ?? 1) * m, (o.deep ?? 5) * m];
  const paint = o.paint ?? hide,
    metal = o.metal ?? joint,
    ground = o.floor ?? tone(paint, 0.72);
  const put = (f: number, l: number, h: number) => spot([s + f, l, z + d * h]);
  const plan = (inset: number, h: number) => {
    const [a, c, k] = [long - inset, wide - inset, 5 * m - inset * 0.45];
    return [[a, -c + k], [a, c - k], [a - k, c], [-a + k, c], [-a, c - k], [-a, -c + k], [-a + k, -c], [a - k, -c]].map(([f, l]) => put(f, l, h));
  };
  const rim = high + 0.7 * m,
    loop = (r: Vec3[]) => [...r, r[0]];
  const walls = (rows: [number, number][], hue: number, glow = 0) => {
    // Flat sides: each of the eight gets its own strip.
    const rings = rows.map(([inset, h]) => loop(plan(inset, h)));
    for (let i = 0; i < 8; i++) b.patch(rings.map((r) => [r[i], r[i + 1]]), hue, glow);
  };
  walls([[-2.6 * m, -deep], [0, rim - 0.25 * m], [0.3 * m, rim]], paint);
  walls([[0.3 * m, rim], [0.9 * m, rim]], metal);
  walls([[0.9 * m, rim], [1.1 * m, high]], ground);
  const flat = plan(1.1 * m, high);
  b.quad(flat[0], flat[1], flat[2], flat[7], ground);
  b.quad(flat[7], flat[2], flat[3], flat[6], ground);
  b.quad(flat[6], flat[3], flat[4], flat[5], ground);
  // The seat of the collar, and a painted ring with gaps in it.
  const size = 8 * m;
  const circle = (r: number, h: number, n = 24) => Array.from({ length: n + 1 }, (_, i) => put(r * Math.cos((i * 2 * Math.PI) / n), r * Math.sin((i * 2 * Math.PI) / n), h));
  b.patch([circle(size * 1.17, high), circle(size * 1.14, high + 0.5 * m), circle(size * 1.02, high + 0.7 * m), circle(size * 0.98, high + 0.7 * m)], metal);
  for (let i = 0; i < 12; i++) {
    const arc = (r: number) => [0.12, 0.5, 0.88].map((v) => put(r * Math.cos(((i + v) * Math.PI) / 6), r * Math.sin(((i + v) * Math.PI) / 6), high + 0.06 * m));
    if (i % 3 !== 2) b.patch([arc(size * 1.2), arc(size * 1.27)], o.trim, lit);
  }
  collar(b, s, 0, z + d * (high + 0.9 * m), size, [0, d], metal, o.tint ?? spark);
  for (const f of [-1, 1]) {
    // Arrows, and the hooks in the corners of the tray.
    for (const [near, half] of [[11.2, 2.6], [13.2, 2.6]])
      for (const l of [-1, 1])
        b.quad(put(f * near * m, 0, high + 0.06 * m), put(f * (near + 1.1) * m, 0, high + 0.06 * m), put(f * (near + 2) * m, l * half * m, high + 0.06 * m), put(f * (near + 0.9) * m, l * half * m, high + 0.06 * m), o.trim, lit);
    for (const l of [-1, 1]) {
      const c: P2 = [f * (long - 6.4 * m), l * (wide - 3.2 * m)];
      const box = (a: number, h: number) => [[-a, -a * 0.7], [a, -a * 0.7], [a, a * 0.7], [-a, a * 0.7]].map(([x, y]) => put(c[0] + x * m, c[1] + y * m, high + h * m));
      b.skin([box(1.2, 0), box(1.1, 0.9), box(0.7, 1.2)], metal, metal);
      const q = box(0.45, 1.24);
      b.quad(q[0], q[1], q[2], q[3], o.lamps ?? amber, 1.8);
    }
    // Lamps along the edge of the tray, for the last metres.
    for (const l of [-1, 1])
      for (const x of [0.12, 0.36, 0.6]) {
        const p = (a: number, e: number) => put(f * x * long + a * m, l * (wide - 0.6 * m) + e * m, rim + 0.05 * m);
        b.quad(p(-0.45, -0.25), p(0.45, -0.25), p(0.45, 0.25), p(-0.45, 0.25), o.tint ?? spark, 1.7);
      }
  }
}
// The lamps that lead a pilot along the keel to the mooring: pairs of them on
// the belly, further apart the further out they are.
export function leadLamps(b: HullBuilder, on: Surface, stations: number[], half: number, r: number, tint = spark, u?: number) {
  for (const s of stations) {
    const t = on.t(s),
      [, du] = shares(on, 1, t, 0.12);
    both((side) => fitting(b, on, side, [t, u ?? Math.max(0.02, half * du)], [r * 2, r * 2, r * 0.8], hide, { top: tint, glow: 1.8, taper: 0.6 }));
  }
}

// The skin of any body given as a point for a station and an angle, as the small
// craft are, to set parts on as on a shell. Here u runs from the crown (0) over the
// flank (0.5) to the keel (1). A pod beside the hull is moved out by y and up by z,
// and `lift` stands the parts on a plate that already lies there.
export function skinOver(form: (s: number, angle: number) => P3, [from, to]: P2, o: { lift?: number; y?: number; z?: number } = {}): Surface {
  const points =
    (side: number): Point =>
    (t, u, inset) => {
      const s = from + (to - from) * t,
        p = form(s, side * u * Math.PI),
        z = (form(s, 0)[2] + form(s, Math.PI)[2]) / 2,
        k = 1 - inset * 0.05;
      return [p[0], side * (o.y ?? 0) + p[1] * k, (o.z ?? 0) + z + (p[2] - z) * k];
    };
  const on = surface(points, from, to);
  return o.lift ? { ...on, point: (side, t, u, out = 0) => on.point(side, t, u, out + o.lift!) } : on;
}
