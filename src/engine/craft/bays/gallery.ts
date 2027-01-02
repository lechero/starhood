import { Mesh, type BufferGeometry, type Material, type Object3D } from 'three';
import { craftGeometry } from '../hulls';
import type { CraftId } from '../plans';
import type { WeaponBay } from '../types';
import { deskFor, doors, load, modulesFor, opens, showOf, tick } from './desk';
import { bayRig } from './rig';

// The bays of a craft that stands on show, as in the gallery of the carrier:
// the doors open and the module comes out. Nobody fires in a hangar.

/** A craft on show. `frame` and `hull` are in the units of her builder. */
type Stage = {
  id: CraftId;
  plan: { bays: readonly WeaponBay[]; metres: number; mesh: number };
  frame: Object3D;
  hull: Object3D;
  skin: Material;
  wake: () => void;
};

export function galleryBays({ id, plan, frame, hull, skin, wake }: Stage) {
  const body = hull instanceof Mesh ? hull : hull.getObjectByProperty('isMesh', true);
  if (!plan.bays.length || !(body instanceof Mesh)) return undefined;
  const shut: BufferGeometry = body.geometry,
    open = craftGeometry(id, { openBays: true }),
    rig = bayRig(plan, 1, skin, open);
  rig.root.traverse((o) => (o.castShadow = o.receiveShadow = true));
  frame.add(rig.root);
  body.geometry = open;
  let desk = deskFor(plan.bays);
  const sizes = new Set(plan.bays.map((bay) => bay.size));
  rig.update(showOf(desk));
  return {
    /** Every module that one of her bays takes. */
    modules: [...sizes].flatMap((size) => modulesFor({ size }).map(({ id, name }) => ({ id, name }))),
    /** In the bay that is open when it fits there, and otherwise in the first one that takes it. */
    choose(module: string) {
      const takes = (bay: WeaponBay) => modulesFor(bay).some((each) => each.id === module),
        now = plan.bays.find((bay) => bay.id === desk.bay),
        bay = now && takes(now) ? now : plan.bays.find(takes);
      if (!bay) return;
      desk = load(bay === now ? desk : deskFor(plan.bays, bay.id), module);
      wake();
    },
    doors(open: boolean) {
      if (open !== opens(desk)) desk = doors(desk);
      wake();
    },
    update(dt: number, reduced: boolean) {
      desk = tick(desk, dt);
      rig.update(showOf(desk), reduced);
      return desk.until !== undefined;
    },
    dispose() {
      body.geometry = shut;
      rig.dispose();
      open.dispose();
    },
  };
}
