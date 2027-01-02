import type { DistanceUnit } from '../lib/astro/admiral-distance';
import { eagleParts, makeEagle } from './aurora/eagles';
import { deckScale } from './aurora/airframes';
import {
  AdditiveBlending,
  Group,
  Matrix4,
  Mesh,
  Plane,
  Raycaster,
  Sprite,
  SpriteMaterial,
  Vector3,
  type Object3D,
  type ShaderMaterial,
  type Texture,
} from 'three';
import { makeCapital } from './capital-model';
import { capitals, fighters } from './capitals';
import { auroraMaterial } from './aurora/mesh';
import { metresPerUnit } from './aurora/profile';
import { roundGeometry } from './aurora/ordnance';
import { ramp } from './aurora/flight-physics';
import type { CommandInput } from './fleet-orders';
import { blasts, sparks, type Emitter } from './aurora/damage-effects';
import type { Vec3 } from '../lib/astro/kepler';
import {
  facing,
  isRound,
  wreckLife,
  type BattleEffect,
  type BattleModel,
  type Unit,
  type VesselBattle,
  type Wound,
  type Wreck,
} from './vessel-battle';

export interface BattleLayer {
  units?: DistanceUnit;
  control?: CommandInput;
  highlight?: number[];
  game: VesselBattle;
  focus: Unit;
  // A spectator can watch a different hull without changing fleet orders.
  spectator?: Unit;
  // The Battle screen is closed. The chart keeps its own ink, and of the
  // fight shows only the raiders and the rounds in the air.
  aside?: boolean;
}

// The ship is the origin of the flight scene. Express the local free-fall
// coordinates in its keel frame. Aurora itself is already in that scene.
export function battleFleet(dot: Texture) {
  const root = new Group();
  root.name = 'Local engagement';
  root.scale.setScalar(1 / metresPerUnit);
  // Chart magnification is applied to a single selected model. Keep the
  // simulation transforms in metres, including during the handoff.
  const marker = new Group();
  marker.visible = false;
  let marked: (ReturnType<typeof instance> & { unit: Unit }) | undefined;
  const bodies = new Map<Unit, ReturnType<typeof instance>>();
  const paint = auroraMaterial();
  const dart = new Mesh(roundGeometry('Missiles'), paint);
  const heavy = new Mesh(roundGeometry('Torpedoes'), paint);
  for (const shape of [dart, heavy]) {
    shape.scale.setScalar(metresPerUnit);
    shape.rotation.y = Math.PI / 2;
  }
  let parts: ReturnType<typeof eagleParts> | undefined;
  const fleet = new Map<BattleModel, ReturnType<typeof makeCapital>>();
  const halos = [0x69daff, 0xff8945].map(
    (color) =>
      new SpriteMaterial({
        color,
        map: dot,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
  );
  // Flame for a wound that is still burning, and for the torn end of a wreck.
  const ember = new SpriteMaterial({ color: 0xff6a24, map: dot, blending: AdditiveBlending, depthWrite: false });
  const burst = blasts(dot, 10);
  // Blasts and wrecks share the fleet's frame and stand beside it: the fleet
  // itself holds one body a contact and nothing else.
  const effects = new Group();
  effects.name = 'Battle damage';
  effects.scale.copy(root.scale);
  effects.add(burst.root);
  const flashed = new WeakSet<BattleEffect>();
  const wrecks = new Map<Wreck, ReturnType<typeof breakUp>>();
  const caster = new Raycaster();
  const from = new Vector3(),
    toward = new Vector3();
  const noise = (n: number) => {
    const v = Math.sin(n * 127.1) * 43758.5453;
    return v - Math.floor(v);
  };
  let clock = 0,
    viewed: VesselBattle | undefined;

  // Where a hit from that bearing went in: the first plating on the way to a
  // point of her keel, in the hull's own frame and metres.
  function entry(body: ReturnType<typeof instance>, unit: Unit, wound: Wound): { at: Vec3; out: Vec3 } {
    const out = new Vector3(...wound.from).applyQuaternion(body.root.quaternion.clone().invert());
    const station = (noise(wound.time * 3.7 + unit.id) - 0.5) * 0.6 * unit.length;
    body.root.updateWorldMatrix(true, true);
    from.set(station, 0, 0).addScaledVector(out, unit.length);
    body.root.localToWorld(from);
    body.root.localToWorld(toward.set(station, 0, 0));
    caster.set(from, toward.sub(from).normalize());
    const hit = caster.intersectObjects(body.meshes, false)[0];
    // A bearing that misses every plate still marks the hull about there.
    const at = hit
      ? body.root.worldToLocal(hit.point)
      : new Vector3(station, 0, 0).addScaledVector(out, 0.08 * unit.length);
    return { at: at.toArray(), out: out.toArray() };
  }

  // A hull that has taken hits goes on burning where they landed.
  function tend(body: ReturnType<typeof instance>, unit: Unit, time: number) {
    const wounds = unit.wounds;
    if (!wounds?.length) return;
    if (!body.embers) {
      body.embers = sparks(dot, 8, 22);
      body.glows = Array.from({ length: 8 }, () => new Sprite(ember));
      body.root.add(body.embers.points, ...body.glows);
    }
    const emitters: Emitter[] = [];
    body.glows!.forEach((sprite, i) => {
      const wound = wounds[i];
      sprite.visible = !!wound;
      if (!wound) return;
      let place = body.entries.get(wound);
      if (!place) body.entries.set(wound, (place = entry(body, unit, wound)));
      const age = time - wound.time;
      const weight = Math.min(1, 0.35 + wound.power / 28);
      const heat = Math.max(0.3, Math.exp(-age / 5)) * weight;
      const flicker = 0.85 + 0.15 * Math.sin(clock * 10.7 + i * 2.3) * Math.sin(clock * 6.1 + i);
      sprite.position.fromArray(place.at).addScaledVector(from.fromArray(place.out), 0.006 * unit.length);
      sprite.scale.setScalar(unit.length * (0.025 + 0.12 * heat) * flicker);
      // Cannon fire leaves a glow. A warhead leaves a hole that throws sparks.
      if (wound.power >= 10)
        emitters.push({
          at: place.at,
          aim: place.out,
          power: Math.ceil((0.25 + 0.75 * Math.exp(-age / 9)) * 10) / 10,
          reach: 0.16 * unit.length,
          size: 0.0045 * unit.length,
        });
    });
    for (const wound of body.entries.keys()) if (!wounds.includes(wound)) body.entries.delete(wound);
    body.embers.set(emitters);
  }

  // A capital that is lost comes apart: the same hull drawn twice, each half
  // cut at one plane, drifting from the other while the fire eats it.
  function breakUp(wreck: Wreck, body: ReturnType<typeof instance> | undefined, still: boolean) {
    const { unit } = wreck;
    const length = unit.length;
    const capital = unit.kind === 'Ship' && !!body && !still;
    if (!still) burst.fire(unit.position, capital ? length * 0.9 : Math.max(60, length * 2.5), capital ? 1.4 : 0.9);
    if (body) {
      root.remove(body.root);
      body.embers?.dispose();
    }
    if (!capital) return { wreck, age: Infinity, seen: 0, life: 0, step() {}, dispose() {} };
    const frame = new Group();
    frame.position.copy(body.root.position);
    frame.quaternion.copy(body.root.quaternion);
    effects.add(frame);
    const seed = unit.id * 7.31;
    const normal = new Vector3(1, 0.5 * (noise(seed) - 0.5), 0.4 * (noise(seed + 1) - 0.5)).normalize();
    const offset = (noise(seed + 2) - 0.5) * 0.2 * length;
    const materials: ShaderMaterial[] = [];
    const halves = [1, -1].map((side) => {
      const half = new Group();
      const model = body.model.clone(true);
      half.add(model);
      frame.add(half);
      frame.updateMatrixWorld(true);
      const inverse = new Matrix4().copy(frame.matrixWorld).invert();
      const cuts: { material: ShaderMaterial; base: number; scale: number }[] = [];
      model.traverse((node) => {
        if (!(node instanceof Mesh)) {
          // Her drives are dark.
          if (node instanceof Sprite) node.visible = false;
          return;
        }
        const source = node.material as ShaderMaterial;
        if (Array.isArray(source) || !source.uniforms?.sever) {
          node.visible = false;
          return;
        }
        const material = source.clone();
        node.material = material;
        materials.push(material);
        // This half keeps what lies on its own side of the cut.
        const local = new Matrix4().multiplyMatrices(inverse, node.matrixWorld);
        const scale = new Vector3().setFromMatrixScale(local).x;
        const plane = new Plane(normal.clone().multiplyScalar(side), -side * offset).applyMatrix4(local.invert());
        material.uniforms.sever.value.set(plane.normal.x, plane.normal.y, plane.normal.z, -plane.constant);
        material.uniforms.severEdge.value.set(1, (0.035 * length) / scale, (0.022 * length) / scale);
        cuts.push({ material, base: -plane.constant, scale });
      });
      // Fire at the torn end, and what it throws out.
      const flame = new Sprite(ember);
      const spray = sparks(dot, 1, 64);
      flame.position.copy(normal).multiplyScalar(offset);
      half.add(flame, spray.points);
      return { half, cuts, side, flame, spray };
    });
    const secondaries = [0.45, 1.1, 2, 3.1, 4.4, 5.6, 6.7];
    let fired = 0;
    const life = wreckLife(unit);
    return {
      wreck,
      age: 0,
      seen: 0,
      life,
      step(age: number, viewport: number) {
        const done = age >= life;
        frame.visible = !done;
        if (done) return;
        frame.position.fromArray(unit.position);
        const heat = 0.35 + 1.4 * Math.exp(-age / 1.2) + 1.6 * ramp(age, life * 0.5, life * 0.75);
        const burn = ramp(age, life * 0.45, life * 0.98) ** 2 * 0.8 * length;
        for (const { half, cuts, side, flame, spray } of halves) {
          const spin = noise(seed + 3 + side);
          half.position.copy(normal).multiplyScalar(-side * length * (0.012 * age + 0.0025 * age * age));
          half.rotation.set(side * 0.035 * age * spin, side * 0.05 * age * (1 - spin), 0.02 * age * (spin - 0.5));
          for (const cut of cuts) {
            cut.material.uniforms.sever.value.w = cut.base - burn / cut.scale;
            cut.material.uniforms.severEdge.value.x = heat;
          }
          const flicker = 0.85 + 0.15 * Math.sin(clock * 12.1 + side) * Math.sin(clock * 7.7 + side * 2);
          flame.position.copy(normal).multiplyScalar(offset - side * burn);
          flame.scale.setScalar(
            length * (0.14 + 0.5 * Math.exp(-age / 1.8)) * flicker * (1 - ramp(age, life * 0.9, life)),
          );
          spray.set([
            {
              at: flame.position.toArray(),
              aim: normal.clone().multiplyScalar(side).toArray(),
              power: Math.ceil((0.3 + 0.7 * Math.exp(-age / 3)) * 10) / 10,
              reach: 0.55 * length,
              size: 0.011 * length,
            },
          ]);
          spray.tick(clock, viewport);
        }
        // Magazines and tanks go up along her length as the fire reaches them.
        while (fired < secondaries.length && age >= secondaries[fired]) {
          const along = (noise(seed + 10 + fired) - 0.5) * 0.8 * length;
          const at = new Vector3(along, 0, (noise(seed + 20 + fired) - 0.5) * 0.1 * length);
          burst.fire(
            at.applyQuaternion(frame.quaternion).add(frame.position).toArray(),
            length * (0.2 + 0.2 * noise(seed + 30 + fired)),
            0.8,
          );
          fired++;
        }
      },
      dispose() {
        effects.remove(frame);
        for (const material of materials) material.dispose();
        for (const { spray } of halves) spray.dispose();
      },
    };
  }

  function instance(u: Unit) {
    const root = new Group();
    let model: Object3D | undefined;
    let fighter: ReturnType<typeof makeEagle> | undefined;
    if (u.lane !== undefined && (u.model === 'eagle' || u.model === 'corinari' || u.model === 'takaran')) {
      fighter = makeEagle((parts ??= eagleParts(0.5)), paint);
      fighter.equip(u.model);
      fighter.root.scale.setScalar(deckScale(u.model) * metresPerUnit);
      root.add(fighter.root);
    } else if (isRound(u)) root.add((u.model === 'Torpedoes' ? heavy : dart).clone());
    else {
      let template = fleet.get(u.model);
      if (!template) {
        const definition = [...capitals, ...fighters].find((c) => c.hull === u.model)!;
        template = makeCapital(definition, dot);
        template.root.scale.setScalar(template.metresPerModelUnit);
        fleet.set(u.model, template);
      }
      model = template.root.clone();
      root.add(model);
    }
    const meshes: Mesh[] = [];
    model?.traverse((node) => {
      if (node instanceof Mesh) meshes.push(node);
    });
    const drive = new Sprite(halos[u.friendly ? 0 : 1]);
    drive.position.set(-u.length / 2, 0, 0);
    const glow = u.length * (isRound(u) ? 0.94 : u.kind === 'Fighter' ? 0.7 : 0.14);
    drive.scale.setScalar(glow);
    root.add(drive);
    return {
      root,
      drive,
      glow,
      fighter,
      model: model ?? root,
      meshes,
      entries: new Map<Wound, { at: Vec3; out: Vec3 }>(),
      embers: undefined as ReturnType<typeof sparks> | undefined,
      glows: undefined as Sprite[] | undefined,
    };
  }

  // The frame's time step, the viewport height and whether motion is
  // reduced, for the sparks, blasts and wrecks. Set with frame() before
  // update, so update keeps one signature for every caller.
  let dt = 0,
    viewport = 800,
    still = false,
    moving = false;
  function update(game: VesselBattle, flagshipScale = 1, metresPerPixel = 0) {
    root.position.fromArray(game.flag.position).multiplyScalar(-1 / metresPerUnit);
    effects.position.copy(root.position);
    if (!still) clock += dt;
    if (viewed !== game) {
      for (const lost of wrecks.values()) lost.dispose();
      wrecks.clear();
      viewed = game;
    }
    for (const wreck of game.wrecks)
      if (!wrecks.has(wreck)) {
        const body = bodies.get(wreck.unit);
        bodies.delete(wreck.unit);
        const lost = breakUp(wreck, body, still);
        lost.age = Math.max(0, game.time - wreck.time);
        lost.seen = game.time;
        wrecks.set(wreck, lost);
      }
    let drifting = false;
    for (const [wreck, lost] of wrecks) {
      // The battle clock carries a wreck while it runs. Once the result is
      // in it has stopped, and the last hull to go still has to finish.
      lost.age += game.result ? dt : Math.max(0, game.time - lost.seen);
      lost.seen = game.time;
      lost.step(lost.age, viewport);
      if (lost.age < lost.life) drifting = true;
      else if (!game.wrecks.includes(wreck)) {
        lost.dispose();
        wrecks.delete(wreck);
      }
    }
    for (const effect of game.effects) {
      if (flashed.has(effect)) continue;
      flashed.add(effect);
      // Aurora's own plating shows what lands on her.
      if (still || (game.armor && effect.struck === game.flag.id)) continue;
      const guns = effect.weapon === 'Guns';
      burst.fire(
        effect.position,
        effect.kill ? Math.min(90, Math.max(40, effect.size)) : guns ? 28 : 110,
        guns ? 0.35 : 0.8,
      );
    }
    const flashing = burst.update(still ? 0 : dt);
    for (const [unit, b] of bodies)
      if (!game.units.includes(unit)) {
        root.remove(b.root);
        b.embers?.dispose();
        bodies.delete(unit);
      }
    for (const u of game.units) {
      // Aurora and the craft of her deck are in the scene already, with a mesh that moves.
      if (game.flag.model === 'aurora' && (u === game.flag || u.deck)) continue;
      let body = bodies.get(u);
      if (!body) {
        body = instance(u);
        root.add(body.root);
        bodies.set(u, body);
      }
      // What nobody has found is not on the screen.
      const held = u.deck?.mechanical ? u.deck.pose : undefined;
      body.root.visible = game.tracks.known(u) && !held?.internal;
      if (u === game.flag) body.root.scale.setScalar(flagshipScale);
      else if (u.deployment) body.root.scale.setScalar(Math.max(1, (28 * metresPerPixel) / u.length));
      body.root.position.fromArray(u.position);
      // During ejection use the moving tube's frame. A carrier's
      // sideways momentum must not rotate a missile through its door.
      const drift = game.get(u.launcher)?.velocity;
      const relative = u.deck ? 1 : 1 - ramp(u.age, u.ignition, u.ignition + 0.65);
      const [x, y, z] = drift ? u.velocity.map((v, i) => v - drift[i] * relative) : u.velocity;
      const capital = u.kind === 'Ship';
      // On the deck gear, and at a walking pace over the lane, she lies along the keel.
      const slow = u.deck && Math.hypot(x, y, z) < 13;
      const nose = capital ? facing(u) : held || slow ? [1, 0, 0] : [x, y, z];
      const yaw = Math.atan2(nose[1], nose[0]);
      const pitch = -Math.atan2(nose[2], Math.hypot(nose[0], nose[1]));
      body.root.rotation.set(0, pitch, yaw, 'ZYX');
      body.fighter?.rig(0, ramp(u.age, u.ignition, u.ignition + 3));
      body.drive.visible = u.age > u.ignition && u.load > 0.01;
      if (capital) {
        // A drive that has been hit gutters.
        const drive = u.drive ?? 1;
        body.drive.scale.setScalar(body.glow * (drive < 1 ? drive * (0.7 + 0.3 * Math.sin(clock * 23 + u.id)) : 1));
        tend(body, u, game.time);
        body.embers?.tick(clock, viewport);
      }
    }
    // True while a wreck or a blast still has somewhere to go after the
    // battle's own clock has stopped.
    moving = !still && (flashing || (drifting && !!game.result));
  }

  return {
    root,
    effects,
    marker,
    update,
    frame(seconds: number, height: number, reduced: boolean) {
      dt = seconds;
      viewport = height;
      still = reduced;
    },
    get moving() {
      return moving;
    },
    model: (unit: Unit) => bodies.get(unit)?.root,
    mark(unit: Unit, size: number) {
      const source = bodies.get(unit);
      if (!source) return;
      if (marked?.unit !== unit) {
        marker.clear();
        marked = { ...instance(unit), unit };
        marker.add(marked.root);
      }
      source.root.visible = false;
      marker.visible = true;
      marked.root.quaternion.copy(source.root.quaternion);
      marked.drive.scale.copy(source.drive.scale);
      marked.drive.visible = source.drive.visible;
      marked.fighter?.rig(0, ramp(unit.age, unit.ignition, unit.ignition + 3));
      marker.scale.setScalar(size / unit.length);
    },
    dispose() {
      root.removeFromParent();
      effects.removeFromParent();
      marker.removeFromParent();
      for (const model of fleet.values()) model.dispose();
      if (parts)
        for (const geometry of [...Object.values(parts.bodies), ...parts.wings, parts.struts]) geometry.dispose();
      for (const mesh of [dart, heavy]) mesh.geometry.dispose();
      for (const mat of [paint, ember, ...halos]) mat.dispose();
      for (const lost of wrecks.values()) lost.dispose();
      for (const body of bodies.values()) body.embers?.dispose();
      burst.dispose();
      wrecks.clear();
      bodies.clear();
    },
  };
}

const axis = new Vector3(),
  origin = new Vector3();
export function chaseBearing({ game, focus }: BattleLayer, ship: Group) {
  const target = isRound(focus) && game.get(focus.target);
  if (target) axis.fromArray(target.position).sub(origin.fromArray(focus.position));
  else if (focus.kind === 'Ship') axis.set(focus.friendly ? 1 : -1, 0, 0);
  else axis.fromArray(focus.velocity);
  axis.applyQuaternion(ship.quaternion);
  return { yaw: Math.atan2(axis.y, axis.x), pitch: Math.atan2(axis.z, Math.hypot(axis.x, axis.y)) };
}
