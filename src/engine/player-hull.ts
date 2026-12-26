import type { Object3D, Texture } from 'three';
import type { makeAurora } from './aurora';

// What the main view asks of the ship it flies. Aurora answers it herself.
// Another hull answers the same questions, in the same 236-unit keel frame,
// and says how long she really is so the world is drawn to her scale.
type Aurora = ReturnType<typeof makeAurora>;
export interface PlayerHull {
  ship: Aurora['ship'];
  /** The mesh whose material carries the lamps of her power grid. */
  hull: Pick<Aurora['hull'], 'material'>;
  engines: Aurora['engines'];
  craft: Pick<Aurora['craft'], 'root' | 'tracked' | 'update'>;
  drill: { battery: Object3D; update: Aurora['drill']['update'] };
  shields: { root: Object3D; update: Aurora['shields']['update'] };
  damage: Pick<Aurora['damage'], 'hide' | 'update'>;
  chart: (...at: Parameters<Aurora['chart']>) => Object3D;
  dress: Aurora['dress'];
  dispose: () => void;
}
export interface PlayerHullSpec {
  /** Her length in metres. The frame is 236 units from stern to bow. */
  metres: number;
  /** Half her beam at the docking arm, in metres. */
  halfBeam: number;
  make: (dot: Texture) => PlayerHull;
}
