import type { BufferGeometry } from 'three';
import { spaceNavy, type SpaceNavyId } from '../../lib/world/space-navy';
import { HullBuilder } from '../aurora/mesh';
import * as kit from '../classes/kit';
import { barracudaII } from './hulls/barracuda-ii';
import { decaturII } from './hulls/decatur-ii';
import { mudskipper } from './hulls/mudskipper';
import { tarawaII } from './hulls/tarawa-ii';
import { yellowjacketII } from './hulls/yellowjacket-ii';
import { yorktownII } from './hulls/yorktown-ii';
import { paint } from './kit';
import type { SpaceHull } from './types';

// The second flight of the Earth Navy, ready to be drawn: see docs/navy/README.md.

export const spaceHulls: Record<SpaceNavyId, SpaceHull> = {
  'yorktown-ii': yorktownII,
  'tarawa-ii': tarawaII,
  'decatur-ii': decaturII,
  'barracuda-ii': barracudaII,
  'yellowjacket-ii': yellowjacketII,
  mudskipper,
};

/**
 * A ship of the second flight, in metres about her own middle: +X to her bow, +Y to
 * port, +Z up. `display` is for looking at her up close, and `flight` for the harbor.
 */
export function spaceNavyGeometry(
  id: SpaceNavyId,
  detail: 'display' | 'flight' = 'display',
  number = spaceNavy[id].number,
): BufferGeometry {
  const b = new HullBuilder();
  spaceHulls[id].build({ ...kit.quality(detail), b, paint: paint.haze, racks: 0 }, number);
  const scale = spaceNavy[id].metres / 240;
  return b.geometry().scale(scale, scale, scale);
}
/** Where the harbor takes hold of her, in the metres of her shape. */
export const collarsOf = (id: SpaceNavyId) => {
  const scale = spaceNavy[id].metres / 240;
  return spaceHulls[id].collars.map(({ s, y, z, out }) => ({ at: [(s - 120) * scale, y * scale, z * scale] as const, out }));
};
