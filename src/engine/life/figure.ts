import {
  Bone,
  Box3,
  BufferAttribute,
  BufferGeometry,
  Color,
  DetachedBindMode,
  Euler,
  Group,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  Quaternion,
  Skeleton,
  SkinnedMesh,
  SphereGeometry,
  Vector3,
  type Material,
} from 'three';
import type { Baked } from './bake';
import type { Living } from './bake.worker';
import type { Body, Idle } from './body';
import type { Coat } from './coat';
import { eyeMaterial, skinMaterial, type SkinOptions } from './skins';

// A sculpted body on stage: its meshes hung on joints, its eyes and lids, and
// the small movements that never end.

const TURN = 2 * Math.PI;
/** A slow wave, or a twitch now and then. */
function wave({ every, from = 0, sudden }: Idle, time: number) {
  const t = (((time / every + from) % 1) + 1) % 1;
  if (!sudden) return Math.sin(t * TURN);
  return t < 0.12 ? Math.sin((t / 0.12) * Math.PI) * Math.sin((t / 0.12) * TURN * 1.5) : 0;
}

function geometryOf(mesh: Baked | Coat) {
  const g = new BufferGeometry();
  const put = (name: string, from: Float32Array | Uint8Array, size: number) =>
    g.setAttribute(name, new BufferAttribute(from, size));
  put('position', mesh.position, 3);
  put('normal', mesh.normal, 3);
  put('color', mesh.color, 3);
  put('feel', mesh.feel, 3);
  put('flow', mesh.flow, 3);
  put('skinIndex', mesh.joint, 4);
  put('skinWeight', mesh.weight, 4);
  if ('leaf' in mesh) put('leaf', mesh.leaf, 3);
  g.setIndex(new BufferAttribute(mesh.index, 1));
  return g;
}

export function figure(body: Body, living: Living, key: SkinOptions['key'], shells = 26) {
  const root = new Group(),
    names = Object.keys(body.joints),
    order = names.map((name) => body.joints[name]);
  const bones = names.map(() => {
    const bone = new Bone();
    bone.matrixAutoUpdate = bone.matrixWorldAutoUpdate = false;
    return bone;
  });
  const skeleton = new Skeleton(
    bones,
    order.map(({ at }) => new Matrix4().makeTranslation(-at[0], -at[1], -at[2])),
  );
  const materials: Material[] = [],
    geometries: BufferGeometry[] = [];
  const still = new Matrix4();
  let fur: SkinnedMesh[] = [];
  function hang(geometry: BufferGeometry, material: Material, shadow: boolean) {
    const mesh = new SkinnedMesh(geometry, material);
    mesh.bindMode = DetachedBindMode;
    mesh.bind(skeleton, still);
    mesh.frustumCulled = false;
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    materials.push(material);
    root.add(mesh);
    return mesh;
  }
  for (const skin of living.skins) {
    const layer = body.layers[skin.layer],
      geometry = geometryOf(skin);
    geometries.push(geometry);
    hang(geometry, skinMaterial({ layer, key }), true);
    if (layer.surface === 'fur' && layer.coat)
      // Close together near the skin, where hair is thick.
      for (let i = 1; i <= shells; i++)
        fur.push(hang(geometry, skinMaterial({ layer, key, shell: (i / shells) ** 1.15 }), false));
  }
  for (const coat of living.coats) {
    const layer = body.layers[coat.layer],
      geometry = geometryOf(coat);
    geometries.push(geometry);
    hang(geometry, skinMaterial({ layer, key, loose: true }), layer.surface === 'feathers');
  }

  const ball = new SphereGeometry(1, 40, 28),
    cap = new SphereGeometry(1, 36, 14, 0, TURN, 0, Math.PI / 2);
  geometries.push(ball, cap);
  const eyes = body.eyes.map((eye, i) => {
    const socket = new Group(),
      globe = new Mesh(ball, eyeMaterial(eye));
    socket.matrixAutoUpdate = false;
    globe.scale.setScalar(eye.r);
    socket.add(globe);
    materials.push(globe.material);
    const ahead = new Vector3(...eye.look).normalize(),
      across = new Vector3(0, 1, 0).cross(ahead).normalize(),
      rest = new Matrix4().makeBasis(across, ahead.clone().cross(across), ahead).setPosition(...eye.at);
    const lids: Mesh[] = [];
    if (eye.lid !== undefined) {
      const skin = new MeshPhysicalMaterial({ color: new Color(eye.lid), roughness: 0.55, clearcoat: 0.15 });
      materials.push(skin);
      for (const side of [1, -1]) {
        const lid = new Mesh(cap, skin);
        lid.scale.set(eye.r * 1.07, eye.r * 1.07 * side, eye.r * 1.07);
        lid.receiveShadow = true;
        socket.add(lid);
        lids.push(lid);
      }
      skin.side = 2;
    }
    root.add(socket);
    return { eye, i, socket, globe, rest, ahead, lids, at: names.indexOf(eye.joint) };
  });

  const world = order.map(() => new Matrix4());
  const parents = order.map(({ parent }) => (parent === undefined ? -1 : names.indexOf(parent)));
  const turn = new Euler(),
    spin = new Quaternion(),
    place = new Vector3(),
    size = new Vector3(),
    local = new Matrix4(),
    gaze = new Vector3(),
    held = order.map(() => ({ turn: [0, 0, 0], move: [0, 0, 0], swell: [0, 0, 0] }));

  /** Moves everything to `time` in seconds. `toward` is what the eyes look at. Without it they look ahead. */
  function update(time: number, toward?: Vector3) {
    names.forEach((name, i) => {
      const rest = body.stance?.[name];
      for (let a = 0; a < 3; a++) {
        held[i].turn[a] = rest?.[a] ?? 0;
        held[i].move[a] = held[i].swell[a] = 0;
      }
    });
    for (const idle of body.idle) {
      const to = held[names.indexOf(idle.joint)],
        w = wave(idle, time);
      for (let a = 0; a < 3; a++) {
        if (idle.turn) to.turn[a] += idle.turn[a] * w;
        if (idle.move) to.move[a] += idle.move[a] * w;
        if (idle.swell) to.swell[a] += idle.swell[a] * (0.5 + 0.5 * w);
      }
    }
    order.forEach(({ at }, i) => {
      const { turn: t, move: m, swell: s } = held[i],
        up = parents[i] < 0 ? undefined : order[parents[i]].at;
      spin.setFromEuler(turn.set(t[0], t[1], t[2]));
      place.set(at[0] - (up?.[0] ?? 0) + m[0], at[1] - (up?.[1] ?? 0) + m[1], at[2] - (up?.[2] ?? 0) + m[2]);
      local.compose(place, spin, size.set(1, 1, 1));
      if (up) world[i].multiplyMatrices(world[parents[i]], local);
      else world[i].copy(local);
      // A breath swells one part and not what hangs from it.
      bones[i].matrixWorld.copy(world[i]).scale(size.set(1 + s[0], 1 + s[1], 1 + s[2]));
    });
    for (const { eye, i, socket, globe, rest, lids, at } of eyes) {
      const joint = order[at].at;
      socket.matrix
        .copy(world[at])
        .multiply(local.makeTranslation(-joint[0], -joint[1], -joint[2]))
        .multiply(rest);
      socket.matrixWorldNeedsUpdate = true;
      // Eyes jump from place to place and hold still between.
      const beat = Math.floor(time / 2.7),
        jump = (n: number) => (Math.abs(Math.sin(n * 127.1) * 43758.5) % 1) - 0.5;
      let side = 0.16 * jump(beat),
        lift = 0.09 * jump(beat + 40);
      if (toward) {
        gaze.copy(toward).applyMatrix4(local.copy(socket.matrix).invert());
        side += Math.max(-0.42, Math.min(0.42, Math.atan2(gaze.x, Math.abs(gaze.z))));
        lift += Math.max(-0.3, Math.min(0.3, Math.atan2(gaze.y, Math.hypot(gaze.x, gaze.z))));
      }
      globe.rotation.set(-lift, side, 0, 'YXZ');
      const blink = (time + 1.3) % 5.3,
        shut = blink < 0.26 ? Math.sin((blink / 0.26) * Math.PI) : 0;
      const [above, below] = eye.open ?? [0.6, 0.6];
      lids.forEach((lid, n) => {
        const open = (n ? below : above) * (1 - shut * (n ? 0.6 : 1));
        lid.rotation.x = (n ? 1 : -1) * open * 1.35 - (n ? 0 : lift * 0.7);
      });
      globe.visible = shut < 1 || !lids.length || i < 0;
    }
  }
  update(0);
  // How much room it takes as it stands.
  const bounds = new Box3();
  for (const { position: p, joint, weight } of living.skins)
    for (let v = 0; v < p.length / 3; v += 7) {
      gaze.set(0, 0, 0);
      for (let k = 0; k < 4; k++) {
        const w = weight[v * 4 + k];
        if (!w) continue;
        const i = joint[v * 4 + k],
          { at } = order[i];
        place.set(p[v * 3] - at[0], p[v * 3 + 1] - at[1], p[v * 3 + 2] - at[2]).applyMatrix4(world[i]);
        gaze.addScaledVector(place, w);
      }
      bounds.expandByPoint(gaze);
    }
  return {
    root,
    bounds,
    update,
    /** Drops every second layer of fur, for a computer that cannot keep up. */
    thin() {
      fur = fur.filter((shell, i) => (shell.visible = i % 2 === 1));
    },
    dispose() {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      skeleton.dispose();
    },
  };
}
export type LivingFigure = ReturnType<typeof figure>;
