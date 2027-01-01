import { Group, Mesh, Vector3, type PerspectiveCamera } from 'three';
import { TAU } from '../lib/astro/constants';
import { designFor, type Design } from './facilities';
import { stationMaterial } from './orbital-station';
import { StationKit } from './station-kit';
import type { localFrame } from './ship-local';

// At 20–60 px only the big modules resolve. Build a single small mesh per
// design, with the same vertex lights and solar cells as the docking view.
export function orbitStationHull(design: Design) {
  const k = new StationKit(0.55);
  if (pointHull(design, k)) return centred(k);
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
  return centred(k);
}

function centred(k: StationKit) {
  const geometry = k.geometry();
  geometry.center();
  geometry.computeBoundingSphere();
  return geometry;
}

// The stations of a balance point, each down to the one shape it is known by.
function pointHull(design: Design, k: StationKit) {
  const white = 0xe7f5ff, steel = 0x94b6ce, glass = 0x245592, lamp = 0x66e8ff, amber = 0xffae51, leaf = 0x2fae8a;
  const ring = (n: number, at: (a: number, i: number) => void) => {
    for (let i = 0; i < n; i++) at((TAU * i) / n, i);
  };
  const wings = (y: number) => {
    for (const s of [-1, 1]) {
      k.box(s * 9, y, 0, 12, 1, 1, white);
      k.box(s * 16, y, 0, 11, 0.8, 12, glass, 0, 0.5);
    }
  };
  if (!['roadstead', 'bunker', 'freeyard', 'torus', 'deepwatch', 'raft', 'buoy'].includes(design)) return false;
  k.box(0, -13, 0, 5, 12, 5, steel);
  k.box(0, -9, 0, 6.5, 2, 6.5, lamp, 0, 0.9);
  if (design === 'buoy') {
    k.capsule([0, -1, 0], 'y', 4.4, 12, white, { head: 0.5 });
    for (const a of [0, Math.PI / 2]) k.box(0, 3, 0, 34, 0.8, 7, glass, a, 0.5);
    k.tube([0, 8, 0], [0, 20, 0], 0.8, steel, { sides: 4 });
    k.ball(0, 21, 0, 2.6, amber, 1.6);
  } else if (design === 'roadstead') {
    wings(-15);
    k.box(0, 4, 0, 2.4, 26, 2.4, steel);
    for (let i = 0; i < 4; i++) {
      const y = -4 + i * 6.6;
      k.box(0, y, 0, 36, 1, 1.4, white);
      for (const s of [-1, 1])
        for (let j = 0; j < 3; j++) if ((i * 5 + j * 3 + s) % 4) k.box(s * (5.5 + j * 5), y, j % 2 ? 2 : -2, 2.6, 5.6, 2.6, [amber, white, 0xb06a4c][(i + j) % 3], 0, 0.12);
      for (const s of [-1, 1]) k.box(s * 18.5, y, 0, 1, 1.6, 1.6, lamp, 0, 1);
    }
  } else if (design === 'bunker') {
    k.box(0, 4, 0, 2, 26, 2, steel);
    for (const layer of [0, 1]) ring(3, (a) => k.ball(8 * Math.cos(a + layer * 1.05), -2 + layer * 10.5, 8 * Math.sin(a + layer * 1.05), 5.4, layer ? white : 0xd2e8f5));
    k.lathe([0, 18, 0], 'y', [[0, 1.4, amber, 0.25], [17, 0], [17, -0.8, white, 0], [0, 0.4]], amber, { steps: 12 });
    ring(6, (a) => k.box(10.5 * Math.cos(a), 19.8, 10.5 * Math.sin(a), 9, 0.5, 6, glass, a, 0.5));
  } else if (design === 'freeyard') {
    wings(-15);
    const at = (a: number, y: number): [number, number, number] => [16 * Math.cos(a), y, 16 * Math.sin(a)];
    ring(6, (a) => {
      k.tube(at(a, -5), at(a, 21), 0.9, amber, { sides: 4 });
      for (const y of [-5, 8, 21]) {
        k.tube(at(a, y), at(a + TAU / 6, y), 0.8, steel, { sides: 4 });
        k.ball(...at(a, y), 1.7, y === 8 ? white : amber, 0.2);
      }
    });
    k.capsule([0, 4, 0], 'y', 5.4, 16, white, { head: 0.6 });
    for (const y of [13, 15.5, 18]) k.hoop(5 - (y - 13) * 0.45, y, 0.5, lamp, 0.5, 4);
  } else if (design === 'torus') {
    k.hoop(17, 3, 3.1, white, 0, 8);
    k.hoop(14.6, 3, 1.5, leaf, 0.5, 5);
    k.hoop(20.6, 3, 0.7, lamp, 0.5, 4);
    for (const a of [0, TAU / 6, TAU / 3]) k.box(0, 3, 0, 33, 1.6, 1.6, steel, a);
    k.capsule([0, 2, 0], 'y', 4.4, 20, white);
    k.lathe([-2, 20, 0], [0.34, -0.94, 0], [[0, 0, 0xcfe6ff, 0.5], [12, 1.4], [12, 0.6, steel, 0], [0, -1]], white, { steps: 16 });
  } else if (design === 'deepwatch') {
    const sheet = [[0, 22], [10, 12], [11, -4], [7, -16], [0, -20], [-7, -16], [-11, -4], [-10, 12]];
    [0xd6a8c8, 0xa99ad8, 0xb8c6df].forEach((tone, i) => {
      const s = 1 - i * 0.07;
      k.fan(sheet.map(([x, z]) => [x * s, -5 + i * 1.5, z * s]), tone, 0.1);
    });
    k.box(0, 2, 0, 2.4, 10, 2.4, steel);
    k.lathe([0, 7, 0], 'y', [[1.6, 0, 0xffc65a, 0.4], [6, 0.7], [11, 2.4], [11, 1.4, steel, 0], [1.6, -1]], amber, { steps: 6 });
    k.tube([0, 8, 0], [0, 21, 0], 0.6, white, { sides: 4 });
    k.ball(0, 21, 0, 1.4, lamp, 1);
  } else {
    wings(-15);
    const paint = [0x9a5b41, white, 0xa88a52, 0x6f7d58, 0x8fb0c8, 0x7c4f63, steel];
    k.capsule([0, 6, 0], 'y', 3.4, 25, white, { head: 0.9 });
    ring(6, (a, i) => {
      k.capsule([7.4 * Math.cos(a), 5 + ((i * 7) % 5) - 2, 7.4 * Math.sin(a)], 'y', 3.3, 15 + ((i * 5) % 7), paint[i], { head: 0.9 });
      k.ball(7.4 * Math.cos(a), 15 + ((i * 3) % 4), 7.4 * Math.sin(a), 1.5, i % 2 ? leaf : amber, 0.9);
    });
    k.hoop(11.4, 3, 0.6, amber, 0.6, 4);
  }
  return true;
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
