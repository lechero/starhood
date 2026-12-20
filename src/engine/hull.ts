import { ConeGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial } from 'three';
import { hullGeometry, hullMaterial } from './hull-material';
import { shipModel, hullKey, type Detail } from '../lib/flight/ship-model';
import type { VisibleDesign as Design } from '../lib/flight/ship-model';

export function makeHull(design: Design, accent?: string, detail: Detail = 'flight') {
  const model = shipModel(design, accent, detail);
  const ship = new Group();
  const skin = detail === 'display' ? hullMaterial() : new MeshBasicMaterial({ vertexColors: true, side: DoubleSide });
  ship.add(new Mesh(hullGeometry(model), skin));
  return { ship, engines: model.engines };
}

export function makeShip(design: Design, accent?: string, detail: Detail = 'flight') {
  const { ship, engines } = makeHull(design, accent, detail);
  const plumes = new Group();
  const cone = new ConeGeometry(1, 1, 12);
  const core = new MeshBasicMaterial({ color: 0xb6f8ff });
  const halo = new MeshBasicMaterial({ color: 0x38caff, transparent: true, opacity: 0.32, depthWrite: false });
  for (const y of engines) {
    const engine = new Group();
    engine.position.y = y;
    for (const material of [core, halo]) {
      const jet = new Mesh(cone, material);
      jet.rotation.z = Math.PI / 2;
      if (material === core) {
        jet.scale.set(0.6, 0.7, 0.6);
        jet.position.x = 0.15;
      }
      engine.add(jet);
    }
    plumes.add(engine);
  }
  ship.add(plumes);
  return { ship, plumes, key: hullKey(design, accent ?? '#74e8ff', detail) };
}
