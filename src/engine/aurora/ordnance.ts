import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  Sprite,
  SpriteMaterial,
  Vector3,
  type Material,
  type Texture,
} from 'three';
import type { rangeEffects } from './range-effects';
import { launchAt, type Pattern } from './exercise';
import { droneRadius, lanes, rounds, roundState, type Lane, type Round } from './ordnance-flight';
import { metresPerUnit } from './profile';
import type { Vec3 } from '../../lib/astro/kepler';
import { sampleBurn, ramp } from './flight-physics';
import { burnTrack } from './flight-tracks';
import { HullBuilder, navy, white, steel, ice, bronze, gold, silver, slate, red } from './mesh';

const axis = new Vector3(0, 0, 1);

// The shared source mesh also serves the independent arcade renderer.
// Bake physical dimensions into the two carrier meshes once, before use.
export function roundGeometry(kind: Round) {
  const shape = projectile(kind === 'Missiles').center();
  const bounds = shape.boundingBox!.getSize(new Vector3());
  const { span, length } = rounds[kind];
  return shape.scale(
    span / (metresPerUnit * bounds.x),
    span / (metresPerUnit * bounds.y),
    length / (metresPerUnit * bounds.z),
  );
}

export function projectile(vertical: boolean) {
  const b = new HullBuilder();
  if (vertical) {
    b.lathe(
      0,
      0,
      0,
      [
        [0.54, -4],
        [0.74, -3.45],
        [0.74, 1.52],
        [0.61, 2.4],
        [0.28, 3.54],
        [0, 4],
      ],
      white,
    );
    b.lathe(
      0,
      0,
      0,
      [
        [0.758, -3.55],
        [0.76, -2.36],
      ],
      navy,
    );
    b.lathe(
      0,
      0,
      0,
      [
        [0.756, 1.32],
        [0.648, 2.4],
        [0.39, 3.24],
      ],
      red,
    );
    for (const z of [-2.26, 0.72])
      b.lathe(
        0,
        0,
        z,
        [
          [0.76, 0],
          [0.76, 0.18],
        ],
        bronze,
      );
    // Swept stabilizers and longitudinal guidance strips.
    for (const s of [-1, 1]) {
      const fin = (r: number, back: number, front: number) =>
        [
          [-0.074, r * s, back],
          [0.074, r * s, back],
          [0.074, r * s, front],
          [-0.074, r * s, front],
        ] as [number, number, number][];
      const rows = [fin(0.61, -3.75, -0.91), fin(1.42, -3.85, -3.1)];
      b.loft(rows, steel);
      b.loft(
        rows.map((row) => row.map(([u, v, z]): [number, number, number] => [v, u, z])),
        steel,
      );
      b.box(0.74 * s, 0, 0, 0.074, 0.21, 1.84, navy);
      b.box(0, 0.74 * s, 0, 0.21, 0.076, 1.84, navy);
    }
  } else {
    // Segmented torpedo casing with a blunt seeker and a recessed motor.
    b.lathe(
      0,
      0,
      0,
      [
        [0.79, -4],
        [1.01, -3.48],
        [1.01, 2.43],
        [0.92, 2.99],
        [0.53, 3.72],
        [0, 3.84],
      ],
      slate,
    );
    b.lathe(
      0,
      0,
      0,
      [
        [1.04, 1.89],
        [1.04, 2.58],
        [0.87, 3.27],
        [0.53, 3.73],
        [0.32, 3.82],
      ],
      bronze,
    );
    b.lathe(
      0,
      0,
      0,
      [
        [0.325, 3.82],
        [0.28, 3.92],
        [0, 4],
      ],
      ice,
      1.85,
    );
    for (const z of [-3.35, -2.8, -1.82, 0.84, 1.45]) {
      b.lathe(
        0,
        0,
        z,
        [
          [1.04, 0],
          [1.116, 0.13],
          [1.116, 0.29],
          [1.04, 0.36],
        ],
        silver,
      );
    }
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4,
        x = Math.cos(a),
        y = Math.sin(a);
      b.box(1.017 * x, 1.017 * y, -0.28, 0.14, 0.14, 1.97, gold, 1.23);
      b.box(1.05 * x, 1.05 * y, -2.15, 0.24, 0.24, 0.37, steel);
    }
  }
  b.lathe(
    0,
    0,
    0,
    [
      [0.75, -3.49],
      [0.71, -4.04],
      [0.52, -4.05],
      [0.44, -3.93],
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
    vertical ? ice : gold,
    2,
  );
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
  const position: Vec3 = [0, 0, 0];
  const velocity: Vec3 = [0, 0, 0];
  function update(lane: Lane, age: number) {
    // Only the powered part of the track contains exhaust. Keep the
    // last plume behind at cutoff so it cannot follow a coasting round.
    const end = Math.min(age, lane.cutoff);
    const start = Math.max(lane.burn.ignition, age - 0.42);
    const fade = 1 - ramp(age, lane.cutoff, lane.cutoff + 0.42);
    for (let i = 0; i <= segments; i++) {
      const f = i / segments;
      const t = end - (end - start) * f;
      sampleBurn(lane.burn, t, position, velocity);
      tangent.fromArray(velocity).normalize();
      point
        .fromArray(position)
        .addScaledVector(tangent, -lane.spec.length / 2)
        .divideScalar(metresPerUnit);
      u.set(0, 1, 0).cross(tangent).normalize();
      v.crossVectors(tangent, u);
      const radius = (1 - f) * 0.35 * ramp(t, lane.burn.ignition, lane.burn.ignition + 0.08) * fade;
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

export function makeOrdnance(root: Group, dot: Texture, material: Material, effects: ReturnType<typeof rangeEffects>) {
  const missile = roundGeometry('Missiles'),
    torpedo = roundGeometry('Torpedoes');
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
  // Share each visual slot between the two drills, including the bow
  // banks beyond the six torpedo tubes.
  const slots = Math.max(lanes.Missiles.length, lanes.Torpedoes.length);
  return Array.from({ length: slots }, (_, i) => {
    const round = new Group();
    const dart = new Mesh(missile, material),
      heavy = new Mesh(torpedo, material);
    round.add(dart, heavy);
    const thrust = new Sprite(engine);
    round.add(thrust);
    const wake = plume(trail);
    const flash = new Sprite(flame);
    const group = new Group();
    group.name = 'Ordnance ' + (i + 1);
    group.add(round, wake.mesh, flash);
    const track = burnTrack(group, dot);
    // The target field expands to 1.5 times its base radius at contact.
    const target = effects.target(group, droneRadius / (1.5 * metresPerUnit));
    target.root.rotation.x = 0.58;
    target.root.rotation.z = Math.PI / 4;
    root.add(group);
    group.visible = false;
    return (vertical: boolean, seconds: number, docked: boolean, pattern: Pattern, tracks: boolean) => {
      const start = launchAt(i, vertical, pattern);
      const age = seconds - start;
      const lane = (vertical ? lanes.Missiles : lanes.Torpedoes)[i];
      group.visible = !!lane && (!docked || lane.allowedAtBerth) && age >= 0;
      if (!group.visible) return;
      const elapsed = seconds - (start + lane.impact);
      if (elapsed >= 0.52) {
        group.visible = false;
        return;
      }
      dart.visible = vertical;
      heavy.visible = !vertical;
      const color = vertical ? 0x58ddff : 0xff9d3e;
      engine.color.setHex(color);
      trail.color.setHex(vertical ? 0x5cdfff : 0xff9a32);
      round.visible = elapsed < 0;
      if (round.visible) {
        const state = roundState(lane, age);
        round.position.fromArray(state.position).divideScalar(metresPerUnit);
        round.quaternion.setFromUnitVectors(axis, direction.fromArray(state.velocity).normalize());
        thrust.visible = state.load > 0;
        thrust.position.z = -lane.spec.length / (2 * metresPerUnit);
        thrust.scale.setScalar(ramp(age, lane.burn.ignition, lane.burn.ignition + 0.08) * (5 + Math.sin(age * 39)));
      }
      track(tracks && round.visible ? lane.burn : undefined, age, color);
      wake.mesh.visible = age > lane.burn.ignition && age < lane.cutoff + 0.42;
      if (wake.mesh.visible) wake.update(lane, age);
      flash.visible = age < 0.4;
      if (flash.visible) {
        flash.position.fromArray(lane.mouth).divideScalar(metresPerUnit);
        flash.scale.setScalar(7 * ramp(age, 0, 0.1) * (1 - ramp(age, 0.15, 0.4)));
      }
      target.update(elapsed, 2.16);
      if (target.root.visible) target.root.position.fromArray(lane.target).divideScalar(metresPerUnit);
    };
  });
}
