import { Matrix4, Quaternion, Vector3, type BufferGeometry } from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';
import { black, gold, HullBuilder, ice, navy, silver, slate, steel } from '../../aurora/mesh';
import { block, level, spin } from '../../aurora/surfaces';

// What the two Eagles are built with. Everything here is laid out as on a
// drawing sheet: s runs aft from the tip of the nose, y to port and z up from
// the thrust line, all in thousandths. A frame turns that into the units of
// the model, with the nose towards +X.
export type Sheet = { unit: number; nose: number; rise: number };
export const onSheet =
  ({ unit, nose, rise }: Sheet) =>
  (s: number, y: number, z: number): Vec3 => [nose - unit * s, unit * y, unit * (z + rise)];
export type Place = ReturnType<typeof onSheet>;

/** Full detail is for one craft seen close. A craft that flies off the deck has less, and a parked row least. */
export const close = () => level() > 0.9;
export const near = () => level() > 0.6;
const pieces = (n: number, least = 1) => Math.max(least, Math.round(n * level()));
/** How many steps trace() takes round a bend at this level of detail. */
export const bendsOf = (round: number) => pieces(round, 2);

/** One row of a table between its knots. Straight, so a corner stays a corner. */
export function between(knots: readonly (readonly number[])[], s: number): number[] {
  let i = 1;
  while (i < knots.length - 1 && knots[i][0] < s) i++;
  const a = knots[i - 1],
    b = knots[i],
    t = Math.min(1, Math.max(0, (s - a[0]) / (b[0] - a[0] || 1)));
  return a.map((v, k) => v + (b[k] - v) * t);
}
/** The same table as a smooth curve that never swings past a knot. */
export function flowing(knots: readonly (readonly number[])[], s: number): number[] {
  let i = 1;
  while (i < knots.length - 1 && knots[i][0] < s) i++;
  const a = knots[i - 1],
    b = knots[i],
    before = knots[i - 2],
    after = knots[i + 1];
  const h = b[0] - a[0],
    t = Math.min(1, Math.max(0, (s - a[0]) / (h || 1)));
  return a.map((v, k) => {
    const d = (b[k] - v) / h;
    const slope = (p: readonly number[] | undefined, q: readonly number[], r: readonly number[] | undefined) => {
      if (!p || !r) return d;
      const u = (q[k] - p[k]) / (q[0] - p[0]),
        w = (r[k] - q[k]) / (r[0] - q[0]);
      return u * w <= 0 ? 0 : (2 * u * w) / (u + w);
    };
    const m0 = slope(before, a, b) * h,
      m1 = slope(a, b, after) * h,
      t2 = t * t,
      t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b[k] + (t3 - t2) * m1;
  });
}
/** Stations along a run that take in every mark, with no gap wider than the step. */
export function stationsOf(marks: readonly number[], step: number): number[] {
  const out = [marks[0]];
  for (let i = 1; i < marks.length; i++) {
    const n = Math.max(1, Math.ceil((marks[i] - marks[i - 1]) / (step / level())));
    for (let k = 1; k <= n; k++) out.push(marks[i - 1] + ((marks[i] - marks[i - 1]) * k) / n);
  }
  return out;
}

export type Flat = [y: number, z: number];
/**
 * A section through its corners. The bend says how much of the edges beside a
 * corner its curve takes: nearly a half rounds it right off, 0 leaves a hard
 * edge, and below 0 the corner is a point of the line and nothing more.
 */
export function trace(corners: readonly Flat[], bends: readonly number[], round = 5, closed = true): Flat[] {
  const n = corners.length,
    m = bendsOf(round);
  const mix = (a: Flat, b: Flat, t: number): Flat => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  return corners.flatMap((c, k): Flat[] => {
    const bend = bends[k];
    if (bend < 0 || (!closed && (k === 0 || k === n - 1))) return [c];
    if (bend === 0) return [c, c];
    const from = mix(c, corners[(k + n - 1) % n], bend),
      to = mix(c, corners[(k + 1) % n], bend);
    return Array.from({ length: m + 1 }, (_, i) => mix(mix(from, c, i / m), mix(c, to, i / m), i / m));
  });
}
/** Half a section from the keel to the crown, closed by its mirror image. */
export const mirrored = (half: Flat[]): Flat[] => [
  ...half,
  ...half
    .slice(1, -1)
    .reverse()
    .map(([y, z]): Flat => [-y, z]),
];
export const circle = (r: number, z: number, n = 32): Flat[] => {
  const count = 4 * pieces(n / 4, 2);
  return Array.from({ length: count }, (_, i): Flat => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / count;
    return [r * Math.cos(a), z + r * Math.sin(a)];
  });
};

/** The paint of a cell: its place in the section, then the middle of the cell on the sheet. */
export type Coat = number | ((i: number, s: number, y: number, z: number) => number);
/** One smooth skin through sections from the nose aft. Each runs from the keel up the port side. */
export function loft(
  b: HullBuilder,
  at: Place,
  sections: Vec3[][],
  paint: Coat,
  o: { open?: boolean; glow?: Coat; starboard?: boolean } = {},
) {
  // A starboard part is its port twin in a mirror, so its points run the other way round.
  const rings = sections.map((ring) => (o.starboard ? ring.map(([s, y, z]): Vec3 => [s, -y, z]).reverse() : ring));
  rings.reverse();
  const n = rings[0].length,
    cells = o.open ? n - 1 : n;
  const tone = (coat: Coat | undefined) =>
    typeof coat === 'function'
      ? (j: number, i: number) => {
          const k = (i + 1) % n,
            four = [rings[j][i], rings[j][k], rings[j + 1][i], rings[j + 1][k]];
          const mean = (axis: number) => four.reduce((sum, p) => sum + p[axis], 0) / 4;
          return coat(o.starboard ? (2 * n - 2 - i) % n : i, mean(0), mean(1), mean(2));
        }
      : coat;
  if (cells > 0)
    b.shell(
      rings.map((ring) => ring.map((p) => at(...p))),
      tone(paint)!,
      { open: o.open, glow: tone(o.glow) },
    );
}
export const section = (s: number, outline: Flat[]): Vec3[] => outline.map(([y, z]) => [s, y, z]);

/** Close an end that looks ahead, or aft. */
export function plug(b: HullBuilder, at: Place, ring: Vec3[], paint: number, { aft = false, glow = 0 } = {}) {
  b.patch(facing(pair(ring.map((p) => at(...p))), [aft ? -1 : 1, 0, 0]), paint, glow);
}

// Flying surfaces

export type Spar = { le: Vec3; te: Vec3; t: number };
/** Half the thickness along the chord, as a share of the greatest. */
export type Profile = (c: number) => number;
const nose = (c: number, full: number) => (c < full ? Math.sqrt(c / full) * (1.5 - (0.5 * c) / full) : 1);
/** A round nose, then flat to a square back for the hinge. */
export const leading: Profile = (c) => nose(c, 0.3) * (1 - 0.18 * c);
/** From a round hinge down to a fine edge. */
export const trailing: Profile = (c) => (c < 0.1 ? 0.72 + 2.8 * c : 1.11 * (1 - c));
/** Both in one piece. */
export const whole: Profile = (c) => nose(c, 0.3) * Math.min(1, (1 - c) / 0.55);

const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const unit = (v: Vec3): Vec3 => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Rows of a sheet, wound so that its face looks the way it should. */
export const facing = (rows: Vec3[][], out: Vec3): Vec3[][] => {
  let sum = 0;
  for (let j = 1; j < rows.length; j++)
    for (let i = 1; i < rows[0].length; i++)
      sum += dot(cross(less(rows[j - 1][i], rows[j][i - 1]), less(rows[j][i], rows[j - 1][i - 1])), out);
  return sum < 0 ? rows.map((row) => row.slice().reverse()) : rows;
};
const less = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/**
 * A plank of a wing, a fin, a flap or a rudder, closed on all sides. The paint
 * may change at the marks along the chord, which the cells keep to.
 */
export function plank(
  b: HullBuilder,
  at: Place,
  spars: Spar[],
  profile: Profile,
  paint: number | ((span: number, chord: number, upper: boolean) => number),
  o: {
    m?: number;
    cut?: number;
    marks?: number[];
    spans?: number[];
    tip?: number;
    edge?: number;
    starboard?: boolean;
    glow?: number;
  } = {},
) {
  const ribs = o.starboard
    ? spars.map(({ le, te, t }) => ({ le: [le[0], -le[1], le[2]] as Vec3, te: [te[0], -te[1], te[2]] as Vec3, t }))
    : spars;
  const m = pieces(o.m ?? 7, 3);
  const chords = [
    ...new Set([
      0,
      1,
      ...(o.marks ?? []),
      ...Array.from({ length: m }, (_, k) => (1 - Math.cos((Math.PI * k) / m)) / 2),
    ]),
  ].sort((a, c) => a - c);
  const first = ribs[0],
    last = ribs.at(-1)!;
  const middle = (r: Spar) => lerp(r.le, r.te, 0.5);
  let up = unit(cross(less(first.te, first.le), less(middle(last), middle(first))));
  // The upper face is the one that looks up, and on an upright fin the one that looks outboard.
  if (Math.abs(up[2]) > 0.3 ? up[2] < 0 : up[1] * middle(last)[1] < 0) up = [-up[0], -up[1], -up[2]];
  const reach = ribs.slice(1).map((r, i) => Math.hypot(...less(middle(r), middle(ribs[i]))));
  const total = reach.reduce((sum, v) => sum + v, 0) + (o.tip ?? 0);
  const rows: (Spar & { span: number })[] = [{ ...first, span: 0 }];
  let run = 0;
  ribs.slice(1).forEach((r, i) => {
    const a = ribs[i];
    const steps = new Set(
      Array.from(
        { length: pieces(reach[i] / (o.cut ?? 40)) + 1 },
        (_, k, all = pieces(reach[i] / (o.cut ?? 40))) => k / all,
      ),
    );
    for (const mark of o.spans ?? []) {
      const u = (mark * total - run) / reach[i];
      if (u > 0.01 && u < 0.99) steps.add(u);
    }
    for (const u of [...steps].sort((p, q) => p - q).slice(1))
      rows.push({
        le: lerp(a.le, r.le, u),
        te: lerp(a.te, r.te, u),
        t: a.t + (r.t - a.t) * u,
        span: (run + reach[i] * u) / total,
      });
    run += reach[i];
  });
  if (o.tip) {
    const out = unit(less(middle(last), middle(ribs.at(-2)!))),
      centre = middle(last);
    for (let k = 1; k <= 3; k++) {
      const a = (k * Math.PI) / 6,
        size = 0.6 + 0.4 * Math.cos(a);
      const edge = (p: Vec3) => centre.map((v, i) => v + (p[i] - v) * size + out[i] * o.tip! * Math.sin(a)) as Vec3;
      rows.push({
        le: edge(last.le),
        te: edge(last.te),
        t: k === 3 ? 0 : last.t * Math.cos(a),
        span: (run + o.tip * Math.sin(a)) / total,
      });
    }
  }
  const face = (r: Spar, side: number) =>
    chords.map((c) => lerp(r.le, r.te, c).map((v, i) => v + (up[i] * side * r.t * profile(c)) / 2) as Vec3);
  const upper = rows.map((r) => face(r, 1)),
    lower = rows.map((r) => face(r, -1));
  const tone = (i: number, j: number, top: boolean) =>
    typeof paint === 'number'
      ? paint
      : paint((rows[j].span + rows[j + 1].span) / 2, (chords[i] + chords[i + 1]) / 2, top);
  const n = chords.length,
    placed = (ring: Vec3[]) => ring.map((p) => at(...p)),
    // The frame of the sheet is left-handed: aft, port and up.
    inModel = ([x, y, z]: Vec3): Vec3 => [-x, y, z],
    high = upper.map(placed),
    good = facing(high, inModel(up)) === high;
  const lay = (rings: Vec3[][], coat: (j: number, i: number) => number, turn: boolean) => {
    const rows = rings.map(placed),
      last = rings[0].length - 2;
    if (turn)
      b.shell(
        rows.map((row) => row.reverse()),
        (j, i) => coat(j, last - i),
        { open: true, glow: o.glow },
      );
    else b.shell(rows, coat, { open: true, glow: o.glow });
  };
  const blunt = profile(0) > 0.05,
    square = profile(1) > 0.05,
    edge = () => o.edge ?? navy;
  if (blunt) {
    lay(upper, (j, i) => tone(i, j, true), !good);
    lay(lower, (j, i) => tone(i, j, false), good);
  } else
    lay(
      upper.map((ring, j) => [...ring.slice().reverse(), ...lower[j].slice(1)]),
      (j, i) => (i < n - 1 ? tone(n - 2 - i, j, true) : tone(i - n + 1, j, false)),
      good,
    );
  const strip = (k: number) => rows.map((_, j) => [upper[j][k], lower[j][k]]);
  if (blunt) lay(strip(0), edge, good);
  if (square) lay(strip(n - 1), edge, !good);
  // The root, and the tip when it is left square.
  const along = inModel(less(middle(last), middle(first)));
  b.patch(facing([upper[0], lower[0]].map(placed), [-along[0], -along[1], -along[2]]), edge());
  if (!o.tip) b.patch(facing([upper.at(-1)!, lower.at(-1)!].map(placed), along), edge());
  return { up, total };
}

// The wing that holds its own outer panel

export type WingSkin = {
  sheet: Sheet;
  /** The outer edge: chine of the cheek, lip of the slot, hinge line of the flap. */
  edge: readonly Flat[];
  /** At a station: inner bottom, outer bottom, bilge, root of the wing below and the inner top, each as y and z. */
  cheek: readonly (readonly number[])[];
  /** How thick the edge is. */
  thick: readonly Flat[];
  /** How far aft the mouth of the intake shifts at a level. */
  rake: (s: number, z: number) => number;
  /** The slot in the edge: its two ends, where it shuts, and the level of its middle. */
  slot: { fore: Flat; aft: Flat; hinge: number; level: (s: number) => number; climb: number };
  /** The level of the chine ahead of the slot. */
  chine: readonly Flat[];
  /** How far the outer bottom, the bilge and the root of the wing are rounded, as trace() counts it. */
  round?: readonly [number, number, number];
  step: number;
};
export type Zone = 'belly' | 'cheek' | 'under' | 'slot' | 'top' | 'inside';
/**
 * One thin skin from the lip of an intake round the cheek and out into the
 * wing, with a slot along its edge that the outer panel comes out of.
 */
export function wingSkin({ sheet, edge, cheek, thick, rake, slot, chine, round = [0.42, 0.42, 0.3], step }: WingSkin) {
  const at = onSheet(sheet),
    first = cheek[0][0],
    last = cheek.at(-1)![0],
    [fore, high] = [slot.fore[0], slot.fore[1]];
  const lipAt = (s: number) => high + ((slot.aft[1] - high) * (s - fore)) / (slot.aft[0] - fore);
  const outline = (s: number): Flat[] => {
    const [, jy, jz, by, bz, wy, wz, ly, lz, iy, iz] = flowing(cheek, s),
      [, ey] = between(edge, s),
      [, t] = between(thick, s);
    // Past the hinge line the lip climbs along the flap back to the spine.
    const aft = (s - slot.hinge) / (last - slot.hinge);
    const middle =
      s < fore ? between(chine, s)[1] : aft > 0 ? slot.level(slot.hinge) + aft * slot.climb : slot.level(s);
    const top = middle + t / 2,
      low = middle - t / 2;
    // The slot opens behind its front end and shuts at the hinge line.
    const open = aft > 0 ? 0 : Math.max(0, Math.min(6.2, t / 2 - 2.2)),
      deep = open > 0 ? 18 : 0,
      start = Math.max(0, 1 - (s - fore) / 40);
    const root: Flat = s < fore ? [ey, top] : [ly + (ey - ly) * start, lz + (low - lz) * start];
    return trace(
      [
        [jy, jz],
        [by, bz],
        [wy, wz],
        root,
        [ey, low],
        [ey - deep, middle - open],
        [ey - deep, middle + open],
        [ey, top],
        [iy + (ey - iy) * 0.45, iz + (top - iz) * 0.45 + 3.2],
        [iy, iz],
      ],
      [-1, ...round, 0, -1, -1, 0, 0.42, -1],
      5,
    );
  };
  // The cells of the ring in the order trace() lays its corners.
  const zone = (i: number): Zone => {
    const n = bendsOf(5) + 1,
      low = 1 + 3 * n,
      lip = low + 2;
    if (i > low && i < lip + 2) return 'slot';
    if (i >= lip + 2) return i > low + n + 5 ? 'inside' : 'top';
    return i >= 1 + 2 * n ? 'under' : i < 1.5 * n ? 'belly' : 'cheek';
  };
  const marks = [...new Set([...cheek, ...edge, ...thick].map((row) => row[0]))].sort((a, c) => a - c);
  const build = (b: HullBuilder, paint: (zone: Zone, s: number) => number) => {
    const rings = stationsOf(marks, step).map((s) => outline(s).map(([y, z]): Vec3 => [s + rake(s, z), y, z]));
    for (const side of [-1, 1]) {
      loft(b, at, rings, (i, s) => (zone(i) === 'slot' ? black : zone(i) === 'inside' ? slate : paint(zone(i), s)), {
        starboard: side < 0,
      });
      plug(
        b,
        at,
        rings.at(-1)!.map(([s, y, z]): Vec3 => [s, side * y, z]),
        black,
        { aft: true },
      );
    }
  };
  return { first, last, lipAt, outline, build };
}

/** A panel that turns about one point: where that is, and how it lies when stowed. */
export type Hinge = { pivot: Vec3; stowed: Quaternion };
/** The turn that lays one triangle's leading edge and face on another's. */
export function swing(pivot: Vec3, edgeTo: Vec3, faceTo: Vec3, ontoEdge: Vec3, ontoFace: Vec3): Hinge {
  const frameOf = (a: Vec3, c: Vec3) => {
    const o = new Vector3(...pivot),
      x = new Vector3(...a).sub(o).normalize(),
      z = new Vector3(...cross(x.toArray(), new Vector3(...c).sub(o).toArray())).normalize(),
      y = new Vector3().crossVectors(z, x);
    return new Matrix4().makeBasis(x, y, z);
  };
  const turn = frameOf(ontoEdge, ontoFace).multiply(frameOf(edgeTo, faceTo).invert());
  return { pivot, stowed: new Quaternion().setFromRotationMatrix(turn) };
}

/** A ring as two rows that close it. */
const pair = (ring: Vec3[]): Vec3[][] => {
  const half = Math.floor(ring.length / 2);
  return [ring.slice(0, half + 1), Array.from({ length: half + 1 }, (_, i) => ring[(ring.length - i) % ring.length])];
};
/** A pipe along a path: a frame, a leg, a hose or a bead. */
export function pipe(
  b: HullBuilder,
  path: Vec3[],
  radius: number | ((k: number) => number),
  paint: number,
  { n = 6, closed = false, glow = 0 }: { n?: number; closed?: boolean; glow?: number } = {},
) {
  const size = typeof radius === 'number' ? () => radius : radius,
    sides = Math.max(4, Math.round(n * Math.min(1, level() * 1.2)));
  const points = closed ? [...path, path[0]] : path;
  let across: Vec3 = [0, 0, 1];
  const rings = points.map((p, k) => {
    const last = points.length - 1;
    const ahead = points[k === last ? (closed ? 1 : last) : k + 1],
      behind = points[k === 0 ? (closed ? last - 1 : 0) : k - 1];
    const along = unit(less(ahead, behind));
    if (Math.abs(along[2] * across[2] + along[1] * across[1] + along[0] * across[0]) > 0.97) across = [0, 1, 0];
    const side = unit(cross(along, across)),
      up = cross(side, along);
    across = up;
    return Array.from({ length: sides }, (_, i): Vec3 => {
      const a = (2 * Math.PI * i) / sides,
        u = Math.cos(a) * size(k),
        v = Math.sin(a) * size(k);
      return [p[0] + side[0] * u + up[0] * v, p[1] + side[1] * u + up[1] * v, p[2] + side[2] * u + up[2] * v];
    });
  });
  b.shell(rings.slice().reverse(), paint, { glow });
  if (closed) return;
  for (const [end, beside] of [
    [0, 1],
    [points.length - 1, points.length - 2],
  ])
    b.patch(facing(pair(rings[end]), less(points[end], points[beside])), paint, glow);
}

// Work on the skin

export type Side = 'top' | 'under' | 'port' | 'starboard';
/**
 * The plating as built, to lay seams, doors and markings on. A point goes in
 * as two numbers of the sheet, s and y from above or below, s and z from a
 * flank, and comes out on the skin.
 */
export function plating(geometry: BufferGeometry, { unit, nose, rise }: Sheet) {
  const points = geometry.attributes.position.array,
    index = geometry.index!.array;
  const size = 24;
  const sheet = (i: number): Vec3 => [
    (nose - points[3 * i]) / unit,
    points[3 * i + 1] / unit,
    points[3 * i + 2] / unit - rise,
  ];
  const grids = new Map<number, Map<number, number[]>>();
  const key = (u: number, v: number) => Math.floor(u / size) * 4096 + Math.floor(v / size) + 2048;
  // One grid of triangles for the views from above and below, one for the flanks.
  function grid(axis: number) {
    let cells = grids.get(axis);
    if (cells) return cells;
    grids.set(axis, (cells = new Map()));
    for (let t = 0; t < index.length; t += 3) {
      const three = [0, 1, 2].map((k) => sheet(index[t + k]));
      const [u0, u1] = [Math.min(...three.map((p) => p[0])), Math.max(...three.map((p) => p[0]))],
        [v0, v1] = [Math.min(...three.map((p) => p[axis])), Math.max(...three.map((p) => p[axis]))];
      for (let u = Math.floor(u0 / size); u <= Math.floor(u1 / size); u++)
        for (let v = Math.floor(v0 / size); v <= Math.floor(v1 / size); v++) {
          const id = u * 4096 + v + 2048,
            held = cells.get(id);
          if (held) held.push(t);
          else cells.set(id, [t]);
        }
    }
    return cells;
  }
  return (side: Side, s: number, v: number): number | undefined => {
    const flank = side === 'port' || side === 'starboard',
      axis = flank ? 2 : 1,
      out = flank ? 1 : 2,
      sign = side === 'top' || side === 'port' ? 1 : -1;
    let best: number | undefined;
    for (const t of grid(axis).get(key(s, v)) ?? []) {
      const [a, b, c] = [0, 1, 2].map((k) => sheet(index[t + k]));
      const area = (b[0] - a[0]) * (c[axis] - a[axis]) - (b[axis] - a[axis]) * (c[0] - a[0]);
      if (Math.abs(area) < 1e-6) continue;
      const w1 = ((s - a[0]) * (c[axis] - a[axis]) - (v - a[axis]) * (c[0] - a[0])) / area,
        w2 = ((b[0] - a[0]) * (v - a[axis]) - (b[axis] - a[axis]) * (s - a[0])) / area;
      if (w1 < -1e-4 || w2 < -1e-4 || w1 + w2 > 1.0001) continue;
      const level = a[out] + (b[out] - a[out]) * w1 + (c[out] - a[out]) * w2;
      if (best === undefined || sign * level > sign * best) best = level;
    }
    return best;
  };
}
export type Plating = ReturnType<typeof plating>;

/** A pen that draws on the plating. */
export function pen(b: HullBuilder, at: Place, skin: Plating, side: Side) {
  const flank = side === 'port' || side === 'starboard',
    sign = side === 'top' || side === 'port' ? 1 : -1;
  const put = (s: number, v: number, lift: number): Vec3 | undefined => {
    const on = skin(side, s, v);
    if (on === undefined) return;
    return flank ? at(s, on + sign * lift, v) : at(s, v, on + sign * lift);
  };
  const lay = (rows: (Vec3 | undefined)[][], paint: number, glow: number) => {
    // A pen that runs off the edge of the skin lifts there.
    let run: Vec3[][] = [];
    const draw = () => {
      if (run.length > 1) b.patch(facing(run, flank ? [0, sign, 0] : [0, 0, sign]), paint, glow);
      run = [];
    };
    for (const row of rows) {
      if (row.every((p) => !!p)) run.push(row as Vec3[]);
      else draw();
    }
    draw();
  };
  const dense = (path: Flat[], step: number) =>
    path.flatMap((p, i): Flat[] => {
      if (!i) return [p];
      const q = path[i - 1],
        n = Math.max(1, Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / (step / level())));
      return Array.from({ length: n }, (_, k) => [
        q[0] + ((p[0] - q[0]) * (k + 1)) / n,
        q[1] + ((p[1] - q[1]) * (k + 1)) / n,
      ]);
    });
  return {
    /** A seam or a stripe of some width. */
    line(path: Flat[], width: number, paint: number, { lift = 0.9, glow = 0, step = 16 } = {}) {
      const points = dense(path, step);
      lay(
        points.map((p, i) => {
          const a = points[Math.max(0, i - 1)],
            c = points[Math.min(points.length - 1, i + 1)],
            l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1,
            nx = (-(c[1] - a[1]) / l) * (width / 2),
            ny = ((c[0] - a[0]) / l) * (width / 2);
          return [put(p[0] + nx, p[1] + ny, lift), put(p[0] - nx, p[1] - ny, lift)];
        }),
        paint,
        glow,
      );
    },
    /** A plate between two edges that run the same way. */
    plate(one: Flat[], other: Flat[], paint: number, { lift = 0.7, glow = 0, step = 16, wide = 16 } = {}) {
      const length = (path: Flat[]) =>
        path.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - path[i][0], p[1] - path[i][1]), 0);
      const along = (path: Flat[], t: number): Flat => {
        let left = t * length(path);
        for (let i = 1; i < path.length; i++) {
          const a = path[i - 1],
            c = path[i],
            l = Math.hypot(c[0] - a[0], c[1] - a[1]);
          if (left <= l || i === path.length - 1) {
            const u = l ? Math.min(1, left / l) : 0;
            return [a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u];
          }
          left -= l;
        }
        return path[0];
      };
      const n = Math.max(1, Math.ceil((Math.max(length(one), length(other)) * level()) / step));
      const gap = Math.max(
        ...[0, 0.5, 1].map((t) =>
          Math.hypot(along(one, t)[0] - along(other, t)[0], along(one, t)[1] - along(other, t)[1]),
        ),
      );
      const m = Math.max(1, Math.ceil((gap * level()) / wide));
      lay(
        Array.from({ length: n + 1 }, (_, i) => {
          const a = along(one, i / n),
            c = along(other, i / n);
          return Array.from({ length: m + 1 }, (_, k) =>
            put(a[0] + ((c[0] - a[0]) * k) / m, a[1] + ((c[1] - a[1]) * k) / m, lift),
          );
        }),
        paint,
        glow,
      );
    },
    /** A long fairing that stands on the skin: up from its inner edge to a ridge, and steeply down to the outer one. */
    hump(inner: Flat[], ridge: Flat[], outer: Flat[], high = 9, paint = silver, face = steel) {
      const rows = (path: Flat[], lift: (t: number) => number) =>
        path.map((p, i) => put(p[0], p[1], lift(i / (path.length - 1))));
      const shape = (t: number) => Math.sin((Math.PI / 2) * Math.min(1, t * 5 + 0.1, (1 - t) * 3.2));
      const fill = (path: Flat[]) =>
        path.flatMap((p, i): Flat[] => {
          if (!i) return [p];
          const n = near() ? 6 : 2;
          return Array.from({ length: n }, (_, k) => [
            path[i - 1][0] + ((p[0] - path[i - 1][0]) * (k + 1)) / n,
            path[i - 1][1] + ((p[1] - path[i - 1][1]) * (k + 1)) / n,
          ]);
        });
      const [a, r, o] = [fill(inner), fill(ridge), fill(outer)];
      const middle = a.map((p, i): Flat => [(p[0] + r[i][0]) / 2, (p[1] + r[i][1]) / 2]);
      const low = rows(a, () => 0.1),
        crest = rows(middle, (t) => high * 0.84 * shape(t) + 0.3),
        top = rows(r, (t) => high * shape(t) + 0.3),
        foot = rows(o, () => 0.1);
      for (const [one, two, coat] of [
        [low, crest, paint],
        [crest, top, paint],
        [top, foot, face],
      ] as const)
        lay(
          one.map((p, i) => [p, two[i]]),
          coat,
          0,
        );
    },
    /** A dark joint across the top of such a fairing. */
    seam([s0, v0]: Flat, [s1, v1]: Flat, high: number) {
      const w = 0.7;
      const rows = [0, 0.25, 0.5, 0.75, 1].map((t) => {
        const s = s0 + (s1 - s0) * t,
          v = v0 + (v1 - v0) * t,
          lift = high * (t < 0.5 ? 1.68 * t : 0.84 + 0.32 * (t - 0.5)) + 1.1;
        return [put(s - w, v, lift), put(s + w, v, lift)];
      });
      lay(rows, navy, 0);
    },
    put,
  };
}
export type Pen = ReturnType<typeof pen>;

// Strokes of the letters the Eagles wear, on a cell two wide and three high.
const strokes: Record<string, Flat[][]> = {
  E: [
    [
      [2, 3],
      [0, 3],
      [0, 0],
      [2, 0],
    ],
    [
      [0, 1.5],
      [1.6, 1.5],
    ],
  ],
  D: [
    [
      [0, 0],
      [1.3, 0],
      [2, 0.7],
      [2, 2.3],
      [1.3, 3],
      [0, 3],
      [0, 0],
    ],
  ],
  F: [
    [
      [2, 3],
      [0, 3],
      [0, 0],
    ],
    [
      [0, 1.5],
      [1.6, 1.5],
    ],
  ],
  S: [
    [
      [2, 3],
      [0, 3],
      [0, 1.5],
      [2, 1.5],
      [2, 0],
      [0, 0],
    ],
  ],
};
/** Letters on the skin. They read along `way`, a direction on the sheet, with their tops to its left. */
export function letters(on: Pen, text: string, [s, v]: Flat, height: number, way: Flat, paint: number) {
  const l = Math.hypot(...way),
    a: Flat = [way[0] / l, way[1] / l],
    // Left of the way they read, as seen from outside with the nose to the left.
    up: Flat = [a[1], -a[0]],
    k = height / 3;
  [...text].forEach((letter, i) => {
    for (const stroke of strokes[letter] ?? [])
      on.line(
        stroke.map(([x, z]): Flat => [
          s + (a[0] * (x + i * 2.9) + up[0] * z) * k,
          v + (a[1] * (x + i * 2.9) + up[1] * z) * k,
        ]),
        0.52 * k,
        paint,
        { lift: 1.9, step: 5 },
      );
  });
}

// Guns, engines and intakes

/** The mouth of a railgun, with its coils lit from the breech. */
export function bore(b: HullBuilder, muzzle: Vec3, size = 1) {
  spin(
    b,
    muzzle,
    [
      [0.066, -0.16],
      [0.066, -0.01],
      [0.062, 0.02],
      [0.05, 0.03],
      [0.04, 0.02],
      [0.036, -0.02],
      [0.034, -0.3],
      [0, -0.3],
    ].map(([r, d]) => [r * size, d * size]),
    (k) => (k < 3 ? steel : k < 5 ? gold : ice),
    { n: 16, glow: (k) => (k > 5 ? 1.6 : 0) },
  );
}

/**
 * A round nozzle in layers: the cowl lip, two rows of petals that lie over
 * each other, the throat behind them and the fire in it.
 */
export function roundNozzle(
  b: HullBuilder,
  { unit, nose, rise }: Sheet,
  s: number,
  y: number,
  z: number,
  r: number,
  length: number,
) {
  const at: Vec3 = [nose - unit * s, unit * y, unit * (z + rise)],
    u = (v: number) => v * unit;
  const petals = near() ? 16 : 12,
    n = petals * (close() ? 4 : near() ? 2 : 1);
  // Every other petal lies over its neighbours.
  const ring = (radius: number, aft: number, over: number) =>
    Array.from({ length: n }, (_, i): Vec3 => {
      const a = (2 * Math.PI * i) / n,
        high = Math.floor((i * petals) / n) % 2 ? over : 0;
      return [at[0] - u(aft), at[1] + u((radius + high) * Math.cos(a)), at[2] + u((radius + high) * Math.sin(a))];
    });
  const petal = (i: number) => Math.floor((i * petals) / n) % 2;
  // Dark gap behind the cowl, then the outer petals.
  spin(
    b,
    at,
    [
      [u(r * 0.88), u(-7)],
      [u(r * 0.9), u(-2)],
      [u(r * 0.98), u(4)],
    ],
    black,
    { n: 32 },
  );
  const outer = [
    ring(r * 0.97, 3, 0),
    ring(r * 0.99, 6, r * 0.012),
    ring(r * 0.965, length * 0.42, r * 0.022),
    ring(r * 0.86, length * 0.97, r * 0.022),
    ring(r * 0.845, length, r * 0.012),
  ];
  const petalWork = (rings: Vec3[][], coat: (j: number, i: number) => number, glow?: (j: number) => number) => {
    const last = rings.length - 2;
    b.shell(rings.slice().reverse(), (j, i) => coat(last - j, i), { glow: glow && ((j) => glow(last - j)) });
  };
  petalWork(outer, (j, i) => (j === 0 ? navy : j === 3 ? gold : petal(i) ? steel : slate));
  // The rim, and the inner petals down to the throat.
  const inner = [
    ring(r * 0.845, length, r * 0.012),
    ring(r * 0.8, length * 0.985, 0),
    ring(r * 0.7, length * 0.62, r * 0.016),
    ring(r * 0.6, length * 0.22, r * 0.016),
  ];
  petalWork(
    inner,
    (j, i) => (j === 0 ? navy : petal(i) ? slate : navy),
    (j) => (j === 2 ? 0.1 : 0),
  );
  // Plasma: a blue wall, flame rings and a white heart.
  const throat: Vec3 = [at[0] - u(length * 0.22), at[1], at[2]];
  spin(
    b,
    throat,
    [
      [u(r * 0.3), u(length * 0.2)],
      [u(r * 0.56), u(length * 0.16)],
      [u(r * 0.6), 0],
    ],
    0x248eff,
    { n: 32, glow: 1 },
  );
  spin(
    b,
    throat,
    [
      [0, u(length * 0.06)],
      [u(r * 0.2), u(length * 0.1)],
      [u(r * 0.32), u(length * 0.2)],
    ],
    ice,
    { n: 24, glow: 2 },
  );
  if (close()) {
    spin(
      b,
      throat,
      [
        [u(r * 0.4), u(length * 0.12)],
        [u(r * 0.43), u(length * 0.06)],
        [u(r * 0.46), u(length * 0.12)],
      ],
      navy,
      { n: 32 },
    );
    for (let i = 0; i < 12; i++) {
      const a = (Math.PI * i) / 6;
      pipe(
        b,
        [0.24, 0.6].map((k): Vec3 => [
          throat[0] + u(length * 0.09),
          throat[1] + u(r * k * Math.cos(a)),
          throat[2] + u(r * k * Math.sin(a)),
        ]),
        u(0.55),
        navy,
        { n: 4 },
      );
    }
  }
}

/** A mouth with a rounded lip, a duct behind it and a fan at its end. */
export function intake(
  b: HullBuilder,
  at: Place,
  lip: Vec3[],
  {
    starboard = false,
    throat,
    fan,
    trim = steel,
  }: { starboard?: boolean; throat: number; fan: { y: number; z: number; r: number }; trim?: number },
) {
  const n = lip.length,
    cy = lip.reduce((sum, p) => sum + p[1], 0) / n,
    cz = lip.reduce((sum, p) => sum + p[2], 0) / n;
  const inset = (d: number, aft: number) =>
    lip.map(([s, y, z]): Vec3 => {
      const l = Math.hypot(y - cy, z - cz) || 1;
      return [s + aft, y - ((y - cy) / l) * d, z - ((z - cz) / l) * d];
    });
  // From the mouth to the fan the duct turns from the shape of the lip into a circle.
  const deep = (t: number) => {
    const e = t * t * (3 - 2 * t);
    return inset(4.4, 9).map(([s, y, z]): Vec3 => {
      const a = Math.atan2(z - cz, y - cy);
      return [
        s + (throat - s) * t,
        y + (fan.y + fan.r * Math.cos(a) - y) * e,
        z + (fan.z + fan.r * Math.sin(a) - z) * e,
      ];
    });
  };
  const walls = (near() ? [0, 0.14, 0.34, 0.56, 0.78, 1] : [0, 0.5, 1]).map(deep);
  const mouth = Math.min(...lip.map((p) => p[0]));
  // The duct looks inwards, so its rings run from the deep end out.
  loft(b, at, [inset(3.8, 2.5), ...walls].reverse(), (_, s) => (s > mouth + (throat - mouth) * 0.62 ? black : navy), {
    starboard,
  });
  loft(b, at, [inset(3.8, 2.5), inset(2.6, -1.1), inset(0.9, -1.4), lip], trim, { starboard });
  const hub = at(throat - 1, starboard ? -fan.y : fan.y, fan.z),
    k = Math.abs(at(0, 1, 0)[1]);
  spin(
    b,
    hub,
    [
      [fan.r * k, 0],
      [0, 0],
    ],
    black,
    { n: 20 },
  );
  if (!near()) return;
  spin(
    b,
    hub,
    [
      [fan.r * 0.3 * k, 0],
      [fan.r * 0.24 * k, 5 * k],
      [0, 9 * k],
    ],
    steel,
    { n: 12 },
  );
  const blades = close() ? 16 : 9;
  for (let i = 0; i < blades; i++) {
    const a = (2 * Math.PI * i) / blades,
      turn = a + 0.3;
    const p = (r: number, t: number, x: number): Vec3 => [
      hub[0] + x * k,
      hub[1] + r * k * Math.cos(t),
      hub[2] + r * k * Math.sin(t),
    ];
    b.quad(
      p(fan.r * 0.26, a, 0.6),
      p(fan.r * 0.97, a + 0.06, 0.6),
      p(fan.r * 0.97, turn, 3.4),
      p(fan.r * 0.26, turn, 3.4),
      slate,
    );
  }
}

export type Recess = { middle: Vec3; along: Vec3; up: Vec3 };
/**
 * Cut two square recesses into each cheek, one on top at s and y and one on
 * the side at s and z. Both of a side come together, starboard first.
 */
export function recesses(b: HullBuilder, sheet: Sheet, { top, side }: { top: Flat; side: Flat }, size: number) {
  const at = onSheet(sheet),
    skin = plating(b.geometry(), sheet);
  // Each recess lies square to the skin about it.
  const square = (from: Vec3, ahead: Vec3, beside: Vec3): Recess => {
    const along = unit(less(ahead, from)),
      out = unit(cross(along, unit(less(beside, from))));
    return { middle: from, along, up: cross(out, along) };
  };
  const places = [-1, 1].flatMap((s) => {
    const on = (x: number, y: number) => at(x, s * y, skin('top', x, s * y) ?? 0),
      by = (x: number, z: number) => at(x, skin(s > 0 ? 'port' : 'starboard', x, z) ?? 0, z);
    const [x, y] = top,
      [u, v] = side;
    return [square(on(x, y), on(x - 8 * s, y), on(x, y + 8)), square(by(u, v), by(u - 8 * s, v), by(u, v - 8))];
  });
  const width = size * sheet.unit;
  for (const { middle, along, up } of places) b.cutRoom(middle, along, up, cross(along, up), width, width, 0.12);
  return places;
}

/** A round vent with vanes in a square recess, as the sheet draws two on each cheek. */
export function vent(b: HullBuilder, middle: Vec3, along: Vec3, up: Vec3, size: number, depth: number) {
  const out = cross(along, up);
  const p = (u: number, v: number, w: number): Vec3 =>
    middle.map((c, i) => c + along[i] * u + up[i] * v + out[i] * w) as Vec3;
  const h = size / 2;
  const rim: [number, number][] = [
    [-h, -h],
    [h, -h],
    [h, h],
    [-h, h],
  ];
  rim.forEach(([u, v], i) => {
    const [x, y] = rim[(i + 1) % 4];
    const wall = [
      [p(u, v, 0.03), p(x, y, 0.03)],
      [p(u * 0.94, v * 0.94, -depth), p(x * 0.94, y * 0.94, -depth)],
    ];
    b.patch(facing(wall, less(middle, p((u + x) / 2, (v + y) / 2, 0))), steel);
    // A frame round the recess takes up the curve of the skin.
    const frame = [
      [p(u, v, 0.03), p(x, y, 0.03)],
      [p(u * 1.14, v * 1.14, 0.016), p(x * 1.14, y * 1.14, 0.016)],
      [p(u * 1.2, v * 1.2, -0.05), p(x * 1.2, y * 1.2, -0.05)],
    ];
    b.patch(facing(frame, out), silver);
  });
  b.quad(p(-h, -h, -depth), p(h, -h, -depth), p(h, h, -depth), p(-h, h, -depth), black);
  const n = close() ? 20 : 12,
    ring = (r: number, w: number) =>
      Array.from({ length: n }, (_, i) =>
        p(r * Math.cos((2 * Math.PI * i) / n), r * Math.sin((2 * Math.PI * i) / n), w),
      );
  b.shell(
    [
      ring(h * 0.9, -depth * 0.96),
      ring(h * 0.86, -depth * 0.35),
      ring(h * 0.74, -depth * 0.3),
      ring(h * 0.7, -depth * 0.96),
    ],
    slate,
  );
  const vanes = close() ? 12 : 6;
  for (let i = 0; i < vanes; i++) {
    const a = (2 * Math.PI * i) / vanes,
      c = a + 0.34;
    const q = (r: number, t: number, w: number) => p(r * Math.cos(t), r * Math.sin(t), w);
    b.patch(
      facing(
        [
          [q(h * 0.17, a, -depth * 0.5), q(h * 0.72, a, -depth * 0.5)],
          [q(h * 0.17, c, -depth * 0.85), q(h * 0.72, c, -depth * 0.85)],
        ],
        out,
      ),
      steel,
    );
  }
  b.shell([ring(h * 0.2, -depth * 0.9), ring(h * 0.18, -depth * 0.35), ring(0, -depth * 0.28)], gold);
}

// Landing gear

/** One oleo leg on a catapult shoe, from its trunnion down to the deck. All in model units. */
export function leg(b: HullBuilder, top: Vec3, foot: Vec3, { brace, size = 1 }: { brace?: Vec3; size?: number } = {}) {
  const on = (t: number): Vec3 => lerp(top, [foot[0], foot[1], foot[2] + 0.2], t);
  const mid = on(0.52),
    low = on(1);
  pipe(b, [top, mid], 0.085 * size, steel, { n: 10 });
  pipe(b, [on(0.44), on(0.54)], 0.105 * size, slate, { n: 10 });
  pipe(b, [mid, low], 0.056 * size, 0xc9d6e4, { n: 10 });
  if (brace) pipe(b, [brace, on(0.4)], 0.04 * size, steel, { n: 6 });
  if (near()) {
    // Scissors behind the piston, and the lamp that the deck crew reads.
    const back: Vec3 = [-0.17 * size, 0, 0];
    const elbow = on(0.76).map((v, i) => v + back[i]) as Vec3;
    pipe(b, [on(0.54), elbow, on(0.97)], 0.026 * size, slate, { n: 5 });
    block(
      b,
      top[0] * 0.5 + mid[0] * 0.5 + 0.1 * size,
      top[1] * 0.5 + mid[1] * 0.5,
      top[2] * 0.5 + mid[2] * 0.5,
      0.07,
      0.1,
      0.08,
      ice,
      { n: 8, glow: 1.2 },
    );
  }
  // The shoe: a sole, a rocker and the two jaws that take the rail.
  block(b, foot[0], foot[1], foot[2] + 0.055, 0.9, 0.42, 0.11, slate, { n: 10, round: 5, bevel: 0.04 });
  block(b, foot[0], foot[1], foot[2] + 0.15, 0.5, 0.24, 0.12, steel, { n: 10, round: 4, bevel: 0.05 });
  if (near())
    for (const s of [-1, 1]) block(b, foot[0] + 0.28 * s, foot[1], foot[2] + 0.12, 0.12, 0.34, 0.06, gold, { n: 8 });
}
