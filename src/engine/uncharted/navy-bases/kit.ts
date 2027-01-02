import { Float32BufferAttribute, Matrix4, Quaternion, Vector3, type BufferGeometry } from 'three';
import type { SpaceNavyId } from '../../../lib/world/space-navy';
import { collarsOf, spaceNavyGeometry } from '../../space-navy/hulls';
import { spelled } from '../../space-navy/kit';
import { StationKit, type P } from '../../station-kit';
import { blink, coat, lamp, steady } from '../navy-ships';
import type { Plan } from '../navy-routes';

// What the bases of the Navy away from Norfolk are made of. Each base has a file of
// its own beside this one, and `index.ts` puts it together with its ships.
//
// Metres, in the frame of the base: a visitor at a berth looks along +y and down at
// it, at about 43 degrees, with x to the right and z up. So decks are seen from
// above and a little from the front, and what is far away stands higher in the view.

export { blink, coat, lamp, steady, weld } from '../navy-ships';
export { StationKit, type P } from '../../station-kit';

export const tone = {
  haze: 0x929ca3,
  pale: 0xb4bdc2,
  shaded: 0x6b757d,
  iron: 0x4a525a,
  deck: 0x3f464d,
  tar: 0x1c2126,
  white: 0xf2f5f6,
  yellow: 0xf0b72f,
  orange: 0xd9692a,
  amber: 0xffb04a,
  red: 0xff3b22,
  rust: 0x8a3b28,
  green: 0x35e08a,
  flood: 0xfff0cf,
  glass: 0x9fdcf0,
  blue: 0x1d3557,
  /** Solar cells. The paint knows them by this and draws their grid. */
  cells: 0x10308c,
};
/** The way from the base to the eye of a visitor at a berth. */
export const TO_EYE: P = [0, -0.735, 0.678];
/** How far a board leans back from upright, to be read from there. */
const LEAN = Math.atan2(TO_EYE[2], -TO_EYE[1]);

// ---- Vectors ----------------------------------------------------------------

export const add = (a: P, b: P, t = 1): P => [a[0] + b[0] * t, a[1] + b[1] * t, a[2] + b[2] * t];
export const sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mix = (a: P, b: P, t: number): P => add(a, sub(b, a), t);
export const long = (a: P) => Math.hypot(...a);
export const unit = (a: P): P => {
  const l = long(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const cross = (a: P, b: P): P => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** A point so far round and out from a middle, on the level. */
export const around = ([x, y, z]: P, r: number, a: number, up = 0): P => [
  x + r * Math.cos(a),
  y + r * Math.sin(a),
  z + up,
];
export const ring = (n: number, draw: (a: number, i: number) => void, from = 0) => {
  for (let i = 0; i < n; i++) draw(from + (2 * Math.PI * i) / n, i);
};
/** Always the same throw of the dice, from 0 to 1. */
export const dice = (n: number) => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};

// ---- Faces that something is painted on --------------------------------------

/** A flat face: so far to the right on it, up it and out of it. */
export type Face = (right: number, up: number, out: number) => P;
export function face(at: P, right: P, up: P): Face {
  const u = unit(right),
    w = unit(cross(u, up)),
    v = cross(w, u);
  return (a, b, c) => add(add(add(at, u, a), v, b), w, c);
}
export const floor = (at: P, yaw = 0) =>
  face(at, [Math.cos(yaw), Math.sin(yaw), 0], [-Math.sin(yaw), Math.cos(yaw), 0]);
/** One that looks at the visitor. */
export const towards = (at: P, yaw = 0) =>
  face(
    at,
    [Math.cos(yaw), Math.sin(yaw), 0],
    [-Math.sin(yaw) * Math.sin(LEAN), Math.cos(yaw) * Math.sin(LEAN), Math.cos(LEAN)],
  );

/** A patch of paint, or a lit one. */
export function paint(
  k: StationKit,
  on: Face,
  x: number,
  y: number,
  w: number,
  h: number,
  hex: number,
  n = 1,
  glow = coat(n),
) {
  const [a, b, lift] = [w / 2, h / 2, 0.25 * n];
  k.quad(on(x - a, y - b, lift), on(x + a, y - b, lift), on(x + a, y + b, lift), on(x - a, y + b, lift), hex, glow);
}
const circle = (on: Face, x: number, y: number, r: number, lift: number, n = 28, from = 0, sweep = 2 * Math.PI): P[] =>
  Array.from({ length: n }, (_, i) =>
    on(x + r * Math.cos(from + (sweep * i) / n), y + r * Math.sin(from + (sweep * i) / n), lift),
  );
export function disc(k: StationKit, on: Face, x: number, y: number, r: number, hex: number, n = 1, steps = 28) {
  k.fan(circle(on, x, y, r, 0.25 * n, steps), hex, coat(n));
}
/** A word with its shadow. The middle of it is at x, y. */
export function word(
  k: StationKit,
  on: Face,
  text: string,
  size: number,
  hex = tone.white,
  o: { x?: number; y?: number; n?: number; shadow?: number | false } = {},
) {
  const { x = 0, y = 0, n = 2, shadow = tone.tar } = o,
    cell = size / 5;
  for (const [dx, hue, c] of [
    [0.28, shadow, n],
    [0, hex, n + 1],
  ] as const) {
    if (hue === false) continue;
    for (const [a, b, w, h] of spelled(text))
      paint(k, on, x + (a + w / 2 + dx) * cell, y + (b + h / 2 - dx) * cell, w * cell, h * cell, hue, c);
  }
}
export const wordWide = (text: string, size: number) => {
  const xs = spelled(text)
    .map(([x, , w]) => [x, x + w])
    .flat();
  return ((Math.max(...xs) - Math.min(...xs)) * size) / 5;
};
/** The Navy's number in figures, as broad as a word. */
const sevens: Record<string, string> = {
  0: 'abcdef',
  1: 'bc',
  2: 'abged',
  3: 'abgcd',
  4: 'fgbc',
  5: 'afgcd',
  6: 'afgedc',
  7: 'abc',
  8: 'abcdefg',
  9: 'abcdfg',
};
export function figure(
  k: StationKit,
  on: Face,
  text: string,
  size: number,
  hex = tone.white,
  o: { x?: number; y?: number; n?: number } = {},
) {
  const c = size / 5,
    { x = 0, y = 0, n = 2 } = o;
  const bars: Record<string, [number, number, number, number]> = {
    a: [0, 2, 3, 1],
    g: [0, 0, 3, 1],
    d: [0, -2, 3, 1],
    f: [-1, 1, 1, 3],
    b: [1, 1, 1, 3],
    e: [-1, -1, 1, 3],
    c: [1, -1, 1, 3],
  };
  [...text].forEach((digit, i) => {
    const at = x + (i - (text.length - 1) / 2) * 4 * c;
    for (const bar of sevens[digit]) {
      const [dx, dy, w, h] = bars[bar];
      paint(k, on, at + dx * c, y + dy * c, w * c, h * c, hex, n);
    }
  });
}

// ---- Parts ------------------------------------------------------------------

/** A lamp. `when` from 0 to 1 is its turn to flash, and without it it burns. */
export const light = (k: StationKit, [x, y, z]: P, r: number, hex: number, when?: number) =>
  void k.patch(lamp(x, y, z, r), hex, when === undefined ? steady : blink(when), true);

/** Plates with cut corners between rings of eight. */
export function octagon([x, y, z]: P, w: number, d: number, cut: number): P[] {
  const [a, b] = [w / 2, d / 2];
  return (
    [
      [cut - a, -b],
      [a - cut, -b],
      [a, cut - b],
      [a, b - cut],
      [a - cut, b],
      [cut - a, b],
      [-a, b - cut],
      [-a, cut - b],
    ] as const
  ).map(([u, v]) => [x + u, y + v, z]);
}
export function plates(k: StationKit, rings: P[][], paintOf: (row: number, side: number) => number, glow = 0) {
  for (let j = 0; j + 1 < rings.length; j++)
    for (let i = 0; i < rings[j].length; i++) {
      const n = (i + 1) % rings[j].length;
      k.quad(rings[j][i], rings[j][n], rings[j + 1][n], rings[j + 1][i], paintOf(j, i), glow);
    }
}
/** A slab from one height to another with the outline of any flat shape. */
export function slab(k: StationKit, outline: P[], deep: number, top: number, side: number, glow = 0) {
  const low = outline.map((p) => add(p, [0, 0, -deep]));
  plates(k, [low, outline], () => side);
  k.fan(outline, top, glow);
  k.fan([...low].reverse(), side);
}

/** A gangway with windows inside a cage of frames, from one place to another. */
export function causeway(k: StationKit, a: P, b: P, size = 44, o: { bays?: number; lit?: boolean; hue?: number } = {}) {
  const { lit = true, hue = tone.haze } = o,
    span = long(sub(b, a)),
    r = size * 0.26,
    way = unit(sub(b, a));
  const profile: number[][] = [[r, 0, tone.pale, 0]],
    n = Math.max(2, Math.round(span / 90));
  for (let i = 0; i < n; i++) {
    const [d0, d1] = [(i / n) * span, ((i + 1) / n) * span];
    profile.push(
      [r, d0 + 5, tone.pale, lit && i % 3 !== 1 ? -1 : 0],
      [r, d1 - 7, tone.iron, 0],
      [r * 1.22, d1 - 5.5],
      [r * 1.22, d1 - 1.5],
      [r, d1, i % 2 ? tone.pale : tone.haze, 0],
    );
  }
  k.lathe(a, way, profile, tone.pale, { steps: 10, cells: { u: 6, v: 7 } });
  k.truss(a, b, size, hue, { bays: o.bays ?? Math.max(2, Math.round(span / size / 1.5)), rod: size * 0.045 });
}

/** A hall that holds air: a drum with rows of windows and dished ends. */
export function drum(
  k: StationKit,
  at: P,
  axis: 'x' | 'y' | 'z' | P,
  r: number,
  span: number,
  o: { hue?: number; band?: number; lit?: number } = {},
) {
  const { hue = tone.haze, band = tone.iron, lit = 1 } = o,
    h = span / 2;
  k.lathe(
    at,
    axis,
    [
      [0, -h - r * 0.22, tone.shaded, 0],
      [r * 0.6, -h - r * 0.15],
      [r * 0.94, -h],
      [r, -h + r * 0.08, hue, 0],
      [r, -h * 0.62, hue, -lit],
      [r, -h * 0.12, band, 0],
      [r * 1.03, -h * 0.1],
      [r * 1.03, h * 0.1],
      [r, h * 0.12, hue, -lit],
      [r, h * 0.62, hue, 0],
      [r, h - r * 0.08],
      [r * 0.94, h, tone.shaded, 0],
      [r * 0.6, h + r * 0.15],
      [0, h + r * 0.22],
    ],
    hue,
    { steps: 20, cells: { u: 7, v: 8 } },
  );
}
/** What burns and what one breathes: a ball on a ring. */
export function tank(k: StationKit, [x, y, z]: P, r: number, hue = tone.white, band = tone.orange) {
  k.lathe(
    [x, y, z],
    'z',
    Array.from({ length: 9 }, (_, i) => [r * Math.sin((i * Math.PI) / 8), -r * Math.cos((i * Math.PI) / 8)]),
    hue,
    { steps: 16, crease: 4, glow: 0.011 },
  );
  k.lathe(
    [x, y, z],
    'z',
    [
      [r * 0.985, -r * 0.13],
      [r * 1.05, -r * 0.07],
      [r * 1.05, r * 0.07],
      [r * 0.985, r * 0.13],
    ],
    band,
    { steps: 16, crease: 4 },
  );
}
/** A radome: a white ball in a collar. */
export function radome(k: StationKit, [x, y, z]: P, r: number, hue = tone.white) {
  k.lathe(
    [x, y, z],
    'z',
    [
      [r * 0.9, -r * 0.75, tone.iron, 0],
      [r * 0.9, -r * 0.42],
      [r * 0.76, -r * 0.38],
    ],
    tone.iron,
    { steps: 18 },
  );
  k.lathe(
    [x, y, z + r * 0.18],
    'z',
    Array.from({ length: 10 }, (_, i) => [r * Math.sin(2.2 * (1 - i / 9)), r * Math.cos(2.2 * (1 - i / 9))]),
    hue,
    { steps: 16, crease: 4, glow: 0.011 },
  );
}
/** A shed with a row of doors towards the visitor, some of them lit. */
export function shed(
  k: StationKit,
  [x, y, z]: P,
  w: number,
  d: number,
  h: number,
  doors: number,
  hue = tone.haze,
  roof = tone.shaded,
) {
  k.pod(x, y, z + h / 2, w, d, h, hue, { along: 'x', round: 0.3, bevel: 3 });
  k.box(x, y, z + h + 1.5, w * 0.8, d * 0.34, 3, roof);
  const front = face([x, y - d / 2, z], [1, 0, 0], [0, 0, 1]);
  for (let i = 0; i < doors; i++) {
    const open = (i * 5 + doors) % 3 === 1;
    paint(
      k,
      front,
      ((i + 0.5) / doors - 0.5) * w * 0.92,
      h * 0.36,
      (w / doors) * 0.66,
      h * 0.58,
      open ? tone.amber : tone.tar,
      2,
      open ? 0.85 : coat(2),
    );
  }
}
/** A crane on a post, with its boom over whatever it serves. */
export function crane(k: StationKit, at: P, tall: number, reach: number, yaw: number, hue = tone.yellow) {
  const head = add(at, [0, 0, tall]),
    way: P = [Math.cos(yaw), Math.sin(yaw), 0],
    tip = add(add(head, way, reach), [0, 0, tall * 0.12]),
    tail = add(head, way, -reach * 0.3);
  k.tube(at, head, tall * 0.045, hue, { sides: 6 });
  k.box(...add(head, [0, 0, 3]), 15, 15, 12, tone.pale, yaw);
  k.truss(tail, tip, 9, hue, { bays: Math.round(reach / 16), rod: 1 });
  k.box(...tail, 18, 14, 14, tone.iron, yaw);
  const hook = add(mix(head, tip, 0.8), [0, 0, -tall * 0.5]);
  k.tube(mix(head, tip, 0.8), hook, 0.6, tone.tar, { sides: 3 });
  k.box(...hook, 9, 9, 4, tone.orange);
  light(k, add(tip, [0, 0, 7]), 1.8, tone.red, dice(tall + reach));
}
/** A round landing spot: where its middle is on top, how wide, and its number. */
export function pad(
  k: StationKit,
  at: P,
  r: number,
  mark: string,
  o: { rim?: number; deep?: number; yaw?: number } = {},
) {
  const { rim = tone.yellow, deep = 10, yaw = 0 } = o,
    on = floor(at, yaw);
  k.lathe(
    at,
    'z',
    [
      [r * 0.3, -deep * 1.9, tone.iron, 0],
      [r * 0.8, -deep * 1.3],
      [r, -deep * 0.7, tone.haze, 0],
      [r, -1.4, rim, 0],
      [r * 0.985, 0],
      [r * 0.93, 0, tone.deck, 0],
      [0, 0],
    ],
    tone.deck,
    { steps: 28 },
  );
  disc(k, on, 0, 0, r * 0.66, tone.white, 1);
  disc(k, on, 0, 0, r * 0.61, tone.tar, 2);
  for (const s of [-1, 1]) paint(k, on, 0, s * r * 0.79, r * 0.07, r * 0.2, tone.white, 1);
  for (const s of [-1, 1]) paint(k, on, s * r * 0.79, 0, r * 0.2, r * 0.07, tone.white, 1);
  figure(k, on, mark, r * 0.66, tone.white, { n: 3 });
  ring(
    8,
    (a, i) =>
      light(k, around(at, r * 0.97, a + yaw, 1.5), 1.4, i % 2 ? tone.green : tone.flood, i % 2 ? i / 8 : undefined),
    Math.PI / 8,
  );
}
/** A board with a name on legs of its own, which looks at the visitor. */
export function board(
  k: StationKit,
  text: string,
  at: P,
  size: number,
  o: { yaw?: number; back?: number; ink?: number; rim?: number } = {},
) {
  const { yaw = 0, back = tone.tar, ink = tone.white, rim = tone.pale } = o,
    on = towards(at, yaw),
    w = wordWide(text, size) / 2 + size * 0.45,
    h = size * 0.82;
  for (const [l, hue] of [
    [0, back],
    [-4, tone.shaded],
  ] as const)
    k.quad(on(-w, -h, l), on(w, -h, l), on(w, h, l), on(-w, h, l), hue);
  k.rail(
    [on(-w, -h, -2), on(w, -h, -2), on(w, h, -2), on(-w, h, -2)],
    sub(on(0, 0, 1), on(0, 0, 0)),
    size * 0.07,
    size * 0.14,
    rim,
    { closed: true },
  );
  word(k, on, text, size, ink, { shadow: false });
  const n = Math.max(3, Math.round(w / size / 0.9));
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n - 0.5) * 2 * w;
    k.tube(on(x, -h, 0), on(x, -h - size * 0.12, size * 0.24), size * 0.02, tone.iron, { sides: 4 });
    k.box(...on(x, -h - size * 0.12, size * 0.26), size * 0.26, size * 0.07, size * 0.07, tone.flood, yaw, 1.8);
  }
  for (const s of [-1, 1]) light(k, on(s * w, h, 3), size * 0.035, tone.red, s > 0 ? 0 : 0.5);
  return { on, w, h };
}
/** Solar wings on a boom: a row of cells to either side. */
export function wings(k: StationKit, at: P, span: number, wide: number, o: { yaw?: number; n?: number } = {}) {
  const { yaw = 0, n = 4 } = o,
    on = towards(at, yaw);
  k.tube(on(-span / 2, 0, 0), on(span / 2, 0, 0), 2.4, tone.pale, { sides: 6 });
  for (let i = 0; i < n; i++)
    for (const s of [-1, 1]) {
      const w = span / n,
        x = (i + 0.5) * w - span / 2;
      k.quad(
        on(x - w * 0.46, s * 5, 0),
        on(x + w * 0.46, s * 5, 0),
        on(x + w * 0.46, s * (wide / 2), 0),
        on(x - w * 0.46, s * (wide / 2), 0),
        tone.cells,
      );
    }
}

// ---- Arms that hold a ship ---------------------------------------------------

/**
 * An arm from a wall to a collar of a ship: a gangway in three lengths, two stays and
 * hoses, and a ring with four claws. Without a ship the lamps are red.
 */
export function arm(k: StationKit, root: P, tip: P, r = 8, holds = true) {
  const span = long(sub(tip, root)),
    way = unit(sub(tip, root)),
    side = Math.abs(way[2]) > 0.95 ? ([1, 0, 0] as P) : unit(cross(way, [0, 0, 1])),
    up = cross(side, way);
  const on = (d: number, s = 0, h = 0): P => add(add(add(root, way, d), side, s), up, h);
  const end = span - 1.3 * r,
    a = end * 0.42,
    b = end * 0.74;
  k.lathe(
    root,
    way,
    [
      [15, -4, tone.yellow, 0],
      [15, 4, tone.pale, 0],
      [10, 7],
      [7.4, 8, tone.white, 0],
      [7.4, 14, tone.white, -1],
      [7.4, a - 5, tone.yellow, 0],
      [8.3, a - 4],
      [8.3, a, tone.pale, 0],
      [6, a],
      [6, b - 4, tone.iron, 0],
      [6.9, b - 3],
      [6.9, b, tone.pale, 0],
      [5, b],
      [5, end, tone.tar, 0],
    ],
    tone.white,
    { steps: 10, cells: { u: 5, v: 6 } },
  );
  k.lathe(
    root,
    way,
    [
      [r * 0.7, end],
      [r * 1.05, end - 1],
      [r * 1.3, end + 0.25 * r],
      [r * 1.3, end + 0.8 * r],
      [r * 0.8, end + 0.95 * r],
    ],
    tone.yellow,
    { steps: 14 },
  );
  for (let i = 0; i < 4; i++) {
    const q = ((i + 0.5) * Math.PI) / 2,
      out = (d: number, far: number) => on(end + d * r, Math.cos(q) * far * r, Math.sin(q) * far * r);
    k.tube(out(0.3, 1.3), out(holds ? 1.25 : 1.6, holds ? 1.5 : 2.3), 0.2 * r, tone.iron, { sides: 4 });
  }
  for (const s of [-1, 1]) {
    k.tube(on(0, s * 20), on(end + 0.4 * r, s * 1.25 * r), 2.6, tone.haze, { sides: 6, r2: 1.8 });
    light(k, on(end + 0.5 * r, 0, s * 1.5 * r), 1.5, holds ? tone.green : tone.red, holds ? undefined : 0.3 + s * 0.2);
  }
  const n = Math.max(2, Math.round(end / 30)),
    wide = (d: number) => 20 + (1.25 * r - 20) * (d / end);
  for (let i = 0; i < n; i++) {
    const [d0, d1] = [(i / n) * end, ((i + 1) / n) * end];
    for (const s of [-1, 1]) k.tube(on(d0, s * wide(d0)), on(d1, s * 7), 0.9, tone.pale, { sides: 3 });
  }
}

// ---- Ships --------------------------------------------------------------------

/** Where a ship lies in a base: her middle, and which way her bow points, in radians from +x towards +y. */
export interface Berthed {
  ship: SpaceNavyId;
  number: string;
  at: P;
  yaw: number;
}
/** From her own frame, bow to +x and port to +y, to that of the base. */
export function aboard({ at, yaw }: Pick<Berthed, 'at' | 'yaw'>, [x, y, z]: readonly [number, number, number]): P {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  return [at[0] + c * x - s * y, at[1] + s * x + c * y, at[2] + z];
}
/** Her collars, and the way out of each. Those on one side run from her stern to her bow. */
export const collars = (berth: Berthed, side?: 'port' | 'starboard') =>
  collarsOf(berth.ship)
    .filter(({ out }) => !side || out === side)
    .map(({ at, out }) => {
      const way = out === 'port' ? 1 : -1;
      return { tip: aboard(berth, at), out: [-Math.sin(berth.yaw) * way, Math.cos(berth.yaw) * way, 0] as P };
    });
/** Holds her by every collar on one side, with arms that start so far off. */
export function moor(k: StationKit, berth: Berthed, side: 'port' | 'starboard', off: number, holds = true): P[] {
  const r = { 'yorktown-ii': 12, 'tarawa-ii': 9 }[berth.ship as string] ?? 6.5;
  return collars(berth, side).map(({ tip, out }) => {
    const root = add(tip, out, off);
    arm(k, root, tip, r, holds);
    return root;
  });
}

const size = new Vector3(1, 1, 1);
/** Sets a shape down in the base, with her bow and her deck where they are to be. */
export function posed(shape: BufferGeometry, at: P, bow: P, deck: P = [0, 0, 1]) {
  const x = new Vector3(...bow).normalize(),
    y = new Vector3(...deck).cross(x).normalize(),
    turn = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, x.clone().cross(y)));
  shape.applyMatrix4(new Matrix4().compose(new Vector3(...at), turn, size));
  if (!shape.attributes.cell)
    shape.setAttribute('cell', new Float32BufferAttribute(new Float32Array(shape.attributes.position.count * 2), 2));
  return shape;
}
/** One that is parked has her engines cold, and nothing on her flashes. */
export function still(shape: BufferGeometry) {
  const { glow, color } = shape.attributes;
  for (let i = 0; i < glow.count; i++)
    if (glow.getX(i) > 1.4) {
      glow.setX(i, 0);
      color.setXYZ(i, 0.05, 0.06, 0.08);
    }
  const index = shape.index!,
    kept: number[] = [];
  // The flames themselves reach far behind her, and go altogether.
  for (let i = 0; i < index.count; i += 3) {
    const spot = [0, 1, 2].map((j) => index.getX(i + j));
    if (!spot.every((n) => color.getX(n) < 0.051 && Math.abs(color.getZ(n) - 0.08) < 0.001)) kept.push(...spot);
  }
  shape.setIndex(kept);
  return shape;
}
export const berthed = ({ ship, number, at, yaw }: Berthed) =>
  posed(spaceNavyGeometry(ship, 'flight', number), at, [Math.cos(yaw), Math.sin(yaw), 0]);

// ---- A base -------------------------------------------------------------------

/** Small craft on a way of their own: a shape, and everyone who has it. */
export interface Squad {
  name: string;
  shape: 'fighter' | 'lander' | 'boat' | (() => BufferGeometry);
  plan: Plan;
  /** Each of them: seconds behind the first, and how far to port of her track and above it. */
  flyers: [behind: number, port: number, up: number][];
}
export interface BaseModel {
  /** The middle of the base in the frame of the station, and how it is turned. */
  at: P;
  turn: number;
  /**
   * How much of the lean of the station the base takes back, from 0 to 1. The stations of Mars and Titan go round
   * in a plane that is tilted by more than 25 degrees, and what hangs far out on them would swing out of the view.
   */
  level?: number;
  ships: Berthed[];
  build(k: StationKit): void;
  /** Shapes that are not made with the kit: parked craft, a hull in pieces. */
  pieces?(): BufferGeometry[];
  squads: Squad[];
}
/** How a base is turned in the frame of the station, so that it faces a visitor at a berth. It stands to the right
 *  of the ship there, where nothing of the station is in front of it. */
export const TURN = Math.atan2(-0.52, 0.854) - 0.13;
/** So many of them, evenly behind each other on a way that takes so long. */
export const spread = (n: number, seconds: number): Squad['flyers'] =>
  Array.from({ length: n }, (_, i) => [(i * seconds) / n, 0, 0]);
