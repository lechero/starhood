import { ShapeUtils, Vector2 } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import { layout, sizeMetres, type Hardpoint, type MountRow } from '../../lib/fitting/hardpoints';
import { partById } from '../../lib/fitting/components';
import { random } from '../../lib/world/random';
import { HullBuilder } from '../aurora/mesh';
import { ringRadius } from '../fitting/shapes';
import { ease, sides, stops, type P2 } from '../hull-kit';

// The secret yard of the black ships. Flat faces that meet in hard edges, two
// shells closed over a groove, plates laid from bow to stern like feathers,
// claws, and long spines that point aft. docs/black-ship/art-direction.md has
// the reasons.
//
// Every length is in true metres, because a door and a gun are the same size
// on a frigate and on the flagship. Stations are metres aft of the bow, y is
// to port and z is up. What is drawn to port is drawn to starboard as well.

/** docs/black-ship/art-direction.md, section 1. Black on black shows nothing,
 * so every plate ends in a thin line of `rim`. */
export const night = 0x07080b,
  slate = 0x14171d,
  rim = 0x232832,
  ember = 0xff8a3c;
/** What burns in a drive, and its hot core. */
export type Light = { glow: number; core: number };
export const violet: Light = { glow: 0x7a5cff, core: 0xd9d0ff },
  ice: Light = { glow: 0x5fb4ff, core: 0xe2f2ff },
  teal: Light = { glow: 0x4fd6cf, core: 0xdcfffb };

/** A hull in hand: its builder, and hull units to the metre. */
export type Yard = { b: HullBuilder; u: number };
export const yard = (metres: number): Yard => ({ b: new HullBuilder(), u: 400 / metres });
const put = ({ u }: Yard, s: number, y: number, z: number): Vec3 => [200 - s * u, y * u, z * u];

// ── Forms ───────────────────────────────────────────────────────────────

/** A body with hard edges. A knot is a station, then y and z of every corner of
 * the port half, from the middle of the keel round to the middle of the crown.
 * A closed form is a thing of its own that stands off the middle, such as a claw. */
export type Form = { knots: number[][]; closed?: boolean };
const corners = ({ knots }: Form, s: number): P2[] => {
  const row = ease(knots, s);
  return Array.from({ length: (row.length - 1) / 2 }, (_, i): P2 => [row[1 + 2 * i], row[2 + 2 * i]]);
};
const faceCount = (form: Form) => (form.knots[0].length - 1) / 2 - (form.closed ? 0 : 1);
/** A point of one face: a share of the way across it, and so far off it. */
export function pointOf(form: Form, s: number, face: number, share: number, lift = 0): P2 {
  const ring = corners(form, s),
    a = ring[face],
    c = ring[(face + 1) % ring.length];
  const [dy, dz] = [c[0] - a[0], c[1] - a[1]],
    d = Math.hypot(dy, dz) || 1;
  return [a[0] + dy * share + (dz / d) * lift, a[1] + dz * share - (dy / d) * lift];
}

/** Two shells that close over a groove, like a beak or the wing case of a
 * beetle. Faces from the keel: 0 keel, 1 lower flank, 2 to 4 groove, 5 upper
 * flank, 6 deck. The knot is a station, half the keel and its height, half the
 * beam and the height of the groove, then half the deck and its height. */
export const shells = (groove: number, rows: number[][]): Form => ({
  knots: rows.map(([s, keel, bottom, half, waist, deck, top]) => {
    const g = groove / 2,
      deep = Math.min(groove * 1.1, half * 0.3);
    return [s, 0, bottom, keel, bottom, half - g * 0.7, waist - g, half - deep, waist - g * 0.5, half - deep, waist + g * 0.5, half, waist + g, deck, top, 0, top]; // prettier-ignore
  }),
});
/** A plate as thick as a deck, laid on another body: a station, half its foot,
 * half its roof, and the heights of both. With the roof below the foot it hangs
 * under the keel. Faces: 0 flank, 1 roof, and the other way round below. */
export const tier = (rows: number[][]): Form => ({
  knots: rows.map(([s, foot, roof, low, high]) =>
    high >= low ? [s, foot, low, roof, high, 0, high] : [s, 0, high, roof, high, foot, low],
  ),
});
/** A claw on the flank: a station, its inner and its outer edge, the height of
 * the edges, and its top and bottom. Faces: 0 belly, 1 lower flank, 2 upper
 * flank, 3 back, 4 and 5 the side that looks at the hull. */
export const claw = (rows: number[][]): Form => ({
  closed: true,
  knots: rows.map(([s, inner, outer, edge, top, bottom]) => {
    const w = outer - inner;
    return [s, inner + 0.26 * w, bottom, inner + 0.62 * w, bottom * 0.94 + edge * 0.06, outer, edge, inner + 0.62 * w, top, inner + 0.26 * w, top * 0.94 + edge * 0.06, inner, edge]; // prettier-ignore
  }),
});

/** A wing or a fin that leaves the hull at any angle: a station, y and z of its
 * root, y and z of its edge, and how thick it is. Faces as on a claw. */
export const vane = (rows: number[][]): Form => ({
  closed: true,
  knots: rows.map(([s, y0, z0, y1, z1, thick]) => {
    const [dy, dz] = [y1 - y0, z1 - z0],
      d = Math.hypot(dy, dz) || 1;
    const at = (t: number, side: number) => [y0 + dy * t - (dz / d) * side * thick * 0.5, z0 + dz * t + (dy / d) * side * thick * 0.5]; // prettier-ignore
    return [s, ...at(0.24, -1), ...at(0.6, -0.8), y1, z1, ...at(0.6, 0.8), ...at(0.24, 1), y0, z0];
  }),
});

const polygon = (b: HullBuilder, contour: Vec3[], flat: P2[], tint: number, hole?: { ring: Vec3[]; flat: P2[] }) => {
  const plane = (ring: P2[]) => ring.map(([y, z]) => new Vector2(y, z)),
    all = [...contour, ...(hole?.ring ?? [])];
  for (const [i, j, k] of ShapeUtils.triangulateShape(plane(flat), hole ? [plane(hole.flat)] : []))
    b.quad(all[i], all[j], all[k], all[k], tint);
};
/** Lay a form with a crease along every edge. Its ends are closed with flat
 * walls. A bore leaves a round hole in the bow, at a height and of a radius. */
export function lay(
  h: Yard,
  form: Form,
  o: { step?: number; tint?: number | ((face: number) => number); cap?: number; bore?: [z: number, r: number] } = {},
) {
  const { b } = h,
    { tint = night, cap = night } = o;
  const marks = stops(form.knots, o.step ?? 40),
    rings = marks.map((s) => corners(form, s));
  for (const side of form.closed ? sides : [1, -1])
    for (let i = 0; i < faceCount(form); i++)
      b.patch(
        rings.map((ring, j) => [ring[i], ring[(i + 1) % ring.length]].map(([y, z]) => put(h, marks[j], side * y, z))),
        typeof tint === 'number' ? tint : tint(i),
      );
  for (const j of [0, rings.length - 1]) {
    const wall = (outline: P2[], bore?: [number, number]) => {
      const hole = bore && Array.from({ length: 24 }, (_, i): P2 => [bore[1] * Math.cos((i * Math.PI) / 12), bore[0] + bore[1] * Math.sin((i * Math.PI) / 12)]); // prettier-ignore
      const stand = (ring: P2[]) => ring.map(([y, z]) => put(h, marks[j], y, z));
      polygon(b, stand(outline), outline, cap, hole && { ring: stand(hole), flat: hole });
    };
    if (form.closed) for (const side of sides) wall(rings[j].map(([y, z]): P2 => [side * y, z]));
    else wall([...rings[j], ...rings[j].slice(1, -1).map(([y, z]): P2 => [-y, z]).reverse()], j ? undefined : o.bore); // prettier-ignore
  }
}

/** The thin raised line along one corner of a form that catches a star. */
export function edge(h: Yard, form: Form, corner: number, [from, to]: P2, wide: number, step = 40) {
  const rows = stops([[from], [to]], step).map((s) => {
    const ring = corners(form, s),
      n = ring.length,
      p = ring[corner],
      reach = (q: P2): P2 => {
        const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1,
          t = Math.min(wide / d, 0.8);
        return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      },
      a = reach(ring[(corner + n - 1) % n]),
      c = reach(ring[(corner + 1) % n]);
    // Out along the corner, away from the middle of its two neighbors.
    const [y, z] = [p[0] - (a[0] + c[0]) / 2, p[1] - (a[1] + c[1]) / 2],
      d = Math.hypot(y, z) || 1,
      out = wide * 0.22;
    return { s, line: [a, [p[0] + (y / d) * out, p[1] + (z / d) * out] as P2, c] };
  });
  for (const side of sides)
    for (const k of [0, 1])
      h.b.patch(rows.map(({ s, line }) => [line[k], line[k + 1]].map(([y, z]) => put(h, s, side * y, z))), rim); // prettier-ignore
}

export type Feathers = {
  /** The same seed lays the same plates. */
  seed: string;
  from: number;
  to: number;
  /** Mean length and width of a plate, and how high its after edge stands. */
  long: number;
  wide: number;
  lift: number;
  /** True where nothing needs to lie, because something else covers it. */
  skip?: (s: number, y: number, z: number) => boolean;
};
/** Plates over some faces of a form. Each begins flush with the hull under the
 * plate before it and ends in a raised, pointed edge toward the stern. */
export function feathers(h: Yard, form: Form, faces: number[], o: Feathers) {
  const { b } = h,
    { from, to, long, wide, lift } = o,
    low = Math.max(lift * 0.12, 0.05 / h.u),
    gap = wide * 0.02;
  for (const face of faces) {
    const roll = random(`${o.seed}-${face}`);
    const width = (s: number) => {
      const [a, c] = [pointOf(form, s, face, 0), pointOf(form, s, face, 1)];
      return Math.hypot(c[0] - a[0], c[1] - a[1]);
    };
    let s0 = from;
    for (let row = 0; s0 < to - long * 0.3; row++) {
      const s1 = Math.min(to, s0 + long * (0.7 + 0.6 * roll())),
        across = width((s0 + s1) / 2),
        n = Math.max(1, Math.round(across / wide));
      // Every other row is moved over by half a plate, so no joint runs on.
      const marks = row % 2 ? [0, ...Array.from({ length: n }, (_, i) => (i + 0.5) / n), 1] : Array.from({ length: n + 1 }, (_, i) => i / n); // prettier-ignore
      for (let i = 1; i < marks.length; i++) {
        const t0 = marks[i - 1] + gap / across,
          t1 = marks[i] - gap / across,
          middle = (t0 + t1) / 2,
          rise = lift * (0.7 + 0.5 * roll()),
          tint = roll() < 0.2 ? slate : night;
        if (o.skip?.((s0 + s1) / 2, ...pointOf(form, (s0 + s1) / 2, face, middle))) continue;
        const point = Math.min((t1 - t0) * across * 0.55, (s1 - s0) * 0.35);
        // A row of the plate, a share of the way to its after edge.
        const line = (v: number, side: number, off = low + (rise - low) * v) =>
          [t0, middle, t1].map((t, k) => {
            const s = Math.min(s0 + (s1 - s0) * v + (k === 1 ? point * v : 0), form.knots.at(-1)![0]),
              [y, z] = pointOf(form, s, face, t, off);
            return put(h, s, side * y, z);
          });
        const strip = 1 - Math.min(0.12, (lift * 0.8) / (s1 - s0));
        for (const side of sides) {
          const [a, m, e, f] = [0, 0.5, strip, 1].map((v) => line(v, side)),
            foot = line(1, side, -0.2 * lift);
          b.patch([a, m, e], tint);
          b.patch([e, f], rim);
          b.patch([f, foot], rim);
          for (const k of [0, 2]) b.quad(a[k], f[k], foot[k], line(0, side, -0.2 * lift)[k], tint);
        }
      }
      s0 = s1;
    }
  }
}

/** Square tiles of reactive armor, a hand's breadth apart in rows. They hide
 * nothing and are cheap to draw, so the largest hulls wear them. */
export function tiles(h: Yard, form: Form, faces: number[], o: Feathers) {
  for (const face of faces) {
    const roll = random(`${o.seed}-${face}`),
      rows = Math.max(1, Math.round((o.to - o.from) / o.long));
    for (let row = 0; row < rows; row++) {
      const [s0, s1] = [0.04, 0.96].map((v) => o.from + ((o.to - o.from) * (row + v)) / rows),
        middle = (s0 + s1) / 2,
        [a, c] = [pointOf(form, middle, face, 0), pointOf(form, middle, face, 1)],
        n = Math.max(1, Math.round(Math.hypot(c[0] - a[0], c[1] - a[1]) / o.wide));
      for (let i = 0; i < n; i++) {
        const rise = o.lift * [0.6, 1, 1, 1.3][Math.floor(roll() * 4)],
          tint = roll() < 0.22 ? slate : night,
          [t0, t1] = [(i + 0.05) / n, (i + 0.95) / n];
        if (o.skip?.(middle, ...pointOf(form, middle, face, (t0 + t1) / 2))) continue;
        for (const side of sides) {
          const [low, top] = [-o.lift * 0.4, rise].map((off) =>
            [[s0, t0], [s0, t1], [s1, t1], [s1, t0]].map(([s, t]) => {
              const [y, z] = pointOf(form, s, face, t, off);
              return put(h, s, side * y, z);
            }),
          ); // prettier-ignore
          h.b.quad(top[0], top[1], top[2], top[3], tint);
          for (let e = 0; e < 4; e++) h.b.quad(low[e], low[(e + 1) % 4], top[(e + 1) % 4], top[e], e === 2 ? rim : night); // prettier-ignore
        }
      }
    }
  }
}

// ── Spines ──────────────────────────────────────────────────────────────

/** A long spine that points aft: a root, a point that bends it and a tip, each
 * as station, y and z, and half its height at the root. It is thin across and
 * steps down three times, as if drawn out of its own sheath. */
export function spine(h: Yard, [root, bend, tip]: [P3, P3, P3], r: number, rows = 14) {
  const path = (t: number): P3 =>
    root.map((v, i) => (1 - t) ** 2 * v + 2 * t * (1 - t) * bend[i] + t * t * tip[i]) as P3;
  // Joints between the sheaths, where the spine becomes thinner at once.
  const joints = [0.16, 0.34, 0.54];
  const marks = [...Array.from({ length: rows + 1 }, (_, i) => i / rows), ...joints.flatMap((t) => [t, t + 1e-4])]
    .sort((a, b) => a - b)
    .filter((t, i, all) => !i || t - all[i - 1] > 1e-5);
  const section = (t: number, side: number) => {
    const p = path(t),
      steps = joints.filter((j) => t > j).length,
      last = [0, ...joints][steps],
      // Each sheath widens a little toward its own end.
      size = r * (1 - t) ** 0.8 * (1 - 0.1 * steps) * (1 + 0.5 * (t - last)),
      a = size * 0.55;
    const ring: P2[] = [[a * 0.16, -size], [a, -size * 0.1], [a * 0.16, size], [-a * 0.16, size], [-a, -size * 0.1], [-a * 0.16, -size]]; // prettier-ignore
    return ring.map(([y, z]) => put(h, p[0], side * (p[1] + y), p[2] + z));
  };
  for (const side of sides) {
    const rings = marks.map((t) => section(t, side));
    for (let i = 0; i < 6; i++)
      h.b.patch(rings.map((ring) => [ring[i], ring[(i + 1) % 6]]), i === 2 ? rim : i === 1 || i === 3 ? slate : night); // prettier-ignore
  }
}
type P3 = [s: number, y: number, z: number];

/** A fin with a sharp edge ahead and astern. Its root and its tip are each a
 * leading and a trailing station, y and z. It grows thinner in two steps. */
export function fin(h: Yard, root: Rib, tip: Rib, thick: number) {
  const spread = Math.hypot(tip[2] - root[2], tip[3] - root[3]),
    out: P2 = [(tip[3] - root[3]) / spread, (root[2] - tip[2]) / spread];
  // The levels of the steps, and half the thickness there.
  const levels: P2[] = [[0, 1], [0.44, 0.8], [0.44, 0.64], [0.78, 0.5], [0.78, 0.36], [1, 0.2]]; // prettier-ignore
  for (const side of root[2] || tip[2] ? sides : [1]) {
    const rings = levels.map(([t, half]) => {
      const [lead, trail, y, z] = root.map((v, i) => v + (tip[i] - v) * t);
      return [[0, 0], [0.07, 0.34], [0.42, 1], [1, 0], [0.42, -1], [0.07, -0.34]].map(([c, w]) => put(h, lead + (trail - lead) * c, side * (y + out[0] * w * half * thick * 0.5), z + out[1] * w * half * thick * 0.5)); // prettier-ignore
    });
    for (let j = 1; j < rings.length; j++)
      for (let i = 0; i < 6; i++) {
        const n = (i + 1) % 6;
        h.b.quad(rings[j - 1][i], rings[j - 1][n], rings[j][n], rings[j][i], i % 5 === 0 ? rim : j === 3 ? slate : night); // prettier-ignore
      }
    const top = rings.at(-1)!;
    h.b.quad(top[0], top[1], top[2], top[3], rim);
    h.b.quad(top[3], top[4], top[5], top[0], rim);
  }
}
type Rib = [lead: number, trail: number, y: number, z: number];

/** A square mouth or a frame: from the wall deep inside, out to the lip and back
 * over the outside. A step is a station, half the width, half the height and
 * the paint of the walls that lead to it. */
export function frame(h: Yard, steps: [s: number, wide: number, high: number, tint: number][]) {
  const ring = ([s, w, v]: (typeof steps)[number]) => {
    const c = v * 0.36;
    return ([[w, c - v], [w, v - c], [w - c, v], [c - w, v], [-w, v - c], [-w, c - v], [c - w, -v], [w - c, -v]] as P2[]).map(([y, z]) => put(h, s, y, z)); // prettier-ignore
  };
  for (let i = 1; i < steps.length; i++) {
    const [a, c] = [ring(steps[i - 1]), ring(steps[i])];
    for (let k = 0; k < 8; k++) h.b.quad(a[k], a[(k + 1) % 8], c[(k + 1) % 8], c[k], steps[i][3]);
  }
  const wall = ring(steps[0]);
  for (const k of [1, 3, 5]) h.b.quad(wall[0], wall[k], wall[k + 1], wall[(k + 2) % 8], steps[0][3]);
}

// ── Things on the plating ───────────────────────────────────────────────

/** A spot on the hull with axes of its own: ahead, to the left and outward. */
export type Spot = { o: Vec3; f: Vec3; l: Vec3; u: Vec3 };
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; // prettier-ignore
const unit = (v: Vec3): Vec3 => {
  const d = Math.hypot(...v) || 1;
  return [v[0] / d, v[1] / d, v[2] / d];
};
const facing = (o: Vec3, out: Vec3, ahead: Vec3): Spot => {
  const u = unit(out),
    lean = ahead.reduce((sum, v, i) => sum + v * u[i], 0),
    f = unit(ahead.map((v, i) => v - u[i] * lean) as Vec3);
  return { o, f, l: cross(u, f), u };
};
export const spot = (h: Yard, s: number, y: number, z: number, out: Vec3 = [0, 0, 1], ahead: Vec3 = [1, 0, 0]) =>
  facing(put(h, s, y, z), out, ahead);
const on = (h: Yard, { o, f, l, u }: Spot, a: number, c: number, e: number) =>
  o.map((v, i) => v + (f[i] * a + l[i] * c + u[i] * e) * h.u) as Vec3;

/** A flat plate on a spot, from its outline as ahead and to the left. It goes
 * down to `foot`, and its top edge is cut back by `cut` and painted as rim. The
 * slope raises its after end by so much for each metre. */
export function plate(
  h: Yard,
  p: Spot,
  outline: P2[],
  [foot, top]: P2,
  tint: number,
  { cut = 0, slope = 0, glow = 0 } = {},
) {
  const n = outline.length,
    middle = outline.reduce((sum, q) => [sum[0] + q[0] / n, sum[1] + q[1] / n], [0, 0]);
  const drawn = outline.map(([f, l]): P2 => {
    const d = Math.hypot(f - middle[0], l - middle[1]) || 1,
      k = 1 - (cut * 1.3) / d;
    return [middle[0] + (f - middle[0]) * k, middle[1] + (l - middle[1]) * k];
  });
  const at = (ring: P2[], u: number) => ring.map(([f, l]) => on(h, p, f, l, u - f * slope)),
    [low, brow, roof] = [outline.map(([f, l]) => on(h, p, f, l, foot)), at(outline, top - cut * 0.7), at(drawn, top)];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    h.b.quad(low[i], low[j], brow[j], brow[i], tint, glow);
    if (cut) h.b.quad(brow[i], brow[j], roof[j], roof[i], rim, glow);
  }
  for (let i = 1; i < n - 1; i += 2) h.b.quad(roof[0], roof[i], roof[i + 1], roof[Math.min(i + 2, n - 1)], tint, glow);
}
/** Six corners, longer than wide, with a point fore and aft. */
export const lozenge = (long: number, wide: number, point = wide * 0.4): P2[] => {
  const [l, w] = [long / 2, wide / 2];
  return [[l + point, 0], [l, w], [-l, w], [-l - point, 0], [-l, -w], [l, -w]]; // prettier-ignore
};
const octagon = (r: number): P2[] =>
  Array.from({ length: 8 }, (_, i): P2 => [r * Math.cos(((i + 0.5) * Math.PI) / 4), r * Math.sin(((i + 0.5) * Math.PI) / 4)]); // prettier-ignore

// A turret sinks into the hull when it is not needed. It stands on a round lift
// in a well, and the two halves of the lid lie open beside it.
function well(h: Yard, p: Spot, r: number) {
  const pad = r * 1.2,
    lid = pad * 1.12;
  plate(h, p, lozenge(pad * 2.3, pad * 2.7, pad * 0.9), [-pad * 2.4, -pad * 0.14], night, { cut: pad * 0.1 });
  plate(h, p, octagon(pad), [-pad * 0.5, 0], slate, { cut: pad * 0.06 });
  for (const side of [1, -1]) {
    const leaf: P2[] = [[pad * 1.05, lid], [pad * 0.6, lid * 1.75], [-pad * 0.6, lid * 1.75], [-pad * 1.5, lid]]; // prettier-ignore
    plate(h, p, side > 0 ? leaf : leaf.map(([f, l]): P2 => [f, -l]).reverse(), [-pad * 2, 0], slate, { cut: pad * 0.08 }); // prettier-ignore
  }
}
// The same on the largest hulls, where a small well is a speck: one
// block, tall enough to look over a collar.
const stud = (h: Yard, p: Spot, r: number) =>
  plate(h, p, lozenge(r * 2.8, r * 3, r * 1.2), [-r * 8, 0], slate, { cut: r * 0.3 });
// A bay lies between two sills that end in a point toward the stern.
function sill(h: Yard, p: Spot, long: number, wide: number) {
  const t = Math.min(wide * 0.16, 9),
    [l, w] = [long / 2 + 1, wide / 2 + 1];
  plate(h, p, lozenge(long + 2 + t, wide + 2 + 2 * t, wide * 0.36), [-wide * 0.5, 0], night, { cut: t * 0.2 });
  for (const side of [1, -1]) {
    const bar: P2[] = [[l, w], [l - t, w + t], [-l - t, w + t], [-l - wide * 0.3, w * 0.3], [-l, w * 0.3], [-l, w]]; // prettier-ignore
    const [outer, after] = [
      [bar[0], bar[1], bar[2], bar[5]],
      [bar[5], bar[2], bar[3], bar[4]],
    ];
    for (const piece of [outer, after])
      plate(h, p, side > 0 ? piece : piece.map(([f, v]): P2 => [f, -v]).reverse(), [-1, t * 0.5], slate, { cut: t * 0.16 }); // prettier-ignore
  }
}
const spread: Record<string, number> = {
  'shuttle-bay': 0.87,
  'fighter-bay': 0.47,
  'tubes-l': 0.5,
  'hawk-pod': 0.62,
  'troop-bay': 0.6,
  'drone-bay': 0.6,
  'radiator-l': 0.32,
  'plating-heavy': 0.38,
  'reactive-l': 0.5,
};
const lengthOf = (size: Hardpoint['size'], part = '') => partById(part)?.length ?? sizeMetres[size];
/** The mounts of a list that show on the hull and are not part of it. */
function shown(rows: readonly MountRow[]) {
  const { hardpoints, standard } = layout(rows);
  return hardpoints
    .filter(({ builtIn, mount }) => !builtIn && ['turret', 'bay', 'external'].includes(mount))
    .map((point) => ({ point, part: standard.fit[point.id] as string | undefined }));
}
/** The well, the lift or the sill under every mount that shows on the hull. The
 * places come from the ship's own list, so no gun can miss its seat. Plain
 * ones save three quarters of the triangles under the small turrets. */
export function seats(h: Yard, rows: readonly MountRow[], { plain = false } = {}) {
  for (const { point, part } of shown(rows)) {
    const p = facing([...point.at], point.up, point.facing),
      long = lengthOf(point.size, part);
    if (plain && point.mount === 'turret' && point.size === 'S') stud(h, p, ringRadius.S);
    else if (point.mount === 'turret') well(h, p, ringRadius[point.size]);
    else sill(h, p, long, long * (spread[part ?? ''] ?? 0.57));
  }
}

/** A cover over a gun or a vent: flush ahead, and open under a sharp edge aft
 * or outboard. It leans on one cheek at each side. */
export function hood(h: Yard, p: Spot, long: number, wide: number, high: number, thick: number) {
  const [l, w] = [long / 2, wide / 2];
  plate(h, p, [[l, w * 0.72], [l * 0.2, w], [-l, w * 0.86], [-l * 1.16, 0], [-l, -w * 0.86], [l * 0.2, -w], [l, -w * 0.72]], [high - thick, high], slate, { cut: thick * 0.3 }); // prettier-ignore
  for (const side of [1, -1])
    plate(h, p, [[l, side * w * 0.7], [l * 0.2, side * w * 0.96], [-l * 0.8, side * w * 0.86], [-l * 0.8, side * w * 0.72], [l, side * w * 0.56]], [-thick, high - thick * 0.6], night); // prettier-ignore
}

/** Service hatches and dark vents over some faces of a form. They have the
 * same size on every ship, so they show how large she is. */
export function marks(
  h: Yard,
  form: Form,
  faces: number[],
  o: {
    seed: string;
    from: number;
    to: number;
    count: number;
    over: number;
    size?: number;
    skip?: Feathers['skip'];
    mounts?: readonly MountRow[];
  },
) {
  const roll = random(o.seed);
  // None lies on a mount or where a barrel swings.
  const taken = shown(o.mounts ?? []).map(({ point: { at, mount, size }, part }) => ({
    at,
    r: h.u * (mount === 'turret' ? 4 * ringRadius[size] + 10 : 0.6 * lengthOf(size, part) + 12),
  }));
  for (let i = 0; i < o.count; i++) {
    const s = o.from + (o.to - o.from) * roll(),
      face = faces[Math.floor(roll() * faces.length)],
      share = 0.14 + 0.72 * roll(),
      vent = roll() < 0.4,
      size = (o.size ?? 1) * (0.8 + roll() * 0.7);
    const at = pointOf(form, s, face, share, o.over),
      foot = pointOf(form, s, face, share),
      next = pointOf(form, s - 2, face, share, o.over);
    const here = put(h, s, ...at);
    if (o.skip?.(s, ...foot) || taken.some((t) => Math.hypot(...t.at.map((v, j) => v - here[j])) < t.r)) continue;
    for (const side of sides) {
      const p = facing(put(h, s, side * at[0], at[1]), [0, side * (at[0] - foot[0]), at[1] - foot[1]], [2, side * (next[0] - at[0]), next[1] - at[1]]); // prettier-ignore
      if (vent)
        for (const l of [-4, 0, 4])
          plate(
            h,
            p,
            lozenge(17 * size, 1.5 * size, 2 * size).map(([f, v]): P2 => [f, v + l * size]),
            [-o.over * 2, 0.6 * size],
            rim,
          );
      else plate(h, p, lozenge(9 * size, 7 * size, 2.4 * size), [-o.over * 2, 0.9 * size], slate, { cut: 0.7 * size });
    }
  }
}

// ── Heat and light ──────────────────────────────────────────────────────

/** A drive sunk behind a cover, with its lip at a station and facing aft. The
 * cover above reaches farther aft than the lip below, so the light shows only
 * from astern. It wants to stand proud of the wall it comes out of by a
 * quarter of its larger side, and mirrors itself unless y is 0. */
export function drive(h: Yard, s: number, y: number, z: number, wide: number, high: number, light: Light) {
  const { b } = h,
    deep = Math.max(wide, high) * 0.8,
    hide = high * 0.35;
  for (const side of y ? sides : [1]) {
    const ring = (k: number, back: number, lean = 0) =>
      ([[-0.36, -0.5], [0.36, -0.5], [0.5, -0.1], [0.4, 0.5], [-0.4, 0.5], [-0.5, -0.1]] as P2[]).map(([v, w]) =>
        put(h, s - back + (w > 0 ? lean : w > -0.3 ? lean * 0.5 : 0), side * y + v * wide * k, z + w * high * k),
      ); // prettier-ignore
    const sleeve = (a: Vec3[], c: Vec3[], tint: number, glow = 0) =>
      a.forEach((_, i) => b.quad(a[i], a[(i + 1) % 6], c[(i + 1) % 6], c[i], tint, glow));
    const lip = ring(1, 0, hide),
      mouth = ring(0.86, 0, hide * 0.94),
      throat = ring(0.72, deep * 0.27);
    sleeve(ring(1.16, deep), ring(1.12, deep * 0.2), night);
    sleeve(ring(1.12, deep * 0.2), lip, slate);
    sleeve(lip, mouth, rim);
    sleeve(mouth, throat, night);
    sleeve(throat, ring(0.6, deep * 0.3), light.glow, 0.5);
    const bed = ring(0.6, deep * 0.3),
      core = ring(0.34, deep * 0.28);
    sleeve(bed, core, light.glow, 1.3);
    for (const [i, j, k, n] of [[0, 1, 2, 5], [5, 2, 3, 4]]) b.quad(core[i], core[j], core[k], core[n], light.core, 2); // prettier-ignore
    // Two vanes across the throat cut the light into slots.
    for (const w of [-0.17, 0.17])
      plate(h, facing(put(h, s - deep * 0.15, side * y, z + w * high), [0, 0, 1], [1, 0, 0]), lozenge(deep * 0.16, wide * 0.78, 0.1), [-high * 0.02, high * 0.02], night); // prettier-ignore
  }
}
/** A round drive, deep in its ring. It stands proud of its wall by half its
 * radius at least, and mirrors itself unless y is 0. */
export function turbine(h: Yard, s: number, y: number, z: number, r: number, light: Light) {
  for (const side of y ? sides : [1]) {
    const band = (tint: number, glow: number, ...profile: P2[]) =>
      h.b.lathe(200 - s * h.u, side * y * h.u, z * h.u, profile.map((p) => p.map((v) => v * r * h.u)), tint, glow, 'x', 20); // prettier-ignore
    band(night, 0, [1.16, 1.1], [1.16, 0.3]);
    band(slate, 0, [1.16, 0.3], [1, 0]);
    band(rim, 0, [1, 0], [0.9, 0.02]);
    band(night, 0, [0.9, 0.02], [0.74, 0.44]);
    band(light.glow, 0.5, [0.74, 0.44], [0.64, 0.46]);
    band(light.glow, 1.3, [0.64, 0.46], [0.36, 0.45]);
    band(light.core, 2, [0.36, 0.45], [0.01, 0.44]);
    for (const w of [-0.3, 0.3])
      plate(h, spot(h, s - r * 0.24, side * y, z + w * r), lozenge(r * 0.24, r * 1.5, 0.1), [-r * 0.04, r * 0.04], night); // prettier-ignore
  }
}

/** A narrow slot between two plates with something hot at the bottom of it. */
export function slot(h: Yard, p: Spot, long: number, wide: number, tint: number, glow: number) {
  plate(h, p, lozenge(long + wide * 2, wide * 3.4, wide * 2), [-wide * 2, wide * 0.5], night, { cut: wide * 0.24 });
  plate(h, p, lozenge(long, wide, wide), [0, wide * 0.56 + 0.06 / h.u], tint, { glow });
}

/** A mast with yards across it, for a ship that does not hide. */
export function mast(h: Yard, s: number, y: number, z: number, high: number, r: number, yards = 3) {
  for (const side of y ? sides : [1]) {
    const ring = (k: number, up: number) =>
      [[-r * 1.6, 0], [0, r], [r, 0], [0, -r]].map(([f, l]) => put(h, s - f * k + up * 0.08, side * (y + l * k), z + up)); // prettier-ignore
    const rings = [ring(1, -r * 2), ring(0.8, high * 0.5), ring(0.5, high * 0.5), ring(0.18, high)];
    for (let j = 1; j < rings.length; j++)
      for (let i = 0; i < 4; i++) h.b.quad(rings[j - 1][i], rings[j - 1][(i + 1) % 4], rings[j][(i + 1) % 4], rings[j][i], i === 0 ? rim : slate); // prettier-ignore
    h.b.quad(rings[3][0], rings[3][1], rings[3][2], rings[3][3], rim);
    for (let i = 0; i < yards; i++) {
      const up = high * (0.36 + (0.5 * i) / yards),
        w = high * (0.2 - 0.04 * i);
      plate(h, spot(h, s + up * 0.08, side * y, z + up), [[r * 0.7, 0], [-r * 0.4, w], [-r, w], [-r, -w], [-r * 0.4, -w]], [-r * 0.24, r * 0.24], slate); // prettier-ignore
    }
  }
}
