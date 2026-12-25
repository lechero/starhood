import { Matrix4, Vector3, type BufferGeometry } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import { gauge } from './docking';
import { HullBuilder, U, at, collar, ease, finish, spot, tube, turned, type P2, type P3 } from './parts';
import { dice, lerp } from './kit-eco';

// Parts for the stealth ships of the Ethics and Compliance Office. A hull is a
// back and a belly that meet in one hard edge. Each of the two is folded from
// flat facets, and everything on it is laid out in plan, seen from straight
// above, and then dropped onto the facets. So a door lies in the fold it
// crosses, and a hole goes through all that was laid over it.
//
// A place on a skin is a station and a share of the half width. The lines that
// run across a ship are swept back by the same rake everywhere, because edges
// that all point one way send an echo only one way.
export { dice, lerp };
// A violet so dark that it passes for black.
export const violet = { soot: 0x282637, dusk: 0x302c42, slate: 0x393450, bruise: 0x463d66, edge: 0x6a59a6, groove: 0x100f17, metal: 0x4b4a5c, glass: 0x8a5cff };
export const shade = { ...violet, coal: 0x1b1a26, plum: 0x2a2140, ember: 0x1f0f42, brass: 0x6d6a58 };

type Edge = [a: number, b: number, c: number];
const wide = (poly: P2[], k: 0 | 1): [number, number] => {
  let lo = Infinity,
    hi = -Infinity;
  for (const p of poly) {
    lo = Math.min(lo, p[k]);
    hi = Math.max(hi, p[k]);
  }
  return [lo, hi];
};
// The sides of a convex outline. A point is inside where a * s + b * y <= c.
function edgesOf(poly: P2[]): Edge[] {
  const turn = Math.sign(poly.reduce((sum, [s, y], i) => sum + s * poly[(i + 1) % poly.length][1] - y * poly[(i + 1) % poly.length][0], 0));
  return poly.map(([s, y], i): Edge => {
    const [t, w] = poly[(i + 1) % poly.length],
      long = Math.hypot(t - s, w - y) || 1,
      a = (turn * (w - y)) / long,
      b = (-turn * (t - s)) / long;
    return [a, b, a * s + b * y];
  });
}
// The part of an outline on the inner side of a line, and the part beyond it.
function cleave(poly: P2[], [a, b, c]: Edge): [P2[], P2[]] {
  const inside: P2[] = [],
    outside: P2[] = [];
  const far = poly.map(([s, y]) => a * s + b * y - c);
  poly.forEach((p, i) => {
    const k = (i + 1) % poly.length,
      d = far[i],
      e = far[k];
    if (d <= 1e-7) inside.push(p);
    if (d >= -1e-7) outside.push(p);
    if ((d < -1e-7 && e > 1e-7) || (d > 1e-7 && e < -1e-7)) {
      const u = d / (d - e),
        q: P2 = [p[0] + (poly[k][0] - p[0]) * u, p[1] + (poly[k][1] - p[1]) * u];
      inside.push(q);
      outside.push(q);
    }
  });
  return [inside, outside];
}

type Flat = { edges: Edge[]; plane: [number, number, number]; s: [number, number]; y: [number, number]; tone: number };
type Hole = { edges: Edge[]; s: [number, number]; y: [number, number] };
const apart = (a: [number, number], b: [number, number]) => a[1] <= b[0] || b[1] <= a[0];

export type Fold = [share: number, height: number];
export type Area = [s0: number, s1: number, v0: number, v1: number];
export type Make = {
  metres: number;
  // Rows of [station, half width, top, bottom, waist], as for `blade`.
  knots: number[][];
  // Where the skin is creased, as shares of the half width, and how high the
  // crease stands there, as a share of the full height.
  folds: Fold[];
  stations: number[];
  up?: boolean;
  // Half the height of the hard edge.
  lip?: number;
  // Rows of [station, rake]: how far a line across the ship falls back for each
  // thousandth it runs outward.
  rake?: number[][];
  // How far a corner may stand out of the fold, so that no two facets agree.
  cut?: number;
  seed?: number;
  tones?: number[];
};

export class Skin {
  readonly m: number;
  readonly up: 1 | -1;
  private flats: Flat[] = [];
  private holes: Hole[] = [];
  private rows: P3[][];
  // The longest facet, for finding those near a station without asking all.
  private long = 0;

  constructor(readonly make: Make) {
    const { stations, folds, lip = 1.2, cut = 0, seed = 1, tones = [violet.soot, violet.dusk, violet.dusk, violet.slate] } = make;
    this.m = 1000 / make.metres;
    this.up = make.up === false ? -1 : 1;
    const roll = dice(seed);
    this.rows = stations.map((s, j) => {
      const [, , top, bottom, waist = (top + bottom) / 2] = ease(make.knots, s),
        full = Math.max(0, (this.up > 0 ? top - waist : waist - bottom) - lip);
      return folds.map(([v, h], i): P3 => {
        const [a, y] = this.place(s, v),
          off = i && i < folds.length - 1 && j && j < stations.length - 1 ? cut * (roll() - 0.5) * 2 : 0;
        return [a, y, waist + this.up * (lip + full * h + off)];
      });
    });
    for (let j = 0; j + 1 < stations.length; j++)
      for (let i = 0; i + 1 < folds.length; i++) {
        const [a, b, c, d] = [this.rows[j][i], this.rows[j][i + 1], this.rows[j + 1][i + 1], this.rows[j + 1][i]];
        for (const three of (i + j) % 2 ? [[a, b, d], [b, c, d]] : [[a, b, c], [a, c, d]]) {
          const tone = tones[Math.floor(roll() * tones.length)];
          for (const side of [1, -1]) this.flat(three.map(([s, y, z]): P3 => [s, side * y, z]), tone);
        }
      }
    this.flats.sort((a, b) => a.s[0] - b.s[0]);
    this.long = Math.max(...this.flats.map((f) => f.s[1] - f.s[0]));
  }
  // The facets that may lie between two stations: a run of the sorted list.
  private near(s0: number, s1: number): [number, number] {
    const first = (s: number) => {
      let [lo, hi] = [0, this.flats.length];
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (this.flats[mid].s[0] < s) lo = mid + 1;
        else hi = mid;
      }
      return lo;
    };
    return [first(s0 - this.long - 0.01), first(s1 + 0.01)];
  }

  private flat([p, q, r]: P3[], tone: number) {
    const a = [q[0] - p[0], q[1] - p[1], q[2] - p[2]],
      b = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
    const area = a[0] * b[1] - a[1] * b[0];
    if (Math.abs(area) < 1e-6) return;
    const ds = (a[2] * b[1] - a[1] * b[2]) / area,
      dy = (a[0] * b[2] - a[2] * b[0]) / area;
    const poly = [p, q, r].map(([s, y]): P2 => [s, y]);
    this.flats.push({ edges: edgesOf(poly), plane: [ds, dy, p[2] - ds * p[0] - dy * p[1]], s: wide(poly, 0), y: wide(poly, 1), tone });
  }

  // From a station and a share of the half width to the plan.
  place(s: number, v: number): P2 {
    const y = ease(this.make.knots, s)[1] * v,
      rake = this.make.rake ? ease(this.make.rake, s)[1] : 0;
    return [s + rake * Math.abs(y), y];
  }
  half(s: number) {
    return ease(this.make.knots, s)[1];
  }
  // The height of the skin over a point of the plan.
  z(s: number, y: number) {
    let best = 0,
      miss = Infinity;
    const seek = (from: number, to: number) => {
      for (let i = from; i < to && miss > 1e-6; i++) {
        const { edges, plane } = this.flats[i];
        let out = 0;
        for (const [a, b, c] of edges) out = Math.max(out, a * s + b * y - c);
        if (out < miss) {
          miss = out;
          best = plane[0] * s + plane[1] * y + plane[2];
        }
      }
    };
    seek(...this.near(s, s));
    // A point off the edge takes the height of the facet nearest to it.
    if (miss > 0.01) seek(0, this.flats.length);
    return best;
  }
  on(s: number, v: number, lift = 0): P3 {
    const [a, y] = this.place(s, v);
    return [a, y, this.z(a, y) + this.up * lift];
  }
  // The skin's own corners along one of its stations, port side.
  row = (j: number) => this.rows.at(j)!;

  // Cut a convex hole through everything laid down after this.
  open(poly: P2[]) {
    this.holes.push({ edges: edgesOf(poly), s: wide(poly, 0), y: wide(poly, 1) });
    return poly;
  }
  private free(poly: P2[]): P2[][] {
    let left = [poly];
    const s = wide(poly, 0),
      y = wide(poly, 1);
    for (const hole of this.holes) {
      if (apart(hole.s, s) || apart(hole.y, y)) continue;
      left = left.flatMap((piece) => {
        const keep: P2[][] = [];
        let rest = piece;
        for (const edge of hole.edges) {
          const [inside, outside] = cleave(rest, edge);
          if (outside.length > 2) keep.push(outside);
          rest = inside;
          if (rest.length < 3) return [piece];
        }
        return keep;
      });
    }
    return left;
  }

  // Lay a convex outline over the facets, `lift` off them. Paint left out is
  // the paint of each facet. `whole` lays it over holes too.
  drape(b: HullBuilder, poly: P2[], lift: number, paint?: number, o: { glow?: number; whole?: boolean } = {}) {
    const s = wide(poly, 0),
      y = wide(poly, 1),
      [first, last] = this.near(...s);
    for (let n = first; n < last; n++) {
      const f = this.flats[n];
      if (apart(f.s, s) || apart(f.y, y)) continue;
      let piece = poly;
      for (const edge of f.edges) if ((piece = cleave(piece, edge)[0]).length < 3) break;
      if (piece.length < 3) continue;
      for (const part of o.whole ? [piece] : this.free(piece)) {
        const loop = part.map(([a, c]) => spot([a, c, f.plane[0] * a + f.plane[1] * c + f.plane[2] + this.up * lift]));
        for (let i = 1; i < loop.length - 1; i += 2) b.quad(loop[0], loop[i], loop[i + 1], loop[(i + 2) % loop.length], paint ?? f.tone, o.glow);
      }
    }
  }
  // A wall along a line of the plan, from one height over the skin to another.
  fence(b: HullBuilder, line: P2[], high: number, low: number, paint: number, o: { glow?: number; whole?: boolean } = {}) {
    for (let i = 0; i + 1 < line.length; i++) {
      const [p, q] = [line[i], line[i + 1]],
        s = wide([p, q], 0),
        y = wide([p, q], 1),
        along = (t: number): P2 => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
      const within = (edges: Edge[]): [number, number] => {
        let [t0, t1] = [0, 1];
        for (const [a, b_, c] of edges) {
          const d = a * p[0] + b_ * p[1] - c,
            e = a * q[0] + b_ * q[1] - c;
          if (d > 1e-7 && e > 1e-7) return [1, 0];
          if (d > 1e-7) t0 = Math.max(t0, d / (d - e));
          else if (e > 1e-7) t1 = Math.min(t1, d / (d - e));
        }
        return [t0, t1];
      };
      const [first, last] = this.near(...s);
      for (let j = first; j < last; j++) {
        const f = this.flats[j];
        if (f.s[1] < s[0] || f.s[0] > s[1] || f.y[1] < y[0] || f.y[0] > y[1]) continue;
        const [t0, t1] = within(f.edges);
        if (t1 - t0 < 1e-5) continue;
        let runs: [number, number][] = [[t0, t1]];
        if (!o.whole)
          for (const hole of this.holes) {
            if (hole.s[1] < s[0] || hole.s[0] > s[1] || hole.y[1] < y[0] || hole.y[0] > y[1]) continue;
            const [a, c] = within(hole.edges);
            if (c - a > 1e-5) runs = runs.flatMap(([u, v]) => ([[u, Math.min(v, a)], [Math.max(u, c), v]] as [number, number][]).filter(([m, n]) => n - m > 1e-5));
          }
        for (const [u, v] of runs) {
          const [m, n] = [along(u), along(v)],
            at3 = ([a, c]: P2, lift: number) => spot([a, c, f.plane[0] * a + f.plane[1] * c + f.plane[2] + this.up * lift]);
          b.quad(at3(m, high), at3(n, high), at3(n, low), at3(m, low), paint, o.glow);
        }
      }
    }
  }
  // The bare facets, laid once all the holes are known.
  bare(b: HullBuilder) {
    const [s, y] = [wide(this.flats.flatMap((f): P2[] => [[f.s[0], 0], [f.s[1], 0]]), 0), 1e4];
    this.drape(b, [[s[0] - 1, -y], [s[1] + 1, -y], [s[1] + 1, y], [s[0] - 1, y]], 0);
  }
}

// ---- Outlines with teeth.

export type Plate = {
  // How far it stands off the skin and how far its rim falls back, in metres.
  lift?: number;
  thick?: number;
  rim?: number;
  glow?: number;
  // The width of a tooth in metres, and how far it stands out.
  tooth?: number;
  bite?: number;
  // Free space left all round, in metres.
  gap?: number;
  whole?: boolean;
};
// A plate between two stations and two shares, cut across by the rake of the
// ship, with a saw-tooth along both of those cuts. It comes as convex parts.
export function sawn(skin: Skin, side: number, [s0, s1, v0, v1]: Area, o: Plate = {}) {
  const { m } = skin,
    gap = ((o.gap ?? 0.35) * m) / 2;
  const [a, b, c, d] = [skin.place(s0, v0), skin.place(s0, v1), skin.place(s1, v1), skin.place(s1, v0)].map(([s, y], i): P2 => [
    s + (i < 2 ? gap : -gap),
    side * (y + (i === 0 || i === 3 ? gap : -gap)),
  ]);
  const across = Math.abs(b[1] - a[1]) / m,
    n = Math.max(1, Math.round(across / (o.tooth ?? 5))),
    bite = Math.min((o.bite ?? (o.tooth ?? 5) * 0.4) * m, Math.abs(c[0] - b[0]) * 0.4, Math.abs(d[0] - a[0]) * 0.4);
  const cut = (p: P2, q: P2) => Array.from({ length: 2 * n + 1 }, (_, k): P2 => [lerp(p[0], q[0], k / (2 * n)) + (k % 2 ? bite : 0), lerp(p[1], q[1], k / (2 * n))]);
  const front = cut(a, b),
    back = cut(d, c),
    parts: P2[][] = [[[a[0] + bite, a[1]], [b[0] + bite, b[1]], c, d]];
  for (let k = 0; k <= 2 * n; k += 2) {
    const [p, q, r] = [front[k - 1], front[k], front[k + 1]];
    parts.push([p ?? [q[0] + bite, q[1]], q, r ?? [q[0] + bite, q[1]]]);
  }
  for (let k = 1; k <= 2 * n; k += 2) parts.push([back[k - 1], back[k], back[k + 1]]);
  return { parts, rim: [...front, ...back.toReversed(), front[0]] };
}
export function plate(b: HullBuilder, skin: Skin, side: number, area: Area, paint: number, o: Plate = {}) {
  const { parts, rim } = sawn(skin, side, area, o),
    lift = (o.lift ?? 0.4) * skin.m;
  for (const part of parts) skin.drape(b, part, lift, paint, o);
  skin.fence(b, rim, lift, lift - (o.thick ?? o.lift ?? 0.4) * skin.m, o.rim ?? violet.groove, o);
}
// A door: a dark frame let into the plating and a leaf a little proud of it.
export function door(b: HullBuilder, skin: Skin, side: number, area: Area, paint: number, o: Plate & { hinges?: number; split?: number; frame?: number } = {}) {
  const lift = o.lift ?? 0.4,
    { m } = skin;
  for (const part of sawn(skin, side, area, { ...o, gap: -(o.frame ?? 0.7) }).parts) skin.drape(b, part, (lift + 0.1) * m, violet.groove, o);
  plate(b, skin, side, area, paint, { ...o, lift: lift + 0.45, thick: 0.4, rim: o.rim ?? shade.coal });
  const [s0, s1, v0, v1] = area;
  if (o.split !== undefined) seam(b, skin, side, [[s0, lerp(v0, v1, o.split)], [s1, lerp(v0, v1, o.split)]], 0.4, violet.groove, { lift: lift + 0.52 });
  for (let i = 0; i < (o.hinges ?? 0); i++) stud(b, skin, side, lerp(s0, s1, (i + 0.5) / o.hinges!), v0, [1.7, 0.7, lift + 0.7], violet.bruise);
}
// The small doors that people and stores go through.
export const wicket = (b: HullBuilder, skin: Skin, side: number, s: number, v: number, paint: number, [long, across]: [number, number] = [2.6, 2]) => {
  const e = (across * skin.m) / skin.half(s) / 2;
  door(b, skin, side, [s, s + long * skin.m, v - e, v + e], paint, { tooth: across, bite: 0.5, lift: 0.1, frame: 0.35 });
};
// Interlocking plates over a stretch of skin. The rows stand half a plate apart.
export function quilt(
  b: HullBuilder,
  skin: Skin,
  side: number,
  stations: number[],
  shares: number[],
  o: Plate & { seed?: number; hues?: number[]; bare?: number } = {},
) {
  const roll = dice(o.seed ?? 5),
    hues = o.hues ?? [violet.dusk, violet.dusk, violet.slate, violet.soot, 0x2d2a3e];
  for (let i = 0; i + 1 < shares.length; i++) {
    const cuts = i % 2 ? [stations[0], ...stations.slice(1, -2).map((s, j) => (s + stations[j + 2]) / 2), stations.at(-1)!] : stations;
    for (let j = 0; j + 1 < cuts.length; j++) {
      const hue = hues[Math.floor(roll() * hues.length)],
        bare = roll() < (o.bare ?? 0);
      if (!bare) plate(b, skin, side, [cuts[j], cuts[j + 1], shares[i], shares[i + 1]], hue, { ...o, lift: (o.lift ?? 0.4) * (0.8 + 0.4 * roll()) });
    }
  }
}

// ---- Lines, blocks and small covers. All sizes are in metres.

export function seam(b: HullBuilder, skin: Skin, side: number, path: P2[], width: number, paint: number, o: { lift?: number; glow?: number; whole?: boolean } = {}) {
  const line = path.map(([s, v]): P2 => {
      const [a, y] = skin.place(s, v);
      return [a, side * y];
    }),
    w = (width * skin.m) / 2;
  const off = line.map((_, i): P2 => {
    const p = line[Math.max(0, i - 1)],
      q = line[Math.min(line.length - 1, i + 1)],
      d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    return [(-w * (q[1] - p[1])) / d, (w * (q[0] - p[0])) / d];
  });
  for (let i = 0; i + 1 < line.length; i++) {
    const [p, q, f, g] = [line[i], line[i + 1], off[i], off[i + 1]];
    skin.drape(b, [[p[0] + f[0], p[1] + f[1]], [q[0] + g[0], q[1] + g[1]], [q[0] - g[0], q[1] - g[1]], [p[0] - f[0], p[1] - f[1]]], (o.lift ?? 0.12) * skin.m, paint, o);
  }
}
// A block that stands on the skin and follows its slope.
export function stud(
  b: HullBuilder,
  skin: Skin,
  side: number,
  s: number,
  v: number,
  [long, across, high]: [number, number, number],
  paint: number,
  o: { glow?: number; top?: number; taper?: number; turn?: number } = {},
) {
  const { m } = skin,
    [a, y] = skin.place(s, v),
    c = Math.cos(o.turn ?? 0),
    d = Math.sin(o.turn ?? 0),
    k = o.taper ?? 0.8;
  const corner = (e: number, f: number, lift: number, q: number): Vec3 => {
    const l = (e * long * m * q) / 2,
      w = (f * across * m * q) / 2,
      p: P2 = [a + l * c - w * d, side * (y + l * d + w * c)];
    return spot([p[0], p[1], skin.z(p[0], p[1]) + skin.up * lift * m]);
  };
  const square = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const low = square.map(([e, f]) => corner(e, f, -0.3, 1)),
    top = square.map(([e, f]) => corner(e, f, high, k));
  for (let i = 0; i < 4; i++) b.quad(low[i], low[(i + 1) % 4], top[(i + 1) % 4], top[i], paint, o.glow);
  b.quad(top[0], top[1], top[2], top[3], o.top ?? paint, o.glow);
}
// The cover of one missile tube: a lozenge, so that no side of it lies square
// to a searcher ahead.
export function cell(b: HullBuilder, skin: Skin, side: number, s: number, v: number, r: number, paint: number, o: { lift?: number; long?: number } = {}) {
  const { m } = skin,
    [a, y] = skin.place(s, v),
    long = o.long ?? 1.25,
    lift = o.lift ?? 0.4;
  const lozenge = (k: number): P2[] => [[-long, 0], [0, 1], [long, 0], [0, -1]].map(([e, f]): P2 => [a + e * r * k * m, side * (y + f * r * k * m)]);
  skin.drape(b, lozenge(1.3), (lift + 0.08) * m, violet.groove);
  const low = lozenge(1).map(([p, q]) => spot([p, q, skin.z(p, q) + skin.up * lift * m])),
    top = lozenge(0.7).map(([p, q]) => spot([p, q, skin.z(p, q) + skin.up * (lift + 0.5) * m]));
  for (let i = 0; i < 4; i++) b.quad(low[i], low[(i + 1) % 4], top[(i + 1) % 4], top[i], paint);
  b.quad(top[0], top[1], top[2], top[3], paint);
}
// A point defence mount asleep: two lids over a slit, like the eye of a lizard.
export function lid(b: HullBuilder, skin: Skin, side: number, s: number, v: number, r: number, paint: number, o: { lift?: number; lit?: number } = {}) {
  const { m } = skin,
    [a, y] = skin.place(s, v),
    lift = o.lift ?? 0.4;
  const point = (e: number, f: number, h: number): Vec3 => {
    const p: P2 = [a + e * r * m, side * (y + f * r * m)];
    return spot([p[0], p[1], skin.z(p[0], p[1]) + skin.up * h * m]);
  };
  skin.drape(b, [[-1.7, 0], [-0.8, 1.15], [0.8, 1.15], [1.7, 0], [0.8, -1.15], [-0.8, -1.15]].map(([e, f]): P2 => [a + e * r * m, side * (y + f * r * m)]), (lift + 0.08) * m, violet.groove);
  for (const f of [-1, 1]) {
    const foot = [point(-1.4, f * 0.06, lift), point(-0.7, f, lift), point(0.7, f, lift), point(1.4, f * 0.06, lift)],
      brow = [point(-0.75, f * 0.2, lift + 0.36 * r), point(0.75, f * 0.2, lift + 0.36 * r)];
    b.quad(foot[1], foot[2], brow[1], brow[0], paint);
    b.quad(foot[0], foot[1], brow[0], foot[0], paint);
    b.quad(foot[2], foot[3], brow[1], foot[2], paint);
    b.quad(foot[0], brow[0], brow[1], foot[3], shade.coal);
  }
  if (o.lit) b.quad(point(-0.5, -0.12, lift + 0.2 * r), point(0.5, -0.12, lift + 0.2 * r), point(0.5, 0.12, lift + 0.2 * r), point(-0.5, 0.12, lift + 0.2 * r), o.lit, 0.7);
}
// Teeth along the hard edge. A straight edge a hundred metres long would shine
// like a mirror.
export function sawEdge(b: HullBuilder, top: Skin, belly: Skin, from: number, to: number, o: { tooth?: number; reach?: number; paint?: number; glow?: number; rim?: number } = {}) {
  const { tooth = 2.6, reach = 0.9, paint = violet.bruise, glow = 0.06 } = o,
    { m } = top,
    n = Math.max(1, Math.round((to - from) / (tooth * m)));
  const rim = (skin: Skin, s: number): P3 => {
    const [a, y] = skin.place(s, 1);
    const waist = ease(skin.make.knots, s)[4] ?? 0;
    return [a, y, waist + skin.up * (skin.make.lip ?? 1.2)];
  };
  // Follow the straight sides between the stations, as the facets do.
  const marks = top.make.stations;
  const straight = (skin: Skin, s: number): P3 => {
    let j = 0;
    while (j + 2 < marks.length && marks[j + 1] < s) j++;
    const t = (s - marks[j]) / (marks[j + 1] - marks[j]),
      [p, q] = [rim(skin, marks[j]), rim(skin, marks[j + 1])];
    return [lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)];
  };
  for (const side of [-1, 1]) {
    const flip = ([s, y, z]: P3): Vec3 => spot([s, side * y, z]);
    for (let j = 0; j + 1 < marks.length; j++)
      b.quad(flip(rim(top, marks[j])), flip(rim(top, marks[j + 1])), flip(rim(belly, marks[j + 1])), flip(rim(belly, marks[j])), o.rim ?? violet.edge, o.rim === undefined ? 0.1 : 0);
    for (let i = 0; i < n; i++) {
      const s0 = lerp(from, to, i / n),
        s1 = lerp(from, to, (i + 1) / n);
      const [a, c, d, e] = [straight(top, s0), straight(top, s1), straight(belly, s0), straight(belly, s1)],
        tip: P3 = [lerp(a[0], c[0], 0.72), lerp(a[1], c[1], 0.72) + reach * m, (a[2] + d[2]) / 2];
      b.quad(flip(a), flip(tip), flip(c), flip(a), paint, glow);
      b.quad(flip(d), flip(tip), flip(e), flip(d), paint, glow);
    }
  }
}
// The flat end of a hull, between its back and its belly at a station of both.
export function endFace(b: HullBuilder, top: Skin, belly: Skin, j: number, paint: number) {
  for (const side of [-1, 1]) {
    const line = (skin: Skin) => skin.row(j).map(([s, y, z]) => spot([s, side * y, z]));
    const [hi, lo] = [line(top), line(belly)],
      n = Math.max(hi.length, lo.length);
    const pick = (l: Vec3[], i: number) => l[Math.min(l.length - 1, i)];
    for (let i = 0; i + 1 < n; i++) b.quad(pick(hi, i), pick(hi, i + 1), pick(lo, i + 1), pick(lo, i), paint);
  }
}
// The front edge of a shell that lies over another: a wall down to the skin
// below it, with a dark gap at its foot.
export function brow(b: HullBuilder, over: Skin, under: Skin, paint: number, o: { deep?: number; j?: number } = {}) {
  const row = over.row(o.j ?? 0),
    deep = (o.deep ?? 1.5) * over.m;
  for (const side of [-1, 1])
    for (let i = 0; i + 1 < row.length; i++) {
      const [p, q] = [row[i], row[i + 1]];
      const foot = ([s, y]: P3): Vec3 => spot([s, side * y, Math.min(under.z(s, side * y) - deep, over.z(s, side * y))]);
      const top = ([s, y, z]: P3): Vec3 => spot([s, side * y, z]);
      b.quad(top(p), top(q), foot(q), foot(p), paint);
    }
}

// ---- Openings. Cut the hole with `open` first, lay the skin, then fill it.

export const corners = (skin: Skin, side: number, [s0, s1, v0, v1]: Area): P2[] =>
  ([[s0, v0], [s0, v1], [s1, v1], [s1, v0]] as P2[]).map(([s, v]) => {
    const [a, y] = skin.place(s, v);
    return [a, side * y];
  });
// Walls and a floor that follows the skin, `deep` metres down.
export function pit(b: HullBuilder, skin: Skin, hole: P2[], deep: number, wall: number, floor: number, o: { rise?: number; glow?: number; open?: number[] } = {}) {
  hole.forEach((p, i) => {
    if (!o.open?.includes(i)) skin.fence(b, [p, hole[(i + 1) % hole.length]], (o.rise ?? 0) * skin.m, -deep * skin.m, wall, { whole: true });
  });
  skin.drape(b, hole, -deep * skin.m, floor, { whole: true, glow: o.glow });
}
// A grating over the way out for waste heat: leaning slats with toothed edges,
// and a dull glow a long way down.
export function vent(b: HullBuilder, skin: Skin, side: number, area: Area, hole: P2[], slats: number, o: { deep?: number; glow?: number; paint?: number; teeth?: number; lit?: number } = {}) {
  const { m } = skin,
    deep = o.deep ?? 2,
    [s0, s1, v0, v1] = area,
    pitch = (s1 - s0) / slats,
    k = 2 * (o.teeth ?? 4);
  pit(b, skin, hole, deep, shade.coal, o.lit ?? shade.ember, { glow: o.glow ?? 0.25 });
  for (let i = 0; i < slats; i++) {
    const line = (s: number, sink: number) =>
      Array.from({ length: k + 1 }, (_, j): Vec3 => {
        const [a, y] = skin.place(s, lerp(v0, v1, j / k));
        return spot([a + (j % 2 ? pitch * 0.16 : 0), side * y, skin.z(a, side * y) - skin.up * sink * m]);
      });
    const s = s0 + i * pitch;
    b.patch([line(s + pitch * 0.84, deep * 0.55), line(s + pitch * 0.12, 0.05), line(s + pitch * 0.3, 0.05), line(s + pitch * 0.96, deep * 0.6)], o.paint ?? (i % 3 ? violet.dusk : violet.slate));
  }
  seam(b, skin, side, [[s0, v0], [s0, v1]], 0.5, violet.bruise, { lift: 0.5 });
  seam(b, skin, side, [[s1, v0], [s1, v1]], 0.5, violet.bruise, { lift: 0.5 });
}
// A long channel through points of the plan, for whatever is folded into it.
// It comes back as its holes, to be cut before the skin is laid.
export function channel(skin: Skin, side: number, path: P2[], width: number | number[]) {
  const line = path.map(([s, v]) => skin.place(s, v));
  const rim = line.map(([s, y], i) => {
    const p = line[Math.max(0, i - 1)],
      q = line[Math.min(line.length - 1, i + 1)],
      d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1,
      w = ((typeof width === 'number' ? width : width[i]) * skin.m) / 2;
    return [1, -1].map((e): P2 => [s - (e * w * (q[1] - p[1])) / d, side * (y + (e * w * (q[0] - p[0])) / d)]);
  });
  const holes = rim.slice(1).map((r, i) => skin.open([rim[i][0], r[0], r[1], rim[i][1]]));
  return { rim, holes, line: line.map(([s, y]): P2 => [s, side * y]) };
}
export type Channel = ReturnType<typeof channel>;
export function trough(b: HullBuilder, skin: Skin, { rim, holes }: Channel, deep: number, wall: number, floor: number, lip?: number) {
  for (const k of [0, 1]) skin.fence(b, rim.map((r) => r[k]), 0.45 * skin.m, -deep * skin.m, wall, { whole: true });
  for (const end of [rim[0], rim.at(-1)!]) skin.fence(b, [end[0], end[1]], 0.45 * skin.m, -deep * skin.m, wall, { whole: true });
  for (const hole of holes) skin.drape(b, hole, -deep * skin.m, floor, { whole: true });
  if (lip !== undefined)
    for (const k of [0, 1])
      for (let i = 0; i + 1 < rim.length; i++) {
        const out = (j: number): P2 => [lerp(rim[j][1 - k][0], rim[j][k][0], 1.14), lerp(rim[j][1 - k][1], rim[j][k][1], 1.14)];
        skin.drape(b, [rim[i][k], rim[i + 1][k], out(i + 1), out(i)], 0.5 * skin.m, lip, { whole: true });
      }
}
// A limb folded into its channel: a long bone with a ridge along its back.
// `girth` is its half width and how far the ridge stands from the skin.
export function bone(b: HullBuilder, skin: Skin, from: P2, to: P2, girth: number, paint: number, o: { ridge?: number; metal?: number; sink?: number } = {}) {
  const { m } = skin,
    long = Math.hypot(to[0] - from[0], to[1] - from[1]),
    d: P2 = [(to[0] - from[0]) / long, (to[1] - from[1]) / long],
    sink = o.sink ?? 1.4;
  const shape = [[0.02, 0.35], [0.09, 0.9], [0.2, 1], [0.6, 0.78], [0.86, 0.5], [0.94, 0.72], [0.99, 0.4]];
  const point = (t: number, e: number, lift: number): Vec3 => {
    const p: P2 = [from[0] + d[0] * long * t - d[1] * e * m, from[1] + d[1] * long * t + d[0] * e * m];
    return spot([p[0], p[1], skin.z(p[0], p[1]) + skin.up * lift * m]);
  };
  const rows = shape.map(([t, r]) => [point(t, -girth * r, -sink), point(t, 0, (o.ridge ?? 0.2) * r - 0.1), point(t, girth * r, -sink)]);
  for (let i = 0; i + 1 < rows.length; i++)
    for (const k of [0, 1]) b.quad(rows[i][k], rows[i + 1][k], rows[i + 1][k + 1], rows[i][k + 1], i === 0 || i > 3 ? (o.metal ?? violet.metal) : paint);
  for (const r of [rows[0], rows.at(-1)!]) b.quad(r[0], r[1], r[2], r[0], o.metal ?? violet.metal);
}

// ---- The covers of the guns.

// A cover hinged along its inner edge and swung up by `open` radians. The free
// edge has teeth that lap over the skin when it is shut. It is drawn shut and
// then turned, so shut and open are the same piece.
export function flap(b: HullBuilder, skin: Skin, side: number, area: Area, open: number, paint: number, o: { tooth?: number; thick?: number; under?: number; ribs?: number; lift?: number } = {}) {
  const { m } = skin,
    one = new HullBuilder(),
    [s0, s1, v0, v1] = area,
    [a, c, d, e] = corners(skin, side, area),
    lift = (o.lift ?? 0.5) * m,
    thick = (o.thick ?? 0.9) * m;
  const n = Math.max(2, Math.round((s1 - s0) / ((o.tooth ?? 5) * m))),
    bite = 1.6 * m;
  // The far side is a comb: triangles on the straight edge from c to d.
  const comb = Array.from({ length: n + 1 }, (_, i): P2 => [lerp(c[0], d[0], i / n), lerp(c[1], d[1], i / n)]);
  const teeth = comb.slice(1).map((p, i): P2 => [lerp(comb[i][0], p[0], 0.7), lerp(comb[i][1], p[1], 0.7) + side * bite]);
  const parts: P2[][] = [[a, c, d, e], ...teeth.map((t, i): P2[] => [comb[i], t, comb[i + 1]])];
  for (const part of parts) {
    skin.drape(one, part, lift, paint, { whole: true });
    skin.drape(one, part, lift - thick, o.under ?? shade.coal, { whole: true });
  }
  const free = comb.flatMap((p, i) => (i < n ? [p, teeth[i]] : [p]));
  skin.fence(one, [a, ...free, e, a], lift, lift - thick, violet.edge, { whole: true, glow: 0.05 });
  // A stiffener and a seam to every few metres of the inside and the outside.
  const ribs = o.ribs ?? Math.round((s1 - s0) / (9 * m));
  for (let i = 1; i < ribs; i++) {
    const s = lerp(s0, s1, i / ribs);
    const [p, q] = [skin.place(s, lerp(v0, v1, 0.04)), skin.place(s, lerp(v0, v1, 0.94))].map(([x, y]): P2 => [x, side * y]);
    const w = 0.35 * m;
    skin.drape(one, [[p[0] - w, p[1]], [p[0] + w, p[1]], [q[0] + w, q[1]], [q[0] - w, q[1]]], lift - thick - 0.8 * m, violet.metal, { whole: true });
    for (const k of [-w, w]) skin.fence(one, [[p[0] + k, p[1]], [q[0] + k, q[1]]], lift - thick, lift - thick - 0.8 * m, violet.bruise, { whole: true });
    if (i % 2) skin.drape(one, [[p[0] - w * 0.6, p[1]], [p[0] + w * 0.6, p[1]], [q[0] + w * 0.6, q[1]], [q[0] - w * 0.6, q[1]]], lift + 0.12 * m, violet.groove, { whole: true });
  }
  const [p, q] = [a, e].map(([s, y]) => new Vector3(...spot([s, y, skin.z(s, y)])));
  const axis = p.clone().sub(q).normalize();
  const turn = new Matrix4()
    .makeTranslation(p)
    .multiply(new Matrix4().makeRotationAxis(axis, side * skin.up * open))
    .multiply(new Matrix4().makeTranslation(p.clone().negate()));
  b.graft(one, turn);
  // Knuckles of the hinge stay with the ship.
  for (let i = 0; i < 5; i++) stud(b, skin, side, lerp(s0, s1, 0.08 + i * 0.21), v0, [2, 1, 0.9], violet.bruise);
}
// What the crew sees in an open well: frames and lamps along the inner wall,
// and the rams that hold the cover up.
export function fitOut(b: HullBuilder, skin: Skin, side: number, [s0, s1, v0, v1]: Area, o: { deep?: number; pitch?: number; reach?: number } = {}) {
  const { m } = skin,
    deep = o.deep ?? 9,
    n = Math.max(2, Math.round((s1 - s0 - 40) / ((o.pitch ?? 15) * m)));
  for (let i = 0; i <= n; i++) {
    const [a, q] = skin.place(lerp(s0 + 24, s1 - 14, i / n), v0),
      y = side * (q + m),
      z = skin.z(a, y);
    b.box(at(a), y * U, (z - (deep / 2) * m) * U, 1.2 * m * U, 0.8 * m * U, deep * m * U, violet.bruise);
    if (i < n) b.box(at(a + 6 * m), y * U, (z - 2.4 * m) * U, 2.4 * m * U, 0.4 * m * U, 0.45 * m * U, violet.glass, 0.9);
    if (i < n && i % 2) b.box(at(a + 6 * m), y * U, (z - 6 * m) * U, 4 * m * U, 0.6 * m * U, 2.6 * m * U, violet.slate);
  }
  for (const t of [0.14, 0.5, 0.86]) {
    const [a, q] = skin.place(lerp(s0, s1, t), lerp(v0, v1, 0.12)),
      top = skin.z(a, side * q),
      up = o.reach ?? 5;
    tube(b, [[a, side * q, top - 7 * m], [a, side * (q + 0.6 * up * m), top + up * m]], [1.1 * m, 0.7 * m], violet.metal, { n: 5 });
  }
}
// A gun lying in a well: a breech, a barrel in a cage of coils and the rails it
// slides on. It returns the bore. The coils show their light when it is awake.
export function coilgun(
  b: HullBuilder,
  y: number,
  z: number,
  { muzzle, breech, r, coils, lens = violet.glass, awake = false, m }: { muzzle: number; breech: number; r: number; coils: number; lens?: number; awake?: boolean; m: number },
): Vec3 {
  const long = breech - muzzle;
  turned(b, y, z, [[muzzle, r * 0.62], [muzzle, r], [muzzle + r * 2.4, r], [muzzle + r * 2.6, r * 0.74], [breech - long * 0.2, r * 0.86], [breech - long * 0.19, r * 1.3], [breech, r * 1.3]], violet.metal, { n: 8, cap: violet.bruise });
  turned(b, y, z, [[muzzle - 0.05, r * 0.6], [muzzle - 0.1, r * 0.5]], lens, { n: 8, glow: 1.5 });
  const box = (s0: number, s1: number, w: number, h0: number, h1: number, paint: number, glow = 0) =>
    b.box((at(s0) + at(s1)) / 2, y * U, ((h0 + h1) / 2) * U, (s1 - s0) * U, w * U, (h1 - h0) * U, paint, glow);
  for (let i = 0; i < coils; i++) {
    const s = lerp(muzzle + r * 4, breech - long * 0.24, i / Math.max(1, coils - 1)),
      k = i % 4 === 3 ? 1.75 : 1.45;
    box(s - r * 0.32, s + r * 0.32, r * 2 * k, z - r * k, z + r * k, i % 4 === 3 ? violet.metal : violet.bruise);
  }
  // Two bus bars over the coils and a cradle under them.
  for (const e of [-1, 1]) {
    const w = r * 0.32;
    b.box((at(muzzle + r * 4) + at(breech - long * 0.1)) / 2, (y + e * r * 0.8) * U, (z + r * 1.62) * U, (long * 0.9 - r * 4) * U, w * U, w * U, lens, awake ? 1.1 : 0.12);
    b.box((at(muzzle + r * 5) + at(breech)) / 2, (y + e * r * 1.1) * U, (z - r * 1.9) * U, (long - r * 5) * U, r * 0.5 * U, r * 0.6 * U, shade.metal);
  }
  box(breech - long * 0.17, breech - long * 0.03, r * 3.6, z - r * 1.9, z + r * 1.5, violet.bruise);
  box(breech - long * 0.14, breech - long * 0.06, r * 2.2, z + r * 1.5, z + r * 2, violet.slate);
  for (const e of [-1, 1]) box(breech - long * 0.13 + e * 0.9 * m, breech - long * 0.13 + e * 0.9 * m + 0.5 * m, r * 1.6, z + r * 2, z + r * 2.05, lens, awake ? 1.2 : 0.3);
  return [at(muzzle) + 0.1, y * U, z * U];
}

// A maser in the same kind of well: a fat tube with cooling fins, a lens for a
// mouth and three pipes that feed it cold.
export function maserTube(b: HullBuilder, y: number, z: number, { muzzle, breech, r, awake = false, m }: { muzzle: number; breech: number; r: number; awake?: boolean; m: number }): Vec3 {
  const long = breech - muzzle;
  turned(b, y, z, [[muzzle, r * 0.72], [muzzle, r * 1.05], [muzzle + r * 1.6, r * 1.05], [muzzle + r * 1.8, r * 0.78], [muzzle + long * 0.3, r * 0.78], [muzzle + long * 0.34, r], [breech - r, r], [breech, r * 0.6]], violet.metal, { n: 10, cap: violet.bruise });
  turned(b, y, z, [[muzzle - 0.05, r * 0.7], [muzzle - 0.4 * m, r * 0.3]], violet.glass, { n: 10, glow: awake ? 1.9 : 1.2 });
  const fins = Math.round((long * 0.3) / (0.9 * m));
  for (let i = 0; i < fins; i++) {
    const s = lerp(muzzle + long * 0.4, breech - long * 0.12, i / (fins - 1));
    turned(b, y, z, [[s, r * 0.9], [s, r * 1.34], [s + 0.3 * m, r * 1.34], [s + 0.3 * m, r * 0.9]], i % 3 ? violet.bruise : violet.slate, { n: 8 });
  }
  for (const [e, h] of [[-1.45, 0.3], [1.45, 0.3], [0, 1.5]]) {
    const x = (at(muzzle + long * 0.32) + at(breech)) / 2;
    b.box(x, (y + e * r) * U, (z + h * r) * U, long * 0.68 * U, r * 0.24 * U, r * 0.24 * U, h > 1 ? violet.glass : violet.metal, h > 1 ? (awake ? 1.1 : 0.25) : 0);
  }
  return [at(muzzle - 0.4 * m) + 0.1, y * U, z * U];
}

// Narrow eyes: a slot in the brow with panes of dark glass set back in it. The
// slot is a channel, opened before the skin was laid.
export function slit(b: HullBuilder, skin: Skin, cut: Channel, o: { deep?: number; glow?: number; pane?: number; paint?: number } = {}) {
  const { m, up } = skin,
    deep = o.deep ?? 1.1;
  trough(b, skin, cut, deep, shade.coal, shade.coal, violet.bruise);
  const at3 = ([s, y]: P2, sink: number) => spot([s, y, skin.z(s, y) - up * sink * m]);
  const mix = (p: P2, q: P2, t: number): P2 => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
  for (let i = 0; i + 1 < cut.rim.length; i++) {
    const [a, c] = [cut.rim[i], cut.rim[i + 1]],
      n = Math.max(1, Math.round(Math.hypot(c[0][0] - a[0][0], c[0][1] - a[0][1]) / ((o.pane ?? 2) * m)));
    for (let k = 0; k < n; k++) {
      const [t, u] = [(k + 0.06) / n, (k + 0.94) / n];
      const p = [mix(a[0], c[0], t), mix(a[0], c[0], u), mix(a[1], c[1], u), mix(a[1], c[1], t)];
      const inner = p.map((q, j) => mix(q, p[3 - j], 0.14));
      // Each pane leans back, so that it looks ahead and not up.
      const front = inner[0][0] < inner[3][0] ? [deep * 0.75, deep * 0.75, 0.15, 0.15] : [0.15, 0.15, deep * 0.75, deep * 0.75];
      b.quad(at3(inner[0], front[0]), at3(inner[1], front[1]), at3(inner[2], front[2]), at3(inner[3], front[3]), o.paint ?? violet.glass, o.glow ?? 0.5);
    }
  }
}

// A round pit that listens: three steps down to a lens under twelve dark
// petals. It is one of the few round things on these ships.
export const ear = (skin: Skin, side: number, s: number, v: number, r: number): P2[] => {
  const [a, y] = skin.place(s, v);
  return skin.open(Array.from({ length: 12 }, (_, i): P2 => [a + r * skin.m * Math.cos((i * Math.PI) / 6), side * (y + r * skin.m * Math.sin((i * Math.PI) / 6))]));
};
export function listener(b: HullBuilder, skin: Skin, hole: P2[], o: { deep?: number; lit?: number } = {}) {
  const { m, up } = skin,
    deep = o.deep ?? 3.2,
    mid: P2 = [hole.reduce((q, p) => q + p[0], 0) / hole.length, hole.reduce((q, p) => q + p[1], 0) / hole.length];
  const ring = (k: number, sink: number) =>
    hole.map(([s, y]): Vec3 => {
      const p: P2 = [lerp(mid[0], s, k), lerp(mid[1], y, k)];
      return spot([p[0], p[1], skin.z(...p) - up * sink * m]);
    });
  const step = (from: Vec3[], to: Vec3[], paint: number, glow = 0) => from.forEach((p, i) => b.quad(p, from[(i + 1) % 12], to[(i + 1) % 12], to[i], paint, glow));
  const rows: [Vec3[], number][] = [[ring(1.16, -0.1), 0], [ring(1.08, -1), violet.slate], [ring(1, -1), violet.bruise], [ring(0.96, deep * 0.3), shade.coal], [ring(0.8, deep * 0.3), violet.dusk], [ring(0.76, deep * 0.65), shade.coal], [ring(0.58, deep * 0.65), violet.soot], [ring(0.54, deep), shade.coal], [ring(0.02, deep), violet.groove]];
  for (let j = 1; j < rows.length; j++) step(rows[j - 1][0], rows[j][0], rows[j][1]);
  // The lens, and petals that can close over it.
  const domed = [ring(0.36, deep), ring(0.3, deep * 0.66), ring(0.14, deep * 0.5), ring(0.01, deep * 0.46)];
  for (let j = 1; j < domed.length; j++) step(domed[j - 1], domed[j], violet.glass, o.lit ?? 0.35);
  const [far, near, low] = [ring(0.94, deep * 0.24), ring(0.44, deep * 0.62), ring(0.92, deep * 0.5)];
  for (let i = 0; i < 12; i += 1) {
    const k = (i + 1) % 12;
    const between = (l: Vec3[], u: number) => l[i].map((q, d) => lerp(q, l[k][d], u)) as Vec3;
    b.quad(between(far, 0.12), between(far, 0.88), between(near, 0.5), between(far, 0.12), i % 3 ? violet.bruise : shade.metal);
    b.quad(between(far, 0.88), between(low, 0.88), between(near, 0.5), between(far, 0.88), shade.coal);
  }
}

// ---- The docking place.

// A collar in a well with an iris round it. Shut, the iris hides the collar.
// It is drawn open, for a ship that expects a clamp. The well must be open to
// the belly before the skin is laid: call `eye` for that.
export const eye = (skin: Skin, s: number): P2[] =>
  skin.open(Array.from({ length: 8 }, (_, i): P2 => {
    const a = ((i + 0.5) * Math.PI) / 4,
      r = 14.6 * skin.m;
    return [s + r * Math.cos(a), r * Math.sin(a)];
  }));
export function dock(b: HullBuilder, skin: Skin, s: number, o: { paint?: number; metal?: number; lit?: number } = {}) {
  const { m, up } = skin,
    size = gauge(skin.make.metres),
    z = skin.z(s, 0);
  const ring = (n: number, r: number, lift: number, from = 0.5) =>
    Array.from({ length: n }, (_, i): Vec3 => {
      const a = ((i + from) * 2 * Math.PI) / n;
      return spot([s + r * m * Math.cos(a), r * m * Math.sin(a), z + up * lift * m]);
    });
  // The well: a flat floor with a step in it, and walls down from the skin.
  const rim = Array.from({ length: 8 }, (_, i): Vec3 => {
    const a = ((i + 0.5) * Math.PI) / 4,
      p: P2 = [s + 14.6 * m * Math.cos(a), 14.6 * m * Math.sin(a)];
    return spot([p[0], p[1], skin.z(...p) + up * 0.6 * m]);
  });
  const wall = [rim, ring(8, 14.6, -3.4), ring(8, 11.4, -3.4), ring(8, 11.2, -4.6), ring(8, 8.4, -4.6)];
  for (let j = 0; j + 1 < wall.length; j++)
    for (let i = 0; i < 8; i++) b.quad(wall[j][i], wall[j][(i + 1) % 8], wall[j + 1][(i + 1) % 8], wall[j + 1][i], [violet.bruise, violet.groove, violet.dusk, violet.groove][j]);
  // A raised coaming round the hole.
  const lip = Array.from({ length: 8 }, (_, i) => {
    const a = ((i + 0.5) * Math.PI) / 4,
      p: P2 = [s + 16.2 * m * Math.cos(a), 16.2 * m * Math.sin(a)];
    return spot([p[0], p[1], skin.z(...p) + up * 0.2 * m]);
  });
  for (let i = 0; i < 8; i++) b.quad(rim[i], rim[(i + 1) % 8], lip[(i + 1) % 8], lip[i], violet.slate);
  // Eight leaves of the iris, drawn back until only their toothed ends show.
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4,
      [c, d] = [Math.cos(a), Math.sin(a)];
    const p = (r: number, w: number, lift: number): Vec3 => spot([s + (r * c - w * d) * m, (r * d + w * c) * m, z + up * lift * m]);
    const k = i % 2 ? -0.5 : -1;
    b.quad(p(14.2, -5.6, k), p(14.2, 5.6, k), p(12.1, 4.6, k - 0.3), p(12.1, -4.6, k - 0.3), i % 2 ? violet.slate : violet.dusk);
    for (const w of [-3.1, 0, 3.1]) b.quad(p(12.1, w - 1.5, k - 0.3), p(11, w, k - 0.45), p(12.1, w + 1.5, k - 0.3), p(12.1, w - 1.5, k - 0.3), violet.edge, 0.05);
    b.quad(p(12.1, -4.6, k - 0.3), p(12.1, 4.6, k - 0.3), p(12.1, 4.6, k - 0.7), p(12.1, -4.6, k - 0.7), shade.coal);
    // Four latches and four shaded lamps that only a pilot below can see.
    if (i % 2) b.box(...p(10, 0, -3.8), 1.6 * m * U, 1.6 * m * U, 1.8 * m * U, violet.metal);
    else b.quad(p(10.6, -0.9, -4.5), p(10.6, 0.9, -4.5), p(9.4, 0.9, -4.5), p(9.4, -0.9, -4.5), violet.glass, 1.3);
  }
  // The face of the collar stands a hand's breadth outside the skin.
  const base = z + up * (0.9 * m - size * 0.36);
  collar(b, s, 0, base, size, [0, up], o.metal ?? violet.metal, o.lit ?? violet.glass);
  // Ribs down the side of the collar, on which it slides in and out.
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * Math.PI) / 4,
      [c, d] = [Math.cos(a), Math.sin(a)];
    const p = (r: number, w: number, lift: number): Vec3 => spot([s + (r * c - w * d) * m, (r * d + w * c) * m, z + up * lift * m]);
    b.quad(p(8.3, -0.5, -4.6), p(8.3, 0.5, -4.6), p(8.3, 0.5, -0.4), p(8.3, -0.5, -0.4), shade.coal);
  }
}

// ---- The way out for the drives.

// One flat slot with a row of leaning vanes in it and a toothed awning over it,
// so that the light is seen only from dead astern. The slot runs out to a point
// at each side and its mouth is swept like a V. It ends at station 1000.
export function gill(
  b: HullBuilder,
  o: { m: number; s0: number; half: number; root?: number; z: number; high: number; vanes: number; bars?: number[]; glow: number; core: number; teeth: number; sweep?: number },
) {
  const { m, s0, half, z, high, vanes, glow, core, teeth, sweep = 0.3 } = o,
    end = 1000 - 4 * m,
    lip = 0.9 * m,
    fall = (y: number) => -sweep * Math.abs(y);
  // Points on the outline, from the port tip over the top. The mouth keeps its
  // height for most of the way and then closes to the tip.
  const across = [1, 0.86, 0.45, 0, -0.45, -0.86, -1],
    tall = (v: number) => (Math.abs(v) > 0.99 ? 0 : 1 - 0.12 * v * v);
  const mouth = (s: number, inset: number, w = half): Vec3[] =>
    [1, -1].flatMap((d) => (d > 0 ? across : across.slice(1, -1).toReversed()).map((v): Vec3 => {
      const y = v * (w - inset * 2.6);
      return spot([s + fall(y), y, z + d * tall(v) * Math.max(0.1, high / 2 - inset)]);
    }));
  b.loft([mouth(s0 - 12 * m, -0.5 * m, o.root ?? half), mouth(lerp(s0, end, 0.4), 0), mouth(end, 0), mouth(end, lip), mouth(lerp(s0, end, 0.35), lip * 1.5)], violet.bruise, violet.groove);
  const bed = lerp(s0, end, 0.4);
  const light = (s: number, w: number, h: number, paint: number, shine: number) => {
    const row = (d: number) => across.map((v): Vec3 => spot([s + fall(v * w), v * w, z + d * h * tall(v)]));
    b.patch([row(1), row(-1)], paint, shine);
  };
  light(bed, half - lip * 4, high / 2 - lip * 1.4, glow, 1.35);
  light(bed + 0.5 * m, half * 0.8, high * 0.13, core, 2.1);
  // Each vane leans, so the light shows from below and hides from above.
  const pitch = (high - 2 * lip) / vanes;
  for (let i = 0; i < vanes; i++) {
    const v = z - high / 2 + lip + (i + 0.5) * pitch,
      w = (half - lip * 3) * (1 - 0.1 * (Math.abs(v - z) / (high / 2))),
      n = Math.max(4, Math.round(w / (2.2 * m))) * 2;
    const line = (s: number, up: number, jag = 0) =>
      Array.from({ length: n + 1 }, (_, k): Vec3 => {
        const y = lerp(-w, w, k / n);
        return spot([s + fall(y) - (k % 2 ? jag : 0), y, v + up]);
      });
    b.patch([line(lerp(s0, end, 0.58), pitch * 0.34), line(end - 0.6, -pitch * 0.1, m), line(end - 0.6, -pitch * 0.28, m), line(lerp(s0, end, 0.58), pitch * 0.12)], i % 2 ? violet.soot : violet.dusk);
  }
  for (const y of o.bars ?? []) {
    const h = high / 2 - lip * 0.5;
    const rib = (s: number, w: number): Vec3[] => ([[y - w, -h], [y + w, -h], [y + w, h], [y - w, h]] as P2[]).map(([p, q]) => spot([s + fall(y), p, z + q]));
    b.loft([rib(bed, 0.7 * m), rib(end - 1.6 * m, 0.9 * m), rib(end + 0.1 * m, 0.25 * m)], violet.bruise);
  }
  // The awning, and a shorter sill under the slot.
  for (const [d, reach, n] of [[1, 1000, teeth], [-1, 1000 - 2 * m, teeth * 2]]) {
    const w = half * 0.88,
      k2 = 2 * n;
    const at2 = (k: number) => lerp(-w, w, k / k2);
    const top = (v: number, lift: number) => z + d * ((high / 2) * tall(v / half) + lift);
    const row = (lift: number) => Array.from({ length: k2 + 1 }, (_, k): Vec3 => spot([reach + fall(at2(k)) - ((k + n) % 2 ? (d > 0 ? 2.6 : 1.3) * m : 0), at2(k), top(at2(k), lift)]));
    const back = (lift: number) => Array.from({ length: k2 + 1 }, (_, k): Vec3 => spot([lerp(s0, end, 0.2) + fall(at2(k)), at2(k), top(at2(k), lift)]));
    b.patch([back(1.3 * m), row(0.6 * m)], d > 0 ? violet.slate : violet.dusk);
    b.patch([back(-0.1 * m), row(0)], shade.coal);
    b.patch([row(0.6 * m), row(0)], violet.edge, 0.05);
    b.patch([back(1.3 * m), back(-0.1 * m)], violet.bruise);
    for (const k of [0, k2]) b.quad(back(1.3 * m)[k], row(0.6 * m)[k], row(0)[k], back(-0.1 * m)[k], violet.bruise);
    // Seams from the root of the awning to its teeth.
    for (let k = 2; k < k2; k += 4) {
      const [p, q] = [back(1.36 * m)[k], row(0.66 * m)[k]],
        e = 0.2 * m * U;
      b.quad([p[0], p[1] - e, p[2]], [q[0], q[1] - e, q[2]], [q[0], q[1] + e, q[2]], [p[0], p[1] + e, p[2]], violet.groove);
    }
  }
}

// ---- The finished mesh.

// The builder lays a triangle down as a quad with two corners in one place.
// Drop the empty half of each, for the plates here are cut into many.
export function done(b: HullBuilder, bores: Vec3[] = []): BufferGeometry {
  const mesh = finish(b, bores),
    at3 = mesh.attributes.position.array,
    old = mesh.index!.array,
    keep: number[] = [];
  const same = (p: number, q: number) => Math.abs(at3[3 * p] - at3[3 * q]) + Math.abs(at3[3 * p + 1] - at3[3 * q + 1]) + Math.abs(at3[3 * p + 2] - at3[3 * q + 2]) < 1e-6;
  for (let i = 0; i < old.length; i += 3) {
    const [p, q, r] = [old[i], old[i + 1], old[i + 2]];
    if (!same(p, q) && !same(q, r) && !same(r, p)) keep.push(p, q, r);
  }
  mesh.setIndex(keep);
  return mesh;
}
