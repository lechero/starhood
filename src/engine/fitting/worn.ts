import { Group, type Material } from 'three';
import type { Changes } from '../../lib/fitting/locker';
import type { Loadout } from '../../lib/fitting/hardpoints';
import { frameFor } from './fleet-frames';
import { mountParts } from './mount';

/** The parts a ship wears beyond her standard fit, on her model in flight. Her
 * own guns are in her mesh already, so most ships draw nothing here. */
export function wornParts(id: string, material: Material) {
  const root = new Group();
  root.name = 'Fitted parts';
  let seen: Changes | undefined, parts: ReturnType<typeof mountParts> | undefined;
  const strip = () => {
    if (!parts) return;
    root.remove(parts.root);
    parts.dispose();
    parts = undefined;
  };
  return {
    root,
    /** Bring the model in line with her fit. It costs nothing while the fit is the same. */
    dress(changes: Changes | undefined) {
      if (changes === seen) return;
      seen = changes;
      strip();
      const ship = changes && frameFor(id);
      if (!ship) return;
      const fit: Loadout['fit'] = {};
      for (const [mount, part] of Object.entries(changes.fit)) if (part) fit[mount] = part;
      parts = mountParts(ship.frame, { fit }, material, { caps: false });
      root.add(parts.root);
    },
    dispose() {
      strip();
      root.removeFromParent();
    },
  };
}
