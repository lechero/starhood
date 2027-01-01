import { Matrix4, Quaternion, Vector3 } from 'three';
import type { P } from '../station-kit';

// The ways that the small craft of Norfolk go: a closed list of stops, with the
// corners rounded off, that takes the same time every round. Where a craft is
// follows from the clock alone, so nothing has to be kept or stepped.
//
// Metres and seconds, in the frame of the harbor: x along the band, y north, z up.

export interface Stop {
  at: P;
  /** The radius of the turn she makes here. Without one she comes to the point itself. */
  turn?: number;
  /** How fast she passes, in metres a second. Left out, as fast as she likes to go. */
  speed?: number;
  /** Seconds that she stands here. */
  wait?: number;
  /** For the way from here to the next place where she stands: no faster than this. */
  pace?: number;
  /** 1 as she is, 0 when she is under the deck. Less than 1 only on a lift. */
  size?: number;
  /** How long her flames are. */
  burn?: number;
  /** Which way her bow points, for a craft that can hover: radians from +x, towards +y. */
  nose?: number;
}
export interface Plan {
  speed: number;
  stops: Stop[];
  /** How far she leans into a turn at full speed, in radians. */
  bank?: number;
}
interface Piece {
  from: number;
  lasts: number;
  /** How far along the whole way it starts, and how long it is. */
  mark: number;
  long: number;
  v0: number;
  v1: number;
  start: Vector3;
  way: Vector3;
  /** The way her bow points, level where she goes straight up or down. */
  bow: Vector3;
  bend?: { middle: Vector3; out: Vector3; radius: number };
  a: Stop;
  b: Stop;
}
export interface Route {
  /** A whole round, in seconds and in metres. */
  seconds: number;
  long: number;
  pieces: Piece[];
  /** Where she leans: from, to, and to which side. */
  leans: [from: number, to: number, side: number][];
  bank: number;
}

const STRAIGHT = 1e-4;
export function route({ speed, stops, bank = 0 }: Plan): Route {
  const n = stops.length,
    place = stops.map(({ at }) => new Vector3(...at)),
    ways = place.map((p, i) => place[(i + 1) % n].clone().sub(p).normalize());
  const corners = stops.map((stop, i) => {
    const before = ways[(i + n - 1) % n],
      after = ways[i],
      angle = stop.turn ? before.angleTo(after) : 0;
    const passes = stop.wait === undefined ? (stop.speed ?? speed) : 0;
    if (angle < STRAIGHT) return { start: place[i], end: place[i], passes };
    const radius = stop.turn!,
      cut = radius * Math.tan(angle / 2),
      start = place[i].clone().addScaledVector(before, -cut),
      side = after.clone().addScaledVector(before, -after.dot(before)).normalize();
    const middle = start.clone().addScaledVector(side, radius);
    return {
      start,
      end: place[i].clone().addScaledVector(after, cut),
      passes,
      bend: { middle, out: side.negate(), radius },
      long: radius * angle,
      left: before.x * after.y - before.y * after.x,
    };
  });
  const pieces: Piece[] = [],
    leans: Route['leans'] = [];
  let from = 0,
    mark = 0;
  const add = (piece: Omit<Piece, 'from' | 'mark' | 'bow'>) => {
    pieces.push({ ...piece, from, mark, bow: piece.way });
    from += piece.lasts;
    mark += piece.long;
  };
  stops.forEach((a, i) => {
    const j = (i + 1) % n,
      b = stops[j],
      here = corners[i],
      next = corners[j],
      way = ways[i];
    if (here.bend) {
      if (bank && here.passes > speed / 2)
        leans.push([mark, mark + here.long, Math.sign(here.left) * Math.min(1, Math.abs(here.left) * 1.2)]);
      const { long, bend, passes } = here;
      add({
        lasts: long / passes,
        long,
        v0: passes,
        v1: passes,
        start: here.start,
        way: ways[(i + n - 1) % n],
        bend,
        a,
        b: a,
      });
    } else if (a.wait) add({ lasts: a.wait, long: 0, v0: 0, v1: 0, start: here.start, way, a, b: a });
    const long = next.start.clone().sub(here.end).dot(way),
      v0 = here.passes,
      v1 = next.passes;
    // From a stand to a stand she gathers way and loses it again.
    const lasts = v0 + v1 ? (2 * long) / (v0 + v1) : (1.5 * long) / (a.pace ?? speed);
    add({ lasts, long, v0, v1, start: here.end, way, a, b });
  });
  // Straight up and down her bow stays as it is. What comes up out of a deck faces the way that she will go.
  const level = (v: Vector3) => Math.hypot(v.x, v.y) > 0.2;
  const count = pieces.length;
  pieces.forEach((piece, i) => {
    if (piece.long && level(piece.way)) return;
    const step = piece.long && (piece.a.size ?? 1) === 0 ? 1 : -1;
    let k = i;
    do k = (k + step + count) % count;
    while (k !== i && !(pieces[k].long && level(pieces[k].way)));
    piece.bow = pieces[k].way;
  });
  // She stands with her bow as it was when she came, and as it will be after a lift.
  pieces.forEach((piece, i) => {
    if (!piece.long) piece.bow = pieces[(i + count - 1) % count].bow;
  });
  return { seconds: from, long: mark, pieces, leans, bank };
}

/** Where a craft is, how she is turned, how large she is and how long her flames are. */
export interface Sight {
  at: Vector3;
  turn: Quaternion;
  size: number;
  burn: number;
}
const way = new Vector3(),
  up = new Vector3(),
  port = new Vector3(),
  basis = new Matrix4();
const TAU = 2 * Math.PI;
const ease = (t: number) => t * t * (3 - 2 * t);
const wrap = (t: number, whole: number) => ((t % whole) + whole) % whole;

/** Put a craft where she is after so many seconds. */
export function follow({ pieces, seconds, long, leans, bank }: Route, clock: number, out: Sight) {
  const t = wrap(clock, seconds);
  let k = pieces.length - 1;
  while (k && pieces[k].from > t) k--;
  const { from, lasts, mark, long: span, v0, v1, start, bend, a, b, ...piece } = pieces[k];
  const e = t - from,
    gone = lasts ? e / lasts : 0;
  const d = v0 + v1 ? v0 * e + ((v1 - v0) / (2 * lasts || 1)) * e * e : span * ease(gone);
  if (bend) {
    const angle = d / bend.radius,
      c = Math.cos(angle),
      s = Math.sin(angle);
    out.at
      .copy(bend.middle)
      .addScaledVector(bend.out, bend.radius * c)
      .addScaledVector(piece.way, bend.radius * s);
    way.copy(piece.way).multiplyScalar(c).addScaledVector(bend.out, -s);
  } else {
    out.at.copy(start).addScaledVector(piece.way, d);
    way.copy(piece.bow);
  }
  const share = span ? Math.min(1, d / span) : 0;
  const between = (x = 1, y = 1) => x + (y - x) * share;
  out.size = between(a.size, b.size);
  out.burn = between(a.burn, b.burn);
  let lean = 0;
  if (a.nose !== undefined && b.nose !== undefined) {
    // One that hovers turns on the spot, the short way.
    const round = wrap(b.nose - a.nose + Math.PI, TAU) - Math.PI,
      angle = a.nose + round * ease(share);
    way.set(Math.cos(angle), Math.sin(angle), 0);
  } else if (bank) {
    // She starts to roll before the turn and is level again some way after it.
    const roll = 120,
      s = mark + d;
    for (const [from, to, side] of leans)
      for (const on of [-long, 0, long])
        lean += (side * Math.max(0, Math.min(s + roll, to + on) - Math.max(s - roll, from + on))) / (2 * roll);
  }
  way.normalize();
  up.set(0, 0, 1).addScaledVector(way, -way.z).normalize();
  port.crossVectors(up, way);
  if (lean) {
    up.addScaledVector(port, Math.tan(bank * lean)).normalize();
    port.crossVectors(up, way);
  }
  out.turn.setFromRotationMatrix(basis.makeBasis(way, port, up));
  return out;
}
