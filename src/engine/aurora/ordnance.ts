import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
  type Material,
  type Texture,
} from 'three';
import { cells, tubes } from './fittings';
import { HullBuilder, navy, white, steel, ice, bronze } from './mesh';
import { ramp } from './sortie';

// Positions are evaluated from the playhead, including the wake left by a
// turning round. Seeking backwards never leaves particles from a later shot.
const axis = new Vector3(0, 0, 1);
export const flightTime = 3.25;
export const launchAt = (index: number, vertical: boolean) => 0.44 + (vertical ? index * 0.45 : (index % 3) * 0.65);
export function trajectory(vertical: boolean, index: number, age: number, out: Vector3) {
  const mount = (vertical ? cells : tubes)[index];
  const { x, y, z, side } = mount;
  const t = Math.max(0, Math.min(flightTime, age));
  const boost = Math.max(0, t - 0.52);
  const lead = boost * boost;
  if (vertical) {
    return out.set(x + (index % 2 ? 7 : 4) * lead, y - (11 - index * 1.1) * lead, z - 4 + 17 * t + 4.4 * lead);
  }
  const dir = z === 0 ? -1 : 1;
  return out.set(
    x + dir * (-2.6 + 16 * t + 8 * lead),
    y + side * (4 + (index % 3) * 1.6) * lead,
    z + (z < 0 ? -4.6 : 6) * lead,
  );
}

function projectile() {
  const b = new HullBuilder();
  b.lathe(
    0,
    0,
    0,
    [
      [0.68, -4],
      [0.88, -3.55],
      [0.88, 1.56],
      [0.74, 2.52],
      [0.26, 3.8],
      [0, 4],
    ],
    white,
  );
  b.lathe(
    0,
    0,
    0,
    [
      [0.92, -3.65],
      [0.92, -2.14],
    ],
    navy,
  );
  b.lathe(
    0,
    0,
    0,
    [
      [0.91, 0.65],
      [0.91, 1.36],
    ],
    bronze,
  );
  b.lathe(
    0,
    0,
    0,
    [
      [0.53, -3.42],
      [0.73, -4.04],
      [0.52, -4.05],
    ],
    steel,
  );
  b.lathe(
    0,
    0,
    0,
    [
      [0.51, -4.06],
      [0, -4.06],
    ],
    ice,
    2,
  );
  for (const side of [-1, 1]) {
    b.box(side * 0.99, 0, -2.9, 0.8, 0.14, 1.71, steel);
    b.box(0, side * 0.99, -2.9, 0.14, 0.8, 1.71, steel);
  }
  return b.geometry();
}

// Two crossed, tapered ribbons share one draw per exhaust trail.
const segments = 16;
function plume(paint: MeshBasicMaterial) {
  const geometry = new BufferGeometry();
  const vertices = new BufferAttribute(new Float32Array((segments + 1) * 12), 3);
  geometry.setAttribute('position', vertices);
  const faces = [];
  for (let i = 0; i < segments; i++)
    for (const p of [4 * i, 4 * i + 2]) faces.push(p, p + 1, p + 4, p + 1, p + 5, p + 4);
  geometry.setIndex(faces);
  const mesh = new Mesh(geometry, paint);
  mesh.frustumCulled = false;
  const point = new Vector3(),
    tangent = new Vector3(),
    u = new Vector3(),
    v = new Vector3();
  function update(vertical: boolean, index: number, age: number) {
    for (let i = 0; i <= segments; i++) {
      const f = i / segments,
        t = age - 0.59 * f;
      trajectory(vertical, index, t, point);
      trajectory(vertical, index, t - 0.008, tangent)
        .sub(point)
        .normalize();
      point.addScaledVector(tangent, vertical ? 4 : 4.52);
      u.set(0, 1, 0).cross(tangent).normalize();
      v.crossVectors(tangent, u);
      const radius = (1 - f) * 0.78 * ramp(t, 0.47, 0.68) * (1 - ramp(age, flightTime, flightTime + 0.23));
      for (let k = 0; k < 4; k++) {
        const n = k < 2 ? u : v,
          sign = k % 2 ? radius : -radius;
        vertices.setXYZ(4 * i + k, point.x + sign * n.x, point.y + sign * n.y, point.z + sign * n.z);
      }
    }
    vertices.needsUpdate = true;
  }
  return { mesh, update };
}

export function makeOrdnance(root: Group, dot: Texture, material: Material) {
  const shape = projectile();
  const shock = new RingGeometry(0.93, 1, 64);
  const core = { color: 0xffc674, transparent: true, opacity: 0.6, depthWrite: false };
  const engine = new SpriteMaterial({ map: dot, color: 0x58ddff, blending: AdditiveBlending, depthWrite: false });
  const flame = engine.clone();
  flame.color.setHex(0xff9d3e);
  const trail = new MeshBasicMaterial({
    color: 0x5cdfff,
    transparent: true,
    opacity: 0.65,
    side: DoubleSide,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  const direction = new Vector3();
  return tubes.map((_, i) => {
    const round = new Mesh(shape, material);
    const thrust = new Sprite(engine);
    thrust.position.z = -4.5;
    round.add(thrust);
    const wake = plume(trail);
    const flash = new Sprite(flame),
      burst = new Sprite(flame);
    const sparks = Array.from({ length: 10 }, () => new Sprite(flame));
    const group = new Group();
    group.name = 'Ordnance ' + (i + 1);
    const ring = new Mesh(shock, new MeshBasicMaterial({ ...core, side: DoubleSide, blending: AdditiveBlending }));
    group.add(round, wake.mesh, flash, burst, ring, ...sparks);
    root.add(group);
    group.visible = false;
    return (vertical: boolean, seconds: number, docked: boolean) => {
      const age = seconds - launchAt(i, vertical);
      const mount = (vertical ? cells : tubes)[i];
      group.visible = !!mount && (vertical || !docked || mount.side < 0) && age >= 0 && age < flightTime + 0.69;
      if (!group.visible) return;
      round.visible = age < flightTime;
      round.scale.setScalar(vertical ? 1 : 1.13);
      if (round.visible) {
        trajectory(vertical, i, age, round.position);
        trajectory(vertical, i, age + 0.008, direction)
          .sub(round.position)
          .normalize();
        round.quaternion.setFromUnitVectors(axis, direction);
        thrust.scale.setScalar(ramp(age, 0.46, 0.66) * (9 + Math.sin(age * 39)));
      }
      wake.mesh.visible = age > 0.48 && age < flightTime + 0.23;
      if (wake.mesh.visible) wake.update(vertical, i, age);
      flash.visible = age < 0.6;
      if (flash.visible) {
        flash.position.set(mount.x, mount.y, mount.z);
        flash.scale.setScalar(12 * ramp(age, 0, 0.1) * (1 - ramp(age, 0.15, 0.6)));
      }
      const elapsed = age - flightTime;
      burst.visible = elapsed >= 0;
      ring.visible = elapsed >= 0 && elapsed < 0.5;
      if (burst.visible) {
        trajectory(vertical, i, flightTime, burst.position);
        if (ring.visible) {
          ring.position.copy(burst.position);
          ring.rotation.set(vertical ? 0.74 : 0.43, vertical ? 0.54 : 1.04, 0);
          ring.scale.setScalar(25 * (1 - Math.exp(-6 * elapsed)));
          ring.material.opacity = 0.7 * (1 - ramp(elapsed, 0.03, 0.45));
        }
        burst.scale.setScalar(39 * ramp(elapsed, 0, 0.05) * (1 - ramp(elapsed, 0.07, 0.63)));
      }
      for (const [j, spark] of sparks.entries()) {
        spark.visible = burst.visible;
        if (!spark.visible) continue;
        const radius = (10 + 1.4 * j) * (1 - Math.exp(-4 * elapsed));
        spark.position
          .set(Math.sin(2.4 * j), Math.cos(2.4 * j), j * 0.2 - 0.9)
          .multiplyScalar(radius)
          .add(burst.position);
        spark.scale.setScalar(5 * (1 - ramp(elapsed, 0.07, 0.69)));
      }
    };
  });
}
