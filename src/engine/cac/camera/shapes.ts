import { type BufferGeometry, Matrix4 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Vec3 } from '../../../lib/astro/kepler';
import { deckScale } from '../../aurora/airframes';
import { liftPlatform } from '../../aurora/deck-markings';
import { eagleParts } from '../../aurora/eagles';
import { explorerGeometry } from '../../aurora/fittings';
import { HullBuilder } from '../../aurora/mesh';
import { roundGeometry } from '../../aurora/ordnance';
import { metresPerUnit } from '../../aurora/profile';
import { hullGeometry } from '../../capital-model';
import { platformArm } from '../../capital-hulls';
import { armCount } from '../../fleet-arsenal';
import type { Hull } from '../../capital-table';
import { karuzaraRock } from '../../karuzara-rock';
import { simurghGeometry } from '../../carrier/hull';
import { exhausts } from '../../craft/exhausts';
import { craftGeometry } from '../../craft/hulls';
import { craftPlans, isCraftId } from '../../craft/plans';
import type { Perch } from './shots';

// The hulls of the flight camera, in metres, with what has to be known about
// each one: where she burns, where her guns are, and where a camera can sit on
// her. It takes a tenth of a second or more to build one, so a worker does it.

export type Wish = { model: string; part?: 'hull' | 'gear' | 'lift'; length: number; detail: number };
export type Shape = {
  geometry: BufferGeometry;
  nozzles: { at: Vec3; r: number }[];
  guns: Vec3[];
  perch: Perch;
  /** Half of her size to each side and up. */
  half: [number, number, number];
};

/** The outline of her back, from the nose aft: how high she stands at each place along the keel. */
export function backOf(geometry: BufferGeometry, length: number, bins = 48) {
  const { position: p } = geometry.attributes,
    { min, max } = geometry.boundingBox!,
    top = new Float32Array(bins).fill(-Infinity);
  for (let i = 0; i < p.count; i++) {
    if (Math.abs(p.getY(i)) > 0.075 * length) continue;
    const bin = Math.min(bins - 1, Math.floor(((max.x - p.getX(i)) / (max.x - min.x)) * bins));
    top[bin] = Math.max(top[bin], p.getZ(i));
  }
  return { top, step: (max.x - min.x) / bins, nose: max.x };
}
/** A seat for the gun camera: as far aft as her back leaves the nose in sight, and clear of her skin. */
export function perchOn(geometry: BufferGeometry, length: number): Perch {
  const { top, step, nose } = backOf(geometry, length);
  const tip = top.find((v) => v > -Infinity) ?? 0;
  let over = -Infinity,
    best: Perch = { x: nose + 0.02 * length, z: 0.1 * length, tip: 0 },
    least = Infinity;
  for (let i = 0; i < top.length * 0.62; i++) {
    // Nothing between the eye and the nose may rise into the line of sight, and nothing just behind it either.
    over = Math.max(over, top[i]);
    const back = (i + 1) * step;
    if (back < 0.16 * length) continue;
    const z = Math.max(over, top[i + 1] ?? over, top[i + 2] ?? over) + 0.045 * length,
      off = Math.abs(Math.atan2(z - tip, back) - 0.2);
    if (off < least) [best, least] = [{ x: nose - back, z, tip }, off];
  }
  return best;
}

function build({ model, part, detail }: Wish): BufferGeometry | undefined {
  if (part === 'lift') {
    const b = new HullBuilder();
    liftPlatform(b, 1);
    return b.geometry();
  }
  if (part === 'gear') {
    const { gear, struts } = eagleParts(Math.min(detail, 0.7));
    return model === 'eagle' ? gear : struts;
  }
  if (model === 'aurora') return explorerGeometry(false, true);
  if (model === 'simurgh') return simurghGeometry({ open: true, detail });
  if (model === 'Missiles' || model === 'Torpedoes') return roundGeometry(model).rotateY(Math.PI / 2);
  if (isCraftId(model))
    return craftGeometry(model, { detail, openBays: craftPlans[model].bays.length > 0 && detail > 0.6 });
  // Her rock alone. Her slips and docks are finer than a picture from so far away can show.
  if (model === 'karuzara') {
    const { crown, keel, lip } = karuzaraRock();
    return mergeGeometries([crown, keel, lip]);
  }
  if (model === 'ton-emora') {
    const core = hullGeometry(model as Hull)!,
      arm = platformArm();
    return mergeGeometries([
      core,
      ...Array.from({ length: armCount }, (_, i) =>
        arm.clone().applyMatrix4(new Matrix4().makeRotationZ((2 * Math.PI * i) / armCount)),
      ),
    ]);
  }
  return hullGeometry(model as Hull);
}

/** One hull in metres, or nothing when there is none of that name. */
export function shapeOf(wish: Wish): Shape | undefined {
  const { model, part = 'hull', length } = wish;
  const geometry = build(wish);
  if (!geometry) return undefined;
  geometry.computeBoundingBox();
  const wide = geometry.boundingBox!.max.x - geometry.boundingBox!.min.x,
    plan = isCraftId(model) ? craftPlans[model] : undefined;
  const k =
    part === 'gear'
      ? deckScale(model as 'eagle') * metresPerUnit
      : part === 'lift' || model === 'aurora'
        ? metresPerUnit
        : plan
          ? plan.metres / plan.mesh
          : length / wide;
  geometry.scale(k, k, k);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  const { min, max } = geometry.boundingBox!;
  const hull = part === 'hull';
  return {
    geometry,
    nozzles:
      hull && geometry.getAttribute('glow') ? exhausts(geometry).map(({ x, y, z, r }) => ({ at: [x, y, z], r })) : [],
    guns: plan
      ? plan.guns.map(([x, y, z]): Vec3 => [x * k, y * k, z * k])
      : [0.045, -0.045].map((y): Vec3 => [max.x * 0.86, y * length, 0]),
    perch: hull ? perchOn(geometry, length) : { x: 0, z: 0, tip: 0 },
    half: [(max.x - min.x) / 2, Math.max(max.y, -min.y), Math.max(max.z, -min.z)],
  };
}
