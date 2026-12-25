import type { Vec3 } from '../../lib/astro/kepler';
import * as m from './kit-maxolhx';
import { at, curve, hoop, HullBuilder, spot, stops, tube, turned, U, type P2, type P3 } from './parts';

// Parts for the great Maxolhx warships, and for Valkyrie, who was built out of
// them. These ships are about a kilometre long, so what tells their size is the
// small things: decks of three and a half metres, lit slits, hatches, tiles.
//
// Bodies and plates are drawn in thousandths of the length, like the rest of the
// Maxolhx kit. What is laid on a panel is measured in metres, true to the ship.
export type Big = m.Body & { metres: number };

// The same scatter on every build, so a ship never changes between visits.
export const chance = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// ---- Panels. A panel is a piece of skin as a grid of points with a way out at
// each. Reading a place off the grid costs next to nothing, so a panel can carry
// hundreds of small parts. t runs aft and u from the keel towards the crown,
// each from 0 to 1. A part of a panel is a window on the same grid.
export type Panel = { points: Vec3[][]; out: Vec3[][]; long: number; wide: number; unit: number; window: [t0: number, t1: number, u0: number, u1: number] };
// How finely a panel is divided along and across.
const grain = ({ points, window: [t0, t1, u0, u1] }: Panel) => [
  Math.max(1, Math.ceil((points.length - 1) * Math.abs(t1 - t0) - 0.01)),
  Math.max(1, Math.ceil((points[0].length - 1) * Math.abs(u1 - u0) - 0.01)),
];

const span = (a: Vec3, b: Vec3) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);

// The panel through a grid of points. `heart` lies inside the ship.
function quilt(points: Vec3[][], metres: number, heart: Vec3): Panel {
  const rows = points.length - 1,
    cols = points[0].length - 1,
    unit = 400 / metres;
  const away = points.map((row, j) =>
    row.map((p, i): Vec3 => {
      const a = points[Math.max(0, j - 1)][i],
        c = points[Math.min(rows, j + 1)][i],
        d = row[Math.max(0, i - 1)],
        e = row[Math.min(cols, i + 1)];
      const [ax, ay, az] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
        [bx, by, bz] = [e[0] - d[0], e[1] - d[1], e[2] - d[2]];
      const x = ay * bz - az * by,
        y = az * bx - ax * bz,
        z = ax * by - ay * bx,
        length = Math.hypot(x, y, z);
      if (length > 1e-7) return [x / length, y / length, z / length];
      // A plate that comes to a point has no way across it there.
      const r = Math.hypot(p[1] - heart[1], p[2] - heart[2]) || 1;
      return [0, (p[1] - heart[1]) / r, (p[2] - heart[2]) / r];
    }),
  );
  const j = rows >> 1,
    i = cols >> 1,
    p = points[j][i],
    n = away[j][i];
  const flip = (p[0] - heart[0]) * n[0] + (p[1] - heart[1]) * n[1] + (p[2] - heart[2]) * n[2] < 0;
  if (flip) for (const row of away) for (const q of row) for (let k = 0; k < 3; k++) q[k] = -q[k];
  let long = 0,
    wide = 0;
  for (let k = 0; k < rows; k++) long += span(points[k][i], points[k + 1][i]);
  for (let k = 0; k < cols; k++) wide += span(points[j][k], points[j][k + 1]);
  return { points, out: away, long: long / unit, wide: wide / unit, unit, window: [0, 1, 0, 1] };
}

// A place on a panel, so many metres above it.
export function put({ points, out, unit, window: [t0, t1, u0, u1] }: Panel, along: number, across: number, lift = 0): Vec3 {
  const t = t0 + (t1 - t0) * along,
    u = u0 + (u1 - u0) * across;
  const rows = points.length - 1,
    cols = points[0].length - 1;
  const j = Math.min(rows - 1, Math.max(0, Math.floor(t * rows))),
    i = Math.min(cols - 1, Math.max(0, Math.floor(u * cols)));
  const y = t * rows - j,
    x = u * cols - i;
  const a = (1 - y) * (1 - x),
    c = (1 - y) * x,
    d = y * (1 - x),
    e = y * x,
    h = lift * unit;
  const [p, q] = [points[j], points[j + 1]],
    [n, o] = [out[j], out[j + 1]];
  const one = (k: 0 | 1 | 2) =>
    a * (p[i][k] + n[i][k] * h) + c * (p[i + 1][k] + n[i + 1][k] * h) + d * (q[i][k] + o[i][k] * h) + e * (q[i + 1][k] + o[i + 1][k] * h);
  return [one(0), one(1), one(2)];
}

// A part of each panel. A range given backwards turns the panel round, which is
// how the two halves of a plate over the crown come to mirror each other.
export const cut = (panels: Panel[], [t0, t1]: [number, number], [u0, u1]: [number, number] = [0, 1]): Panel[] =>
  panels.map((p) => {
    const [a, c, d, e] = p.window;
    return {
      ...p,
      long: p.long * Math.abs(t1 - t0),
      wide: p.wide * Math.abs(u1 - u0),
      window: [a + (c - a) * t0, a + (c - a) * t1, d + (e - d) * u0, d + (e - d) * u1],
    };
  });
// The port and the starboard half of a plate that lies over the crown or under
// the keel, less a strip of so many metres along the middle.
export const halves = (panels: Panel[], gap = 0): Panel[] =>
  panels.flatMap((p) => {
    const k = 0.5 - gap / 2 / p.wide;
    return [...cut([p], [0, 1], [0, k]), ...cut([p], [0, 1], [1, 1 - k])];
  });

// Where a range of shares lies on both sides, or once over the crown or keel.
type Reach = { v: [number, number]; only?: 1 | -1 };
const over = ({ v: [lo, hi], only }: Reach) => (only ? undefined : hi > 1 ? 1 : lo < 0 ? 0 : undefined);
const sided = (o: Reach) => (over(o) !== undefined ? [false] : o.only ? [o.only < 0] : [false, true]);

const heartOf = (body: Big, s: number): Vec3 => {
  const [a, c] = [m.on(body, s, 0), m.on(body, s, 1)];
  return spot([s, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2]);
};

// Bare skin of a body as a panel on each side. Lift is in thousandths, as for a
// plate, so a panel can lie on armour that something else has drawn.
export function skinOf(body: Big, s: [number, number], v: [number, number], o: { lift?: number; only?: 1 | -1; rows?: number; cols?: number } = {}): Panel[] {
  const rows = o.rows ?? Math.max(1, Math.ceil((s[1] - s[0]) / 16)),
    cols = o.cols ?? Math.max(1, Math.ceil((v[1] - v[0]) * 16)),
    heart = heartOf(body, (s[0] + s[1]) / 2);
  return sided({ v, only: o.only }).map((starboard) => {
    const p = quilt(
      Array.from({ length: rows + 1 }, (_, j) =>
        Array.from({ length: cols + 1 }, (_, i) => {
          const w = v[0] + ((v[1] - v[0]) * i) / cols;
          return spot(m.on(body, s[0] + ((s[1] - s[0]) * j) / rows, starboard ? 2 - w : w));
        }),
      ),
      body.metres,
      heart,
    );
    return o.lift ? raised(p, (o.lift * body.metres) / 1000) : p;
  });
}
// The same panel, so many metres farther out.
export const raised = (p: Panel, lift: number): Panel => ({
  ...p,
  points: p.points.map((row, j) => row.map((q, i) => q.map((c, k) => c + p.out[j][i][k] * lift * p.unit) as Vec3)),
});

// ---- The hull itself, with trenches sunk into it.

export type Trench = { s: [number, number]; v: [number, number]; deep: number; floor?: number; wall?: number };
export type Pit = { floor: Panel[]; upper: Panel[]; lower: Panel[] };
// The dark hull under the armour. A trench is cut out of the skin and lined, so
// that plant can stand in it below the armour. It returns the floor and the two
// long walls of each trench, port and starboard.
export function trunk(
  b: HullBuilder,
  body: Big,
  o: { step?: number; n?: number; trenches?: Trench[]; paint?: number; cap?: number; from?: number; to?: number } = {},
): Pit[] {
  const { step = 20, n = 36, trenches = [], paint = m.under } = o,
    from = o.from ?? body.knots[0][0],
    to = o.to ?? body.knots.at(-1)![0];
  // Every trench, with its twin to starboard.
  const holes = trenches.flatMap(({ s, v }) => (over({ v }) !== undefined ? [{ s, v: v[0] < 0 ? [v[0], v[1]] : v }] : [{ s, v }, { s, v: [2 - v[1], 2 - v[0]] }]));
  const sorted = (list: number[]) => [...new Set(list.map((x) => Math.round(x * 1e6) / 1e6))].sort((a, c) => a - c);
  const along = sorted([from, to, ...holes.flatMap((h) => h.s)]).filter((s) => s >= from && s <= to);
  // Start the way round at a place no trench lies over.
  const first = holes.some((h) => h.v[0] < 0) ? -1 : 0;
  const round = sorted([first, first + 2, ...holes.flatMap((h) => h.v)]);
  for (let j = 0; j + 1 < along.length; j++)
    for (let i = 0; i + 1 < round.length; i++) {
      const [s0, s1, v0, v1] = [along[j], along[j + 1], round[i], round[i + 1]];
      const [sm, vm] = [(s0 + s1) / 2, (v0 + v1) / 2];
      if (holes.some((h) => sm > h.s[0] && sm < h.s[1] && vm > h.v[0] && vm < h.v[1])) continue;
      const cols = Math.max(1, Math.round(((v1 - v0) * n) / 2));
      b.patch(
        stops(body.knots, step, s0, s1).map((s) => Array.from({ length: cols + 1 }, (_, k) => spot(m.on(body, s, v0 + ((v1 - v0) * k) / cols)))),
        paint,
      );
    }
  for (const s of [from, to]) {
    const ring = Array.from({ length: n }, (_, i) => spot(m.on(body, s, (2 * i) / n)));
    for (let i = 1; i < n - 1; i += 2) b.quad(ring[0], ring[i], ring[i + 1], ring[(i + 2) % n], o.cap ?? paint);
  }
  return trenches.map(({ s, v, deep, floor = m.under, wall = m.mane }) => {
    const sunk = (-deep * body.metres) / 1000;
    const pit: Pit = { floor: [], upper: [], lower: [] };
    for (const skin of skinOf(body, s, v, { rows: Math.max(2, Math.ceil((s[1] - s[0]) / step)), cols: Math.max(2, Math.ceil((v[1] - v[0]) * n * 0.5)) })) {
      const bed = raised(skin, sunk),
        cols = skin.points[0].length - 1;
      b.patch(bed.points, floor);
      const [a, c, d] = [skin.points[0][0], skin.points.at(-1)![cols], bed.points[0][0]];
      const middle: Vec3 = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2];
      // The walls face each other, so the way out of one is towards the other.
      const lining = (i: number) => {
        const p = quilt(bed.points.map((row, j) => [row[i], skin.points[j][i]]), body.metres, d);
        const [n0] = p.out[0],
          [q0] = p.points[0];
        if ((middle[1] - q0[1]) * n0[1] + (middle[2] - q0[2]) * n0[2] < 0) p.out = p.out.map((row) => row.map((q) => q.map((x) => -x) as Vec3));
        b.patch(p.points, wall);
        return p;
      };
      pit.lower.push(lining(0));
      pit.upper.push(lining(cols));
      for (const j of [0, skin.points.length - 1]) b.patch([bed.points[j], skin.points[j]], wall);
      pit.floor.push(bed);
    }
    return pit;
  });
}

// ---- Armour. A thick plate with a chamfer all round. The chamfer is what the
// eye reads against black, so it has a paint of its own.
export type Plate = {
  // As for `hide` in the Maxolhx kit: stations, shares of the way round, the
  // shares at the aft end, the lean of each end and how far it is drawn in.
  s: [number, number];
  v: [number, number];
  aft?: [number, number];
  rake?: [number, number];
  nose?: number;
  tail?: number;
  // Height of the top at the fore and the aft end, and width of the chamfer.
  lift?: number | [number, number];
  bevel?: number;
  // How deep the walls go below the skin of the body.
  root?: number;
  paint?: number;
  edge?: number;
  wall?: number;
  only?: 1 | -1;
  rows?: number;
  cols?: number;
};
// It returns the top of the plate on each side, to lay smaller things on.
export function plate(b: HullBuilder, body: Big, o: Plate): Panel[] {
  const [from, to] = o.s,
    [lo, hi] = o.v,
    [lo1, hi1] = o.aft ?? o.v,
    [r0, r1] = o.rake ?? [0, 0],
    [l0, l1] = typeof o.lift === 'number' ? [o.lift, o.lift] : (o.lift ?? [3, 3]);
  const mid = over(o),
    drawn = o.nose || o.tail,
    rows = o.rows ?? Math.max(drawn ? 7 : 2, Math.ceil((to - from) / 18)),
    cols = o.cols ?? Math.max(2, Math.ceil((hi - lo) * 14)),
    scale = body.metres / 1000,
    bevel = (o.bevel ?? 1.4) * scale,
    root = -(o.root ?? 0.8) * scale;
  const run = 0.32,
    ends = (t: number) =>
      (t < run ? 1 - (o.nose ?? 0) * (1 - Math.sin(((t / run) * Math.PI) / 2)) : 1) *
      (t > 1 - run ? 1 - (o.tail ?? 0) * (1 - Math.sin((((1 - t) / run) * Math.PI) / 2)) : 1);
  const heart = heartOf(body, (from + to) / 2);
  return sided(o).map((starboard) => {
    const skin = quilt(
      Array.from({ length: rows + 1 }, (_, j) => {
        const t = j / rows,
          a = lo + (lo1 - lo) * t,
          c = hi + (hi1 - hi) * t,
          k = ends(t);
        return Array.from({ length: cols + 1 }, (_, i) => {
          const u = i / cols,
            v = (a + c) / 2 + (u - 0.5) * (c - a) * k,
            w = mid === undefined ? u : 1 - Math.min(1, Math.abs(v - mid) / (mid ? 1 - lo : hi));
          return spot(m.on(body, from + r0 * w + t * (to + r1 * w - from - r0 * w), starboard ? 2 - v : v));
        });
      }),
      body.metres,
      heart,
    );
    const lift = (t: number) => (l0 + (l1 - l0) * t) * scale,
      et = Math.min(0.2, bevel / skin.long),
      eu = Math.min(0.2, bevel / skin.wide);
    const top = Array.from({ length: rows + 1 }, (_, j) => {
      const t = et + ((1 - 2 * et) * j) / rows;
      return Array.from({ length: cols + 1 }, (_, i) => put(skin, t, eu + ((1 - 2 * eu) * i) / cols, lift(t)));
    });
    b.patch(top, o.paint ?? m.coat);
    const rim = (t: number, u: number) => put(skin, t, u, Math.max(root * 0.5, lift(t) - bevel * 0.8)),
      foot = (t: number, u: number) => put(skin, t, u, root);
    const edge = o.edge ?? m.steel,
      wall = o.wall ?? m.under;
    const border = (inner: Vec3[], place: (k: number) => [number, number]) => {
      const n = inner.length - 1,
        line = inner.map((_, k) => rim(...place(k / n)));
      b.patch([inner, line], edge);
      b.patch([line, inner.map((_, k) => foot(...place(k / n)))], wall);
    };
    border(top[0], (k) => [0, k]);
    border(top[rows], (k) => [1, k]);
    border(top.map((row) => row[0]), (k) => [k, 0]);
    border(top.map((row) => row[cols]), (k) => [k, 1]);
    return quilt(top, body.metres, heart);
  });
}

// ---- What lies on a panel. All sizes from here on are in metres.

type Range = [number, number];
// A block that stands on a panel, with its sides drawn in towards the top.
export function brick(b: HullBuilder, p: Panel, [t0, t1]: Range, [u0, u1]: Range, high: number, paint: number, o: { side?: number; draw?: number; foot?: number; glow?: number } = {}) {
  const draw = o.draw ?? Math.min(0.5, high * 0.4),
    dt = Math.min((t1 - t0) * 0.3, draw / p.long),
    du = Math.min((u1 - u0) * 0.3, draw / p.wide),
    foot = o.foot ?? 0,
    side = o.side ?? paint,
    glow = o.glow ?? 0;
  const [a, c, d, e] = [put(p, t0 + dt, u0 + du, high), put(p, t1 - dt, u0 + du, high), put(p, t1 - dt, u1 - du, high), put(p, t0 + dt, u1 - du, high)],
    [f, g, h, i] = [put(p, t0, u0, foot), put(p, t1, u0, foot), put(p, t1, u1, foot), put(p, t0, u1, foot)];
  b.quad(a, c, d, e, paint, glow);
  b.quad(a, c, g, f, side, glow);
  b.quad(c, d, h, g, side, glow);
  b.quad(d, e, i, h, side, glow);
  b.quad(e, a, f, i, side, glow);
}

// A flat patch of paint or light just above a panel.
export function mark(b: HullBuilder, p: Panel, [t0, t1]: Range, [u0, u1]: Range, paint: number, glow = 0, lift = 0.12) {
  b.quad(put(p, t0, u0, lift), put(p, t1, u0, lift), put(p, t1, u1, lift), put(p, t0, u1, lift), paint, glow);
}

// Armour tiles in a running bond, each a shade and a height of its own. Some are
// left out, so that the plate below shows.
export type Tiles = { size?: [long: number, wide: number]; gap?: number; high?: Range; paints?: number[]; side?: number; leave?: number; seed?: number };
export function tiles(b: HullBuilder, panels: Panel[], o: Tiles = {}) {
  const { size: [long, wide] = [26, 11], gap = 0.9, high: [low, tall] = [0.7, 1.5], paints = [m.coat, m.coat, m.mane, 0x394150], leave = 0.12, seed = 1 } = o;
  for (const p of panels) {
    const lanes = Math.max(1, Math.round(p.wide / wide)),
      dt = gap / 2 / p.long,
      du = gap / 2 / p.wide;
    for (let i = 0; i < lanes; i++) {
      let t = -chance(seed * 31 + i * 7) * 0.8 * (long / p.long);
      for (let j = 0; t < 1; j++) {
        const k = seed * 57 + i * 113 + j * 13,
          next = t + (long * (0.65 + 0.7 * chance(k))) / p.long,
          [a, c] = [Math.max(0, t), Math.min(1, next)];
        t = next;
        if ((c - a) * p.long < long * 0.22 || chance(k + 1) < leave) continue;
        brick(b, p, [a + dt, c - dt], [i / lanes + du, (i + 1) / lanes - du], low + (tall - low) * chance(k + 2), paints[Math.floor(chance(k + 3) * paints.length)], { side: o.side, draw: 0.6 });
      }
    }
  }
}

// Decks of lit slits. A row is a deck, three and a half metres above the last.
// The lights come in runs, for a cabin has several and a store room has none.
export type Slits = { deck?: number; pitch?: number; long?: number; high?: number; tint?: number; glow?: number; dark?: number; run?: number; seed?: number; lift?: number; rows?: number };
export const cabin = 0x8db2e4;
export function slits(b: HullBuilder, panels: Panel[], o: Slits = {}) {
  const { deck = 3.5, pitch = 4, long = 2, high = 0.8, tint = cabin, glow = 1.3, dark = 0.34, run = 5, seed = 1, lift = 0.15 } = o;
  for (const p of panels) {
    const rows = o.rows ?? Math.max(1, Math.floor(p.wide / deck)),
      n = Math.floor(p.long / pitch),
      dt = long / 2 / p.long,
      du = high / 2 / p.wide;
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < n; i++) {
        const k = seed * 71 + j * 37;
        if (chance(k + Math.floor((i + j * 2) / run) * 3) < dark || chance(k * 3 + i) < 0.12) continue;
        const t = (i + 0.5) / n,
          u = (j + 0.5) / rows;
        mark(b, p, [t - dt, t + dt], [u - du, u + du], tint, glow, lift);
      }
  }
}

// A field of thin fins that stand on a panel and throw heat away, over a dark
// bed. They run across the ship, or along her with `along`.
export type Fins = { pitch?: number; high?: number; paint?: number; edge?: number; bed?: number; glow?: number; along?: boolean; lift?: number };
export function fins(b: HullBuilder, panels: Panel[], o: Fins = {}) {
  const { pitch = 3.2, high = 3, paint = 0x4d5666, edge = m.steel, bed = m.void_, glow = 0, along = false, lift = 0.1 } = o;
  for (const p of panels) {
    const n = Math.max(2, Math.round((along ? p.wide : p.long) / pitch)),
      [rows, cols] = grain(p),
      cells = along ? rows : cols,
      thin = 0.35 / (along ? p.wide : p.long);
    const line = (k: number, up: number) => Array.from({ length: cells + 1 }, (_, i) => (along ? put(p, i / cells, k, up) : put(p, k, i / cells, up)));
    b.patch(Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: cols + 1 }, (_, i) => put(p, j / rows, i / cols, lift))), bed, glow);
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n,
        ridge = line(k, high);
      b.patch([line(k, lift), ridge], paint);
      b.patch([ridge, line(k + thin * 2, high)], edge);
    }
  }
}

// Missile hatches in rows. Each is a lid in a dark well, four metres across.
export type Cells = { size?: number; gap?: number; paint?: number; well?: number; lamp?: number; high?: number };
export function cells(b: HullBuilder, panels: Panel[], o: Cells = {}) {
  const { size = 4, gap = 1.3, paint = m.coat, well = m.void_, lamp = m.red, high = 0.6 } = o;
  for (const p of panels) {
    const n = Math.max(1, Math.floor(p.long / (size + gap))),
      k = Math.max(1, Math.floor(p.wide / (size + gap))),
      dt = size / 2 / p.long,
      du = size / 2 / p.wide;
    const [rows, cols] = grain(p);
    b.patch(Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: cols + 1 }, (_, i) => put(p, j / rows, i / cols, 0.08))), well);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < k; i++) {
        const t = (j + 0.5) / n,
          u = (i + 0.5) / k;
        brick(b, p, [t - dt, t + dt], [u - du, u + du], high, paint, { draw: 0.45, side: m.steel });
        if (lamp && (i + j) % 4 === 1) mark(b, p, [t - dt * 0.3, t + dt * 0.3], [u + du * 0.45, u + du * 0.7], lamp, 1.5, high + 0.08);
      }
  }
}

// Plant for the floor of a trench: housings, tanks lying on their sides, ducts
// with a bend and a lamp here and there.
export type Works = { size?: number; high?: number; seed?: number; lamp?: number; paints?: number[]; lit?: number };
export function works(b: HullBuilder, panels: Panel[], n: number, o: Works = {}) {
  const { size = 9, high = 4, seed = 1, lamp = m.red, paints = [m.mane, 0x4d5666, 0x39414e, m.coat], lit = 6 } = o;
  for (const p of panels)
    for (let i = 0; i < n; i++) {
      const k = seed * 97 + i * 11,
        t = (i + 0.15 + chance(k) * 0.7) / n,
        u = 0.08 + chance(k + 1) * 0.84,
        long = size * (0.5 + chance(k + 2)),
        wide = Math.min(p.wide * 0.8, size * (0.35 + 0.5 * chance(k + 3))),
        tall = high * (0.4 + 0.6 * chance(k + 4)),
        paint = paints[Math.floor(chance(k + 5) * paints.length)];
      const [dt, du] = [long / 2 / p.long, wide / 2 / p.wide],
        a = Math.max(0.005, t - dt),
        c = Math.min(0.995, t + dt),
        d = Math.max(0.01, u - du),
        e = Math.min(0.99, u + du);
      if (i % 3 === 1) {
        // A tank, as the upper half of a barrel with a band round it.
        const drum = (q: number, r: number) => [0, 1, 2, 3].map((g) => put(p, q, (d + e) / 2 - (Math.cos((g * Math.PI) / 3) * (e - d) * r) / 2, tall * (0.12 + 0.88 * Math.sin((g * Math.PI) / 3)) * r));
        const q = (x: number) => a + (c - a) * x;
        b.patch([drum(q(0), 0.6), drum(q(0.1), 1), drum(q(0.9), 1), drum(q(1), 0.6)], paint);
        b.patch([drum(q(0.62), 1.07), drum(q(0.7), 1.07)], m.steel);
      } else {
        brick(b, p, [a, c], [d, e], tall, paint, { draw: 0.5 });
        if (i % 3 === 0) brick(b, p, [a + (c - a) * 0.2, a + (c - a) * 0.6], [d + (e - d) * 0.25, e - (e - d) * 0.25], tall * 1.35, m.steel, { foot: tall, draw: 0.3 });
      }
      if (i % lit === 2) mark(b, p, [c + 0.8 / p.long, c + 2.2 / p.long], [u - 0.4 / p.wide, u + 0.4 / p.wide], lamp, 1.6, 0.6);
    }
}

// Pipes along a panel at given shares of its width, with a clamp every so often.
export function pipes(b: HullBuilder, panels: Panel[], shares: number[], r: number, paint: number, o: { clamp?: number; lift?: number; glow?: number; trim?: number } = {}) {
  const lift = o.lift ?? 0.4;
  for (const p of panels)
    for (const u of shares) {
      const [n] = grain(p),
        w = r / p.wide;
      const arch = (t: number, k = 1) => [-1, 0, 1].map((g) => put(p, t, u + g * w * k, lift + (g ? 0 : r * 1.9 * k)));
      b.patch(Array.from({ length: n + 1 }, (_, j) => arch(j / n)), paint, o.glow);
      if (o.clamp) {
        const count = Math.floor(p.long / o.clamp);
        for (let j = 0; j < count; j++) {
          const t = (j + 0.5) / count;
          b.patch([arch(t, 1.3), arch(t + (r * 1.2) / p.long, 1.3)], o.trim ?? m.steel);
        }
      }
    }
}

// Frames that cross a trench from wall to wall, like the ribs of a ship.
export function frames(b: HullBuilder, panels: Panel[], n: number, o: { high?: number; thick?: number; paint?: number; edge?: number } = {}) {
  const { high = 6, thick = 1.6, paint = m.mane, edge = m.steel } = o;
  for (const p of panels)
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n,
        dt = thick / 2 / p.long,
        [, cols] = grain(p);
      const line = (q: number, up: number) => Array.from({ length: cols + 1 }, (_, k) => put(p, q, k / cols, up));
      const [a, c] = [line(t - dt, high), line(t + dt, high)];
      b.patch([line(t - dt, 0), a], paint);
      b.patch([a, c], edge);
      b.patch([c, line(t + dt, 0)], paint);
    }
}

// A place on a panel with axes of its own: towards the bow, to port of that and
// out, in metres.
export function stand(p: Panel, t: number, u: number) {
  const o = put(p, t, u),
    a = put(p, Math.max(0, t - 0.01), u),
    c = put(p, Math.min(1, t + 0.01), u),
    q = put(p, t, u, 1);
  const n = [0, 1, 2].map((k) => (q[k] - o[k]) / p.unit),
    f = [0, 1, 2].map((k) => a[k] - c[k]);
  const dot = f[0] * n[0] + f[1] * n[1] + f[2] * n[2];
  for (let k = 0; k < 3; k++) f[k] -= n[k] * dot;
  const length = Math.hypot(f[0], f[1], f[2]);
  for (let k = 0; k < 3; k++) f[k] /= length;
  const l = [n[1] * f[2] - n[2] * f[1], n[2] * f[0] - n[0] * f[2], n[0] * f[1] - n[1] * f[0]];
  return (fore: number, port: number, up: number): Vec3 =>
    [0, 1, 2].map((k) => o[k] + (f[k] * fore + l[k] * port + n[k] * up) * p.unit) as Vec3;
}

// A gun house of the line: a ring, a sloped house and two or three barrels. They
// stand in batteries, so each is only a few dozen faces. Size is the radius.
export function gunHouse(b: HullBuilder, p: Panel, t: number, u: number, size: number, o: { guns?: number; reach?: number; paint?: number; metal?: number; lift?: number } = {}) {
  const at_ = stand(p, t, u),
    { guns = 2, reach = 1.9, paint = m.coat, metal = 0x596477, lift = 0 } = o;
  const q = (f: number, l: number, h: number) => at_(f * size, l * size, h * size + lift);
  const ring = (r: number, h: number) => Array.from({ length: 10 }, (_, i) => q(r * Math.cos((i * Math.PI) / 5), r * Math.sin((i * Math.PI) / 5), h));
  b.skin([ring(1.08, -0.3), ring(1.05, 0.18), ring(0.9, 0.26)], m.steel, m.mane);
  const house = (h: number, f0: number, f1: number, w0: number, w1: number) => [q(f1, -w1, h), q(f1, w1, h), q(f0, w0, h), q(f0, -w0, h)];
  b.loft([house(0.24, -0.86, 0.78, 0.6, 0.74), house(0.56, -0.8, 0.7, 0.56, 0.68), house(0.84, -0.6, 0.2, 0.4, 0.46)], paint);
  for (let i = 0; i < guns; i++) {
    const l = guns > 1 ? (i / (guns - 1) - 0.5) * 0.84 : 0,
      r = 0.1;
    const box = (f: number, k: number) => [q(f, l - r * k, 0.5 - r * k), q(f, l + r * k, 0.5 - r * k), q(f, l + r * k, 0.5 + r * k), q(f, l - r * k, 0.5 + r * k)];
    b.loft([box(0.6, 1.5), box(0.6 + reach * 0.4, 1.4), box(0.6 + reach, 0.9)], metal, m.void_);
  }
}

// A sensor dish or dome with its foot, to break an even field.
export function dome(b: HullBuilder, p: Panel, t: number, u: number, r: number, paint = 0x596477) {
  const q = stand(p, t, u);
  const ring = (k: number, h: number) => Array.from({ length: 10 }, (_, i) => q(k * r * Math.cos((i * Math.PI) / 5), k * r * Math.sin((i * Math.PI) / 5), h * r));
  b.skin([ring(1.25, -0.2), ring(1.2, 0.2)], m.mane, m.steel);
  b.shell([ring(1, 0.2), ring(0.92, 0.6), ring(0.62, 0.95), ring(0, 1.1)], paint);
}

// ---- Deckhouses. A plan is its corners as [station, y], going round once.
export type Plan = P2[];
// The plan of a citadel: pointed towards the bow, square at the stern.
export const keepPlan = (s0: number, s1: number, half: number, o: { nose?: number; tail?: number } = {}): Plan => {
  const long = s1 - s0,
    nose = o.nose ?? 0.3,
    tail = o.tail ?? 0.6;
  return [
    [s0, half * 0.25],
    [s0 + long * nose, half],
    [s1 - long * 0.12, half],
    [s1, half * tail],
    [s1, -half * tail],
    [s1 - long * 0.12, -half],
    [s0 + long * nose, -half],
    [s0, -half * 0.25],
  ];
};
// One storey of a house, from a plan at one height to a plan with as many corners
// at the next. It returns the walls that are long enough to have windows.
export function storey(b: HullBuilder, metres: number, low: Plan, z0: number, high: Plan, z1: number, paint = m.coat, o: { edge?: number; roof?: number; rim?: number } = {}): Panel[] {
  const point = ([s, y]: P2, z: number) => spot([s, y, z]);
  const mean = (plan: Plan, k: 0 | 1) => plan.reduce((sum, q) => sum + q[k], 0) / plan.length;
  const heart = spot([mean(low, 0), mean(low, 1), (z0 + z1) / 2]);
  const lip = o.rim ?? 0.6,
    walls: Panel[] = [];
  const shrink = (plan: Plan, by: number): Plan => {
    const [ms, my] = [mean(plan, 0), mean(plan, 1)];
    return plan.map(([s, y]) => [s - Math.sign(s - ms) * by, y - Math.sign(y - my) * Math.min(by, Math.abs(y - my) * 0.5)]);
  };
  const crown = shrink(high, lip),
    top = z1 + Math.sign(z1 - z0) * lip * 0.7;
  for (let i = 0; i < low.length; i++) {
    const j = (i + 1) % low.length;
    const wall = quilt([[point(low[i], z0), point(high[i], z1)], [point(low[j], z0), point(high[j], z1)]], metres, heart);
    b.patch(wall.points, paint);
    b.quad(point(high[i], z1), point(high[j], z1), point(crown[j], top), point(crown[i], top), o.edge ?? m.steel);
    if (wall.long > 7) walls.push(wall);
  }
  for (let i = 1; i < crown.length - 1; i += 2)
    b.quad(point(crown[0], top), point(crown[i], top), point(crown[i + 1], top), point(crown[(i + 2) % crown.length], top), o.roof ?? m.mane);
  return walls;
}
// The roof of a storey as a panel, for hatches and masts.
export const roofOf = (metres: number, s0: number, s1: number, half: number, z: number): Panel =>
  quilt([[spot([s0, half, z]), spot([s0, -half, z])], [spot([s1, half, z]), spot([s1, -half, z])]], metres, spot([(s0 + s1) / 2, 0, z - Math.sign(z) * 5]));

// A mast with two crossbars, in thousandths. It leans aft by `lean`.
export function mast(b: HullBuilder, [s, y, z]: P3, tall: number, r: number, o: { lean?: number; bars?: number; paint?: number; lamp?: number } = {}) {
  const lean = o.lean ?? tall * 0.35,
    paint = o.paint ?? m.steel;
  tube(b, [[s, y, z], [s + lean * 0.5, y, z + tall * 0.55], [s + lean, y, z + tall]], [r, r * 0.7, r * 0.25], paint, { n: 5 });
  for (let i = 0; i < (o.bars ?? 2); i++) {
    const t = 0.5 + i * 0.22,
      w = Math.abs(tall) * (0.2 - i * 0.05);
    tube(b, [[s + lean * t, y - w, z + tall * t], [s + lean * t, y + w, z + tall * t]], r * 0.35, paint, { n: 4 });
  }
  if (o.lamp) b.box(at(s + lean), y * U, (z + tall) * U, r * U, r * U, r * U, o.lamp, 1.8);
}

// Tanks side by side across a panel, each a half barrel with a band round it.
export function bottles(b: HullBuilder, panels: Panel[], n: number, o: { high?: number; paints?: number[]; seed?: number; ends?: Range; band?: number } = {}) {
  const { high = 6, paints = [m.coat, 0x4d5666, m.mane], seed = 1, ends = [0.06, 0.94], band = m.steel } = o;
  for (const p of panels)
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n,
        w = 0.42 / n,
        k = seed * 41 + i * 3;
      if (chance(k) < 0.1) continue;
      const loop = (t: number, r: number) => Array.from({ length: 6 }, (_, g) => put(p, t, u - Math.cos((g * Math.PI) / 5) * w * r, high * (0.1 + 0.9 * Math.sin((g * Math.PI) / 5) * r)));
      const q = (x: number) => ends[0] + (ends[1] - ends[0]) * x;
      b.patch([loop(q(0), 0.4), loop(q(0.06), 0.85), loop(q(0.14), 1), loop(q(0.86), 1), loop(q(0.94), 0.85), loop(q(1), 0.4)], paints[Math.floor(chance(k + 1) * paints.length)]);
      for (const x of [0.24, 0.68]) b.patch([loop(q(x), 1.06), loop(q(x + 0.07), 1.06)], band);
    }
}

// ---- The Extinction class in three blocks that meet end to end when they get
// the same width, depth and z. Valkyrie wears them too, in another order. The
// outlines are those of the Maxolhx kit. Each block returns its body.
export type OldBlock = m.Block & { metres: number; paint?: number; second?: number; edge?: number; tint?: number };
const big = (body: m.Body, metres: number): Big => ({ ...body, metres });
const palette = (o: OldBlock) => {
  const { paint = m.coat, second = m.mane, edge = m.brass, tint = cabin } = o,
    long = o.s[1] - o.s[0];
  return { paint, second, edge, tint, long, q: (t: number) => o.s[0] + long * t, tones: [paint, paint, second, blend(paint, second)] };
};
// The paint half way between two others.
export const blend = (a: number, c: number, k = 0.5) =>
  [16, 8, 0].reduce((sum, shift) => sum | (Math.round(((a >> shift) & 255) * (1 - k) + ((c >> shift) & 255) * k) << shift), 0);

// The head: a tall stem between two carved shields, a brow in three layers that
// comes down over two pairs of red eyes, a jaw below and a mane at the neck.
export function oldBow(b: HullBuilder, o: OldBlock & { gills?: boolean }): Big {
  const body = big(m.extinctionBowBody(o), o.metres),
    { paint, second, edge, tint, long, q, tones } = palette(o),
    z = (v: number) => (o.z ?? 0) + v * o.high;
  const pits = trunk(b, body, { step: 18, trenches: o.gills === false ? [] : [{ s: [q(0.76), q(0.985)], v: [0.4, 0.58], deep: 7 }] });
  for (const { floor, upper } of pits) {
    works(b, floor, 9, { size: 9, high: 5, seed: 21 });
    pipes(b, floor, [0.12, 0.3], 0.7, m.steel, { clamp: 9 });
    slits(b, upper, { seed: 5, tint, dark: 0.2 });
  }
  // The brow, one shell over the other, each with decks along its lower edge.
  const brow = halves(plate(b, body, { s: [q(0.2), q(0.72)], v: [0.6, 1.4], rake: [-long * 0.08, long * 0.08], nose: 0.3, lift: [1.6, 4.6], paint, edge }), 30);
  slits(b, cut(brow, [0.3, 0.66], [0.05, 0.34]), { seed: 3, tint, dark: 0.3 });
  const second_ = halves(plate(b, body, { s: [q(0.34), q(0.76)], v: [0.76, 1.24], rake: [-long * 0.1, long * 0.08], nose: 0.7, lift: [4.4, 8.6], paint: second, edge }), 16);
  tiles(b, cut(second_, [0.3, 0.94], [0.24, 1]), { size: [14, 7], paints: tones, seed: 4, high: [0.5, 1.1], leave: 0.2 });
  slits(b, cut(second_, [0.24, 0.7], [0.04, 0.2]), { seed: 14, tint, dark: 0.2, rows: 2 });
  plate(b, body, { s: [q(0.46), q(0.8)], v: [0.93, 1.07], nose: 1, tail: 0.5, lift: [8.8, 13], paint, edge, rows: 8, cols: 2 });
  const nape = halves(plate(b, body, { s: [q(0.77), q(0.99)], v: [0.6, 1.4], rake: [long * 0.08, 0], lift: [1.6, 5], paint: second, edge }));
  tiles(b, cut(nape, [0.12, 0.92], [0.04, 0.98]), { size: [16, 8], paints: tones, seed: 8 });
  // Jaw and throat.
  const jaw = halves(plate(b, body, { s: [q(0.12), q(0.64)], v: [-0.4, 0.4], rake: [0, long * 0.08], nose: 0.3, lift: [1.4, 4], paint: second, edge }));
  slits(b, cut(jaw, [0.36, 0.94], [0.76, 0.95]), { seed: 11, tint, dark: 0.45 });
  const chin = halves(plate(b, body, { s: [q(0.24), q(0.6)], v: [-0.24, 0.24], rake: [0, long * 0.06], nose: 0.7, tail: 0.2, lift: [4, 7], paint, edge }));
  tiles(b, cut(chin, [0.36, 0.95], [0.08, 0.9]), { size: [15, 8], paints: tones, seed: 6, high: [0.5, 1.1] });
  const throat = halves(plate(b, body, { s: [q(0.66), q(0.99)], v: [-0.36, 0.36], rake: [long * 0.08, 0], lift: [1.6, 4.6], paint, edge }));
  tiles(b, cut(throat, [0.1, 0.95], [0.06, 0.96]), { size: [18, 9], paints: tones, seed: 7 });
  // The shields at the bow, carved with ridges that sweep back from the stem.
  const shield = plate(b, body, { s: [q(0.02), q(0.27)], v: [0.13, 0.84], aft: [0.32, 0.7], tail: 0.6, lift: [3.2, 5.4], paint, edge, rows: 10, cols: 10 });
  plate(b, body, { s: [q(0.055), q(0.22)], v: [0.3, 0.68], aft: [0.44, 0.58], tail: 0.9, nose: 0.3, lift: [5.2, 7.6], paint: second, edge, rows: 9, cols: 5 });
  for (const [u0, u1] of [[0.05, 0.02], [0.14, 0.11], [0.23, 0.2], [0.77, 0.8], [0.86, 0.89], [0.95, 0.98]])
    for (const p of shield) {
      const rows = 9,
        r = 0.9;
      const ridge = (g: number, up: number) => Array.from({ length: rows + 1 }, (_, i) => put(p, 0.05 + (0.86 * i) / rows, u0 + ((u1 - u0) * i) / rows + (g * r) / p.wide, up));
      b.patch([ridge(-1, 0), ridge(0, 1.5), ridge(1, 0)], edge);
    }
  // Three claw marks on each, the oldest sign of her makers.
  for (const p of skinOf(body, [q(0.075), q(0.2)], [0.42, 0.6], { lift: 7.2, rows: 5, cols: 3 }))
    for (const i of [0, 1, 2]) {
      const claw = (g: number, up: number) => [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => put(p, 0.08 + 0.2 * i + t * 0.42, 0.92 - t * 0.8 + g * 0.05 * Math.sin(Math.PI * t), up));
      b.patch([claw(-1, 0), claw(0, 1), claw(1, 0)], edge);
    }
  // The stem, and a blunt boss that closes the tip between the shields.
  tube(
    b,
    curve([[q(0.3), 0, z(-0.93)], [q(0.13), 0, z(-0.83)], [q(0.045), 0, z(-0.62)], [q(0.021), 0, z(-0.38)], [q(0.021), 0, z(-0.1)], [q(0.064), 0, z(0.25)], [q(0.24), 0, z(0.52)]], 4),
    [1.4, 3.4, 4.3, 4.6, 4.3, 3.2, 1.4],
    edge,
    { n: 8 },
  );
  const tip = o.high * 0.2,
    boss = z(-0.24);
  turned(b, 0, boss, [[o.s[0], tip * 0.34], [q(0.01), tip * 0.8], [q(0.035), tip * 1.05], [q(0.08), tip * 1.2]], second, { n: 16, cap: edge });
  for (const [t, r] of [[0.045, 1.2], [0.075, 1.5]]) hoop(b, q(t), 0, boss, tip * r, 0.9, edge, { n: 5, steps: 20 });
  // Rays of brass from the boss to the rim of the shields.
  for (const side of [1, -1])
    for (const a of [-0.9, -0.45, 0, 0.45, 0.9])
      tube(b, [[q(0.05), side * tip * 1.15 * Math.cos(a), boss + tip * 1.15 * Math.sin(a)], [q(0.085), side * tip * 1.75 * Math.cos(a), boss + tip * 1.75 * Math.sin(a)]], [1, 0.5], edge, { n: 5 });
  // Two pairs of eyes under heavy lids.
  m.slit(b, body, [q(0.32), q(0.56)], [0.46, 0.53], { slant: 0.05, lid: 5.6, paint });
  m.slit(b, body, [q(0.6), q(0.73)], [0.5, 0.545], { slant: 0.02, lid: 4.4, paint });
  m.whiskers(b, body, q(0.3), 0.4, 3, long * 0.2, edge);
  // The mane, in three rows above and two below.
  m.mane_(b, body, q(0.56), [0.66, 1], 5, long * 0.3, o.high * 0.33, { rows: 3, paint, second, edge });
  m.mane_(b, body, q(0.6), [0.04, 0.34], 4, long * 0.3, o.high * 0.24, { paint, second, edge });
  return body;
}

// The chest: a deep hull with a gun gallery sunk into each flank. Railguns lie
// across the gallery like the marks of a claw, on cradles that rise from its
// floor. Shoulder blades stand above the back, and a citadel between them.
export type OldChest = OldBlock & {
  guns?: number;
  masers?: boolean;
  reach?: number;
  size?: number;
  stagger?: number;
  // Stations of the citadel, if she has one.
  keep?: [number, number];
  // Stations on the belly that are left bare for the docking collar.
  bare?: [number, number];
};
export function oldChest(b: HullBuilder, o: OldChest): { body: Big; rails: Vec3[]; masers: Vec3[] } {
  const body = big(m.extinctionShoulderBody(o), o.metres),
    { paint, second, edge, tint, long, q, tones } = palette(o),
    guns = o.guns ?? 5,
    deep = 11,
    gallery: Range = [q(0.045), q(0.8)],
    shares: Range = [0.325, 0.675];
  const [pit] = trunk(b, body, { step: 20, trenches: [{ s: gallery, v: shares, deep, floor: m.under, wall: second }] });
  // The gallery: plant on the floor, frames across it, decks along both walls.
  works(b, pit.floor, 78, { size: 8.5, high: 5.5, seed: 5, lit: 5 });
  frames(b, pit.floor, 9, { high: 8.6, thick: 2.2, paint: second, edge: m.steel });
  pipes(b, pit.floor, [0.06, 0.1, 0.9, 0.95], 0.8, 0x4d5868, { clamp: 14 });
  for (const wall of [pit.upper, pit.lower]) slits(b, wall, { seed: wall === pit.upper ? 2 : 9, tint, dark: 0.22, rows: 2 });
  // Back, flank and belly in plates, with the gallery open between them.
  const lift: Range = [2.4, 5.4];
  const [fore, middle, rear] = [
    plate(b, body, { s: [q(0.01), q(0.36)], v: [0.69, 1.31], rake: [0, long * 0.07], lift, paint, edge }),
    plate(b, body, { s: [q(0.37), q(0.7)], v: [0.69, 1.31], rake: [long * 0.07, long * 0.07], lift, paint: second, edge }),
    plate(b, body, { s: [q(0.71), q(0.985)], v: [0.62, 1.38], rake: [long * 0.07, 0], lift, paint, edge }),
  ].map((p) => halves(p));
  for (const [i, half] of [fore, middle, rear].entries()) {
    // Two decks of slits over the gallery, then tiles up to the crown.
    slits(b, cut(half, [0.04, 0.96], [0.03, 0.17]), { seed: 30 + i, tint, dark: 0.3 });
    tiles(b, cut(half, [0.03, 0.97], [0.2, 0.98]), { size: [22, 10], paints: tones, seed: 13 + i });
  }
  const [b0, b1] = o.bare ?? [q(0.49), q(0.49)];
  const belly = halves(plate(b, body, { s: [q(0.01), q(0.985)], v: [-0.3, 0.3], lift: 4.2, paint: second, edge }));
  const share = (s: number) => (s - q(0.01)) / (long * 0.975);
  // Three broad bands stand on the belly, and tiles between them.
  tiles(b, cut(belly, [0.02, share(b0)], [0.04, 0.9]), { size: [24, 11], paints: tones, seed: 17 });
  tiles(b, cut(belly, [share(b1), 0.98], [0.04, 0.9]), { size: [24, 11], paints: tones, seed: 18 });
  slits(b, cut(belly, [0.03, 0.97], [0.92, 0.99]), { seed: 19, tint, dark: 0.4, rows: 1 });
  plate(b, body, { s: [q(0.83), q(0.985)], v: [0.34, 0.58], rake: [long * 0.03, 0], lift: [1.8, 4.6], paint: second, edge });
  // Shoulder blades.
  for (const side of [1, -1] as const) {
    const blade = big(m.muscle(b, [q(-0.12), q(0.72)], side * o.wide * 0.42, (o.z ?? 0) + o.high * 0.66, o.wide * 0.3, o.high * 0.52, { peak: 0.42, lift: 3.2, split: 0.55, paint, second, edge }), o.metres);
    tiles(b, skinOf(blade, [q(0.02), q(0.32)], [0.42, 1.02], { only: side, lift: 2.6 }), { size: [20, 9], paints: tones, seed: 23, leave: 0.25 });
    slits(b, skinOf(blade, [q(0.06), q(0.33)], [0.2, 0.38], { only: side, lift: 2.8 }), { seed: 25, tint, dark: 0.35 });
    tiles(b, skinOf(blade, [q(0.4), q(0.58)], [0.4, 1], { only: side, lift: 2.6 }), { size: [18, 8], paints: tones, seed: 24, leave: 0.25 });
  }
  // The railguns, from high and forward to low and aft.
  const rails: Vec3[] = [],
    masers: Vec3[] = [];
  const reach = o.reach ?? long * 0.36,
    size = o.size ?? o.high * 0.07;
  for (const [n, side] of [1, -1].entries())
    for (let i = 0; i < guns; i++) {
      const u = guns > 1 ? i / (guns - 1) : 0.5,
        v = 0.645 - u * 0.29,
        s = q(0.42 + u * (o.stagger ?? 0.24)),
        up = size * 0.7;
      const [, y, z] = m.on(body, s - reach * 0.5, v, up);
      rails.push(m.railgun(b, s, side * y, z, size, reach, { paint, metal: m.steel, breech: size * 6, braces: 6 }));
      // A cradle under the breech and two under the rails.
      const across = (v - shares[0]) / (shares[1] - shares[0]),
        floor = pit.floor[n];
      for (const [k, wide] of [[size * 3, 1.1], [-reach * 0.3, 0.7], [-reach * 0.72, 0.7]]) {
        const t = (s + k - gallery[0]) / (gallery[1] - gallery[0]),
          dt = (size * 1.1) / (gallery[1] - gallery[0]),
          du = ((size * wide * o.metres) / 1000 / floor.wide) * 1.1;
        if (t < 0.02) continue;
        brick(b, floor, [t - dt, t + dt], [across - du, across + du], ((deep + up - size * 1.1) * o.metres) / 1000, second, { side: 0x39414e, draw: 1 });
      }
      if (o.masers !== false && i < guns - 1) {
        const w = v - 0.145 / Math.max(1, guns - 1),
          at_ = s + size * 5.5 + long * 0.03,
          [, my, mz] = m.on(body, at_, w);
        masers.push(m.eyeball(b, at_, side * my, mz, size * 1.25, [side, 0]));
      }
    }
  if (o.keep) citadel(b, { ...o, keep: o.keep, base: (o.z ?? 0) + m.on(body, o.keep[0], 1)[2] });
  return { body, rails, masers };
}

// The citadel of an old ship: four storeys, each smaller than the one below and
// with brass on its edge, a bridge that looks forward and a pair of masts.
function citadel(b: HullBuilder, o: OldBlock & { keep: [number, number]; base: number }) {
  const { paint, second, edge, tint } = palette(o),
    [s0, s1] = o.keep,
    long = s1 - s0;
  const floors: [number, number, number, number, number][] = [
    // Stations from and to, half width, foot and head.
    [0, 1, 15, -6, 8.5],
    [0.1, 0.92, 12, 8.5, 14.5],
    [0.2, 0.8, 9, 14.5, 20],
    [0.28, 0.62, 6.4, 20, 25],
  ];
  for (const [i, [a, c, half, z0, z1]] of floors.entries()) {
    const low = keepPlan(s0 + long * a, s0 + long * c, half),
      high = keepPlan(s0 + long * (a + 0.03), s0 + long * (c - 0.015), half - 1);
    const walls = storey(b, o.metres, low, o.base + z0, high, o.base + z1, i % 2 ? second : paint, { edge });
    slits(b, i ? walls : cut(walls, [0, 1], [0.45, 1]), { seed: 40 + i, tint, dark: 0.16, pitch: 3 });
  }
  const roof = roofOf(o.metres, s0 + long * 0.66, s0 + long * 0.78, 6, o.base + 20.4);
  dome(b, roof, 0.5, 0.5, 3.4);
  const deck = roofOf(o.metres, s0 + long * 0.82, s0 + long * 0.9, 8, o.base + 14.8);
  for (const u of [0.24, 0.76]) dome(b, deck, 0.5, u, 2.4);
  mast(b, [s0 + long * 0.5, 0, o.base + 25], 15, 0.9, { lamp: m.red });
  for (const y of [-3.6, 3.6]) mast(b, [s0 + long * 0.58, y, o.base + 24], 8, 0.6, { bars: 1 });
}

// The stern block: haunches in two layers, tall ribs over the back with fields of
// cooling fins between them, and an open trench along the keel. The engines are
// not in it: set `trio` or `longEngine` behind it. Without hips the flank ahead
// of the engines is bare, so that something else can be built against it.
export function oldStern(b: HullBuilder, o: OldBlock & { ribs?: number; tall?: number; from?: number; hips?: boolean; plant?: number }): Big {
  const body = big(m.extinctionSternBody(o), o.metres),
    { paint, second, edge, tint, long, q, tones } = palette(o),
    ribs = o.ribs ?? 7,
    tall = o.tall ?? o.high * 0.34;
  const [keel] = trunk(b, body, { step: 20, from: o.from, trenches: [{ s: [q(0.2), q(0.93)], v: [-0.13, 0.13], deep: 8, wall: second }] });
  works(b, keel.floor, o.plant ?? 24, { size: 11, high: 5, seed: 31, paints: [second, 0x4d5666, 0x39414e, paint] });
  frames(b, keel.floor, 8, { high: 6.5, thick: 2, paint: second, edge });
  pipes(b, keel.floor, [0.1, 0.16, 0.84, 0.9], 0.9, m.steel, { clamp: 12 });
  for (const wall of [keel.lower, keel.upper]) slits(b, wall, { seed: 33, tint, rows: 1, dark: 0.3 });
  // The haunches.
  const back = halves(plate(b, body, { s: [q(0.02), q(0.29)], v: [0.62, 1.38], rake: [0, long * 0.06], lift: [2, 5], paint: second, edge }));
  tiles(b, cut(back, [0.05, 0.95], [0.18, 0.98]), { size: [20, 9], paints: tones, seed: 35 });
  slits(b, cut(back, [0.05, 0.95], [0.03, 0.15]), { seed: 36, tint });
  if (o.hips !== false) {
    const hip = plate(b, body, { s: [q(0.03), q(0.46)], v: [0.16, 0.57], rake: [0, long * 0.06], lift: [2, 5.4], paint, edge });
    tiles(b, cut(hip, [0.03, 0.97], [0.04, 0.56]), { size: [24, 10], paints: tones, seed: 37 });
    slits(b, cut(hip, [0.05, 0.96], [0.6, 0.94]), { seed: 38, tint, dark: 0.4 });
  }
  const thigh = plate(b, body, { s: [q(0.475), q(0.95)], v: [0.16, 0.6], rake: [long * 0.06, 0], lift: [2.4, 6], paint, edge });
  tiles(b, cut(thigh, [0.04, 0.6], [0.04, 0.42]), { size: [22, 10], paints: tones, seed: 39 });
  const over_ = plate(b, body, { s: [q(0.56), q(0.9)], v: [0.36, 0.55], rake: [long * 0.04, 0], nose: 0.5, tail: 0.1, lift: [6, 9.4], paint: second, edge });
  slits(b, cut(over_, [0.3, 0.92], [0.12, 0.88]), { seed: 42, tint, dark: 0.25 });
  m.vents(b, body, [q(0.72), q(0.92)], [0.19, 0.3], 12, { lift: 5, edge });
  // The ribs. They are tied to each other by three stringers.
  const place = (i: number) => q(0.36 + (i * 0.54) / Math.max(1, ribs - 1)),
    thick = long * 0.026,
    height = (i: number) => tall * (0.72 + 0.28 * Math.sin((i / Math.max(1, ribs - 1)) * Math.PI));
  for (let i = 0; i < ribs; i++) {
    m.rib(b, body, place(i), [0.61, 1.39], thick, height(i), { paint: i % 2 ? second : paint, edge });
    if (i + 1 === ribs) continue;
    const bed: Range = [place(i) + thick * 1.15, place(i + 1) - thick * 0.15];
    fins(b, halves(skinOf(body, bed, [0.67, 1.33], { rows: 1, cols: 6 }), 12), { along: true, pitch: 3.4, high: 4.4, paint: 0x4d5666, edge: m.steel, bed: 0x2a0b08, glow: 0.5 });
  }
  for (const v of [0.78, 1, 1.22]) {
    const line = Array.from({ length: ribs }, (_, i): P3 => {
      const [, y, z] = m.on(body, place(i), v, height(i) * (v === 1 ? 0.94 : 0.78));
      return [place(i) + height(i) * 0.8 * (v === 1 ? 0.94 : 0.8), y, z];
    });
    tube(b, line, v === 1 ? 1.7 : 1.1, v === 1 ? edge : m.steel, { n: 6 });
  }
  pipes(b, [...cut(skinOf(body, [q(0.34), q(0.94)], [0.97, 1.03], { cols: 2 }), [0, 1])], [0.3, 0.7], 1, m.steel, { clamp: 10 });
  return body;
}

// Three drives in one housing, as `trio` in the Maxolhx kit, for ships of this
// size: the housing wears armour, cooling slats and decks of its own.
export function greatTrio(b: HullBuilder, metres: number, s: number, y: number, z: number, r: number, o: { long?: number; paint?: number; second?: number; edge?: number; tint?: number; seed?: number } = {}): P2[] {
  const { long = r * 4, paint = m.coat, second = m.mane, edge = m.steel, tint = cabin, seed = 1 } = o;
  const spots = m.trio(b, s, y, z, r, { long, paint });
  const k = r * 1.3,
    end = s - r * 1.5 * 0.75,
    side = Math.sign(y) || 1;
  const heart = spot([end - long * 0.3, y, z]);
  // The outer slanted face, the inner one and the floor, corner to corner.
  const faces: [P2, P2, boolean][] = [
    [[2 * side, -0.8], [0.55 * side, 1.95], true],
    [[-2 * side, -0.8], [-0.55 * side, 1.95], false],
    [[1.42 * side, -1.55], [-1.42 * side, -1.55], false],
  ];
  for (const [i, [low, high, outer]] of faces.entries()) {
    const point = (at_: number, grow: number, [v, w]: P2) => spot([at_, y + v * k * grow, z + w * k * grow]);
    // The housing swells aft, so the face is taken at two of its frames.
    const line = (at_: number, grow: number) => [0.1, 0.9].map((u) => point(at_, grow, [low[0] + (high[0] - low[0]) * u, low[1] + (high[1] - low[1]) * u]));
    const p = quilt([line(end - long * 0.55, 0.955), line(end - long * 0.22, 0.99)], metres, heart),
      lip = quilt([line(end - long * 0.13, 1.005), line(end - 1, 0.93)], metres, heart);
    tiles(b, cut([p], [0.04, 0.5], [0.02, 0.98]), { size: [9, 7], paints: [paint, second, blend(paint, second)], seed: seed + i, leave: 0.08 });
    if (outer) slits(b, cut([p], [0.54, 0.98], [0.52, 0.98]), { seed: seed + 5, tint, dark: 0.2 });
    fins(b, cut([p], [0.56, 0.98], outer ? [0.04, 0.46] : [0.06, 0.94]), { pitch: 2.4, high: 1.6, paint: 0x4d5666, edge });
    works(b, [lip], 5, { size: 4, high: 1.6, seed: seed + 9 + i });
  }
  return spots;
}

// Lamps, a walkway and hatches for a drum that the Maxolhx kit has drawn. Give it
// the same place, size, normal and turn.
export function drumDress(b: HullBuilder, metres: number, s: number, y: number, z: number, size: number, normal: P2, o: { turn?: number; high?: number; tint?: number; seed?: number; foot?: boolean } = {}) {
  const d = Math.hypot(...normal),
    [ny, nz] = [normal[0] / d, normal[1] / d],
    { high = 0.62, tint = cabin, seed = 1 } = o,
    // The guns look this way round from dead ahead.
    ahead = -(o.turn ?? 0) * (Math.sign(normal[0]) || 1),
    m1 = 1000 / metres / size;
  const q = (a: number, r: number, u: number): Vec3 => {
    const [f, l] = [r * Math.cos(a), r * Math.sin(a)];
    return spot([s - f * size, y + (l * nz + u * ny) * size, z + (u * nz - l * ny) * size]);
  };
  const clear = (a: number) => Math.cos(a - ahead) < 0.72;
  const n = Math.floor((2 * Math.PI * 1.04 * size * metres) / 1000 / 3.6);
  // Decks round the wall, and round a foot that stands clear of the hull.
  for (const [u, r] of [[0.26, 1.045], [0.26 + 3.5 * m1, 1.045], ...(o.foot ? [[-0.12, 1.197], [-0.12 - 3.5 * m1, 1.199], [-0.12 - 7 * m1, 1.2]] : [])])
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * Math.PI) / n;
      if (u > high * 0.68 || (u > 0 && !clear(a)) || chance(seed * 19 + Math.floor(i / 4) * 7 + u * 50) < 0.4) continue;
      const [da, du] = [0.9 * m1, 0.4 * m1];
      b.quad(q(a - da, r, u - du), q(a + da, r, u - du), q(a + da, r, u + du), q(a - da, r, u + du), tint, 1.3);
    }
  // Roof plates between the rim and the hub, two rings of them.
  for (const [r0, r1, k, up] of [[0.66, 0.8, 14, 0.985], [0.36, 0.5, 9, 1.135]])
    for (let i = 0; i < k; i++) {
      if (chance(seed * 23 + i * 3 + k) < 0.22) continue;
      const [a, c] = [((i + 0.08) * 2 * Math.PI) / k, ((i + 0.92) * 2 * Math.PI) / k],
        top = high * up + 1.1 * m1 * (0.6 + chance(seed + i));
      const [e, f, g, h] = [q(a, r0, top), q(c, r0, top), q(c, r1, top), q(a, r1, top)];
      b.quad(e, f, g, h, i % 3 ? 0x394150 : m.mane);
      b.quad(g, h, q(a, r1 * 1.03, high * up - 0.08), q(c, r1 * 1.03, high * up - 0.08), m.steel);
      for (const [j, w] of [[a, e], [c, f]] as const) b.quad(w, j === a ? h : g, q(j, r1, high * up - 0.08), q(j, r0, high * up - 0.08), m.mane);
    }
}

// The shut door of a dropship hangar, forty metres wide or more: a heavy frame,
// a shutter in leaves, a lit sill and a lamp at each corner.
export function shutter(b: HullBuilder, panels: Panel[], o: { leaves?: number; paint?: number; edge?: number; tint?: number } = {}) {
  const { leaves = 5, paint = 0x394150, edge = m.steel, tint = cabin } = o;
  for (const p of panels) {
    const [dt, du] = [2.6 / p.long, 2.2 / p.wide];
    mark(b, p, [0, 1], [0, 1], m.void_, 0, 0.1);
    brick(b, p, [0, 1], [1 - du, 1], 3, edge);
    brick(b, p, [0, 1], [0, du], 3, edge);
    for (const t of [0, 0.5 - dt / 2, 1 - dt]) brick(b, p, [t, t + dt], [du, 1 - du], 2.6, m.coat);
    for (const [a, c] of [[dt, 0.5 - dt / 2], [0.5 + dt / 2, 1 - dt]])
      for (let i = 0; i < leaves; i++) brick(b, p, [a + 0.6 / p.long, c - 0.6 / p.long], [du + ((1 - 2 * du) * i) / leaves + 0.25 / p.wide, du + ((1 - 2 * du) * (i + 1)) / leaves - 0.25 / p.wide], 1.2, i % 2 ? paint : m.mane, { draw: 0.4 });
    const n = Math.floor(p.long / 5);
    for (let i = 0; i < n; i++) mark(b, p, [(i + 0.3) / n, (i + 0.7) / n], [du * 0.3, du * 0.6], tint, 1.4, 3.1);
    for (const t of [dt * 0.3, 1 - dt * 0.7]) mark(b, p, [t, t + dt * 0.4], [1 - du * 0.8, 1 - du * 0.3], m.red, 1.7, 3.1);
  }
}

// A panel drawn from a rule of its own, for fins, casings and flat walls. The
// rule gives a point in model units for each t and u.
export const sheet = (metres: number, rows: number, cols: number, heart: Vec3, rule: (t: number, u: number) => Vec3): Panel =>
  quilt(Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: cols + 1 }, (_, i) => rule(j / rows, i / cols))), metres, heart);

// The side of a round casing about a fore-and-aft line, between two stations and
// two angles. An angle of 0 looks to port and a quarter turn looks up.
export const casing = (metres: number, y: number, z: number, r: number, [s0, s1]: [number, number], [a0, a1]: [number, number]): Panel =>
  sheet(metres, 1, Math.max(2, Math.ceil(Math.abs(a1 - a0) / 0.4)), spot([(s0 + s1) / 2, y, z]), (t, u) => {
    const a = a0 + (a1 - a0) * u;
    return spot([s0 + (s1 - s0) * t, y + r * Math.cos(a), z + r * Math.sin(a)]);
  });

// Armour, decks and pipes for a long engine that the Maxolhx kit has drawn from
// s0 to s1. `up` is the angle that looks away from the hull.
export function engineDress(b: HullBuilder, metres: number, s0: number, s1: number, y: number, z: number, r: number, up: number, o: { paint?: number; second?: number; seed?: number; tint?: number } = {}) {
  const { paint = m.coat, second = m.mane, seed = 1, tint = cabin } = o,
    q = (t: number) => s0 + (s1 - s0) * t,
    paints = [paint, second, blend(paint, second)];
  const wrap = (from: number, to: number, a0: number, a1: number, grow = 1) => [casing(metres, y, z, r * grow, [q(from), q(to)], [up + a0, up + a1])];
  tiles(b, wrap(0.25, 0.365, -1.5, 1.5), { size: [16, 9], paints, seed, leave: 0.15 });
  // Plates on the nose, which narrows forward.
  const nose = sheet(metres, 2, 8, spot([q(0.13), y, z]), (t, u) => {
    const a = up - 1.7 + 3.4 * u,
      k = (0.61 + 0.36 * t - 0.09 * t * t) * r;
    return spot([q(0.07 + 0.11 * t), y + k * Math.cos(a), z + k * Math.sin(a)]);
  });
  tiles(b, [nose], { size: [17, 10], paints, seed: seed + 6, leave: 0.2, high: [0.6, 1.2] });
  tiles(b, wrap(0.69, 0.75, -1.5, 1.5, 1.02), { size: [12, 9], paints, seed: seed + 1, leave: 0.15 });
  for (const side of [1, -1]) {
    slits(b, wrap(0.25, 0.365, side * 1.6, side * 2.1), { seed: seed + 2, tint, dark: 0.15 });
    slits(b, wrap(0.69, 0.75, side * 1.6, side * 2, 1.02), { seed: seed + 3, tint, dark: 0.15 });
    fins(b, wrap(0.8, 0.86, side * 0.5, side * 1.5, 0.92), { along: true, pitch: 3, high: 3, edge: m.steel });
  }
  works(b, wrap(0.79, 0.865, -0.4, 0.4, 0.9), 4, { size: 6, high: 3, seed: seed + 4 });
}

// The shield and two barrels for a drum without guns of its own. There are many
// such drums on a battleship, so they are plainer than those of the Maxolhx kit.
export function drumGuns(b: HullBuilder, s: number, y: number, z: number, size: number, normal: P2, o: { high?: number; reach?: number; paint?: number } = {}) {
  const d = Math.hypot(...normal),
    [ny, nz] = [normal[0] / d, normal[1] / d],
    { high = 0.62, reach = 1.7, paint = m.coat } = o,
    mid = high * 0.52;
  const q = (f: number, l: number, u: number): P3 => [s - f * size, y + (l * nz + u * ny) * size, z + (u * nz - l * ny) * size];
  const face = (f: number, w: number, k: number) =>
    [[-w, -0.18], [-w * 0.8, -0.27], [w * 0.8, -0.27], [w, -0.18], [w, 0.2], [w * 0.8, 0.29], [-w * 0.8, 0.29], [-w, 0.2]].map(([l, u]) => spot(q(f, l, mid + u * k)));
  b.skin([face(0.4, 0.52, 1), face(1.06, 0.52, 1)], paint);
  b.skin([face(1.06, 0.54, 1), face(1.12, 0.54, 1), face(1.24, 0.44, 0.74)], m.steel, m.void_);
  for (const l of [-0.26, 0.26]) {
    const [gs, gy, gz] = q(1.1, l, mid),
      r = size * 0.12,
      long = reach * size;
    turned(b, gy, gz, [[gs, r * 1.25], [gs - long * 0.34, r * 1.2], [gs - long * 0.36, r * 0.86], [gs - long * 0.86, r * 0.8], [gs - long * 0.88, r], [gs - long, r]], 0x596477, { n: 7, cap: m.frost });
  }
}
