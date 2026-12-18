import {
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
} from 'three';
import { shipModel, hullKey } from '../lib/flight/ship-model';
import type { VisibleDesign as Design } from '../lib/flight/ship-model';

export function makeShip(design: Design, accent?: string) {
  const model = shipModel(design, accent);
  const ship = new Group();
  const geometry = new BufferGeometry();
  // Batch all opaque panels and hardpoints into a single draw call per ship.
  geometry.setAttribute('position', new BufferAttribute(model.vertices, 3));
  const colors = new Float32Array(model.vertices.length),
    color = new Color();
  model.colors.forEach((value, i) => {
    color.setHex(value);
    for (let j = 0; j < 3; j++) color.toArray(colors, 9 * i + 3 * j);
  });
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  ship.add(new Mesh(geometry, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide })));
  const plumes = new Group();
  const cone = new ConeGeometry(1, 1, 12);
  const core = new MeshBasicMaterial({ color: 0xb6f8ff });
  const halo = new MeshBasicMaterial({ color: 0x38caff, transparent: true, opacity: 0.32, depthWrite: false });
  for (const y of model.engines) {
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
  return { ship, plumes, key: hullKey(design, accent ?? '#74e8ff') };
}
