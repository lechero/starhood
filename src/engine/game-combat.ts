import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Line,
  LineBasicMaterial,
  Mesh,
  Sprite,
  SpriteMaterial,
  Vector3,
  type Material,
} from 'three';
import {
  incoming,
  launchPhase,
  launchPose,
  launchTime,
  raiderClass,
  shieldTime,
  type Battle,
  type Point,
  type Round,
} from '~/lib/game/combat';
import { ports, type Patrol } from '~/lib/game/patrol';
import { flak } from './aurora/exercise';
import { flakTemplate } from './aurora/flak';
import { eagleParts, makeEagle } from './aurora/eagles';
import { deckScale } from './aurora/airframes';
import { slidingDoor } from './aurora/flight-deck';
import { tubeLip } from './aurora/launchers';
import { cells, defenses, muzzles, quadRise, plasmaPorts, tubes, turrets } from './aurora/fittings';
import { projectile } from './aurora/ordnance';
import { combatGlow, rangeEffects } from './aurora/range-effects';
import { fieldPoint, makeField } from './aurora/shield-field';
import { ramp } from './aurora/sortie';
import { arsenal } from './fleet-arsenal';

// The combat model measures 10 hull units per scope unit. Camera, rounds,
// targeting and the flight deck share this transform in every view.
const keel = (x: number, y: number, z: number): Point => ({ x: 50 - y / 10, y: 50 - x / 10, z: z / 10 });
function muzzle(kind: Round['kind'], target: Point) {
  const side = target.x < 50 ? 1 : -1;
  const forward = target.y < 50;
  if (kind === 'rail') {
    // A raised quad gun fires from the mouth of its tunnel.
    const gun = turrets.find((g) => g.side === side && g.x > 10 === forward)!;
    const [[, reach, height]] = muzzles;
    return keel(gun.x, gun.y + side * reach, gun.z + quadRise + height);
  }
  if (kind === 'torpedo') {
    const tube = tubes.find((p) => p.side === side && p.aft === !forward)!;
    return keel(tube.x + (forward ? tubeLip : -tubeLip), tube.y, tube.z);
  }
  const bank = kind === 'plasma' ? plasmaPorts : kind === 'missile' ? cells : defenses;
  const port = bank.find((p) => p.side === side)!;
  return keel(port.x, port.y, port.z);
}
function place(root: Group, p: Point) {
  root.position.set(p.x - 50, 50 - p.y, p.z);
}

// A short fading contrail sampled by simulation time, independent of frame rate.
function contrail() {
  const count = 15;
  const geometry = new BufferGeometry();
  const points = new Float32BufferAttribute(new Float32Array(count * 3), 3);
  const colors = new Float32BufferAttribute(new Float32Array(count * 3), 3);
  for (let i = 0; i < count; i++) {
    const a = (1 - i / count) ** 2;
    colors.setXYZ(i, a * 0.25, a, a);
  }
  geometry.setAttribute('position', points);
  geometry.setAttribute('color', colors);
  const line = new Line(
    geometry,
    new LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    }),
  );
  line.frustumCulled = false;
  let last = -1;
  return {
    line,
    update(position: Vector3, age: number) {
      if (age < last || age - last > 0.15) {
        for (let i = 1; i < count; i++) points.setXYZ(i, position.x, position.y, position.z);
        last = age;
      } else if (age - last > 0.04) {
        points.array.copyWithin(3, 0, (count - 1) * 3);
        last = age;
      }
      points.setXYZ(0, position.x, position.y, position.z);
      points.needsUpdate = true;
    },
  };
}

export function gameCombat(ship: Group, material: Material) {
  const root = new Group();
  root.rotation.z = -Math.PI / 2;
  root.scale.setScalar(10);
  const parts = eagleParts();
  const field = makeField();
  ship.add(field.mesh);
  const dot = combatGlow();
  const effects = rangeEffects(dot, material);
  const exhaust = (color: number) =>
    new SpriteMaterial({ color, map: dot, blending: AdditiveBlending, depthWrite: false });
  const jets = exhaust(0x35faff);
  function group() {
    const g = new Group();
    root.add(g);
    return g;
  }
  // The reserves are inside the closed bays. Only the two live Eagles
  // emerge through the inner shutters in the patrol simulation.
  const doors = [-1, 1].map((side) => {
    const door = slidingDoor(material, side, true);
    ship.add(door.root);
    return { ...door, side };
  });
  const wing = [0, 1].map((i) => {
    const { root: craft, rig } = makeEagle(parts, material);
    craft.name = 'Patrol Eagle ' + (i + 1);
    root.add(craft);
    for (const y of [-1.72, 1.72]) {
      const lamp = new Sprite(jets);
      lamp.position.set(-7, y, 0);
      lamp.scale.setScalar(8);
      craft.add(lamp);
    }
    const trail = contrail();
    root.add(trail.line);
    return { craft, trail, rig };
  });

  const spread = flakTemplate();
  let effectScale = 1;
  const firingAxis = new Vector3(0, 1, 0),
    aim = new Vector3();
  function bolt(color: number, kind: 'rail' | 'plasma' | 'pulse', width: number, canister = false) {
    const gun = group();
    const update = effects.shot(gun, color, kind);
    const spray = canister ? spread() : undefined;
    if (spray) gun.add(spray);
    function fire(from: Point, to: Point, age: number, travel: number) {
      gun.visible = true;
      place(gun, from);
      aim.set(to.x - from.x, from.y - to.y, to.z - from.z);
      const reach = aim.length();
      gun.quaternion.setFromUnitVectors(firingAxis, aim.normalize());
      if (!spray) return update(age, travel, reach, width * effectScale);
      const split = (reach * flak.reach) / (flak.reach + flak.fan);
      update(age, flak.split, split, width * effectScale);
      spray.visible = age > flak.split;
      const t = (age - flak.split) / (travel - flak.split);
      spray.position.y = split;
      spray.scale.set(t, t * (reach - split), t);
      spray.rotation.y = t * 1.6;
    }
    return { gun, fire };
  }
  const raiders = Array.from({ length: Math.max(...ports.map((p) => p.enemies)) }, (_, i) => {
    const model = raiderClass(i);
    const strike = arsenal[model];
    const mesh = new Mesh(parts.bodies[model], material);
    root.add(mesh);
    const burst = effects.target(root, 1.65);
    const incomingShot = bolt(model === 'takaran' ? 0xff3973 : strike.color, strike.bolt, 0.44);
    const counter = bolt(0x67ffb1, 'pulse', 0.42, model === 'takaran');
    return { mesh, burst, incomingShot, counter };
  });
  const guns = {
    rail: bolt(0x51dfff, 'rail', 0.52),
    plasma: bolt(0xb179ff, 'plasma', 0.85),
    eagle: wing.map(() => bolt(arsenal.eagle.color, arsenal.eagle.bolt, 0.34)),
  };
  const missile = projectile(true),
    torpedo = projectile(false);
  const flame = exhaust(0xff9f37);
  const launchers = Array.from({ length: 3 }, () => {
    const rocket = group();
    const body = new Mesh(missile, material);
    const lamp = new Sprite(flame);
    lamp.position.z = -4;
    lamp.scale.setScalar(12);
    rocket.add(body, lamp);
    const tail = Array.from({ length: 10 }, () => {
      const spark = new Sprite(flame);
      root.add(spark);
      return spark;
    });
    const forward = new Vector3(0, 0, 1),
      tangent = new Vector3();
    return (shot: Round | undefined, b: Battle) => {
      rocket.visible = !!shot && shot.age >= 0;
      for (const spark of tail) spark.visible = rocket.visible;
      if (!shot || !rocket.visible) return;
      const heavy = shot.kind === 'torpedo';
      body.geometry = heavy ? torpedo : missile;
      rocket.scale.setScalar((heavy ? 0.65 : 0.45) * effectScale);
      const target = b.contacts[shot.target];
      const start = muzzle(shot.kind, target);
      const x = target.x - start.x,
        y = start.y - target.y;
      const arc = (target.id % 2 ? -1 : 1) * (heavy ? 0.19 : 0.32);
      const t = shot.age / shot.travel;
      function path(u: number, out: Vector3) {
        const bend = Math.sin(Math.PI * u) * arc;
        return out.set(
          start.x - 50 + x * u - y * bend,
          50 - start.y + y * u + x * bend,
          start.z + (target.z - start.z) * u + Math.sin(Math.PI * u) * (heavy ? 4 : 9),
        );
      }
      path(t, rocket.position);
      path(t + 0.01, tangent)
        .sub(rocket.position)
        .normalize();
      rocket.quaternion.setFromUnitVectors(forward, tangent);
      tail.forEach((s, i) => {
        path(Math.max(0, t - 0.045 - i * 0.017), s.position);
        s.scale.setScalar((heavy ? 3.2 : 2.4) * Math.sqrt(effectScale) * (1 - i / tail.length));
      });
    };
  });

  const ripple = new Vector3();
  function draw(p: Patrol, overview: number, navigation: number, still: boolean) {
    root.visible = navigation < 0.6 && p.phase === 'combat';
    field.mesh.visible = root.visible && p.shields > 0;
    for (const door of doors) {
      const eagle = p.wing.find((f) => f.side === door.side);
      door.update(eagle ? launchPhase(eagle) : 0);
    }
    if (!root.visible) return;
    const detail = 0.44 + 0.56 * overview;
    effectScale = 0.36 + 0.64 * overview;
    field.uniforms.clock.value = still ? 0 : p.time;
    field.uniforms.charge.value = p.shields / 100;
    field.uniforms.deploy.value = still ? 1 : ramp(p.time, 0, 0.6);
    field.uniforms.emphasis.value = shieldTime(p) ? 2 : 0;
    for (const hit of field.hits) hit.w = -1;
    raiders.forEach(({ mesh, burst, incomingShot, counter }, i) => {
      const c = p.contacts[i];
      mesh.visible = !!c?.health;
      burst.root.visible = false;
      incomingShot.gun.visible = counter.gun.visible = false;
      if (!c) return;
      mesh.position.set(c.x - 50, 50 - c.y, c.z);
      mesh.scale.setScalar(detail * (raiderClass(i) === 'takaran' ? 0.63 : 0.55));
      mesh.rotation.set(still ? 0 : 0.32 * Math.sin(i + p.time), Math.atan2(c.z, 36), Math.PI - c.a, 'ZYX');
      place(burst.root, c);
      burst.root.scale.setScalar((c.health ? 1.1 : 2.45) * Math.sqrt(effectScale));
      burst.update(p.time - c.hitAt, 0, c.health ? 0.4 : 0.78);
      // Map the attack bearing onto Aurora's local +X keel / +Y port frame.
      fieldPoint(-126 * Math.sin(c.a), Math.atan2(c.z, (c.x - 50) * 0.45), ripple);
      if (c.health && c.firesIn <= incoming) {
        incomingShot.fire(c, keel(ripple.x, ripple.y, ripple.z), incoming - c.firesIn, incoming);
      }
      if (p.time - c.firedAt < 2.65) field.hits[i].set(ripple.x, ripple.y, ripple.z, p.time - c.firedAt);
    });
    wing.forEach(({ craft, trail, rig }, i) => {
      const f = p.wing[i];
      const pose = f && f.age < launchTime ? launchPose(f) : undefined;
      craft.visible = !!f && f.age >= 0 && !pose?.internal;
      trail.line.visible = craft.visible && f.age > launchTime * 0.68 && !still;
      if (!craft.visible) return;
      place(craft, f);
      rig(pose?.gear ?? 0, pose?.spread ?? 1);
      // Combat enlarges distant markers. Keep true scale through the
      // complete stroke, including the tail passing the forward sill.
      const scale = deckScale('eagle') / root.scale.x;
      const size = scale + (detail * 0.44 - scale) * ramp(f.age / launchTime, 0.77, 1.07);
      craft.rotation.set(still ? 0 : f.bank, -f.pitch, -f.angle, 'ZYX');
      craft.scale.setScalar(size * (1 - ramp(p.recall, 1.1, 1.6)));
      if (trail.line.visible) trail.update(craft.position, f.age);
    });
    guns.rail.gun.visible = guns.plasma.gun.visible = false;
    for (const mount of guns.eagle) mount.gun.visible = false;
    let fighter = 0,
      missile = 0;
    for (const shot of p.rounds) {
      const { kind, from, target, age, travel } = shot;
      if (kind === 'missile' || kind === 'torpedo') {
        launchers[missile++](shot, p);
        continue;
      }
      const mount =
        kind === 'eagle'
          ? guns.eagle[fighter++]
          : kind === 'defense' || kind === 'flak'
            ? raiders[target].counter
            : guns[kind];
      const to = p.contacts[target];
      mount.fire(kind === 'eagle' ? from : muzzle(kind, to), to, age, travel);
    }
    for (; missile < launchers.length; missile++) launchers[missile](undefined, p);
  }
  return {
    draw,
    root,
    dispose() {
      for (const door of doors) {
        door.root.removeFromParent();
        door.dispose();
      }
      const resources = new Set<BufferGeometry | Material>([
        missile,
        torpedo,
        field.mesh.geometry,
        field.mesh.material,
      ]);
      root.traverse((item) => {
        if (item instanceof Mesh || item instanceof Line) resources.add(item.geometry);
        if (item instanceof Mesh || item instanceof Line || item instanceof Sprite) resources.add(item.material);
      });
      resources.delete(material);
      resources.forEach((r) => r.dispose());
      dot.dispose();
    },
  };
}
