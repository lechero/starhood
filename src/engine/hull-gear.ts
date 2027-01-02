import { BufferAttribute, BufferGeometry } from 'three';
import type { P } from './station-kit';

// What moves on a ship: a crane, a loader on its rails, the bar of a radar, a
// pipe that glows while it is hot. It is drawn with her, at rest, and marked.
// A view that lets it move takes it off her hull again with `takeGear`.

export interface Motion {
  /** Round and round, to and fro about a hinge, to and fro along a rail, or not at all: it glows with her heat. */
  how: 'spin' | 'swing' | 'slide' | 'heat';
  /** A point on the axle, and which way it points. */
  at?: P;
  axle?: P;
  /** Radians a second. */
  pace?: number;
  /** How far it swings in radians, or slides in metres, to either side. */
  by?: number;
  /** Where in its turn it begins, from 0 to 1. */
  phase?: number;
}
/** Which corners of her move so. */
export interface Gear extends Motion { from: number; to: number }
/** What the shape of a ship has to say, in its `userData`: what moves, and how much of its index is hull and no small things. */
export interface HullNotes { gears: readonly Gear[]; plain: number }
export const hows = ['spin', 'swing', 'slide', 'heat'] as const satisfies readonly Motion['how'][];

/** The corners `keep` says yes to, as a shape of their own, with every list a shader of a hull reads. */
function some(geometry: BufferGeometry, keep: (corner: number) => boolean) {
  const now = new Map<number, number>(), was: number[] = [], index: number[] = [], all = geometry.index!;
  for (let i = 0; i < all.count; i++) {
    const corner = all.getX(i);
    if (!keep(corner)) continue;
    if (!now.has(corner)) now.set(corner, was.push(corner) - 1);
    index.push(now.get(corner)!);
  }
  const out = new BufferGeometry();
  for (const name of ['position', 'normal', 'color', 'glow', 'cell'] as const) {
    const from = geometry.getAttribute(name), size = from.itemSize, list = new Float32Array(was.length * size);
    was.forEach((corner, n) => { for (let k = 0; k < size; k++) list[n * size + k] = from.array[corner * size + k]; });
    out.setAttribute(name, new BufferAttribute(list, size));
  }
  out.setIndex(index);
  return { out, was };
}
/**
 * Her hull without what moves, and what moves by itself. `plain` is how much of
 * the hull's index a view from afar needs. Every corner of what moves
 * knows how: `turn` is which way, how fast, how far and from where in its turn,
 * `hub` and `axle` the axis it moves about or along.
 */
export function takeGear(geometry: BufferGeometry): { hull: BufferGeometry; gear?: BufferGeometry; plain: number } {
  const { gears, plain: was } = geometry.userData as HullNotes, index = geometry.index!;
  if (!gears.length) return { hull: geometry, plain: was };
  const whose = new Int16Array(geometry.getAttribute('position').count).fill(-1);
  gears.forEach(({ from, to }, n) => whose.fill(n, from, to));
  const { out: hull } = some(geometry, (corner) => whose[corner] < 0), { out: gear, was: corners } = some(geometry, (corner) => whose[corner] >= 0);
  let plain = 0;
  for (let i = 0; i < was; i++) if (whose[index.getX(i)] < 0) plain++;
  const turn = new Float32Array(corners.length * 4), hub = new Float32Array(corners.length * 3), axle = new Float32Array(corners.length * 3);
  corners.forEach((corner, n) => {
    const { how, at = [0, 0, 0], axle: way = [0, 0, 1], pace = 1, by = 0, phase = 0 } = gears[whose[corner]];
    turn.set([hows.indexOf(how), pace, by, phase], n * 4);
    hub.set(at, n * 3);
    axle.set(way, n * 3);
  });
  for (const [name, list, size] of [['turn', turn, 4], ['hub', hub, 3], ['axle', axle, 3]] as const) gear.setAttribute(name, new BufferAttribute(list, size));
  geometry.dispose();
  return { hull, gear, plain };
}
