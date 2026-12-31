import { Group, Mesh, Vector3, type PerspectiveCamera } from 'three';
import { designFor, type Design } from './facilities';
import { stationMaterial } from './orbital-station';
import { StationKit } from './station-kit';
import type { localFrame } from './ship-local';

// At 20–60 px only the big modules resolve. Build a single small mesh per
// design, with the same vertex lights and solar cells as the docking view.
export function orbitStationHull(design: Design) {
  const k = new StationKit(0.55);
  const white = 0xe7f5ff, steel = 0x94b6ce, glass = 0x245592, lamp = 0x66e8ff, amber = 0xffae51;
  const wheel = ['habitat', 'shipyard', 'terminal', 'mining'].includes(design);
  const slips = ['shipyard', 'drydock', 'foundry'].includes(design);
  k.box(0, 0, 0, 6, 25, 6, steel);
  k.box(0, 11, 0, 8, 3, 8, white);
  k.box(0, 13, 0, 4, 1, 4, lamp, 0, 1);
  if (wheel) {
    const radius = design === 'terminal' ? 16 : 13;
    k.hoop(radius, 5, 2.4, white);
    k.hoop(radius + 2, 5, 0.8, lamp, 0.65);
    for (const angle of [0, Math.PI / 2]) k.box(0, 5, 0, radius * 2, 2, 2, steel, angle);
  }
  for (const side of [-1, 1]) {
    const x = side * 11;
    if (slips) {
      k.box(x, -6, 0, 4, 23, 5, white);
      k.box(x, -17, 0, 5, 2, 6, amber, 0, 0.85);
      k.box(x / 2, 2, 0, 12, 4, 4, steel);
      if (design === 'drydock') k.box(x, -5, 0, 3, 13, 10, steel);
    } else {
      k.box(side * 8, -5, 0, 17, 2, 2, white);
      if (design === 'depot' || design === 'logistics' || design === 'rescue') {
        k.box(x, -3, 0, 8, 18, 8, white);
        k.box(x, -4, 0, 8.5, 5, 8.5, design === 'rescue' ? 0xff4c46 : amber, 0, 0.4);
      } else {
        for (const y of [-10, -5, 0]) k.box(side * 16, y, 0, 12, 4.5, 1, glass, 0, 0.5);
        k.box(side * 22, -5, 0, 1, 14, 1, lamp, 0, 0.7);
      }
    }
    if (design === 'depot' || design === 'foundry') k.ball(x, 6, 0, 5, white);
  }
  if (design === 'research' || design === 'relay') {
    k.lathe([0, 8, 0], 'y', [[1, 0], [8, 3], [11, 6]], white, { steps: 18 });
    k.box(0, 14, 0, 1, 10, 1, amber, 0, 1);
  }
  if (design === 'mining' || design === 'logistics')
    for (const x of [-5, 0, 5]) k.box(x, -12, 0, 4, 7, 8, amber);
  const geometry = k.geometry();
  geometry.center();
  geometry.computeBoundingSphere();
  return geometry;
}

export function orbitStations() {
  const root = new Group();
  const hulls = new Map<Design, ReturnType<typeof orbitStationHull>>();
  const material = stationMaterial(new Vector3(-0.4, 0.72, 0.8).normalize());
  const meshes: Mesh[] = [];
  return {
    root,
    update(local: ReturnType<typeof localFrame> | null, camera: PerspectiveCamera, focal: number) {
      let count = 0;
      if (local?.piers) for (const p of local.piers) {
        const design = designFor(p.port);
        let hull = hulls.get(design);
        if (!hull) hulls.set(design, hull = orbitStationHull(design));
        let mesh = meshes[count++];
        if (!mesh) {
          mesh = new Mesh(hull, material);
          meshes.push(mesh);
          root.add(mesh);
        }
        mesh.geometry = hull;
        mesh.visible = true;
        // The hull is in front of the globe, behind traffic and the captain.
        const depth = 19;
        mesh.position.set((p.x - local.axis.x) / focal, (local.axis.y - p.y) / focal, -1)
          .applyQuaternion(camera.quaternion).multiplyScalar(depth).add(camera.position);
        mesh.quaternion.copy(camera.quaternion);
        mesh.rotateZ(-0.45 + ((p.slot ?? 0) % 4) * 0.34);
        mesh.rotateX(0.81);
        mesh.rotateY(0.28);
        mesh.scale.setScalar((p.span * depth) / (2 * hull.boundingSphere!.radius * focal));
      }
      for (; count < meshes.length; count++) meshes[count].visible = false;
    },
    dispose() {
      for (const hull of hulls.values()) hull.dispose();
      material.dispose();
    },
  };
}
