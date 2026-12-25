import type { BufferGeometry } from 'three';
import { partById } from '../../lib/fitting/components';
import { frameOf } from '../../lib/fitting/hardpoints';
import type { Ship } from '../../lib/fitting/locker';
import { blackShip, type BlackShipHull } from '../black-ship-fleet';
import type { HullSpec } from '../new-species/spec';

// The hulls of The Black Ship that are built. The data of a ship is small and
// loads with the page. Her shape loads when somebody looks at her.
type Built = { spec: HullSpec; load: () => Promise<{ geometry(): BufferGeometry }> };
export const hulls: Partial<Record<BlackShipHull, Built>> = {};
export const builtHulls = Object.keys(hulls) as BlackShipHull[];

/** One of these ships as the fitting rules see her. */
export function blackShipShip(hull: BlackShipHull): Ship | undefined {
  const spec = hulls[hull]?.spec;
  if (!spec) return;
  const { name, metres } = blackShip[hull];
  return { id: hull, hull, ...frameOf(name, metres, spec.mounts, partById) };
}
