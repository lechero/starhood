import { Matrix4, Vector3 } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import { HullBuilder } from '../aurora/mesh';
import * as kit from '../classes/kit';
import * as sea from '../uncharted/navy-ships';

// What all the ships of the second flight share, so that six hulls by six hands
// are one navy. Paint, numbers, radars, guns and deck lines come from the ships of
// the sea. New are the parts that a ship needs when there is no water under her:
// drives in an armored block, radiators, thrusters, collars and bays through the hull.

export { blink, border, bridge, closeIn, coat, dashes, figures, flames, house, lamp, mast, parked, star, steady, strip, stripe, weld } from '../uncharted/navy-ships';
export { AFT, AFT_PORT, AFT_STARBOARD, FORE_PORT, FORE_STARBOARD, FRONT, PORT, STARBOARD } from '../uncharted/navy-ships';
export const { at, sides } = kit;
export type Ctx = kit.Ctx;
export type Flat = [s: number, y: number];

/** The paint of the fleet. Haze gray is most of her, and no red bottom and no waterline: there is no water. */
export const paint = {
  haze: 0x929ca3,
  pale: 0xa9b2b7,
  shaded: 0x717b83,
  /** Her underside and her armor belts: a working side, a shade darker. */
  belt: 0x5d676f,
  deck: 0x474d54,
  /** Openings, seams and the inside of a bell. */
  gap: 0x1c2126,
  tar: 0x15181c,
  white: 0xf2f5f6,
  yellow: 0xf0b72f,
  alarm: 0xd8352a,
  glass: 0x9fdcf0,
  warm: 0xffc46b,
  /** A drive that burns. */
  hot: 0x8fd8ff,
  /** A radiator: the panel, and the edge where the heat comes in. */
  panel: 0x2b3036,
  ember: 0xff6a35,
  port: 0xff3b30,
  starboard: 0x35e08a,
} as const;

// ---- Places on a hull ----------------------------------------------------

/**
 * A spot on a surface with a way up and a way across, as somebody reads it from
 * outside: `figures`, `star` and everything below are laid with one. On a side
 * up is up. On a deck and under the keel up is towards the bow.
 */
export type Place = (across: number, up: number, lift: number) => Vec3;

/** The same spot, with its up turned a quarter at a time, to the left. */
export const turned =
  (place: Place, quarters: number): Place =>
  (a, u, lift) => {
    for (let i = 0; i < ((quarters % 4) + 4) % 4; i++) [a, u] = [-u, a];
    return place(a, u, lift);
  };
/** A spot a bit further on the same surface. */
export const moved =
  (place: Place, across: number, up: number): Place =>
  (a, u, lift) =>
    place(a + across, u + up, lift);
/** A spot in the open: on a flat thing that is no hull, such as a tower or a pod. */
export const flat = (s: number, y: number, z: number, out: 'port' | 'starboard' | 'up' | 'down' | 'fore' | 'aft'): Place => {
  const x = at(s);
  return {
    port: (a: number, u: number, l: number): Vec3 => [x - a, y + l, z + u],
    starboard: (a: number, u: number, l: number): Vec3 => [x + a, y - l, z + u],
    up: (a: number, u: number, l: number): Vec3 => [x + u, y - a, z + l],
    down: (a: number, u: number, l: number): Vec3 => [x + u, y + a, z - l],
    fore: (a: number, u: number, l: number): Vec3 => [x + l, y + a, z + u],
    aft: (a: number, u: number, l: number): Vec3 => [x - l, y - a, z + u],
  }[out];
};

// ---- A hull with hard knuckles -------------------------------------------

/** The corners of her port side at a station, from the keel to the deck. All stations have as many. */
export type Frame = [s: number, ...corners: [y: number, z: number][]];
/** Which face of her: counted from the keel, or the flat of the deck and of the keel between the two sides. */
export type Face = number | 'deck' | 'keel';
export type Hull = {
  /** A spot on a side: the face, 1 for port or -1 for starboard, the station, and 0 to 1 up the face. */
  on(face: number, side: number, s: number, t?: number): Place;
  deck(s: number, y?: number): Place;
  keel(s: number, y?: number): Place;
  /** The corners of her port side at a station. */
  frame(s: number): [y: number, z: number][];
};

/**
 * A hull as the Navy builds one: flat plates that run smooth from stern to bow and
 * meet in hard knuckles. Between the frames she is drawn through as one curve. Two
 * frames at the same station leave a step. `tone` may answer -1 for a hole, and
 * `marks` are the stations where a hole or a band of paint starts and ends.
 */
export function slabHull(
  c: Ctx,
  frames: Frame[],
  tone: number | ((face: Face, s: number, side: number) => number),
  o: { step?: number; marks?: number[]; ends?: number | [aft: number, fore: number] } = {},
): Hull {
  const knots = frames.map(([s, ...corners]) => [s, ...corners.flat()]);
  const frame = (s: number): [number, number][] => {
    const k = kit.ease(knots, Math.max(knots[0][0], Math.min(knots[knots.length - 1][0], s)));
    return Array.from({ length: (k.length - 1) / 2 }, (_, i) => [k[1 + 2 * i], k[2 + 2 * i]]);
  };
  const first = knots[0][0],
    last = knots[knots.length - 1][0];
  const inside = (o.marks ?? []).filter((s) => s > first && s < last);
  const marks = [...new Set([...kit.stops(knots, o.step ?? c.step), ...inside])].sort((a, b) => a - b);
  const rows = marks.map((s) => ({ s, corners: frame(s) }));
  const n = rows[0].corners.length;
  const color = typeof tone === 'number' ? () => tone : tone;

  const strip = (face: Face, side: number, line: (r: (typeof rows)[number]) => [Vec3, Vec3]) => {
    // A run of plates up to the next hole.
    let run: [Vec3, Vec3][] = [],
      tones: number[] = [];
    const weldRun = () => {
      if (tones.length) c.b.shell(run, (j) => tones[j], { open: true });
      run = [];
      tones = [];
    };
    for (let j = 0; j + 1 < rows.length; j++) {
      const hex = color(face, (rows[j].s + rows[j + 1].s) / 2, side);
      if (hex < 0) {
        weldRun();
        continue;
      }
      if (!run.length) run.push(line(rows[j]));
      run.push(line(rows[j + 1]));
      tones.push(hex);
    }
    weldRun();
  };
  for (const side of kit.sides)
    for (let i = 0; i + 1 < n; i++)
      strip(i, side, ({ s, corners }) => {
        const [lo, hi] = [i, i + 1].map((k): Vec3 => [at(s), side * corners[k][0], corners[k][1]]);
        // From the keel up on one side and down on the other, so that both look outwards.
        return side > 0 ? [lo, hi] : [hi, lo];
      });
  for (const [face, i] of [
    ['keel', 0],
    ['deck', n - 1],
  ] as const)
    if (rows.some((r) => r.corners[i][0] > 0.01))
      strip(face, 0, ({ s, corners }) => {
        const [port, starboard] = [1, -1].map((side): Vec3 => [at(s), side * corners[i][0], corners[i][1]]);
        return face === 'deck' ? [port, starboard] : [starboard, port];
      });
  const [aft, fore] = Array.isArray(o.ends) ? o.ends : [o.ends ?? paint.shaded, o.ends ?? paint.haze];
  const ring = ({ s, corners }: (typeof rows)[number]): Vec3[] => [
    ...corners.map(([y, z]): Vec3 => [at(s), y, z]),
    ...[...corners].reverse().map(([y, z]): Vec3 => [at(s), -y, z]),
  ];
  if (aft >= 0) kit.cap(c, ring(rows[0]), aft);
  if (fore >= 0) kit.cap(c, ring(rows[rows.length - 1]), fore);

  const edge = (s: number, i: number, side: number): Vec3 => {
    const [y, z] = frame(s)[i];
    return [at(s), side * y, z];
  };
  return {
    frame,
    on(face, side, s0, t0 = 0.5) {
      return (a, u, lift) => {
        const s = s0 - side * a,
          lo = edge(s, face, side),
          hi = edge(s, face + 1, side);
        const up = new Vector3(...hi).sub(new Vector3(...lo)),
          t = t0 + u / (up.length() || 1);
        const mid = (v: number): Vector3 => new Vector3(...edge(v, face, side)).lerp(new Vector3(...edge(v, face + 1, side)), t);
        const out = mid(s + 1).sub(mid(s - 1)).cross(up).normalize();
        // Away from her middle line.
        const centre = (lo[2] + hi[2]) / 2 - middle(s);
        if (out.y * side * Math.abs(lo[1] + hi[1]) + out.z * centre < 0) out.negate();
        return mid(s).addScaledVector(out, lift).toArray() as Vec3;
      };
    },
    deck: (s, y = 0) => (a, u, lift) => [at(s + u), y - a, frame(s + u)[n - 1][1] + lift],
    keel: (s, y = 0) => (a, u, lift) => [at(s + u), y + a, frame(s + u)[0][1] - lift],
  };
  function middle(s: number) {
    const f = frame(s);
    return (f[0][1] + f[n - 1][1]) / 2;
  }
}

// ---- Parts that are laid on a place --------------------------------------

/**
 * Anything that is made standing on a deck, on any surface: it is built about
 * station 120 with its foot at z = 0 and its front to the bow, and set down here.
 * `scale` makes it larger.
 */
export function mounted(c: Ctx, place: Place, build: (c: Ctx) => void, scale = 1) {
  const b = new HullBuilder();
  build({ ...c, b });
  const foot = new Vector3(...place(0, 0, 0)),
    out = new Vector3(...place(0, 0, 1)).sub(foot).normalize();
  const ways = [
    [0, 1],
    [1, 0],
    [-1, 0],
    [0, -1],
  ].map(([a, u]) => new Vector3(...place(a, u, 0)).sub(foot));
  // The way that goes most to the bow is her front.
  const bow = ways.reduce((best, way) => (way.x > best.x + 1e-3 ? way : best));
  bow.addScaledVector(out, -bow.dot(out)).normalize();
  const port = out.clone().cross(bow);
  c.b.graft(b, new Matrix4().makeBasis(bow, port, out).scale(new Vector3(scale, scale, scale)).setPosition(foot));
}

/** A patch of paint, so wide and so tall. */
export function patch(c: Ctx, place: Place, w: number, h: number, hex: number, glow = sea.coat(1), lift = 0.1) {
  c.b.quad(place(-w / 2, -h / 2, lift), place(w / 2, -h / 2, lift), place(w / 2, h / 2, lift), place(-w / 2, h / 2, lift), hex, glow);
}
/** A plate that stands off the hull by so much, with its edges down to it. */
export function raised(c: Ctx, place: Place, w: number, h: number, lift: number, hex: number, o: { rim?: number; bevel?: number; glow?: number } = {}) {
  const ring = (k: number, l: number): Vec3[] =>
    (
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ] as const
    ).map(([a, u]) => place(a * (w / 2 - k), u * (h / 2 - k), l));
  const foot = ring(0, 0),
    top = ring(o.bevel ?? Math.min(lift, w / 6, h / 6), lift);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    c.b.quad(foot[i], foot[j], top[j], top[i], o.rim ?? hex);
  }
  c.b.quad(top[0], top[1], top[2], top[3], hex, o.glow);
}
type Bar = [col: number, row: number, w: number, h: number];
/** In three cells an M is an H to whoever reads it. These two have the room that they need. */
const broad: Record<string, { wide: number; bars: Bar[] }> = {
  M: { wide: 5, bars: [[0, 0, 1, 5], [4, 0, 1, 5], [1, 1, 1, 1], [3, 1, 1, 1], [2, 2, 1, 1]] },
  N: { wide: 4, bars: [[0, 0, 1, 5], [3, 0, 1, 5], [1, 1, 1, 1], [2, 2, 1, 1]] },
};
/** A word as bars in cells: a letter is five cells tall, and the middle of the word is at 0, 0. */
export function spelled(text: string): [x: number, y: number, w: number, h: number][] {
  const letters = [...text].map((letter) => broad[letter] ?? { wide: 3, bars: kit.font[letter] ? kit.strokes(kit.font[letter]) : [] });
  let x = -letters.reduce((sum, { wide }) => sum + wide + 1, -1) / 2;
  return letters.flatMap(({ wide, bars }) => {
    const from = x;
    x += wide + 1;
    return bars.map(([col, row, w, h]): Bar => [from + col, 2.5 - row - h, w, h]);
  });
}
/** A word in the Navy's square capitals, as on a stern: letters only. */
export function lettering(c: Ctx, text: string, size: number, place: Place, hex: number = paint.white) {
  const cell = size / 5;
  for (const [x, y, w, h] of spelled(text)) {
    const [a, b, lo, hi] = [x, x + w, y, y + h].map((v) => v * cell);
    c.b.quad(place(a, lo, 0.16), place(b, lo, 0.16), place(b, hi, 0.16), place(a, hi, 0.16), hex, sea.coat(3));
  }
}
/** Lit ports in a row across a place, each so wide. */
export function ports(c: Ctx, place: Place, long: number, n: number, size = 0.6) {
  const count = c.fine ? n : Math.ceil(n / 3),
    pitch = long / count;
  for (let i = 0; i < count; i++) {
    if (i % 6 === 4) continue;
    patch(c, moved(place, (i + 0.5) * pitch - long / 2, 0), Math.min(pitch * 0.5, 2 * size), size, i % 5 === 2 ? paint.white : paint.warm, 1.3, 0.12);
  }
}

/** The mark of this Navy: a flat eight-sided radar that looks one way and never turns. */
export function radar(c: Ctx, place: Place, w: number, h = w) {
  const ring = (k: number, lift: number): Vec3[] =>
    Array.from({ length: 9 }, (_, i) => {
      const a = ((i + 0.5) * Math.PI) / 4,
        r = 0.5 / Math.cos(Math.PI / 8);
      return place(w * k * r * Math.cos(a), h * k * r * Math.sin(a), lift);
    });
  const deep = Math.min(w, h) * 0.06;
  c.b.patch([ring(1.08, 0), ring(1, deep), ring(0.88, deep)], paint.shaded);
  const face = ring(0.88, deep * 0.5);
  c.b.patch([ring(0.88, deep), face], paint.gap);
  c.b.patch([face, face.map(() => place(0, 0, deep * 0.5))], paint.pale);
  if (!c.fine) return;
  // The seams between its quarters.
  for (const q of [0, 1]) patch(c, turned(place, q), 0.5 * 0.06 * w, h * 0.78, paint.shaded, sea.coat(2), deep * 0.5 + 0.06);
}

/** A block of missile cells in a raised frame: so many across and up, in so much room. */
export function cells(c: Ctx, place: Place, w: number, h: number, nx: number, ny: number) {
  raised(c, place, w + 1, h + 1, 0.5, paint.shaded, { bevel: 0.35 });
  const a = w / nx,
    b = h / ny;
  if (!c.fine) return patch(c, place, w * 0.94, h * 0.94, paint.belt, sea.coat(1), 0.55);
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++) {
      const lid = moved(place, (i + 0.5) * a - w / 2, (j + 0.5) * b - h / 2);
      const hex = (3 * i + 5 * j) % 11 === 3 ? paint.pale : paint.belt;
      raised(c, (x, y, l) => lid(x, y, l + 0.5), a * 0.84, b * 0.84, 0.22, hex, { rim: paint.gap, bevel: 0.1 });
    }
}

/** Four small bells on a plinth, that turn and nudge her. One at each corner of a ship, in pairs. */
export function thrusters(c: Ctx, place: Place, size = 2) {
  raised(c, place, size * 1.5, size * 1.5, size * 0.5, paint.pale, { bevel: size * 0.3, rim: paint.shaded });
  const n = c.fine ? 10 : 5;
  for (let q = 0; q < 4; q++) {
    const way = turned(place, q);
    const ring = (r: number, out: number): Vec3[] =>
      Array.from({ length: n + 1 }, (_, i) => {
        const a = (i * 2 * Math.PI) / n;
        return way(-r * Math.cos(a), out, size * 0.42 + r * Math.sin(a));
      });
    c.b.patch([ring(size * 0.16, size * 0.55), ring(size * 0.3, size * 1.02)], paint.belt);
    c.b.patch([ring(size * 0.27, size * 1), ring(0.01, size * 0.7)], paint.tar);
  }
}

/** A docking collar: a ring with a hatch in it and two lamps. Name it in `collars` of the hull too. */
export function collar(c: Ctx, place: Place, r = 3) {
  const n = c.fine ? 24 : 10;
  const ring = (radius: number, lift: number): Vec3[] =>
    Array.from({ length: n + 1 }, (_, i) => place(radius * Math.cos((i * 2 * Math.PI) / n), radius * Math.sin((i * 2 * Math.PI) / n), lift));
  c.b.patch([ring(r * 1.15, 0), ring(r, r * 0.35), ring(r * 0.82, r * 0.35)], paint.pale);
  c.b.patch([ring(r * 0.82, r * 0.35), ring(r * 0.78, r * 0.08)], paint.gap);
  const hatch = ring(r * 0.78, r * 0.08);
  c.b.patch([hatch, hatch.map(() => place(0, 0, r * 0.08))], paint.belt);
  for (const a of [-1, 1]) patch(c, moved(place, a * r * 1.5, 0), r * 0.22, r * 0.22, paint.yellow, 1.6, 0.2);
}

/**
 * A room behind a hole in the hull: dark walls that go in so deep, a deck, and
 * strips of light. Leave the hole with `tone: -1`. With no hole it is a door that
 * stands open by a hand, so `deep` of 0.4 or so.
 */
export function bay(c: Ctx, place: Place, w: number, h: number, deep: number, o: { light?: number; floor?: 'down' | 'none'; rim?: number } = {}) {
  const ring = (k: number, lift: number): Vec3[] => [
    place((-w / 2) * k, (-h / 2) * k, lift),
    place((w / 2) * k, (-h / 2) * k, lift),
    place((w / 2) * k, (h / 2) * k, lift),
    place((-w / 2) * k, (h / 2) * k, lift),
  ];
  const mouth = ring(1, 0),
    back = ring(0.94, -deep),
    lip = (d: number): Vec3[] => [
      place(-w / 2 - d, -h / 2 - d, 0.25),
      place(w / 2 + d, -h / 2 - d, 0.25),
      place(w / 2 + d, h / 2 + d, 0.25),
      place(-w / 2 - d, h / 2 + d, 0.25),
    ];
  const [inner, outer] = [lip(0), lip(Math.min(w, h) * 0.07)];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    c.b.quad(mouth[i], mouth[j], back[j], back[i], i === 0 && o.floor !== 'none' ? paint.deck : paint.belt, 0.1);
    c.b.quad(inner[j], inner[i], outer[i], outer[j], o.rim ?? paint.pale);
  }
  c.b.quad(back[0], back[1], back[2], back[3], paint.belt, 0.12);
  // Strips of light under the ceiling, and a warm glow at the back.
  const light = o.light ?? paint.warm;
  const n = c.fine ? Math.max(2, Math.round(deep / 5)) : 1;
  for (let i = 0; i < n; i++) {
    const d = (-deep * (i + 0.5)) / n,
      z = (h / 2) * 0.9;
    c.b.quad(place(-w * 0.42, z, d - deep / n / 6), place(w * 0.42, z, d - deep / n / 6), place(w * 0.42, z, d + deep / n / 6), place(-w * 0.42, z, d + deep / n / 6), light, 1.7);
    // And down both walls, where somebody who looks in from above sees them.
    for (const side of [-1, 1]) {
      const x = side * (w / 2) * (1 - (0.06 * -d) / deep) * 0.985;
      c.b.quad(place(x, h * 0.05, d - deep / n / 9), place(x, h * 0.05, d + deep / n / 9), place(x, h * 0.4, d + deep / n / 9), place(x, h * 0.4, d - deep / n / 9), light, 1.4);
    }
  }
  c.b.quad(place(-w * 0.4, h * 0.12, -deep * 0.985), place(w * 0.4, h * 0.12, -deep * 0.985), place(w * 0.4, h * 0.3, -deep * 0.985), place(-w * 0.4, h * 0.3, -deep * 0.985), light, 0.9);
}

// ---- Parts with a place of their own -------------------------------------

type Shell = Parameters<HullBuilder['shell']>;
/** Lays what is turned about the keel from its other end, which lets the front of it look the other way. */
class OtherEnd extends HullBuilder {
  override shell(rings: Vec3[][], hex: Shell[1], o: Shell[2] = {}) {
    if (!rings.every((ring) => ring.every((p) => p[0] === ring[0][0]))) return super.shell(rings, hex, o);
    const last = rings.length - 2;
    const back = (tone: Shell[1]): Shell[1] => (typeof tone === 'number' ? tone : (j, i) => tone(last - j, i));
    super.shell([...rings].reverse(), back(hex), { ...o, glow: o.glow === undefined ? undefined : back(o.glow) });
  }
}
/**
 * A drive bell. It is the one that every ship of the game has, and that one is wound
 * inside out: nobody sees it from afar, but up close its shadows are on the wrong side.
 */
export const bell: typeof kit.bell = (c, ...rest) => {
  const b = new OtherEnd();
  kit.bell({ ...c, b }, ...rest);
  c.b.graft(b, new Matrix4());
};

/**
 * The block at her stern: eight-sided armor about bells that stand back in it. The
 * bells end at station 2, where every drive of the game ends. Each is a place across
 * her and a radius. Most ships have one block, and a large one has more.
 */
export function driveBlock(
  c: Ctx,
  o: { s1: number; y?: number; z?: number; w: number; h: number; cut?: number; bells: [y: number, z: number, r: number][]; tone?: number; fore?: number },
) {
  const { y = 0, z = 0, w, h } = o,
    cut = o.cut ?? Math.min(w, h) * 0.28;
  const ring = (s: number, k: number): Vec3[] => {
    const [a, b, d] = [w / 2 - k, h / 2 - k, Math.max(0.2, cut - k * 0.6)];
    return (
      [
        [a - d, -b],
        [a, -b + d],
        [a, b - d],
        [a - d, b],
        [d - a, b],
        [-a, b - d],
        [-a, d - b],
        [d - a, -b],
      ] as const
    ).map(([v, u]): Vec3 => [at(s), y + v, z + u]);
  };
  const thick = Math.min(w, h) * 0.05,
    deep = Math.min(o.s1 - 4, Math.max(...o.bells.map(([, , r]) => r)) * 2.3);
  const walls = [ring(o.s1, o.fore ?? 0), ring(5, 0), ring(3.2, thick * 0.7)];
  const inner = [ring(3.2, thick * 1.6), ring(deep, thick * 2.4)];
  const faces = (rings: Vec3[][], tone: (j: number) => number) => {
    for (let i = 0; i < 8; i++) {
      const k = (i + 1) % 8;
      for (let j = 0; j + 1 < rings.length; j++) c.b.quad(rings[j][k], rings[j][i], rings[j + 1][i], rings[j + 1][k], tone(j));
    }
  };
  faces(walls, (j) => (j ? paint.shaded : (o.tone ?? paint.haze)));
  faces([walls[2], inner[0]], () => paint.pale);
  faces(inner, () => paint.gap);
  kit.cap(c, [...inner[1]].reverse(), paint.tar);
  kit.cap(c, walls[0], o.tone ?? paint.haze);
  for (const [v, u, r] of o.bells) bell(c, y + v, r, { z: z + u, frame: paint.belt, hot: paint.hot });
}

/**
 * A radiator: a thin dark panel between four corners, from the root at the fore end
 * round by the tip to the root at the aft end. The root glows, because there the heat
 * comes in. Keep it behind armor or fold it along the hull: this is a warship.
 */
export function radiator(c: Ctx, [rootFore, tipFore, tipAft, rootAft]: [Vec3, Vec3, Vec3, Vec3], thick = 0.5, ribs = 8) {
  const v = (p: Vec3) => new Vector3(...p);
  const out = v(tipFore).sub(v(rootFore)).cross(v(rootAft).sub(v(rootFore))).normalize();
  const spot = (t: number, u: number, k: number): Vec3 =>
    v(rootFore).lerp(v(rootAft), t).lerp(v(tipFore).lerp(v(tipAft), t), u).addScaledVector(out, k).toArray() as Vec3;
  const face = (k: number, t0: number, t1: number, u0: number, u1: number, hex: number, glow = 0) => {
    const [a, b] = k < 0 ? [t0, t1] : [t1, t0];
    c.b.quad(spot(a, u0, k), spot(b, u0, k), spot(b, u1, k), spot(a, u1, k), hex, glow);
  };
  const half = thick / 2;
  for (const k of [-half, half]) {
    face(k, 0, 1, 0, 1, paint.panel);
    face(k * 1.25, 0.02, 0.98, 0.02, 0.07, paint.ember, 0.8);
  }
  const rim: [number, number][] = [
    [0, 0],
    [0, 1],
    [1, 1],
    [1, 0],
  ];
  rim.forEach(([t, u], i) => {
    const [t2, u2] = rim[(i + 1) % 4];
    c.b.quad(spot(t, u, -half), spot(t2, u2, -half), spot(t2, u2, half), spot(t, u, half), paint.shaded);
  });
  // The pipes that the heat runs through.
  const n = c.fine ? ribs : Math.ceil(ribs / 3);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n,
      w = 0.12 / n;
    for (const k of [-half * 1.6, half * 1.6]) face(k, t - w, t + w, 0.07, 0.97, paint.shaded);
  }
}

/** Her running lights, red to port and green to starboard. */
export function lights(c: Ctx, s: number, y: number, z: number, size = 0.9) {
  kit.beacon(c, s, y, z, paint.port, size);
  kit.beacon(c, s, -y, z, paint.starboard, size);
}
