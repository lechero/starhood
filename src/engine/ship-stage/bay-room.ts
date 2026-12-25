import { Matrix4, Vector3, type BufferGeometry } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import { collarMetres, standing, type Bay } from '../exforce/docking';

// The room round a bay. The stage keeps it empty, and the tests measure it
// against the meshes that stand there. They cut every triangle to the box in
// question, so a wall that is larger than the whole hangar counts as well.
//
// Everything is in metres about the face of the bay: ahead, across and out.

export type Box = readonly [low: Vec3, high: Vec3];
/** The corners of triangles, nine numbers to each. */
export type Walls = Float32Array[];

/** Where the meshes of a host lie, seen from one of her bays. */
export function wallsAbout(meshes: readonly BufferGeometry[], bay: Bay, host: number): Walls {
  const m = standing(bay, host).invert().elements;
  return meshes.map(({ attributes: { position }, index }) => {
    // Every point once, and then the corners by number. A point is in six triangles or so.
    const { array, count } = position,
      points = new Float32Array(count * 3),
      corners = new Float32Array((index?.count ?? count) * 3);
    for (let i = 0; i < points.length; i += 3) {
      const [x, y, z] = [array[i], array[i + 1], array[i + 2]];
      for (let a = 0; a < 3; a++) points[i + a] = m[a] * x + m[4 + a] * y + m[8 + a] * z + m[12 + a];
    }
    if (!index) return points;
    for (let i = 0; i < index.count; i++) {
      const from = 3 * index.array[i];
      for (let a = 0; a < 3; a++) corners[3 * i + a] = points[from + a];
    }
    return corners;
  });
}

/** What is left of a triangle on one side of a plane. */
function cut(face: Vec3[], axis: number, at: number, keep: 1 | -1) {
  const left: Vec3[] = [];
  face.forEach((p, i) => {
    const q = face[(i + 1) % face.length],
      [a, b] = [(p[axis] - at) * keep, (q[axis] - at) * keep];
    if (a >= 0) left.push(p);
    if (a >= 0 !== b >= 0) left.push(p.map((v, n) => v + ((q[n] - v) * a) / (a - b)) as Vec3);
  });
  return left;
}
/** Every piece of a wall that lies in a box. */
export function* piecesIn(walls: Walls, [low, high]: Box) {
  for (const w of walls)
    next: for (let i = 0; i < w.length; i += 9) {
      // Nearly all of a ship is somewhere else, so that goes first and makes no arrays.
      for (let a = 0; a < 3; a++) {
        const [p, q, r] = [i + a, i + a + 3, i + a + 6];
        if (w[p] < low[a] && w[q] < low[a] && w[r] < low[a]) continue next;
        if (w[p] > high[a] && w[q] > high[a] && w[r] > high[a]) continue next;
      }
      let left = [0, 3, 6].map((n): Vec3 => [w[i + n], w[i + n + 1], w[i + n + 2]]);
      for (let a = 0; a < 3 && left.length; a++) left = cut(cut(left, a, low[a], 1), a, high[a], -1);
      if (left.length) yield left;
    }
}
export const isFree = (walls: Walls, box: Box) => piecesIn(walls, box).next().done === true;

/** So deep under its face a clamp stands in the deck. */
const socketMetres = 40;
/** How far a craft and a ship come straight in where nobody drew a lane. `approach` starts them there. */
const sky = { pad: 500, clamp: 3000 } as const;
/** The room of a bay as a box, a hair smaller, so that she may touch the walls. */
export function roomOf({ kind, room, lane }: Bay, hair = 0.02): Box {
  const { fore, aft, half, clear, height = lane ? 200 : sky[kind] } = room;
  return [
    [hair - aft, hair - half, hair - clear],
    [fore - hair, half - hair, height - hair],
  ];
}
/** A room whose walls lean outward, as a pile of boxes. Each is as wide as the room is at its top. */
export function layersOf(bay: Bay, thick = 4): Box[] {
  const { flare = 0, half, clear } = bay.room,
    box = roomOf(bay);
  if (!flare) return [box];
  const [low, high] = box,
    top = Math.min(high[2], 600);
  return Array.from({ length: Math.ceil((top - low[2]) / thick) }, (_, i): Box => {
    const [from, to] = [i, i + 1].map((n) => Math.min(top, low[2] + n * thick)),
      side = half + flare * (to + clear) - 0.02;
    return [
      [low[0], -side, from],
      [high[0], side, to],
    ];
  });
}
/** Whether nothing of the host stands in the room of a bay. */
export const roomIsFree = (walls: Walls, bay: Bay) => layersOf(bay).every((box) => isFree(walls, box));

const moved = ([low, high]: Box, by: Vec3): Box => [
  low.map((v, i) => v + by[i]) as Vec3,
  high.map((v, i) => v + by[i]) as Vec3,
];

/** The way in, point by point, in the metres of the bay. It ends on the bay itself. */
export function wayIn(bay: Bay, host: number): Vec3[] {
  const home = standing(bay, host).invert();
  const points = (bay.lane ?? []).map((p) => new Vector3(...p).applyMatrix4(home).toArray() as Vec3);
  return [...points, [0, 0, 0]];
}

/** The boxes that a room goes through on its way in, leg by leg. */
function sweeps(bay: Bay, host: number): Box[][] {
  const boxes = layersOf(bay),
    way = wayIn(bay, host);
  return way.slice(1).map((to, leg) => {
    const from = way[leg],
      by = to.map((v, i) => v - from[i]);
    // Along one axis the whole leg is one box. Askew she goes in small steps.
    const steps = by.filter((v) => Math.abs(v) > 0.01).length > 1 ? 80 : 1;
    return Array.from({ length: steps }, (_, n) => n).flatMap((n) =>
      boxes.map((box): Box => {
        const [a, b] = [n, n + 1].map((m) => moved(box, from.map((v, i) => v + (by[i] * m) / steps) as Vec3));
        return [a[0].map((v, i) => Math.min(v, b[0][i])) as Vec3, a[1].map((v, i) => Math.max(v, b[1][i])) as Vec3];
      }),
    );
  });
}

/** The first leg of the way in where something stands in the path of the room, or -1. */
export const blockedLeg = (walls: Walls, bay: Bay, host: number) =>
  sweeps(bay, host).findIndex((leg) => leg.some((box) => !isFree(walls, box)));

/** Whether something would stand in a bay, on the way to it or on its clamp: from its foot, up to its top, and so far round it. All three are in units of the host. */
export function keepOf(bays: readonly Bay[], host: number) {
  const places = bays.map((bay) => {
    const boxes = [...layersOf(bay), ...sweeps(bay, host).flat()],
      foot = 1.6 * collarMetres;
    if (bay.kind === 'clamp') boxes.push([[-foot, -foot, -socketMetres], [foot, foot, 0]]); // prettier-ignore
    return { home: standing(bay, host).invert(), boxes };
  });
  const [low, high] = [new Vector3(), new Vector3()];
  return (foot: Vector3, top: Vector3, round: number) =>
    places.some(({ home, boxes }) => {
      low.copy(foot).applyMatrix4(home);
      high.copy(top).applyMatrix4(home);
      const [a, b] = [low.toArray(), high.toArray()],
        r = (round * host) / 400;
      return boxes.some((box) => a.every((v, i) => Math.min(v, b[i]) - r < box[1][i] && Math.max(v, b[i]) + r > box[0][i]));
    });
}

/** How far below the face of a bay the first thing lies under its middle, in metres. */
export function floorUnder(walls: Walls) {
  let floor = Infinity;
  // A needle down the axis. It is off the middle by a finger, where no two triangles meet.
  for (const face of piecesIn(walls, [[0.03, 0.02, -100], [0.05, 0.04, 0.05]])) // prettier-ignore
    for (const [, , z] of face) floor = Math.min(floor, -z);
  return floor;
}

/** Whether two bays of one ship want the same place. */
export function overlap(a: Bay, b: Bay, host: number, slack = 0.05) {
  const boxes = [a, b].map((bay) => {
    const [low, high] = roomOf(bay, slack),
      { flare = 0, clear } = bay.room;
    // Two ships over an open deck are apart from the deck up, so 400 m of sky will do.
    high[2] = Math.min(high[2], 400);
    const lean = flare * (high[2] + clear);
    [low[1], high[1]] = [low[1] - lean, high[1] + lean];
    return { m: standing(bay, host), low, high };
  });
  // Two boxes are apart if a plane goes between them: along a side of one of them, or along two edges.
  const corners = boxes.map(({ m, low, high }) =>
    Array.from({ length: 8 }, (_, i) =>
      new Vector3(i & 1 ? high[0] : low[0], i & 2 ? high[1] : low[1], i & 4 ? high[2] : low[2]).applyMatrix4(m),
    ),
  );
  const ways = boxes.map(({ m }) => [0, 1, 2].map((n) => new Vector3().setFromMatrixColumn(m as Matrix4, n).normalize()));
  const planes = [...ways[0], ...ways[1], ...ways[0].flatMap((p) => ways[1].map((q) => p.clone().cross(q)))];
  return !planes.some((n) => {
    if (n.lengthSq() < 1e-6) return false;
    const [p, q] = corners.map((all) => all.map((c) => c.dot(n)));
    return Math.max(...p) <= Math.min(...q) || Math.max(...q) <= Math.min(...p);
  });
}
