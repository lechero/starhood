import { Matrix4, Vector3 } from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';
import { spaceNavy } from '../../../lib/world/space-navy';
import { HullBuilder } from '../../aurora/mesh';
import { quality } from '../../classes/kit';
import { at, blink, coat, flames, lamp, paint, sides, type Ctx } from '../kit';
import { gray } from './yellowjacket-ii-body';
import { bottom, edge, finAt, FOLD, half, POD, TIP, top, wingAt, wingPlan } from './yellowjacket-ii-form';
import { both, lid, sheet } from './yellowjacket-ii-tools';

// The fighter as a few dozen faces: on a deck, with her wings up or out, and in the
// air a kilometer away. Her shape is asked from the same curves as the real one.

/** How far her middle stands over a deck. It is also where the shader of the Ring has the engines of a fighter. */
const STAND = 24;
/** The wings of a parked one stand up as far as they go, and lean in over her back. */
const UP = (112 * Math.PI) / 180;

const up = ([x, y, z]: Vec3): Vec3 => [x, y, z + STAND];
const mirror = ([x, y, z]: Vec3): Vec3 => [x, -y, z];
/** The middle of an engine, off the middle of the ship. */
const ENGINE = 19.6;
/** A spot of the outer wing, which stands up about the hinge when it is folded. */
function swing([x, y, z]: Vec3, folded: boolean): Vec3 {
  const [, hy, hz] = wingAt(wingPlan, FOLD, 0.3, true),
    [cos, sin] = folded ? [Math.cos(UP), Math.sin(UP)] : [1, 0];
  return [x, hy + (y - hy) * cos - (z - hz) * sin, hz + (y - hy) * sin + (z - hz) * cos];
}
/** The front and the back of a fin at a height. */
const fin = (tall: number, out = 0) => {
  const r = finAt(tall);
  return [up([at(r.lead), r.y + out, r.z]), up([at(r.trail), r.y + out, r.z])];
};

/** As little as makes her: 26 triangles, for the rows on a carrier that is looked at from her berth. What is thin has one face. */
function plain(c: Ctx, folded: boolean) {
  const ring = (s: number): Vec3[] =>
    [
      [at(s), half(s), -6],
      [at(s), 0, top(s, 0)],
      [at(s), -half(s), -6],
    ].map((p) => up(p as Vec3));
  const [aft, fore] = [ring(54), ring(132)].map((r, i) => (i ? r : r.map(([, y, z]): Vec3 => [at(8), y * 0.92, z]))),
    tip = up([at(TIP), 0, edge(TIP)]);
  lid(c, aft, [-1, 0, 0], paint.gap);
  c.b.quad(tip, ...(fore as [Vec3, Vec3, Vec3]), gray.top);
  const sill = up([at(172), 8, top(172, 7)]);
  c.b.quad(up([at(152), 0, 23]), mirror(sill), up([at(198), 0, top(198, 0) + 1]), sill, 0xa8741f, 0.2);
  both(c, (c) => {
    c.b.quad(aft[1], fore[1], fore[0], aft[0], gray.top);
    // A band from her spine to her side, on the face that it is painted on.
    const on = (t: number, k: number): Vec3 => {
      const [p, q] = [0, 1].map((i) => aft[i].map((v, a) => v + (fore[i][a] - v) * t));
      return [q[0], q[1] + (p[1] - q[1]) * k, q[2] + (p[2] - q[2]) * k + 1.2];
    };
    sheet(
      c,
      [
        [on(0.62, 0), on(0.76, 0)],
        [on(0.55, 0.8), on(0.69, 0.8)],
      ],
      [0, 0, 1],
      paint.yellow,
      coat(1),
    );
    const wing = (out: number, moves: boolean) =>
      [0, 1].map((t) => wingAt(wingPlan, out, t, true)).map((p) => up(moves ? swing(p, folded) : p));
    if (folded) {
      sheet(c, [wing(33, false), wing(FOLD, false)], [0, 0, 1], paint.panel);
      sheet(c, [wing(FOLD, true), wing(86, true)], [0, 1, 0], gray.low);
    } else {
      sheet(c, [wing(33, false), wing(86, false)], [0, 0, 1], gray.top);
      sheet(
        c,
        [
          [up([at(50), 33, 0.6]), up([at(13), 33, 0.6])],
          [up([at(27), 64, -3.8]), up([at(8.4), 64, -3.8])],
        ],
        [0, 0, 1],
        paint.panel,
      );
    }
    sheet(c, [fin(0), fin(44.5)], [0, 1, 0], paint.belt);
  });
}

/** Her hull, in units of a ship of 240, with her feet at 0: all that one sees on a deck, or what is left of her in the air. */
function small(c: Ctx, near: boolean, folded: boolean) {
  const { b } = c,
    low = ENGINE;
  // Round her: an engine below, the edge, the hump of the engine, the spine, and back down.
  const ring = (s: number): Vec3[] => {
    const from = Math.max(52, s),
      slim = s < 52 ? 0.9 : 1,
      h = half(from) * slim,
      y = Math.min(low, h * 0.55);
    const port: Vec3[] = [
      [at(s), y, from < 140 ? -13.4 * slim : bottom(from, y)],
      [at(s), h, edge(from)],
    ];
    if (near) port.push([at(s), y, top(from, y) * slim]);
    return [
      ...port,
      [at(s), 0, top(from, 0) * slim] as Vec3,
      ...port.map(([x, v, z]): Vec3 => [x, -v, z]).reverse(),
    ].map(up);
  };
  /** Draws an end in to a point, two faces at a time. */
  const point = (c: Ctx, edge: Vec3[], tip: Vec3, hex: (i: number) => number, glow = 0) => {
    for (let i = 0; i < edge.length; i += 2)
      c.b.quad(
        tip,
        edge[i],
        edge[(i + 1) % edge.length],
        edge[Math.min(i + 2, edge.length) % edge.length],
        hex(i),
        glow,
      );
  };
  const rings = (near ? [22, 52, 128, 156, 208] : [14, 130, 160]).map(ring),
    n = rings[0].length;
  // Each side for itself, so that the faces of one are those of the other in a mirror, and the bands fit both.
  const crown = (n - 1) / 2,
    // Point by point along her, and not ring by ring: so the four corners of a face are cut where the bands need it.
    lines = (rows: Vec3[][], from: number, to: number) =>
      Array.from({ length: to - from + 1 }, (_, i) => [...rows].reverse().map((r) => r[from + i])),
    strip = (c: Ctx, from: number, to: number, hex: number) => {
      c.b.patch(lines(near ? rings.slice(1) : rings, from, to), hex);
      if (near) c.b.patch(lines(rings.slice(0, 2), from, to), 0x4b535b);
    };
  both(c, (c) => {
    strip(c, 0, 1, gray.low);
    strip(c, 1, crown, gray.top);
  });
  b.patch(
    rings.map((r) => [r[n - 1], r[0]]),
    gray.low,
  );
  point(c, rings[rings.length - 1], up([at(TIP), 0, edge(TIP)]), (i) => (near ? gray.nose : i ? gray.top : gray.low));
  lid(c, rings[0], [-1, 0, 0], paint.gap);
  // The bells, dark and open.
  if (near)
    both(c, (c) => {
      const bell = (s: number, r: number): Vec3[] =>
        [0, 1, 2, 3, 4, 5].map((i) =>
          up([at(s), low + r * Math.cos((i * Math.PI) / 3), r * Math.sin((i * Math.PI) / 3)]),
        );
      c.b.shell([bell(2.4, 11.4), bell(24, 8)], 0x3d4146);
      lid(c, bell(3, 11), [-1, 0, 0], paint.gap);
    });

  // The canopy, from its sills to the highest spot of the glass.
  const peak = up([at(160), 0, 22.4]),
    sill = (s: number): Vec3 => up([at(s), 7, top(s, 7) - 0.6]);
  both(c, (c) => c.b.quad(peak, up([at(197), 0, top(197, 0)]), sill(174), sill(146), 0xa8741f, 0.2));
  if (near) c.b.quad(peak, sill(146), up([at(143), 0, top(143, 0)]), mirror(sill(146)), gray.top);

  // Her bands, as one. They lie on the faces here, and not on the curves that those were cut from.
  const [aft, fore] = near ? [rings[1], rings[2]] : rings;
  const on = (s: number, i: number, share: number): Vec3 => {
    const t = (at(s) - aft[0][0]) / (fore[0][0] - aft[0][0]),
      spot = (k: number) => aft[k].map((v, a) => v + (fore[k][a] - v) * t);
    const [p, q] = [spot(crown), spot(i)];
    return [at(s), p[1] + (q[1] - p[1]) * share, p[2] + (q[2] - p[2]) * share + 0.7];
  };
  const reach = near ? 1 : 0.8;
  both(c, (c) =>
    sheet(
      c,
      [
        [on(88, crown, 0), on(106, crown, 0)],
        [on(81, crown - 1, reach), on(99, crown - 1, reach)],
      ],
      [0, 0, 1],
      paint.yellow,
      coat(1),
    ),
  );

  both(c, (c) => {
    const [cos, sin] = folded ? [Math.cos(UP), Math.sin(UP)] : [1, 0];
    // A wing has a face above and one below, a hand apart. The part outside the fold is another one.
    const plate = (from: number, to: number, moves: boolean, hex: number) => {
      for (const upper of [true, false]) {
        const row = (v: number) =>
            [0, 1].map((t) => wingAt(wingPlan, v, t, upper, 0.7)).map((p) => up(moves ? swing(p, folded) : p)),
          k = upper ? 1 : -1;
        sheet(c, [row(from), row(to)], moves ? [0, -sin * k, cos * k] : [0, 0, k], upper ? hex : gray.low);
      }
    };
    const end = near ? 80 : 86;
    if (folded) {
      plate(33, FOLD, false, paint.panel);
      plate(FOLD, end, true, gray.top);
    } else plate(33, end, false, gray.top);
    if (near) {
      const pod = (s: number, r: number): Vec3[] =>
        [0, 1, 2, 3].map((i) =>
          up(swing([at(s), POD.y + r * Math.cos((i * Math.PI) / 2), POD.z + r * Math.sin((i * Math.PI) / 2)], folded)),
        );
      c.b.shell([pod(56, 3.8), pod(103, 4.4)], gray.low);
      point(c, pod(103, 4.4), up(swing([at(115), POD.y, POD.z], folded)), () => gray.nose);
      lid(c, pod(56, 3.8), [-1, 0, 0], gray.edge);
    }
    // A fin with a yellow top, and the radiator beside the stern.
    for (const k of [1, -1]) {
      sheet(c, [fin(0, k / 2), fin(near ? 33 : 44.5, k / 2)], [0, k, 0], near || k < 0 ? gray.top : paint.belt);
      if (near) sheet(c, [fin(33, k / 2), fin(44.5, k / 2)], [0, k, 0], paint.yellow);
    }
    for (const k of near ? [1, -1] : [])
      sheet(
        c,
        [
          [up([at(50), 35, 0.6 + 0.5 * k]), up([at(13), 35, 0.6 + 0.5 * k])],
          [up([at(27), 64, -3.8 + 0.5 * k]), up([at(8.4), 64, -3.8 + 0.5 * k])],
        ],
        [0, 0, k],
        paint.panel,
      );
  });
  // Three legs, each a thin post of three sides.
  if (near)
    for (const [s, y] of [
      [172, 0],
      [92, low],
      [92, -low],
    ]) {
      const post = (z: number, r: number): Vec3[] =>
        [0, 1, 2].map((i) => [
          at(s) + 1.6 * r * Math.cos((i * 2 * Math.PI) / 3),
          y - r * Math.sin((i * 2 * Math.PI) / 3),
          z,
        ]);
      b.shell(
        [post(0, 1.9), post(STAND - 9, 1.5)].map((r) => [...r].reverse()),
        gray.bone,
      );
    }
}
const place = (onto: HullBuilder, part: HullBuilder, s: number, y: number, z: number, heading: number, long: number) =>
  onto.graft(
    part,
    new Matrix4()
      .makeRotationZ(heading)
      .scale(new Vector3(long / 240, long / 240, long / 240))
      .setPosition(at(s), y, z),
  );

/** One on a deck, as `parked` of the kit draws the old one: where, which way, and how long in units of her ship. */
export function parkedYellowjacketII(
  c: Ctx,
  s: number,
  y: number,
  z: number,
  heading: number,
  long: number,
  spread = false,
) {
  const b = new HullBuilder();
  if (c.fine) small({ ...c, b }, true, !spread);
  else plain({ ...c, b }, !spread);
  place(c.b, b, s, y, z, heading, long);
}

/** In the air, from a kilometer or more, in metres. */
export function far() {
  const b = new HullBuilder(),
    c: Ctx = { ...quality('flight'), b, paint: paint.haze, racks: 0 };
  const hull = new HullBuilder();
  small({ ...c, b: hull }, false, false);
  place(b, hull, 120, 0, 0, 0, spaceNavy['yellowjacket-ii'].metres);
  // Flames and lamps are where the first flight has them, to the millimetre: the shader of the Ring knows them by their
  // glow, makes the flames longer and shorter, and puts the lamp out.
  for (const side of sides) {
    b.box(-15, side * 1.6, 3.2, 1.6, 1.9, 1.9, paint.white, 2.6);
    for (const [v, w] of [
      [1, 0],
      [0, 1],
    ])
      b.quad(
        [-15.5, side * 1.6 - v, 3.2 - w],
        [-15.5, side * 1.6 + v, 3.2 + w],
        [-29, side * 1.6 + 0.1 * v, 3.2 + 0.1 * w],
        [-29, side * 1.6 - 0.1 * v, 3.2 - 0.1 * w],
        paint.hot,
        flames.glow,
      );
  }
  b.patch(lamp(-17.5, 0, 3.2, 0.8), 0xd6ecff, flames.light);
  b.patch(lamp(-2, 0, 7.2, 0.5), paint.alarm, blink(0));
  return b.geometry();
}
