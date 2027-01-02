import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { navyBaseAt, type NavyBaseId } from '../../../lib/world/navy-bases';
import { spaceHulls } from '../../space-navy/hulls';
import { navyBoat } from '../navy-work';
import { adak } from './adak';
import { bremerton } from './bremerton';
import { holyLoch } from './holy-loch';
import { berthed, light, StationKit, tone, type BaseModel, type Squad } from './kit';
import { littleCreek } from './little-creek';
import { MERCY, mcmurdo } from './mcmurdo';
import { midway } from './midway';
import { rota } from './rota';
import { ulithi } from './ulithi';

// The bases of the Navy away from Norfolk, ready to be drawn: see docs/navy/bases.md.

export const baseModels: Record<NavyBaseId, BaseModel> = {
  midway,
  'little-creek': littleCreek,
  'holy-loch': holyLoch,
  bremerton,
  ulithi,
  rota,
  adak,
  mcmurdo,
};

/** What a base is built from, one shape at a time: what stands there, then each ship, then what is parked. */
function partsOf(id: NavyBaseId): (() => BufferGeometry)[] {
  const { build, ships, pieces } = baseModels[id];
  const structure = () => {
    const k = new StationKit(1);
    build(k);
    return k.geometry();
  };
  const rest = () => {
    const all = pieces!(),
      whole = mergeGeometries(all)!;
    for (const one of all) one.dispose();
    return whole;
  };
  // A ship that is built or painted here is among the pieces.
  const own = ships.filter(({ number }) => number !== MERCY);
  return [structure, ...own.map((ship, n) => () => lamped(berthed(ship), n)), ...(pieces ? [rest] : [])];
}
/** A ship with a lamp at the head of her mast, and one under her keel. */
function lamped(hull: BufferGeometry, n: number) {
  const spots = hull.attributes.position,
    k = new StationKit(1);
  let [top, foot] = [0, 0];
  for (let i = 0; i < spots.count; i++) {
    if (spots.getZ(i) > spots.getZ(top)) top = i;
    if (spots.getZ(i) < spots.getZ(foot)) foot = i;
  }
  for (const [i, d] of [
    [top, 2],
    [foot, -2],
  ])
    light(k, [spots.getX(i), spots.getY(i), spots.getZ(i) + d], 1.5, tone.red, (n * 0.29 + (d > 0 ? 0.5 : 0)) % 1);
  const lamps = k.geometry(),
    whole = mergeGeometries([hull, lamps])!;
  hull.dispose();
  lamps.dispose();
  return whole;
}
/** A base with every ship that lies there, as one shape. */
export function navyBase(id: NavyBaseId): BufferGeometry {
  const all = partsOf(id).map((build) => build()),
    whole = mergeGeometries(all)!;
  for (const one of all) one.dispose();
  return whole;
}

const shapes: Record<Exclude<Squad['shape'], () => BufferGeometry>, () => BufferGeometry> = {
  fighter: () => spaceHulls['yellowjacket-ii'].far!(),
  lander: () => spaceHulls.mudskipper.far!(),
  boat: navyBoat,
};
export const squadShape = ({ shape }: Squad) => (typeof shape === 'function' ? shape() : shapes[shape]());

export type Shape = [name: string, build: () => BufferGeometry];
/** The shapes of the base of a world: what keeps still, and then each squad of small craft in turn. */
export function baseShapes(world: string): { still: Shape[]; squads: Shape[] } {
  const sheet = navyBaseAt(world);
  if (!sheet) return { still: [], squads: [] };
  return {
    still: partsOf(sheet.id).map((build, i): Shape => [`Base/${sheet.id}/${i}`, build]),
    squads: baseModels[sheet.id].squads.map((squad, i): Shape => [
      `Base/${sheet.id}/squad-${i}`,
      () => squadShape(squad),
    ]),
  };
}
