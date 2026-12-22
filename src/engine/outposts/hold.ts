import { BoxGeometry, DoubleSide, Mesh, MeshBasicMaterial, MeshStandardMaterial, Vector3, type Group } from 'three';
import {
  handlingSeconds,
  holdCapacity,
  isTransfer,
  onDeck,
  rowLength,
  type Freight,
} from '../../lib/flight/ship-freight';
import { callSign, petrels, type Fleet, type Petrel } from '../../lib/flight/ship-dispatch';
import { makePetrel } from '../aurora/petrel';
import { petrelMetres } from '../aurora/airframes';
import { podX, rackHeight } from '../aurora/pod-rack';
import { cargoRig } from './apron';
import { ramp } from './catalog';
import { gearHeight, stopSite } from './route';
import { Parts, sides, black, dark, hull, blue, silver, gold, white, cyan, sun, red, type XYZ } from './parts';

const apronY = (id: Petrel) => (id === 0 ? -69 : 69);
const slot = (i: number): XYZ => [
  ((rowLength - 1) / 2 - (i % rowLength)) * 8.4,
  (Math.floor(i / rowLength) - 1.5) * 18,
  4.7,
];
const rack = (id: Petrel, i: number): XYZ => [podX(i), apronY(id), gearHeight + 0.14 + rackHeight];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function arc(a: XYZ, b: XYZ, u: number, height: number): XYZ {
  if (u <= 0) return a;
  if (u >= 1) return b;
  const slide = ramp(u, 0.23, 0.77);
  return [
    mix(a[0], b[0], slide),
    mix(a[1], b[1], slide),
    mix(a[2], height, ramp(u, 0, 0.23)) + (b[2] - height) * ramp(u, 0.77, 1),
  ];
}

// The same manifest remains authoritative until the whole batch locks.
// Render each reserved pod exactly once, including between lift cycles.
export function liftPose(f: Freight, id: Petrel) {
  const job = f.job;
  if (!job || !isTransfer(job.order)) return;
  const o = job.order,
    unload = o.kind === 'stow';
  const n = f.cargo?.pods ?? 0;
  const pod = (k: number) => (unload ? n - 1 - k : n + k);
  const height = 36 + id * 9;
  const park: XYZ = [-28, apronY(id) * 0.6, height];
  const paths = o.slots.map((index, k) => {
    const a = slot(index),
      b = rack(id, pod(k));
    const start = unload ? b : a,
      end = unload ? a : b;
    const t = job.time - 0.5 - k * handlingSeconds;
    return { index, pod: pod(k), start, end, t, pos: arc(start, end, t / 3.2, height) };
  });
  const k = Math.max(0, Math.min(paths.length - 1, Math.floor((job.time - 0.5) / handlingSeconds)));
  const current = paths[k];
  let hook = current.pos;
  if (current.t < 0) {
    const [x, y, z] = current.start;
    hook = [x, y, z + 22 * (1 - ramp(current.t, -0.5, 0))];
  } else if (current.t > 3.2)
    hook = arc(current.end, paths[k + 1]?.start ?? park, (current.t - 3.2) / (handlingSeconds - 3.2), height + 7);
  return { paths, hook, step: k + 1 };
}

function cargoSpine() {
  const p = new Parts();
  // Cutaway hatches, recessed service trenches and individually lit sockets.
  p.box(0, 0, -4, 126, 207, 7, black);
  for (let j = -10; j <= 10; j++) {
    const y = j * 9.7;
    for (let i = -5; i <= 5; i++) p.box(i * 10.8, y, -0.4, 10.64, 9.54, 0.8, (i + j) % 3 === 0 ? 0x344962 : 0x2a3c52);
    for (const s of sides) {
      p.box(s * 46, y, 0.06, 2.4, 9.6, 0.24, black);
      p.box(s * 46, y, 0.21, 0.4, 7, 0.14, j % 4 ? cyan : sun, 0, true);
      for (let i = -2; i <= 2; i++) p.box(s * 52, y + i * 1.73, 0.11, 4, 0.63, 0.24, hull, -0.46 * s);
    }
  }
  for (let i = 0; i < holdCapacity; i++) {
    const [x, y] = slot(i);
    p.box(x, y, 0.49, 8.26, 16.3, 1.3, black);
    p.box(x, y, 1.24, 7.3, 13.4, 1.1, hull);
    for (const s of sides) {
      p.box(x + s * 3.47, y, 2, 1.2, 12, 2.4, blue);
      p.box(x + s * 3.47, y, 3.33, 0.75, 9, 0.23, silver);
      p.box(x, y + s * 5.7, 1.87, 6, 0.83, 1, gold);
      p.box(x, y + s * 7.26, 1.31, 4.3, 0.46, 0.25, cyan, 0, true);
      for (const a of sides) p.box(x + s * 3.52, y + a * 5.4, 3.4, 0.91, 1, 0.6, white);
    }
    for (let j = -3; j <= 3; j++) p.box(x, y + j * 1.45, 2, 5.86, 0.68, 0.67, silver);
  }
  for (const s of sides) {
    for (const y of [0, 18, 36]) p.box(0, y * s, 0.06, 70, 0.36, 0.15, silver);
    p.box(s * 36, 0, 1.9, 3.1, 74, 3.9, dark);
    for (let i = -12; i <= 12; i++) p.box(s * 36, 2.9 * i, 4, 2.9, 1.44, 0.45, i % 2 ? gold : black, 0.32);
    for (const j of [-3, -1, 1, 3]) {
      p.box(s * 37.4, j * 9, 2, 1.45, 15, 4.3, blue);
      p.box(s * 37.4, j * 9, 4.29, 1, 10, 0.48, sun, 0, true);
    }
  }
  // The two landing cradles and their illuminated guide lines.
  for (const id of petrels) {
    const y = apronY(id),
      tone = id ? gold : cyan;
    p.box(0, y, -0.12, 83, 54, 0.36, black);
    for (let i = -5; i <= 5; i++) {
      p.box(i * 7.42, y, 0.02, 7.27, 51, 0.24, hull);
      for (const s of sides) {
        p.box(i * 7.42, y + s * 24, 0.21, 7, 0.34, 0.2, white);
        p.box(i * 7.42, y + s * 25, 0.26, 6, 0.55, 0.24, tone, 0, true);
        p.box(i * 7.42, y + s * 8.6, 0.19, 4, 0.41, 0.13, white);
      }
    }
    for (const s of sides) {
      p.box(0, y + s * 27, 0.4, 84, 1.55, 1.06, black);
      for (let j = -6; j <= 6; j++) p.box(j * 6.2, y + s * 27, 0.96, 2.9, 1, 0.2, gold, 0.19);
      for (let j = 0; j < 3; j++) p.box(31 + j * 3, y + s * 3.5, 0.23, 1.3, 7.94, 0.18, white, s * 0.45);
    }
    p.box(-36, y, 0.17, 6.6, 17, 0.22, dark);
    for (let j = 0; j <= id; j++) p.box(-36 + (j - id / 2) * 2.8, y, 0.4, 1.6, 9, 0.14, tone, 0, true);
  }
  // Port-side galleries, freight locks, pipe runs and inspection gantries.
  for (let i = -4; i <= 4; i++) {
    const y = i * 22;
    p.box(-60, y, 13, 7, 21.8, 29, dark);
    p.box(-56, y, 20, 2.8, 21, 9, blue);
    p.box(-54.5, y, 20, 1, 19, 4, black);
    for (let k = -3; k <= 3; k++) p.box(-53.9, y + 2.6 * k, 20, 0.36, 2.15, 2.5, (i + k) % 4 ? cyan : sun, 0, true);
    p.box(-55, y, 12, 4, 20, 1.3, gold);
    p.box(-53, y, 11, 0.5, 16, 0.47, white, 0, true);
    for (let k = 0; k < 6; k++) p.box(-56, y, 1 + 1.6 * k, 1.65, 15, 1.48, hull);
    p.box(-55, y + 10, 14, 6, 2.8, 31, silver);
    p.beam([-52, y + 10, 0], [-52, y + 10, 10], 0.58, gold);
    p.box(-51, y + 10, 25, 1.8, 2, 1.3, red, 0, true);
    for (const s of sides) {
      p.box(s * 59, y, 2, 5, 21, 6, blue);
      p.box(s * 59, y, 5, 4, 17, 1.15, hull);
      p.box(s * 59, y, 5.7, 1.55, 10, 0.41, cyan, 0, true);
    }
  }
  for (const s of sides) {
    p.box(0, s * 102, 4, 123, 3, 13, blue);
    for (let i = -5; i <= 5; i++) {
      p.box(i * 10, s * 100, 5, 9.7, 2, 9.5, hull);
      p.box(i * 10, s * 99, 6, 7, 0.33, 1.88, dark);
      p.box(i * 10, s * 98.7, 6, 6, 0.21, 0.4, sun, 0, true);
      p.box(i * 10, s * 100, 10, 6, 2.2, 0.72, white);
    }
    for (const z of [3, 6, 9]) p.beam([-59, s * 104, z], [59, s * 104, z], 0.83, z === 6 ? gold : silver);
  }
  return p.build('F deck • four freight holds');
}

export function cargoBay() {
  const root = cargoSpine();
  const material = new MeshStandardMaterial({ vertexColors: true, metalness: 0.27, roughness: 0.5, side: DoubleSide });
  const berths = petrels.map((id) => {
    const ship = makePetrel(material),
      rig = cargoRig();
    ship.root.name = callSign(id);
    ship.root.traverse((m) => {
      if (m instanceof Mesh) m.castShadow = true;
    });
    ship.root.scale.setScalar(petrelMetres);
    ship.root.position.set(0, apronY(id), gearHeight + 0.14);
    ship.rig(1, 0);
    rig.rails.position.copy(ship.root.position);
    for (const c of rig.clamps)
      c.body.position.set(c.x * petrelMetres, apronY(id) + c.side * 1.24 * petrelMetres, 0.14);
    root.add(ship.root, rig.rails, rig.root);
    return { ship, rig };
  });
  const pods = Array.from({ length: holdCapacity }, (_, i) => {
    const pod = berths[0].rig.pods[0].clone();
    pod.position.set(...slot(i));
    root.add(pod);
    return pod;
  });
  // Cargo tags use the same site colors as the live manifest.
  const plate = new BoxGeometry(4.4, 6.6, 0.18);
  const tags = new Map<Group, MeshBasicMaterial>();
  for (const pod of [...pods, ...berths.flatMap((b) => b.rig.pods)]) {
    const paint = new MeshBasicMaterial();
    const tag = new Mesh(plate, paint);
    tag.position.z = 2.61;
    pod.add(tag);
    tags.set(pod, paint);
  }
  const target = new Vector3();
  function update(fleet: Fleet, id: Petrel, shot: number, secured = true) {
    pods.forEach((g, i) => {
      const item = fleet.hold[i];
      g.visible = !!item;
      if (item) tags.get(g)!.color.setHex(stopSite(item.source)!.color);
    });
    let focus: XYZ | undefined;
    for (const k of petrels) {
      const f = fleet.shuttles[k],
        { ship, rig } = berths[k];
      ship.root.visible = rig.root.visible = rig.rails.visible = secured && onDeck(f);
      if (!ship.root.visible) continue;
      const pose = liftPose(f, k);
      const source = f.cargo?.source ?? (isTransfer(f.job?.order) ? f.job.order.source : undefined);
      rig.pods.forEach((g, i) => {
        if (source) tags.get(g)!.color.setHex(stopSite(source)!.color);
        g.visible = i < (f.cargo?.pods ?? 0);
        g.position.set(...rack(k, i));
      });
      rig.drone.visible = !!pose;
      if (!pose) continue;
      rig.drone.position.set(...pose.hook);
      if (id === k) focus = pose.hook;
      for (const part of pose.paths) {
        pods[part.index].visible = false;
        const pod = rig.pods[part.pod];
        pod.visible = true;
        pod.position.set(...part.pos);
      }
    }
    const side = id === 0 ? -1 : 1;
    if (shot === 1 && focus)
      return {
        target: target.set(focus[0] * 0.85, focus[1] * 0.92, focus[2] * 0.74 + 1),
        az: 1.32,
        polar: 0.95,
        range: 112,
      };
    if (shot === 1) return { target: target.set(0, side * 52, 11), az: 1.08, polar: 0.89, range: 158 };
    if (shot === 2) return { target: target.set(0, 0, 3), az: Math.PI, polar: 0.28, range: 139 };
    return { target: target.set(0, 0, 8), az: 1.25, polar: 0.78, range: 239 };
  }
  return { root, update };
}
