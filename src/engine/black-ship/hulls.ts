import type { BufferGeometry } from 'three';
import { partById } from '../../lib/fitting/components';
import { frameOf } from '../../lib/fitting/hardpoints';
import type { Ship } from '../../lib/fitting/locker';
import { blackShip, type BlackShipHull } from '../black-ship-fleet';
import type { HullSpec } from '../new-species/spec';
import { spec as compostHauler } from './compost-hauler.data';
import { spec as drazzanDestroyer } from './drazzan-destroyer.data';
import { spec as noirNavio } from './noir-navio.data';
import { spec as raptor } from './raptor.data';

// The hulls of The Black Ship that are built. The data of a ship is small and
// loads with the page. Her shape loads when somebody looks at her.
type Built = { spec: HullSpec; load: () => Promise<{ geometry(): BufferGeometry }> };
export const hulls: Partial<Record<BlackShipHull, Built>> = {
  'tbs-compost-hauler': { spec: compostHauler, load: () => import('./compost-hauler') },
  'tbs-drazzan-destroyer': { spec: drazzanDestroyer, load: () => import('./drazzan-destroyer') },
  'tbs-noir-navio': { spec: noirNavio, load: () => import('./noir-navio') },
  'tbs-raptor': { spec: raptor, load: () => import('./raptor') },
};
export const builtHulls = Object.keys(hulls) as BlackShipHull[];

/** One of these ships as the fitting rules see her. */
export function blackShipShip(hull: BlackShipHull): Ship | undefined {
  const spec = hulls[hull]?.spec;
  if (!spec) return;
  const { name, metres } = blackShip[hull];
  return { id: hull, hull, ...frameOf(name, metres, spec.mounts, partById) };
}
