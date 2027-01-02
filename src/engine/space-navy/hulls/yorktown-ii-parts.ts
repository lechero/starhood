import { ShapeUtils, Vector2, Vector3 } from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';
import * as kit from '../../classes/kit';
import { at, coat, paint, radar, type Ctx, type Flat, type Place } from '../kit';

// What the carrier needs and the kit of the second flight does not have: plates of
// any outline, with holes in them, and places along their edges.

/** An outline moved outwards by so much, or inwards if it is negative. It runs round from starboard by the bow to port. */
export function offset(plan: Flat[], by: number): Flat[] {
  const n = plan.length;
  return plan.map((p, i): Flat => {
    const a = plan[(i + n - 1) % n],
      b = plan[(i + 1) % n];
    const way = (q: Flat, r: Flat) => {
      const l = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1;
      return [(r[1] - q[1]) / l, -(r[0] - q[0]) / l];
    };
    const u = way(a, p),
      v = way(p, b),
      k = by / Math.max(0.25, 1 + u[0] * v[0] + u[1] * v[1]);
    return [p[0] + (u[0] + v[0]) * k, p[1] + (u[1] + v[1]) * k];
  });
}

/**
 * A flat face of any outline, with holes: `spot` says where a point of the outline lies.
 * `turn` is for one that is seen from the other side: it lets the front look there.
 */
export function face(c: Ctx, outline: Flat[], spot: (p: Flat) => Vec3, hex: number, o: { holes?: Flat[][]; glow?: number; turn?: boolean } = {}) {
  const holes = o.holes ?? [];
  const all = [outline, ...holes].flat();
  const v2 = (ring: Flat[]) => ring.map(([a, b]) => new Vector2(a, b));
  for (const [i, j, k] of ShapeUtils.triangulateShape(v2(outline), holes.map(v2)))
    c.b.patch(
      [
        o.turn ? [spot(all[j]), spot(all[i])] : [spot(all[i]), spot(all[j])],
        [spot(all[k]), spot(all[k])],
      ],
      hex,
      o.glow,
    );
}

/** The walls between one outline and the next, each side a flat of its own. `turn` as for a face. */
export function walls(c: Ctx, rings: Vec3[][], tone: number | ((ring: number, side: number) => number), o: { open?: boolean; glow?: number; turn?: boolean } = {}) {
  for (let j = 0; j + 1 < rings.length; j++) {
    const n = rings[j].length;
    for (let i = 0; i < (o.open ? n - 1 : n); i++) {
      const k = (i + 1) % n;
      const [a, b] = o.turn ? [k, i] : [i, k];
      c.b.quad(rings[j][a], rings[j][b], rings[j + 1][b], rings[j + 1][a], typeof tone === 'number' ? tone : tone(j, i), o.glow);
    }
  }
}

/** An outline at a height. */
export const level = (plan: Flat[], z: number) => plan.map(([s, y]): Vec3 => [at(s), y, z]);

/** A spot on a flat wall between two points at the foot and two at the head, as somebody reads it from outside. */
export function onWall(a: Vec3, b: Vec3, d: Vec3, e: Vec3, t = 0.5, u = 0.5): Place {
  const v = (p: Vec3) => new Vector3(...p);
  const foot = v(a).lerp(v(b), t),
    head = v(d).lerp(v(e), t),
    along = v(b).sub(v(a)).normalize();
  const up = head.clone().sub(foot);
  const tall = up.length() || 1;
  up.normalize();
  const out = along.clone().cross(up).normalize();
  const mid = foot.addScaledVector(up, tall * u);
  return (x, y, lift) => mid.clone().addScaledVector(along, x).addScaledVector(up, y).addScaledVector(out, lift).toArray() as Vec3;
}

/** A rectangle with its corners cut off at 45 degrees: the mark of this Navy, and the shape of its doors. */
export const eight = (a0: number, a1: number, b0: number, b1: number, cut: number): Flat[] => [
  [a0 + cut, b0],
  [a1 - cut, b0],
  [a1, b0 + cut],
  [a1, b1 - cut],
  [a1 - cut, b1],
  [a0 + cut, b1],
  [a0, b1 - cut],
  [a0, b0 + cut],
];

/** A beam with square ends from one point to another: a strut, a rail or the boom of a crane. */
export function beam(c: Ctx, a: Vec3, b: Vec3, w: number, h: number, hex: number, glow = 0) {
  const from = new Vector3(...a),
    to = new Vector3(...b),
    along = to.clone().sub(from).normalize();
  const up = Math.abs(along.z) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 0, 1);
  const side = along.clone().cross(up).normalize(),
    top = side.clone().cross(along);
  const ring = (p: Vector3) =>
    (
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ] as const
    ).map(([x, y]) => p.clone().addScaledVector(side, (x * w) / 2).addScaledVector(top, (y * h) / 2).toArray() as Vec3);
  const [r, q] = [ring(from), ring(to)];
  walls(c, [q, r], hex, { glow });
  for (const end of [r, [...q].reverse()]) c.b.quad(end[0], end[1], end[2], end[3], hex, glow);
}

/** A box that stands on a place, so long, so wide and so tall, a little smaller at its head. */
export function block(c: Ctx, place: Place, w: number, h: number, tall: number, hex: number, o: { lean?: number; top?: number; glow?: number } = {}) {
  const k = o.lean ?? 0;
  const ring = (l: number, d: number): Vec3[] => [
    place(-w / 2 + d, -h / 2 + d, l),
    place(w / 2 - d, -h / 2 + d, l),
    place(w / 2 - d, h / 2 - d, l),
    place(-w / 2 + d, h / 2 - d, l),
  ];
  const [foot, head] = [ring(0, 0), ring(tall, k)];
  walls(c, [foot, head], hex, { glow: o.glow });
  c.b.quad(head[0], head[1], head[2], head[3], o.top ?? hex, o.glow);
}

/** A small lamp on a place: a flat lens, and a dark rim about it when it is large enough to have one. */
export function lens(c: Ctx, place: Place, r: number, hex: number, glow = 2.2) {
  const n = 12,
    lift = r * 0.45;
  if (r < 0.3 || !c.fine) {
    const p = (a: number): Vec3 => place(r * Math.cos((a * Math.PI) / 3), r * Math.sin((a * Math.PI) / 3), lift);
    c.b.quad(p(0), p(1), p(2), p(3), hex, glow);
    if (c.fine) c.b.quad(p(3), p(4), p(5), p(0), hex, glow);
    return;
  }
  const ring = (k: number, l: number) => Array.from({ length: n + 1 }, (_, i) => place(k * Math.cos((i * 2 * Math.PI) / n), k * Math.sin((i * 2 * Math.PI) / n), l));
  c.b.patch([ring(r * 1.35, 0), ring(r * 1.25, r * 0.5), ring(r, r * 0.5)], paint.gap);
  face(c, ring(r, 0).slice(0, n).map((_, i): Flat => [r * Math.cos((i * 2 * Math.PI) / n), r * Math.sin((i * 2 * Math.PI) / n)]), ([a, u]) => place(a, u, lift), hex, { glow });
}

/** The flat radar of the fleet. In the harbor it is two flat faces, because an island has eight of them. */
export function array(c: Ctx, place: Place, w: number, h = w) {
  if (c.fine) return radar(c, place, w, h);
  const corners = (k: number) => eight(-w * k, w * k, -h * k, h * k, Math.min(w, h) * 0.58 * k);
  face(c, corners(0.54), ([a, u]) => place(a, u, 0.1), paint.shaded, { glow: coat(1) });
  face(c, corners(0.44), ([a, u]) => place(a, u, 0.2), paint.pale, { glow: coat(2) });
}

/** Warning stripes in yellow and black along a band. */
export function hazard(c: Ctx, place: Place, long: number, wide: number, n: number, lift = 0.1) {
  const count = c.fine ? n : Math.ceil(n / 2);
  for (let i = 0; i < count; i++) {
    const a = (i / count - 0.5) * long,
      b = a + (0.5 * long) / count,
      k = Math.min(wide * 0.5, (long - (b + long / 2)) * 0.98);
    c.b.quad(place(a, -wide / 2, lift), place(b, -wide / 2, lift), place(b + k, wide / 2, lift), place(a + k, wide / 2, lift), paint.yellow, coat(1));
  }
}

/** Her great drive bell: petals, hoops and a bright throat, round enough to look at from close by. The lip is at station 2. */
export function greatBell(c: Ctx, y: number, z: number, r: number, root: number) {
  const n = c.fine ? 40 : 10,
    along = (t: number) => kit.outlet + (root - kit.outlet) * t;
  // The profiles run down the outside and back up the inside. Laid from the other end, all of it looks outwards.
  const turn = (profile: number[][], hex: number, o: kit.Turned = {}) => kit.turn(c, y, z, [...profile].reverse(), hex, { seg: n, ...o });
  if (!c.fine) {
    turn([[along(0.9), r * 0.42], [along(0.4), r * 0.8], [along(0), r]], paint.belt);
    turn([[along(0), r * 0.94], [along(0.5), r * 0.56]], paint.tar);
    return turn([[along(0.5), r * 0.56], [along(0.7), 0]], paint.ember, { glow: 1.2 });
  }
  // The outer skin in petals, thicker at the lip.
  const skin = [
    [along(1), r * 0.36],
    [along(0.82), r * 0.46],
    [along(0.6), r * 0.63],
    [along(0.38), r * 0.8],
    [along(0.16), r * 0.94],
    [along(0.04), r * 0.99],
  ];
  turn(skin, paint.belt, { coat: (_s, i) => (Math.floor((i * 20) / n) % 2 ? paint.belt : paint.gap) });
  turn(
    [
      [along(0.04), r * 0.99],
      [along(0), r],
      [along(0), r * 0.94],
      [along(0.03), r * 0.91],
    ],
    paint.shaded,
  );
  turn(
    [
      [along(0.03), r * 0.91],
      [along(0.2), r * 0.83],
      [along(0.4), r * 0.68],
      [along(0.58), r * 0.52],
    ],
    paint.tar,
    { coat: (_s, i) => (Math.floor((i * 20) / n) % 2 ? 0x2f363d : paint.gap) },
  );
  // The throat: a deep funnel, dull red where it opens and white where it burns.
  const fire: [t: number, k: number, hex: number, glow: number][] = [
    [0.58, 0.52, 0x3c1c16, 0.25],
    [0.66, 0.45, 0x74291a, 0.45],
    [0.73, 0.37, 0xb5401f, 0.7],
    [0.79, 0.29, paint.ember, 1],
    [0.84, 0.21, 0xffb36b, 1.4],
    [0.875, 0.13, paint.hot, 2],
  ];
  fire.forEach(([t, k, hex, glow], i) => {
    const [u, j] = fire[i + 1] ?? [0.885, 0];
    turn(
      [
        [along(t), r * k],
        [along(u), r * j],
      ],
      hex,
      { glow },
    );
  });
  for (const [t, k] of [
    [0.24, 0.9],
    [0.5, 0.71],
    [0.74, 0.52],
  ])
    turn(
      [
        [along(t) + 0.28, r * k],
        [along(t) + 0.2, r * k + 0.34],
        [along(t) - 0.2, r * k + 0.34],
        [along(t) - 0.28, r * k],
      ],
      paint.shaded,
    );
}

/** People on a deck, in the jackets that say what they do. A person is two metres tall, and is there to be seen from close by. */
export const jackets = { moves: paint.yellow, launches: 0x3fae5a, arms: 0xd23b2f, fuels: 0x8a4fc0, drives: 0x2f6fd0, minds: 0x8a5a34, safety: paint.white } as const;
export function crew(c: Ctx, z: number, people: [s: number, y: number, job: keyof typeof jackets][]) {
  if (!c.fine) return;
  for (const [s, y, job] of people) {
    const ring = (h: number, w: number): Vec3[] =>
      [0, 1, 2, 3].map((i) => [at(s + w * Math.cos((i * Math.PI) / 2 + y)), y + w * Math.sin((i * Math.PI) / 2 + y), z + h]);
    walls(c, [ring(0, 0.07), ring(0.3, 0.11)], jackets[job]);
    walls(c, [ring(0.3, 0.11), ring(0.44, 0.02)], paint.white);
  }
}
