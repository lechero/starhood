import type { Vec3 } from '../../lib/astro/kepler';
import { random } from '../../lib/world/random';
import type { HullBuilder } from '../aurora/mesh';
import { ringRadius } from '../fitting/shapes';
import { U, at, ease, fillet, mirror, sides, stops, sweep, type P2 } from '../hull-kit';

// The shipyard of the United Systems: plates laid like bark over a dark hull,
// and the fittings that stand between them. Lengths are in thousandths of the
// ship unless a line says metres, so every function takes a frigate of 160 m
// and a carrier of 5 km. Guns are parts and are not drawn here.

// ── Paint ───────────────────────────────────────────────────────────────

/** docs/new-species/art-direction.md, section 1. */
export const paint = {
  plate: 0x5e6c7c,
  pale: 0x8592a0,
  weathered: 0x6e685f,
  deep: 0x3c4755,
  recess: 0x1a2029,
  marking: 0xdfe8ef,
  window: 0xffd7a1,
  dock: 0xf2f7ff,
  drive: 0x9fd0ff,
  core: 0xf4fbff,
};
/** The four paints of the plating. A ship may bring darker ones of her own. */
export type Livery = Pick<typeof paint, 'plate' | 'pale' | 'weathered' | 'deep'>;

/** Thousandths of the ship to the metre, for things of a known size. */
export const metre = (length: number) => 1000 / length;

// ── Places ──────────────────────────────────────────────────────────────

/** A spot on the hull with axes of its own: ahead, to the left and outward. */
export type Place = { o: Vec3; f: Vec3; l: Vec3; u: Vec3 };
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (v: Vec3): Vec3 => {
  const d = Math.hypot(...v) || 1;
  return [v[0] / d, v[1] / d, v[2] / d];
};
/** A place that looks along the deck or plate, the way a part on a mount does. */
export function place(s: number, y: number, z: number, out: Vec3 = [0, 0, 1], ahead: Vec3 = [1, 0, 0]): Place {
  const u = unit(out),
    lean = ahead.reduce((sum, v, i) => sum + v * u[i], 0),
    f = unit(ahead.map((v, i) => v - u[i] * lean) as Vec3);
  return { o: [at(s), y * U, z * U], f, l: cross(u, f), u };
}
/** A place on a wall, right way up: left is up the wall, and ahead reads as a line of text does. */
export const wall = (s: number, y: number, z: number, out: Vec3) => place(s, y, z, out, cross([0, 0, 1], unit(out)));
export const on = ({ o, f, l, u }: Place, a: number, b: number, c: number) =>
  o.map((v, i) => v + (f[i] * a + l[i] * b + u[i] * c) * U) as Vec3;
export const shift = (p: Place, a: number, b: number, c = 0): Place => ({ ...p, o: on(p, a, b, c) });

type Span = [from: number, to: number];
/** A block on a place, with its upright edges rounded and its top edge drawn
 * in. Its foot is left open, because it always stands on something. With a
 * round of 0 it is a plain box, for lamps and small things. */
export function block(
  b: HullBuilder,
  p: Place,
  [f0, f1]: Span,
  [l0, l1]: Span,
  [u0, u1]: Span,
  tint: number,
  o: { round?: number; bevel?: number; cap?: number; glow?: number } = {},
) {
  const across = Math.min(f1 - f0, l1 - l0),
    round = o.round ?? across * 0.16,
    bevel = Math.min(o.bevel ?? round * 0.7, across * 0.4, (u1 - u0) * 0.8);
  const plan = (inset: number, u: number) => {
    const corners: P2[] = [
      [f0 + inset, l0 + inset],
      [f1 - inset, l0 + inset],
      [f1 - inset, l1 - inset],
      [f0 + inset, l1 - inset],
    ];
    return (round ? fillet(corners, round, 2) : corners).map(([f, l]) => on(p, f, l, u));
  };
  const shoulder = plan(0, u1 - bevel),
    top = bevel ? plan(bevel, u1) : shoulder;
  b.patch([plan(0, u0), shoulder].map(closed), tint, o.glow);
  if (bevel) b.patch([shoulder, top].map(closed), tint, o.glow);
  lid(b, top, o.cap ?? tint, o.glow);
}
const closed = (ring: Vec3[]) => [...ring, ring[0]];
const lid = (b: HullBuilder, ring: Vec3[], tint: number, glow = 0) => {
  for (let i = 1; i < ring.length - 1; i += 2)
    b.quad(ring[0], ring[i], ring[i + 1], ring[(i + 2) % ring.length], tint, glow);
};
const hoop = (p: Place, r: number, u: number, n: number) =>
  Array.from({ length: n }, (_, i) => {
    const a = ((i + 0.5) * Math.PI * 2) / n;
    return on(p, r * Math.cos(a), r * Math.sin(a), u);
  });
// A turned shape on a place, through [height, radius], creased at every step.
function turned(b: HullBuilder, p: Place, steps: number[][], tint: number, cap = tint, glow = 0, n = 24) {
  for (let i = 1; i < steps.length; i++) {
    const [low, high] = [steps[i - 1], steps[i]].map(([u, r]) => hoop(p, r, u, n));
    b.patch([low, high].map(closed), tint, glow);
  }
  const [u, r] = steps.at(-1)!;
  lid(b, hoop(p, r, u, n), cap, glow);
}

/** The section of a knotted hull from its knot: station, half beam, deck and
 * keel, then half width of the keel, height of the chine and of the belt,
 * half width of the deck, and the radius of every corner. */
export const knotted =
  (k = 3) =>
  ([, half, top, bottom, keel, chine, belt, deck, round]: number[]) =>
    fillet(
      mirror([
        [keel, bottom],
        [half, chine],
        [half, belt],
        [deck, top],
      ]),
      round,
      k,
    );

// ── Skin ────────────────────────────────────────────────────────────────

/** The surface of a swept hull, to be asked where it lies and how it faces. */
export type Skin = {
  /** Length of half the outline, from the keel to the crown. */
  girth(s: number): number;
  /** The point a share of the way from the keel (0) round the port side to the crown (1). */
  round(s: number, share: number): { y: number; z: number; ny: number; nz: number };
  /** A place on the wall at a height, right way up. Lift is the way out from the skin. */
  flank(s: number, z: number, lift?: number, side?: number): Place;
  /** The same for a share of the way round, for decks and shoulders. */
  seat(s: number, share: number, lift?: number, side?: number): Place;
};
/** The outline has to come from `mirror` or `fillet(mirror(...))`: port side first, keel to crown. */
export function skinOf(knots: number[][], shape: (k: number[]) => P2[]): Skin {
  const known = new Map<number, { p: P2[]; d: number[] }>();
  const half = (s: number) => {
    let cut = known.get(s);
    if (!cut) {
      const outline = shape(ease(knots, s)),
        port = outline.slice(0, outline.length / 2),
        p: P2[] = [[0, port[0][1]], ...port, [0, port.at(-1)![1]]],
        d = [0];
      for (let i = 1; i < p.length; i++) d.push(d[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
      known.set(s, (cut = { p, d }));
    }
    return cut;
  };
  const point = ({ p, d }: { p: P2[]; d: number[] }, reach: number): P2 => {
    let i = 1;
    while (i < d.length - 1 && d[i] < reach) i++;
    const t = Math.min(1, Math.max(0, (reach - d[i - 1]) / (d[i] - d[i - 1] || 1)));
    return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t];
  };
  const round: Skin['round'] = (s, share) => {
    const cut = half(s),
      long = cut.d.at(-1)!,
      reach = share * long,
      [y, z] = point(cut, reach),
      // Across a short span, so a plate bends round a corner without a kink.
      span = long * 0.012,
      [y0, z0] = point(cut, reach - span),
      [y1, z1] = point(cut, reach + span),
      d = Math.hypot(y1 - y0, z1 - z0) || 1;
    return { y, z, ny: (z1 - z0) / d, nz: (y0 - y1) / d };
  };
  const seat: Skin['seat'] = (s, share, lift = 0, side = 1) => {
    const w = round(s, share);
    return wall(s, side * (w.y + w.ny * lift), w.z + w.nz * lift, [0, side * w.ny, w.nz]);
  };
  return {
    girth: (s) => half(s).d.at(-1)!,
    round,
    seat,
    flank(s, z, lift = 0, side = 1) {
      const { p, d } = half(s);
      let i = 2;
      while (i < p.length - 2 && p[i][1] < z) i++;
      const t = Math.min(1, Math.max(0, (z - p[i - 1][1]) / (p[i][1] - p[i - 1][1] || 1)));
      return seat(s, (d[i - 1] + (d[i] - d[i - 1]) * t) / d.at(-1)!, lift, side);
    },
  };
}

// ── Bark ────────────────────────────────────────────────────────────────

export type Bark = {
  /** The same seed lays the same plates. Give each part of a ship her own. */
  seed: string;
  from?: number;
  to?: number;
  /** The share of the girth to cover, from the keel (0) to the crown (1). */
  low?: number;
  high?: number;
  /** Plates to the area: 1 for a frigate, 3 or 4 for a carrier of some
   * kilometers. A whole hull takes about 32,000 triangles at 1 and 70,000 at 3,
   * or 45,000 at 3 when it is plain. */
  density?: number;
  /** Mean width and length of a plate at density 1. */
  width?: number;
  length?: number;
  /** The thinnest and the thickest plate. */
  lift?: Span;
  /** Plates of the second layer for each one below, laid across the joints. */
  over?: number;
  /** True where nothing may lie: pads, doors, bays. Asked on the port side. */
  clear?: (s: number, y: number, z: number) => boolean;
  livery?: Livery;
  /** Leave off the pale edges to save a third of the triangles. */
  plain?: boolean;
  /** Where the middle of the hull lies. A y lays the same on both sides. */
  y?: number;
  z?: number;
};
/** Long plates that overlap like driftwood, with the grain, over any swept hull. */
export function bark(b: HullBuilder, knots: number[][], shape: (k: number[]) => P2[], o: Bark) {
  const { from = knots[0][0], to = knots.at(-1)![0], low = 0, high = 1, density = 1, over = 0.34 } = o;
  const { plate, pale, weathered, deep } = o.livery ?? paint;
  const [thin, thick] = o.lift ?? [1.6, 4.4];
  const roll = random(o.seed),
    between = (a: number, c: number) => a + (c - a) * roll();
  const fine = Math.sqrt(density),
    wide = (o.width ?? 25) / fine,
    long = (o.length ?? 135) / fine;
  const skin = skinOf(knots, shape);
  const girth = Math.max(...stops(knots, 60, from, to).map(skin.girth)) * (high - low);
  const tint = (share: number) => {
    const r = roll();
    // The keel is darker than the flanks.
    if (share < 0.16 && r < 0.6) return deep;
    return r < 0.25 ? pale : r < 0.42 ? weathered : r < 0.5 ? deep : plate;
  };

  type Edge = (s: number) => number;
  type Plate = { s0: number; s1: number; a: Edge; c: Edge; lift: Span; camber: number; skew: Span; tint: number };
  const centers = o.y ? [o.y, -o.y] : [0];
  const draw = ({ s0, s1, a, c, lift, camber, skew, tint }: Plate, u0: number, u1: number) => {
    const middle = (s0 + s1) / 2,
      width = (c(middle) - a(middle)) * (u1 - u0) * skin.girth(middle);
    const m = Math.max(2, Math.ceil((s1 - s0) / (24 / Math.sqrt(fine)))),
      k = Math.max(2, Math.ceil(width / (7 / Math.sqrt(fine))));
    const edge = Math.min(1.5 / fine, width * 0.12),
      gap = Math.min(0.9 / fine, width * 0.06);
    // A point of the plate: a share along it, a share across it, drawn in by
    // so much from its rim, at a share of its thickness.
    const spot = (j: number, i: number, inset: number, share: number) => {
      const ends = inset / (s1 - s0),
        rims = inset / width;
      const v = ends + (j / m) * (1 - 2 * ends),
        w = rims + (i / k) * (1 - 2 * rims);
      const tip = Math.min(1, Math.min(v, 1 - v) / 0.16),
        // Both ends are a little narrower than the middle, like split wood.
        narrow = 1 - 0.2 * (1 - tip) ** 2;
      const s = Math.min(to, Math.max(from, s0 + (s1 - s0) * v + (w - 0.5) * (skew[0] + (skew[1] - skew[0]) * v)));
      const t = u0 + (u1 - u0) * (0.5 + (w - 0.5) * narrow),
        n = skin.round(s, a(s) + (c(s) - a(s)) * t);
      const rise = share < 0 ? share : (lift[0] + (lift[1] - lift[0]) * w + camber * (1 - (2 * w - 1) ** 2)) * share;
      return { s, y: n.y + n.ny * rise, z: n.z + n.nz * rise };
    };
    const grid = Array.from({ length: m + 1 }, (_, j) =>
      Array.from({ length: k + 1 }, (_, i) => spot(j, i, gap + edge, 1)),
    );
    // Once round the rim, back to where it began.
    const walk: Span[] = [
      ...Array.from({ length: k }, (_, i): Span => [0, i]),
      ...Array.from({ length: m }, (_, j): Span => [j, k]),
      ...Array.from({ length: k }, (_, i): Span => [m, k - i]),
      ...Array.from({ length: m + 1 }, (_, j): Span => [m - j, 0]),
    ];
    const top = walk.map(([j, i]) => grid[j][i]),
      lip = o.plain ? top : walk.map(([j, i]) => spot(j, i, gap, 0.7)),
      foot = walk.map(([j, i]) => spot(j, i, gap, -0.6));
    const bright = tint === pale ? plate : pale;
    for (const center of centers)
      for (const side of sides) {
        const lay = (row: { s: number; y: number; z: number }[]) =>
          row.map(({ s, y, z }): Vec3 => [at(s), (center + side * y) * U, ((o.z ?? 0) + z) * U]);
        b.patch(grid.map(lay), tint);
        if (!o.plain) b.patch([top, lip].map(lay), bright);
        b.patch([lip, foot].map(lay), paint.recess);
      }
  };
  // Cut a plate back to what is clear. Beside a thing that stands in only half
  // of its width, the other half goes on as a narrow plate.
  const { clear } = o;
  const fit = (p: Plate) => {
    const free = (s: number, u0: number, u1: number) =>
      !clear ||
      [0, 0.25, 0.5, 0.75, 1].every((t) => {
        const n = skin.round(s, p.a(s) + (p.c(s) - p.a(s)) * (u0 + (u1 - u0) * t));
        return !clear(s, n.y, n.z);
      });
    const runs = ([s0, s1]: Span, u0: number, u1: number) => {
      const marks = stops([[s0], [s1]], Math.max(2, 5 / fine)),
        found: Span[] = [];
      let start: number | undefined;
      marks.forEach((s, i) => {
        const open = free(s, u0, u1);
        if (open) start ??= s;
        if (start === undefined || (open && i < marks.length - 1)) return;
        const end = open ? s : marks[i - 1];
        if (end - start > wide * 0.7) found.push([start, end]);
        start = undefined;
      });
      return found;
    };
    // An end that was cut is cut square.
    const lay = ([s0, s1]: Span, u0: number, u1: number) =>
      draw({ ...p, s0, s1, skew: [s0 > p.s0 ? 0 : p.skew[0], s1 < p.s1 ? 0 : p.skew[1]] }, u0, u1);
    let done = p.s0;
    for (const whole of [...runs([p.s0, p.s1], 0, 1), [p.s1, p.s1] as Span]) {
      if (whole[0] - done > wide * 0.7)
        for (const u of [0, 0.5]) for (const half of runs([done, whole[0]], u, u + 0.5)) lay(half, u, u + 0.5);
      if (whole[1] > whole[0]) lay(whole, 0, 1);
      done = whole[1];
    }
  };

  // The courses run bow to stern. Their edges wander, and none meets the next.
  const count = Math.max(1, Math.round(girth / wide)),
    shares = Array.from({ length: count }, () => between(0.62, 1.38)),
    sum = shares.reduce((n, v) => n + v, 0);
  let reached = 0;
  const edges = Array.from({ length: count + 1 }, (_, i): Edge => {
    const base = low + ((high - low) * reached) / sum;
    reached += shares[i] ?? 0;
    if (!i || i === count) return () => base;
    const wave = ((high - low) / count) * 0.15,
      [p, q] = [between(0, 6.28), between(0, 6.28)];
    return (s) => base + wave * (Math.sin(s / (long * 0.55) + p) + 0.6 * Math.sin(s / (long * 0.23) + q));
  });
  const swing = (): Span => [between(-0.5, 0.5) * wide, between(-0.5, 0.5) * wide];
  let last: number[] = [],
    laid = 0;
  for (let i = 0; i < count; i++) {
    const joints: number[] = [];
    for (let s = from - between(0, 0.8) * long; s < to;) {
      let end = s + between(0.6, 1.5) * long;
      // No joint lies beside a joint of the course below.
      while (last.some((j) => Math.abs(j - end) < long * 0.14)) end += long * 0.16;
      joints.push(end);
      const s0 = Math.max(from, s),
        s1 = Math.min(to, end);
      if (s1 - s0 > wide * 0.8) {
        // Courses that meet their mirror image on the keel line end square.
        const middle = (!i && !low) || (i === count - 1 && high === 1);
        const lift: Span = [between(thin, thick * 0.8), between(thin, thick * 0.8)],
          skew = swing().map((v) => (middle ? 0 : v));
        fit({
          s0,
          s1,
          a: edges[i],
          c: edges[i + 1],
          lift,
          // One plate in three is half-round.
          camber: roll() < 0.34 ? wide * between(0.08, 0.16) : 0,
          skew: [s0 > from ? skew[0] : 0, s1 < to ? skew[1] : 0],
          tint: tint(low + ((high - low) * i) / count),
        });
        laid++;
      }
      s = end;
    }
    last = joints;
  }
  // The second layer covers a joint between two courses.
  const taken: number[][] = [];
  for (let tries = 0, more = Math.round(laid * over); more > 0 && tries < laid * 4 && count > 1; tries++) {
    const i = 1 + Math.floor(roll() * (count - 1)),
      s0 = between(from, to - long * 0.5),
      s1 = Math.min(to, s0 + between(0.5, 1.15) * long),
      reach = between(0.3, 0.42);
    if (taken.some(([j, a, c]) => Math.abs(j - i) < 2 && s0 < c + wide * 0.4 && s1 > a - wide * 0.4)) continue;
    taken.push([i, s0, s1]);
    more--;
    const lift = thick + between(0.4, 0.5) * thick;
    fit({
      s0,
      s1,
      a: (s) => edges[i](s) - (edges[i](s) - edges[i - 1](s)) * reach,
      c: (s) => edges[i](s) + (edges[i + 1](s) - edges[i](s)) * reach,
      lift: [lift, lift],
      camber: roll() < 0.4 ? wide * 0.1 : 0,
      skew: swing(),
      tint: tint(low + ((high - low) * i) / count),
    });
  }
}

/** The split bow of a carrier: slabs that end one after the other, like a log.
 * A knot is a station, half width, top and bottom. A slab with a y of its own
 * lies on both sides. */
export type Splinter = { y: number; knots: number[][] };
const split = ([, half, top, bottom]: number[]) =>
  fillet(
    mirror([
      [half * 0.8, bottom],
      [half, bottom + (top - bottom) * 0.3],
      [half, top - (top - bottom) * 0.3],
      [half * 0.8, top],
    ]),
    6,
    2,
  );
export function splitBow(b: HullBuilder, slabs: Splinter[]) {
  for (const { y, knots } of slabs)
    for (const side of y ? sides : [1]) sweep(b, knots, split, paint.deep, { y: side * y, step: 24 });
  for (const { y, knots } of slabs)
    bark(b, knots, split, {
      seed: 'end' + y,
      y,
      from: knots[0][0] + 1,
      width: 20,
      length: 62,
      plain: true,
      over: 0.2,
    });
}
/** The end grain of a slab: a plate that faces ahead, with the lit rooms of the
 * watch in it. The windows stand at station s, so the slab must start behind it. */
export function endGrain(
  b: HullBuilder,
  s: number,
  y: number,
  z: number,
  w: number,
  h: number,
  rows: number,
  n: number,
) {
  const p = wall(s, y, z, [1, 0, 0]);
  block(b, p, [-w / 2 - 3, w / 2 + 3], [-h / 2 - 3, h / 2 + 3], [-3, -0.45], paint.weathered, {
    round: 4,
    bevel: 1.4,
  });
  decks(b, p, w, h, rows, n, { seed: 'grain' + s, drop: 0.45 });
}

// ── Seats for parts ─────────────────────────────────────────────────────

/** The stand of a turret of a mount size on a ship of so many metres. The
 * place is the flat top, where the part goes. `drop` is how far it reaches in. */
export function turretPad(
  b: HullBuilder,
  p: Place,
  size: keyof typeof ringRadius,
  length: number,
  o: { drop?: number; flare?: number; livery?: Livery } = {},
) {
  const r = ringRadius[size] * metre(length),
    { plate, pale, deep } = o.livery ?? paint,
    drop = o.drop ?? r * 0.3,
    foot = r * (o.flare ?? 1.3);
  turned(
    b,
    p,
    [
      [-drop, foot],
      [-r * 0.12, r * 1.2],
    ],
    plate,
  );
  turned(
    b,
    p,
    [
      [-r * 0.12, r * 1.2],
      [0, r * 1.1],
    ],
    pale,
    deep,
  );
}
/** The flat bed of a bay on a deck or a wall: a dark floor in a low frame.
 * The place is the floor, where the part goes. */
export function bayBed(
  b: HullBuilder,
  p: Place,
  l: number,
  w: number,
  o: { rim?: number; drop?: number; livery?: Livery } = {},
) {
  const { deep, pale } = o.livery ?? paint,
    rim = o.rim ?? 4,
    drop = o.drop ?? rim,
    [x, y] = [l / 2, w / 2];
  block(b, p, [-x, x], [-y, y], [-drop, 0], deep, { round: rim, bevel: 0, cap: paint.recess });
  for (const side of sides) {
    const across: Span = side > 0 ? [y, y + rim] : [-y - rim, -y],
      along: Span = side > 0 ? [x, x + rim] : [-x - rim, -x];
    block(b, p, [-x - rim, x + rim], across, [-drop, rim * 0.7], pale, { round: rim * 0.3 });
    block(b, p, along, [-y, y], [-drop, rim * 0.7], pale, { round: rim * 0.3 });
  }
}

/** A round rod along a place, for pipes and for the ribs of the squared
 * ships. The place is its axis, so a rod on the plating is half sunk. An open
 * one has no caps, for a pipe that ends inside other parts. */
export function rod(
  b: HullBuilder,
  p: Place,
  [f0, f1]: Span,
  r: number,
  tint: number,
  o: { n?: number; cap?: number; open?: boolean } = {},
) {
  const n = o.n ?? 8;
  const ends = [f0, f1].map((f) =>
    Array.from({ length: n }, (_, i) => {
      const a = ((i + 0.5) * Math.PI * 2) / n;
      return on(p, f, r * Math.cos(a), r * Math.sin(a));
    }),
  );
  if (o.open) b.shell(ends, tint);
  else b.skin(ends, tint, o.cap ?? tint);
}

/** A shelf with a row of small turrets, for ships whose hull is a kilometer or
 * more. The place is the flat top at the middle of the row, which runs along
 * the ship. The drop is how far the shelf reaches in. */
export function gallery(
  b: HullBuilder,
  p: Place,
  n: number,
  pitch: number,
  width: number,
  o: { drop?: number; livery?: Livery } = {},
) {
  const { plate, pale, deep, weathered } = o.livery ?? paint,
    half = (n * pitch) / 2,
    drop = o.drop ?? width;
  block(b, p, [-half - width * 0.3, half + width * 0.3], [-width / 2, width / 2], [-drop, -width * 0.06], plate, {
    round: width * 0.2,
    bevel: width * 0.12,
    cap: weathered,
  });
  for (let i = 0; i < n; i++) {
    const q = shift(p, (i - (n - 1) / 2) * pitch, 0),
      r = Math.min(pitch, width) * 0.36;
    block(b, q, [-r, r], [-r, r], [-width * 0.1, 0], pale, { round: 0, cap: deep });
  }
}

/** An open trench along the deck for a fixed gun, on both sides of the keel
 * line. The run gives stations with the half width that starts there, and its
 * last station closes it. */
export type Trench = { y: number; floor: number; top: number; run: Span[] };
/** Cut the trenches out of the plating. All cuts come before anything that is not to be cut. */
export function cutTrench(b: HullBuilder, { y, floor, run }: Trench) {
  for (const side of sides)
    run.slice(1).forEach(([s1], i) => {
      const [s0, w] = run[i];
      b.cutWell(
        [
          [at(s0), (side * y - w) * U],
          [at(s0), (side * y + w) * U],
          [at(s1), (side * y + w) * U],
          [at(s1), (side * y - w) * U],
        ],
        floor * U,
      );
    });
}
/** Line the trenches: a floor, ribbed walls and a rim over the cut plates. */
export function gunTrench(
  b: HullBuilder,
  { y, floor, top, run }: Trench,
  o: { rim?: number; rib?: number; livery?: Livery } = {},
) {
  const { deep, pale } = o.livery ?? paint,
    rim = o.rim ?? 5,
    rib = o.rib ?? 24;
  for (const side of sides) {
    const p = (s: number, off: number, z: number): Vec3 => [at(s), (side * y + off) * U, z * U];
    run.slice(1).forEach(([s1], i) => {
      const [s0, w] = run[i],
        next = run[i + 1][1],
        end = i === run.length - 2 ? 0 : Math.min(w, next);
      b.quad(p(s0, -w, floor), p(s0, w, floor), p(s1, w, floor), p(s1, -w, floor), paint.recess);
      const deck = place((s0 + s1) / 2, side * y, top),
        l = (s1 - s0) / 2;
      for (const hand of sides) {
        b.quad(p(s0, hand * w, floor), p(s0, hand * w, top), p(s1, hand * w, top), p(s1, hand * w, floor), deep);
        const bar: Span = hand > 0 ? [w - 0.4, w + rim] : [-w - rim, 0.4 - w];
        block(b, deck, [-l, l], bar, [-rim, rim * 0.5], pale, { round: 0.6, bevel: rim * 0.3 });
        const n = Math.max(1, Math.round((s1 - s0) / rib));
        for (let j = 0; j < n; j++)
          b.box(
            at(s0 + ((j + 0.5) * (s1 - s0)) / n),
            (side * y + hand * (w - rim * 0.16)) * U,
            ((floor + top) / 2) * U,
            rim * 0.7 * U,
            rim * 0.34 * U,
            (top - floor) * U,
            paint.recess,
          );
        // Where the trench steps or ends, a cheek closes what is left.
        const wide = Math.max(w, next);
        if (end >= wide) continue;
        b.quad(
          p(s1, hand * end, floor),
          p(s1, hand * wide, floor),
          p(s1, hand * wide, top),
          p(s1, hand * end, top),
          deep,
        );
        const cheek: Span = hand > 0 ? [end, wide + rim] : [-wide - rim, -end],
          fore = next > w && i < run.length - 2;
        block(b, place(s1, side * y, top), fore ? [-0.4, rim] : [-rim, 0.4], cheek, [-rim, rim * 0.5], pale, {
          round: 0.6,
          bevel: rim * 0.3,
        });
      }
    });
  }
}

// ── Drives ──────────────────────────────────────────────────────────────

/** One round jet on a place, firing outward. It stands clear of whatever is under it. */
export function jet(b: HullBuilder, p: Place, r: number, o: { livery?: Livery; n?: number } = {}) {
  const { deep, pale } = o.livery ?? paint,
    n = o.n ?? 14;
  turned(
    b,
    p,
    [
      [-r * 0.3, r * 1.24],
      [r * 0.4, r * 1.24],
    ],
    deep,
    deep,
    0,
    n,
  );
  turned(
    b,
    p,
    [
      [r * 0.4, r * 1.24],
      [r * 0.55, r * 1.1],
      [r * 0.55, r * 0.94],
    ],
    pale,
    paint.recess,
    0,
    n,
  );
  turned(
    b,
    p,
    [
      [r * 0.56, r * 0.8],
      [r * 0.6, r * 0.76],
    ],
    paint.drive,
    paint.drive,
    1.1,
    n,
  );
  turned(
    b,
    p,
    [
      [r * 0.62, r * 0.42],
      [r * 0.66, r * 0.38],
    ],
    paint.core,
    paint.core,
    1.8,
    n,
  );
}
/** A thruster block: a housing with a row of jets that fire off the hull, and
 * jets at one side, at both or at none that push her sideways. `n` is the
 * number of sides of a jet. */
export function thruster(
  b: HullBuilder,
  p: Place,
  l: number,
  w: number,
  h: number,
  o: { jets?: number; rows?: number; flank?: number[]; drop?: number; livery?: Livery; n?: number } = {},
) {
  const { jets = 2, rows = 1, flank = [], drop = h * 0.5, livery = paint, n } = o;
  block(
    b,
    p,
    [-l / 2 - h * 0.4, l / 2 + h * 0.4],
    [-w / 2 - h * 0.2, w / 2 + h * 0.2],
    [-drop, h * 0.35],
    livery.deep,
    {
      round: h * 0.4,
    },
  );
  block(b, p, [-l / 2, l / 2], [-w / 2, w / 2], [0, h], livery.plate, {
    round: h * 0.34,
    bevel: h * 0.2,
    cap: livery.weathered,
  });
  const r = Math.min(l / jets, w / rows) * 0.33;
  for (let i = 0; i < jets; i++) {
    const f = ((i + 0.5) / jets - 0.5) * l * 0.94;
    for (let j = 0; j < rows; j++) jet(b, shift(p, f, ((j + 0.5) / rows - 0.5) * w * 0.94, h), r, { livery, n });
    for (const side of flank) {
      const o = on(p, f, (side * w) / 2, h * 0.52);
      jet(b, { o, f: p.f, l: p.u, u: p.l.map((v) => v * side) as Vec3 }, Math.min(h * 0.3, r), { livery, n });
    }
  }
}
/** A main drive that faces aft, with its lip at a station. `square` goes from
 * a round bell (0) for the knotted ships to a block (1) for the battleships. */
export function mainDrive(
  b: HullBuilder,
  s: number,
  y: number,
  z: number,
  w: number,
  h: number,
  depth: number,
  o: { square?: number; livery?: Livery; petals?: number } = {},
) {
  const { plate, pale, weathered, deep } = o.livery ?? paint,
    n = 32,
    power = 2 / (2 + 7 * (o.square ?? 0)),
    petals = o.petals ?? 8;
  // A ring of the bell: a share of the way forward from the lip, and a size.
  const spot = (back: number, k: number, a: number, lift = 0): Vec3 => {
    const [c, d] = [Math.cos(a), Math.sin(a)].map((v) => Math.sign(v) * Math.abs(v) ** power);
    return [at(s - depth * back), (y + ((w / 2) * k + lift) * c) * U, (z + ((h / 2) * k + lift) * d) * U];
  };
  const ring = (back: number, k: number) =>
    Array.from({ length: n + 1 }, (_, i) => spot(back, k, (i * Math.PI * 2) / n));
  const band = (steps: Span[], tint: number, glow = 0) =>
    b.patch(
      steps.map(([back, k]) => ring(back, k)),
      tint,
      glow,
    );
  band(
    [
      [1, 0.8],
      [0.62, 0.94],
      [0.2, 0.97],
      [0.06, 0.95],
    ],
    deep,
  );
  band(
    [
      [0.06, 0.95],
      [0, 0.92],
      [0, 0.85],
      [0.06, 0.82],
    ],
    pale,
  );
  band(
    [
      [0.06, 0.82],
      [0.3, 0.72],
      [0.52, 0.68],
    ],
    paint.recess,
  );
  band(
    [
      [0.52, 0.68],
      [0.5, 0.52],
    ],
    paint.drive,
    0.8,
  );
  band(
    [
      [0.5, 0.52],
      [0.48, 0.3],
    ],
    paint.drive,
    1.7,
  );
  band(
    [
      [0.48, 0.3],
      [0.46, 0],
    ],
    paint.core,
    2.4,
  );
  // A flow ring in the throat, held by four struts.
  band(
    [
      [0.36, 0.45],
      [0.22, 0.43],
      [0.22, 0.39],
      [0.36, 0.38],
    ],
    deep,
  );
  for (let i = 0; i < 4; i++) {
    const a = (i + 0.5) * (Math.PI / 2),
      e = 0.05;
    for (const back of [0.24, 0.34])
      b.quad(
        spot(back, 0.44, a - e),
        spot(back, 0.75, a - e * 0.6),
        spot(back, 0.75, a + e * 0.6),
        spot(back, 0.44, a + e),
        deep,
      );
  }
  // Armor petals round the bell, no two of one length.
  const thick = Math.min(w, h) * 0.045;
  for (let i = 0; i < petals; i++) {
    const a0 = ((i + 0.06) * Math.PI * 2) / petals,
      a1 = ((i + 0.94) * Math.PI * 2) / petals,
      end = 0.12 + 0.14 * ((i * 5) % 3) * 0.5;
    const rows = (
      [
        [0.98, 0.82],
        [0.62, 0.94],
        [end, 0.97],
      ] as Span[]
    ).map(([back, k]) =>
      Array.from({ length: 6 }, (_, j) => {
        const a = a0 + ((a1 - a0) * j) / 5;
        return { top: spot(back, k, a, thick), foot: spot(back, k, a, -0.4) };
      }),
    );
    b.patch(
      rows.map((r) => r.map((v) => v.top)),
      i % 4 === 1 ? pale : i % 3 === 2 ? weathered : plate,
    );
    for (const row of [rows[0], rows[2]]) b.patch([row.map((v) => v.top), row.map((v) => v.foot)], paint.recess);
    for (const e of [0, 5]) b.patch([rows.map((r) => r[e].top), rows.map((r) => r[e].foot)], paint.recess);
  }
}

/** A swept hull drawn small on a place, for a ship at her berth. Her middle
 * lies on the place and her bow looks along it. `k` is the size of one of her
 * thousandths, and the knots are the ones she is built from herself. */
export function moored(
  b: HullBuilder,
  p: Place,
  k: number,
  knots: number[][],
  shape: (k: number[]) => P2[],
  tint: number,
  o: { step?: number; cap?: number } = {},
) {
  const rings = stops(knots, o.step ?? 60).map((s) =>
    shape(ease(knots, s)).map(([y, z]) => on(p, (500 - s) * k, y * k, z * k)),
  );
  b.skin(rings, tint, o.cap ?? tint);
}

// ── Doors, docks and lugs ───────────────────────────────────────────────

/** The mouth of a dock or a bay. The place is the middle of the opening, on a wall. */
export type Mouth = {
  p: Place;
  w: number;
  h: number;
  depth: number;
  /** How far the frame stands off the skin, over the plates beside it. */
  proud?: number;
  /** Rows of lit windows on the back wall: decks. */
  decks?: number;
  /** Door leaves drawn across the mouth. */
  shut?: boolean;
  /** The hall has no back wall, because it goes on to the door in the other side. */
  through?: boolean;
  /** Square edges and two ribs to a leaf, for a ship with thirty docks. */
  plain?: boolean;
  livery?: Livery;
};
/** Open the plating at a mouth, down to its depth. Cuts come first, as with a trench. */
export function cutMouth(b: HullBuilder, { p, w, h, depth }: Mouth) {
  b.cutRoom(p.o, p.f, p.l, p.u, w * U, h * U, depth * U);
}
/** The mouth itself: a frame with dock lights, a lit hall behind it and the leaves of its door. */
export function dockMouth(
  b: HullBuilder,
  { p, w, h, depth, proud = 4, decks = 0, shut, through, plain, livery = paint }: Mouth,
) {
  const [x, y] = [w / 2, h / 2],
    t = Math.min(w, h) * 0.12;
  const wallTo = (a: Vec3, c: Vec3, tint: number, glow: number) => {
    const back = p.u.map((v) => v * (depth + proud) * U);
    b.quad(a, c, c.map((v, i) => v - back[i]) as Vec3, a.map((v, i) => v - back[i]) as Vec3, tint, glow);
  };
  const corner = (f: number, l: number) => on(p, f * x, l * y, proud);
  // The hall is lit from its roof, so the floor and the back are the brightest.
  wallTo(corner(-1, -1), corner(1, -1), livery.pale, 0.5);
  wallTo(corner(-1, 1), corner(1, 1), livery.deep, 0.1);
  for (const side of sides) wallTo(corner(side, -1), corner(side, 1), livery.plate, 0.32);
  if (!through)
    b.quad(on(p, -x, -y, -depth), on(p, x, -y, -depth), on(p, x, y, -depth), on(p, -x, y, -depth), livery.plate, 0.4);
  for (const f of [-0.5, 0.5])
    block(
      b,
      { ...p, o: on(p, f * x, y - t * 0.1, -depth / 2), l: p.u, u: p.l.map((v) => -v) as Vec3 },
      [-t * 0.14, t * 0.14],
      [-depth * 0.42, depth * 0.42],
      [0, t * 0.2],
      paint.dock,
      { glow: 1.5, round: 0 },
    );
  for (let j = 0; j < decks; j++) {
    const n = Math.max(3, Math.round((w / h) * decks * 1.6)),
      l = ((j + 0.7) / decks) * h - y;
    for (let i = 0; i < n; i++)
      if ((i * 3 + j * 5) % 7 !== 2)
        block(
          b,
          shift(p, ((i + 0.5) / n - 0.5) * w * 0.9, l, -depth),
          [(-w / n) * 0.26, (w / n) * 0.26],
          [(-h / decks) * 0.13, (h / decks) * 0.13],
          [-1, t * 0.05],
          paint.window,
          { glow: 1.3, round: 0 },
        );
  }
  // The frame, thicker over the mouth, with a lamp at each corner. It stands a
  // hair inside the hall, so that no two faces share a plane.
  const frame = { round: plain ? 0 : t * 0.2, bevel: t * 0.22 },
    lap = t * 0.06;
  for (const side of sides) {
    block(
      b,
      p,
      side > 0 ? [x - lap, x + t] : [-x - t, lap - x],
      [-y - t * 0.8, y + t],
      [-proud, proud],
      livery.pale,
      frame,
    );
    block(
      b,
      p,
      [-x, x],
      side > 0 ? [y - lap, y + t] : [-y - t * 0.8, lap - y],
      [-proud, proud * (side > 0 ? 1.3 : 0.8)],
      livery.plate,
      frame,
    );
    for (const end of sides)
      block(
        b,
        shift(p, side * (x + t / 2), end * y * 0.8, proud),
        [-t * 0.16, t * 0.16],
        [-t * 0.4, t * 0.4],
        [-0.2, t * 0.12],
        paint.dock,
        { glow: 1.6, round: 0 },
      );
  }
  // Two leaves that meet in the middle, or their edges when they are drawn back.
  for (const side of sides) {
    const near = shut ? t * 0.03 : x * 0.86,
      leaf: Span = side > 0 ? [near, x] : [-x, -near];
    block(b, p, leaf, [-y, y], [-t, -t * 0.25], shut ? livery.weathered : livery.plate, {
      round: plain ? 0 : t * 0.08,
      bevel: t * 0.08,
    });
    if (!shut) continue;
    // Ribs, and a pale bar beside the seam.
    for (const l of plain ? [-0.45, 0.45] : [-0.6, -0.2, 0.2, 0.6])
      block(
        b,
        shift(p, side * x * 0.54, l * y),
        [-x * 0.36, x * 0.36],
        [-h * 0.05, h * 0.05],
        [-t * 0.4, t * 0.12],
        livery.deep,
        { round: plain ? 0 : t * 0.12, bevel: t * 0.084 },
      );
    block(
      b,
      shift(p, side * (near + t * 0.24), 0),
      [-t * 0.1, t * 0.1],
      [-y * 0.86, y * 0.86],
      [-t * 0.4, -t * 0.12],
      paint.marking,
      { round: 0 },
    );
  }
}
/** A round hatch: an airlock or an escape pod, with a lamp over it. */
export function hatch(b: HullBuilder, p: Place, r: number, o: { livery?: Livery; proud?: number } = {}) {
  const { deep, pale, weathered } = o.livery ?? paint,
    rise = o.proud ?? r * 0.4;
  turned(
    b,
    p,
    [
      [-r * 0.6, r * 1.3],
      [rise, r * 1.3],
      [rise + r * 0.1, r * 1.14],
    ],
    deep,
    paint.recess,
    0,
    16,
  );
  turned(
    b,
    p,
    [
      [rise, r * 0.98],
      [rise + r * 0.2, r * 0.9],
      [rise + r * 0.32, r * 0.55],
    ],
    weathered,
    pale,
    0,
    16,
  );
  for (const a of [0, 1, 2, 3]) {
    const [c, d] = [Math.cos(a * 1.571 + 0.785), Math.sin(a * 1.571 + 0.785)];
    block(
      b,
      shift(p, c * r * 1.05, d * r * 1.05, rise),
      [-r * 0.12, r * 0.12],
      [-r * 0.12, r * 0.12],
      [-0.2, r * 0.26],
      pale,
      { round: 0 },
    );
  }
  block(
    b,
    shift(p, 0, r * 1.62, rise * 0.6),
    [-r * 0.36, r * 0.36],
    [-r * 0.1, r * 0.1],
    [-rise, r * 0.12],
    paint.dock,
    { glow: 1.5, round: 0 },
  );
}
/** A docking lug: two cheeks with a pin between them, where a carrier's clamp takes hold. */
export function lug(b: HullBuilder, p: Place, l: number, w: number, h: number, livery: Livery = paint) {
  block(b, p, [-l / 2, l / 2], [-w / 2, w / 2], [-h * 0.6, h * 0.3], livery.deep, { round: w * 0.12 });
  for (const side of sides)
    block(b, p, [-l * 0.34, l * 0.34], side > 0 ? [w * 0.2, w * 0.42] : [-w * 0.42, -w * 0.2], [0, h], livery.pale, {
      round: w * 0.05,
      bevel: h * 0.24,
    });
  block(b, p, [-l * 0.1, l * 0.1], [-w * 0.3, w * 0.3], [h * 0.42, h * 0.72], livery.weathered);
  for (const end of sides)
    block(
      b,
      shift(p, end * l * 0.42, 0, h * 0.3),
      [-l * 0.03, l * 0.03],
      [-w * 0.2, w * 0.2],
      [-0.2, h * 0.14],
      paint.dock,
      { glow: 1.6, round: 0 },
    );
}

// ── Lamps and marks ─────────────────────────────────────────────────────

/** A short row of warm windows in a dark strip along the flank. Keep it under a tenth of the ship. */
export function windowRow(
  b: HullBuilder,
  skin: Skin,
  s0: number,
  s1: number,
  z: number,
  n: number,
  o: { w?: number; h?: number; proud?: number; skip?: number } = {},
) {
  const pitch = (s1 - s0) / n,
    { w = pitch * 0.5, h = pitch * 0.4, proud = 5, skip = 0 } = o;
  for (const side of sides)
    for (let i = 0; i < n; i++) {
      const p = skin.flank(s0 + (i + 0.5) * pitch, z, proud, side);
      block(b, p, [-pitch / 2 - 0.1, pitch / 2 + 0.1], [-h, h], [-proud - 1, 0], paint.recess, { round: 0 });
      if (!skip || i % skip !== skip - 1)
        block(b, p, [-w / 2, w / 2], [-h / 2, h / 2], [-0.2, h * 0.14], paint.window, { round: 0, glow: 1.3 });
    }
}
/** A road behind glass along the flank of a carrier, 13 m wide, with lamps, a
 * frame every 15 m and a bus or two under way. `m` is a metre on her. */
export function roadway(b: HullBuilder, skin: Skin, m: number, s0: number, s1: number, share: number, side: number) {
  const k = m * 2.4,
    n = Math.round((s1 - s0) / (6 * k)),
    pitch = (s1 - s0) / n;
  const span = (a: number, c: number): Span => [a * k, c * k];
  for (let i = 0; i < n; i++) {
    const p = skin.seat(s0 + (i + 0.5) * pitch, share, 3, side),
      f = pitch / 2 + 0.2 * k,
      [w, u] = [1.6 * k, 0.1 * k];
    block(b, p, [-f, f], span(-2.6, 2.6), [-6, 0], paint.recess, { round: 0 });
    // The road bed, the lamps over it and the frame of the glass.
    b.quad(on(p, -f, -w, u), on(p, f, -w, u), on(p, f, w, u), on(p, -f, w, u), paint.window, 0.32);
    block(b, p, [-f, f], span(1.1, 1.5), span(0, 0.5), paint.window, { round: 0, glow: 1.4 });
    for (const l of sides)
      block(b, p, [-f, f], l > 0 ? span(1.7, 2.9) : span(-2.9, -1.7), [-3, 1.6 * k], paint.pale, { round: 0 });
    block(b, p, [f - 0.7 * k, f], span(-1.8, 1.8), span(0, 1.3), paint.deep, { round: 0 });
    if (i % 5 === 2) block(b, p, span(-1.9, 1.9), span(-1.6, -0.3), span(0, 1), paint.marking, { round: 0, glow: 0.3 });
  }
}

/** The end of some decks: a dark panel in a thin frame with rows of lit
 * windows, one row to a deck. A window costs two triangles, so a ship of some
 * kilometers can have as many as her size asks for. */
export function decks(
  b: HullBuilder,
  p: Place,
  w: number,
  h: number,
  rows: number,
  n: number,
  o: { seed?: string; drop?: number; livery?: Livery } = {},
) {
  const roll = random(o.seed ?? 'decks'),
    t = (h / rows) * 0.3,
    tint = o.livery?.pale ?? paint.pale;
  block(b, p, [-w / 2 - t, w / 2 + t], [-h / 2 - t, h / 2 + t], [-(o.drop ?? h * 0.5), 0], tint, {
    round: 0,
    bevel: t * 0.4,
    cap: paint.recess,
  });
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < n; i++) {
      if (roll() < 0.24) continue;
      const f = ((i + 0.5) / n - 0.5) * w,
        l = ((j + 0.5) / rows - 0.5) * h,
        [x, y] = [(w / n) * 0.32, (h / rows) * 0.24],
        u = t * 0.12;
      b.quad(
        on(p, f - x, l - y, u),
        on(p, f + x, l - y, u),
        on(p, f + x, l + y, u),
        on(p, f - x, l + y, u),
        paint.window,
        1.2,
      );
    }
}
// Strokes through points on a grid four wide and eight high, x before y.
const strokes: Record<string, string> = {
  '0': '00 40 48 08 00',
  '1': '16 28 20',
  '2': '08 48 44 04 00 40',
  '3': '08 48 40 00|14 44',
  '4': '08 04 44|48 40',
  '5': '48 08 04 44 40 00',
  '6': '48 08 00 40 44 04',
  '7': '08 48 20',
  '8': '00 40 48 08 00|04 44',
  '9': '00 40 48 08 04 44',
  '-': '14 34',
};
/** A hull number in thin raised strokes, centered on a place on a wall. */
export function hullNumber(b: HullBuilder, p: Place, text: string, height: number, tint = paint.marking) {
  const k = height / 4,
    t = k * 0.3,
    start = -((text.length * 3 - 1) * k) / 2;
  [...text].forEach((letter, i) => {
    for (const line of (strokes[letter] ?? '').split('|')) {
      const points = line.split(' ').map(([f, l]): P2 => [start + (i * 3 + +f / 2) * k, (+l / 2 - 2) * k]);
      for (let j = 1; j < points.length; j++) {
        const [a, c] = [points[j - 1], points[j]];
        const d = Math.hypot(c[0] - a[0], c[1] - a[1]),
          [e, g] = [((c[0] - a[0]) / d) * t, ((c[1] - a[1]) / d) * t];
        const corners: P2[] = [
          [a[0] - e + g, a[1] - g - e],
          [c[0] + e + g, c[1] + g - e],
          [c[0] + e - g, c[1] + g + e],
          [a[0] - e - g, a[1] - g + e],
        ];
        b.skin(
          [-0.3, t * 0.5].map((u) => corners.map(([f, l]) => on(p, f, l, u))),
          tint,
          tint,
          0.15,
        );
      }
    }
  });
}

// ── Squared armor ───────────────────────────────────────────────────────

/** One of the four faces of a squared ship: half its width, and a place on it
 * by station, distance from its middle line and height over the plating. */
export type BarFace = {
  name: 'crown' | 'keel' | 'port' | 'starboard';
  half: number;
  at: (s: number, across: number, h?: number) => Place;
};
/** The faces of a bar with half beam `y` and half height `z` about a middle
 * height. `flat` gives the half widths of the decks and of the sides. */
export const barFaces = (y: number, z: number, [deck, side]: P2, middle = 0): BarFace[] => [
  { name: 'crown', half: deck, at: (s, a, h = 0) => place(s, a, middle + z + h) },
  { name: 'keel', half: deck, at: (s, a, h = 0) => place(s, a, middle - z - h, [0, 0, -1]) },
  { name: 'port', half: side, at: (s, a, h = 0) => place(s, y + h, middle + a, [0, 1, 0]) },
  { name: 'starboard', half: side, at: (s, a, h = 0) => place(s, -y - h, middle + a, [0, -1, 0]) },
];

/** Armor slabs laid in lanes along a face, like masonry: calm next to bark. A
 * lane is a span from the middle line, and lies on both sides of it. Opposite
 * faces with one seed get the same slabs. */
export function masonry(
  b: HullBuilder,
  face: BarFace,
  [s0, s1]: Span,
  lanes: Span[],
  o: { seed: string; length: Span; lift: Span; gap?: number; livery?: Livery; quiet?: boolean },
) {
  const roll = random(o.seed),
    { plate, pale, weathered, deep } = o.livery ?? paint,
    { gap = 0.5, quiet } = o,
    k = quiet ? 0.45 : 1;
  for (const [near, far] of lanes)
    for (let s = s0; s < s1 - 0.01;) {
      const long = o.length[0] + roll() * (o.length[1] - o.length[0]),
        end = s1 - s < long * 1.5 ? s1 : s + long,
        r = roll();
      const tint = r < 0.25 * k ? pale : r < 0.42 * k ? weathered : r < 0.52 * k ? deep : plate;
      const h = o.lift[0] + roll() * (o.lift[1] - o.lift[0]),
        half = (end - s - gap) / 2;
      // The middle lane is one slab wide.
      for (const span of near ? [[near, far] as Span, [-far, -near] as Span] : [[-far, far] as Span])
        block(b, face.at((s + end) / 2, 0), [-half, half], span, [-0.3, h], tint, { round: 0, bevel: h * 0.6 });
      s = end;
    }
}

/** A gun position that was never filled: the ring of the mount under a flat
 * lid, with two straps across it and bolts round the rim. */
export function blankedMount(b: HullBuilder, p: Place, r: number, o: { livery?: Livery } = {}) {
  const { plate, pale, weathered, deep } = o.livery ?? paint;
  const h = r * 0.12;
  turned(
    b,
    p,
    [
      [-h, r * 1.16],
      [h, r * 1.1],
    ],
    plate,
    deep,
  );
  turned(
    b,
    p,
    [
      [h, r * 0.96],
      [h * 1.7, r * 0.9],
    ],
    weathered,
    weathered,
  );
  const w = r * 0.13;
  for (const l of sides)
    block(b, shift(p, 0, l * r * 0.4), [-r * 0.98, r * 0.98], [-w, w], [h * 0.8, h * 2.3], pale, {
      round: 0,
      bevel: h * 0.4,
    });
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * Math.PI) / 4;
    block(b, shift(p, r * 1.03 * Math.cos(a), r * 1.03 * Math.sin(a), h), [-w, w], [-w, w], [-0.1, h * 0.7], pale, {
      round: 0,
    });
  }
}
