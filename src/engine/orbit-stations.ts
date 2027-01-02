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
  if (pointHull(design, k) || farHull(design, k)) return centred(k);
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

// And the ports beyond the belt: a bowl, a wheel of boats, a barbell, a cage and a lamp.
function farHull(design: Design, k: StationKit) {
  const white = 0xe7f5ff, steel = 0x94b6ce, lamp = 0x66e8ff, amber = 0xffae51;
  const ring = (n: number, at: (a: number, i: number) => void) => {
    for (let i = 0; i < n; i++) at((TAU * i) / n, i);
  };
  if (!['icehall', 'ferryhead', 'pumpmast', 'longdock', 'lamphouse'].includes(design)) return false;
  k.box(0, -13, 0, 5, 12, 5, steel);
  k.box(0, -9, 0, 6.5, 2, 6.5, lamp, 0, 0.9);
  if (design === 'icehall') {
    k.lathe([0, 3, 0], 'y', [[20, 0, 0xbfe2f0, 0.12], [18.6, 6], [14, 11.4], [7, 14.6], [0, 15.6]], 0xbfe2f0, { steps: 20, crease: 4 });
    k.lathe([0, 3, 0], 'y', [[18.6, 0, 0x7fb4cd, 0.1], [17, 5], [12, 10], [0, 13]], 0x7fb4cd, { steps: 20, crease: 4 });
    k.hoop(19.6, 2.6, 1, white, 0, 5);
    k.capsule([0, 4, 0], 'y', 5, 16, white);
    ring(6, (a) => k.box(10.5 * Math.cos(a), 5, 10.5 * Math.sin(a), 2.8, 9, 2.8, amber, a, 0.35));
  } else if (design === 'ferryhead') {
    k.box(0, 8, 0, 2.4, 34, 2.4, steel);
    k.hoop(12, 3, 1.2, white, 0, 5);
    ring(6, (a, i) => { k.box(7 * Math.cos(a), 3, 7 * Math.sin(a), 10, 1, 1, steel, a); k.box(15 * Math.cos(a), 3, 15 * Math.sin(a), 2.6, 7, 5, i % 3 ? white : amber, a); });
    ring(4, (a) => k.ball(5.4 * Math.cos(a), 15, 5.4 * Math.sin(a), 4.4, 0xe0a05c));
    ring(5, (a) => k.ball(7.4 * Math.cos(a), -6, 7.4 * Math.sin(a), 3.6, 0xd08a48));
    k.ball(0, 26, 0, 2.4, lamp, 1);
  } else if (design === 'pumpmast') {
    k.box(0, 8, 0, 2, 44, 2, steel);
    for (const y of [-4, 25]) ring(7, (a, i) => k.capsule([6.6 * Math.cos(a), y, 6.6 * Math.sin(a)], 'y', 2.5, 11, i % 3 ? white : lamp));
    for (const y of [5, 16]) k.hoop(6, y, 1, amber, 0.2, 4);
    ring(3, (a) => k.box(10 * Math.cos(a), 10.5, 10 * Math.sin(a), 9, 8, 7, white, a));
  } else if (design === 'longdock') {
    for (const x of [-10, 10]) for (const z of [-8, 8]) k.box(x, 12, z, 1, 42, 1, steel);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { k.box(0, -8 + i * 10, s * 8, 20, 1, 1, i % 2 ? steel : amber); k.box(s * 10, -8 + i * 10, 0, 1, 1, 16, i % 2 ? steel : amber); }
    k.box(0, 12, 0, 1.6, 36, 1.6, white);
    for (let i = 0; i < 4; i++) k.ball(0, -3 + i * 5.4, 0, 3, 0xdfe9ef);
    k.hoop(6.4, 21, 1.5, white, 0.15, 5);
    k.box(0, 30, 0, 9, 1.6, 9, white);
  } else {
    k.box(0, 4, 0, 1.6, 28, 1.6, steel);
    k.lathe([0, -4, 0], 'y', [[3, 0, steel, 0], [7, 2, 0xe8ddc9, 0.25], [7, 7], [2, 11, amber, 0.2]], white, { steps: 12 });
    k.lathe([0, 9, 1], [0.2, 0.3, 0.93], [[0, 0], [5, 1], [8, 4]], white, { steps: 12 });
    k.box(0, 6, -11, 1, 1, 20, steel);
    k.ball(0, 20, 0, 4, 0xffe2a0, 2);
    k.lathe([0, 23, 0], 'y', [[5, 0, amber, 0.1], [0, 5]], amber, { steps: 10 });
  }
  return true;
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
  const large = ['roadstead', 'bunker', 'freeyard', 'torus', 'deepwatch', 'raft', 'collider', 'helios', 'sunfarm', 'shiplot', 'mothballs', 'hullworks', 'buoy'];
  if (!large.includes(design)) return false;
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
  } else if (design === 'collider') {
    k.hoop(17, -4, 1.3, 0x3f74b8, 0, 6);
    ring(12, (a) => k.ball(17 * Math.cos(a), -4, 17 * Math.sin(a), 1.7, white, 0.3));
    for (const a of [0, TAU / 6, TAU / 3]) k.box(0, -4, 0, 33, 1, 1, steel, a);
    k.lathe([0, 8, 0], 'x', [[2, -11, lamp, 1], [5, -11, amber, 0.2], [9.5, -11, white, 0], [10.5, -10], [10.5, 10], [9.5, 11], [5, 11, amber, 0.2], [2, 11, lamp, 1], [0, 11]], white, { steps: 8, crease: 4 });
    for (const x of [-6, 0, 6]) k.lathe([x, 8, 0], 'x', [[10.8, -1], [10.8, 1]], amber, { steps: 8 });
    k.box(0, 8, 0, 42, 1.3, 1.3, 0x3f74b8);
  } else if (design === 'helios' || design === 'sunfarm') {
    // Two heads on a shaft, one over the other, both looking the same way.
    k.box(0, 4, 0, 2, 26, 2, steel);
    k.box(0, 6, 0, 2, 2, 46, steel);
    for (const s of [-1, 1]) {
      const z = s * 15;
      if (design === 'sunfarm') {
        k.lathe([0, 3, z], [0, -1, 0], [[0, 0, leaf, 0.35], [8, 0.6], [8.4, 0.8, 0xffcf5e, 0.3], [12.6, 3], [12.6, 2], [0, -1.4, steel, 0]], leaf, { steps: 21, crease: 4 });
        k.ball(s * 7, -4, 0, 4.4, s > 0 ? 0x3c8fb0 : white);
      } else if (s > 0) {
        k.box(0, 2, z, 9, 11, 9, white);
        k.lathe([0, -10, z], [0, -1, 0], [[0, 0, 0x05070b, 0.01], [8.4, 0], [9.2, 0.4, 0xffc65a, 0.6], [9.2, -0.6], [0, -0.8, steel, 0]], steel, { steps: 20 });
      } else k.lathe([0, 3, z], [0, -1, 0], [[0, 0, 0xffc65a, 0.35], [10, 3.4], [10, 2.2, steel, 0], [0, -1]], amber, { steps: 8 });
      if (design === 'helios') k.box(s * 8, -5, 0, 12, 9, 0.7, white);
    }
  } else if (design === 'shiplot' || design === 'mothballs') {
    const old = design === 'mothballs';
    const paint = old ? [0x9a9482, 0x84503b, 0x7c8489, 0xb9b4a4] : [0xc23b32, 0x3f7d68, 0xd8a53b, 0xb7643c];
    if (!old) wings(-15);
    k.box(0, 4, 0, 2, 28, 2, steel);
    for (let i = 0; i < 4; i++) {
      const y = -4 + i * 7.4;
      k.box(0, y, 0, 38, 0.8, 1, steel);
      for (let j = 0; j < 6; j++) {
        const x = -16.5 + j * 6.6;
        if ((i * 5 + j * 3) % 7 === 2) continue;
        k.capsule([x, y, j % 2 ? 3 : -3], 'y', j % 3 ? 1.5 : 2, 5.4, paint[(i * 3 + j) % 4], { head: 0.7 });
      }
    }
    if (old) k.capsule([0, 25, 0], 'x', 3, 34, 0xb9b4a4, { head: 1 });
    else {
      // The sign, and the string of lamps round the lot.
      k.box(0, -8, 9, 27, 1, 6, 0x1e2c43);
      k.box(0, -8.8, 9, 23, 0.6, 2.6, 0xffd873, 0, 1.2);
      for (const s of [-1, 1]) k.box(0, -8.8, 9 + s * 3, 27, 0.6, 0.6, 0xff5448, 0, 1);
    }
  } else if (design === 'hullworks') {
    wings(-15);
    k.box(0, -4, 0, 17, 6, 9, 0x4a5b6a);
    k.box(0, -4, 4.8, 10, 2, 0.5, amber, 0, 1.2);
    for (let i = 0; i < 6; i++) {
      const x = -19 + i * 7.6;
      k.rail([[x, 1, -8], [x, 1, 8], [x, 17, 8], [x, 17, -8]], [1, 0, 0], 1.2, 1.2, i % 2 ? white : 0x86dcae, { closed: true });
    }
    k.capsule([-13, 9, 0], 'x', 4, 15, 0x84503b, { head: 0.5 });
    k.capsule([14, 9, 0], 'x', 4, 15, white, { head: 0.5 });
    k.box(14, 12.6, 0, 11, 1.8, 6, leaf, 0, 0.5);
    for (const d of [-1, 1]) k.ball(d * 2.4, 9 + d, d * 2, 1.2, lamp, 1.4);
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
