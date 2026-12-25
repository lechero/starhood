import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Vec3 } from '../../lib/astro/kepler';
import { partsGeometry, unitsPerMetre } from '../fitting/mount';
import { blackShip } from '../black-ship-fleet';
import { blackShipShip } from './hulls';
import { geometry as fighter } from './pirate-fighter';
import { trimMesh } from './trim';

// Ten fighters of one gang. Nobody built two of them alike: each has its own
// seed, and so its own plates, pipes and junk. The names are only seeds.
export const gang: readonly (readonly [seed: string, at: Vec3])[] = [
  ['snorb', [0, 0, 0]],
  ['glub', [-21, 24, 3]],
  ['drazz', [-25, -22, -2]],
  ['mork', [-46, 45, -3]],
  ['frip', [-50, 2, 6]],
  ['zolt', [-43, -47, 4]],
  ['wump', [-74, 26, 1]],
  ['krell', [-78, -25, -5]],
  ['tharg', [-70, 70, 5]],
  ['blix', [-73, -72, 0]],
];

/** All of them in one shape, with their guns, in the units of one fighter. */
export function geometry() {
  const { frame, standard } = blackShipShip('tbs-pirate-fighter')!,
    k = unitsPerMetre(blackShip['tbs-pirate-fighter'].metres),
    guns = partsGeometry(frame, standard);
  return mergeGeometries(
    gang.flatMap(([seed, at]) =>
      [trimMesh('tbs-pirate-fighter', fighter(seed)), guns?.clone()].flatMap(
        (piece) => piece?.translate(at[0] * k, at[1] * k, at[2] * k) ?? [],
      ),
    ),
  );
}
