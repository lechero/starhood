import type { BufferGeometry } from 'three';
import { classMetres } from '../../lib/fitting/class-frames';
import { classes, displayDesign, registry, type Class } from '../../lib/flight/registry';
import { shipModel } from '../../lib/flight/ship-model';
import { explorerGeometry } from '../aurora/fittings';
import { canonFleet, type CanonHull } from '../canon-fleet';
import { canonGeometry } from '../canon-hulls';
import { aircraft } from '../capital-model';
import { simurghGeometry } from '../carrier/hull';
import { metres as simurghMetres } from '../carrier/ship';
import { craft, isCraft, modelMetres } from '../capitals';
import { frigateGeometry } from '../frigates';
import { hullGeometry } from '../hull-material';
import { isJungShip, jungMetres } from '../jung-fleet';
import { jungGeometry } from '../jung/hulls';

// The bare body of any ship: for the fitting screen, for the probe that looks
// for mounts and for the test that every mount lies on its hull.
const lengthwise = (mesh: BufferGeometry) => {
  mesh.computeBoundingBox();
  const { min, max } = mesh.boundingBox!;
  const scale = 400 / (max.x - min.x);
  return mesh.translate(-(max.x + min.x) / 2, 0, 0).scale(scale, scale, scale);
};
/** A hull as the game draws her, 400 units long, and her length in metres. Undefined for a rock or a name nobody knows. */
export function bodyOf(hull: string): { mesh: BufferGeometry; metres: number } | undefined {
  if (hull === 'aurora') return { mesh: lengthwise(explorerGeometry().clone()), metres: 1477 };
  if ((classes as string[]).includes(hull)) {
    const name = hull as Class,
      { paint, hold } = registry[name];
    const mesh = hullGeometry(shipModel(displayDesign(name, hold), paint, 'display'));
    return { mesh: lengthwise(mesh), metres: classMetres[name] };
  }
  if (hull === 'vigil' || hull === 'wayfarer') return { mesh: frigateGeometry(hull), metres: modelMetres[hull] };
  if (hull in canonFleet) {
    const canon = hull as CanonHull;
    return { mesh: canonGeometry(canon), metres: canonFleet[canon].metres };
  }
  if (hull === 'simurgh') return { mesh: simurghGeometry({ detail: 0.6 }), metres: simurghMetres };
  const small = craft.find((c) => c.hull === hull);
  if (small && isCraft(small.hull)) return { mesh: aircraft(small.hull), metres: small.span };
  if (isJungShip(hull)) return { mesh: jungGeometry(hull), metres: jungMetres[hull] };
}
