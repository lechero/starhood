import type { Vec3 } from '../astro/kepler';
import { classHull } from '../../engine/classes';
import { registry, type Class } from './registry';
import type { Design } from './shipyard';

// Sensors identify a class, never unobserved weapons or countermeasures.
// A live hull leaves out the parts that her own model draws and moves.
export type VisibleDesign = { hull: Class; load?: number; live?: boolean } & Partial<Omit<Design, 'hull'>>;
export type Detail = 'symbol' | 'flight' | 'display';
export function racks(d: VisibleDesign) {
  const capacity = registry[d.hull].hold;
  return capacity ? Math.max(0, Math.min(8, Math.ceil((8 * (d.load ?? 0)) / capacity))) : 0;
}
// Loose triangles: a paint to each, and a normal and a glow to each corner.
// X runs aft to forward and Z up, with the drive outlets at X = -118.
export interface HullMesh {
  vertices: Float32Array;
  colors: Uint32Array;
  normals: Float32Array;
  glow: Float32Array;
  engines: number[];
  lights: Vec3[];
}
export const hullKey = (d: VisibleDesign, accent: string, detail: Detail = 'flight') =>
  [d.hull, d.battery, d.module, racks(d), accent, detail, d.live ? 'live' : ''].join('/');

const cache = new Map<string, HullMesh>();

// The hull of a class as its yard in src/engine/classes builds it, kept so
// the chart, the flight scene and the cards share one mesh for one design.
export function shipModel(design: VisibleDesign, accent = '#74e8ff', detail: Detail = 'flight'): HullMesh {
  const key = hullKey(design, accent, detail);
  const known = cache.get(key);
  if (known) return known;
  const mesh = classHull(design, parseInt(accent.slice(1), 16), detail, racks(design));
  if (cache.size >= 48) cache.delete(cache.keys().next().value!);
  cache.set(key, mesh);
  return mesh;
}
