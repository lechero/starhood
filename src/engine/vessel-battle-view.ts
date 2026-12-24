import { eagleParts, makeEagle } from './aurora/eagles';
import { deckScale } from './aurora/airframes';
import { AdditiveBlending, Group, Mesh, Sprite, SpriteMaterial, Vector3, type Texture } from 'three';
import { makeCapital } from './capital-model';
import { capitals, fighters } from './capitals';
import { auroraMaterial } from './aurora/mesh';
import { metresPerUnit } from './aurora/profile';
import { roundGeometry } from './aurora/ordnance';
import { ramp } from './aurora/flight-physics';
import type { CommandInput } from './fleet-orders';
import { isRound, type VesselBattle, type Unit, type BattleModel } from './vessel-battle';

export interface BattleLayer {
  control?: CommandInput;
  game: VesselBattle;
  focus: Unit;
  // A spectator can watch a different hull without changing fleet orders.
  spectator?: Unit;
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
  function instance(u: Unit) {
    const root = new Group();
    let fighter: ReturnType<typeof makeEagle> | undefined;
    if (u.lane !== undefined && (u.model === 'eagle' || u.model === 'corinari' || u.model === 'takaran')) {
      fighter = makeEagle((parts ??= eagleParts(0.5)), paint);
      fighter.equip(u.model);
      fighter.root.scale.setScalar(deckScale(u.model) * metresPerUnit);
      root.add(fighter.root);
    } else if (isRound(u)) root.add((u.model === 'Missiles' ? dart : heavy).clone());
    else {
      let template = fleet.get(u.model);
      if (!template) {
        const definition = [...capitals, ...fighters].find((c) => c.hull === u.model)!;
        template = makeCapital(definition, dot);
        template.root.scale.setScalar(template.metresPerModelUnit);
        fleet.set(u.model, template);
      }
      root.add(template.root.clone());
    }
    const drive = new Sprite(halos[u.friendly ? 0 : 1]);
    drive.position.set(-u.length / 2, 0, 0);
    drive.scale.setScalar(u.length * (isRound(u) ? 0.94 : u.kind === 'Fighter' ? 0.7 : 0.14));
    root.add(drive);
    return { root, drive, fighter };
  }

  function update(game: VesselBattle, flagshipScale = 1, metresPerPixel = 0) {
    root.position.fromArray(game.flag.position).multiplyScalar(-1 / metresPerUnit);
    for (const [unit, b] of bodies)
      if (!game.units.includes(unit)) {
        root.remove(b.root);
        bodies.delete(unit);
      }
    for (const u of game.units) {
      // Carrier contacts already have an articulated flight-deck mesh.
      if ((u === game.flag && !game.intercept) || u.deck) continue;
      let body = bodies.get(u);
      if (!body) {
        body = instance(u);
        root.add(body.root);
        bodies.set(u, body);
      }
      body.root.visible = true;
      if (u === game.flag) body.root.scale.setScalar(flagshipScale);
      else if (u.rack) body.root.scale.setScalar(Math.max(1, (28 * metresPerPixel) / u.length));
      body.root.position.fromArray(u.position);
      // During ejection use the moving tube's frame. A carrier's
      // sideways momentum must not rotate a missile through its door.
      const drift = game.get(u.launcher)?.velocity;
      const relative = 1 - ramp(u.age, u.ignition, u.ignition + 0.65);
      const [x, y, z] = drift ? u.velocity.map((v, i) => v - drift[i] * relative) : u.velocity;
      const capital = u.kind === 'Ship';
      const yaw = capital ? (u.friendly ? 0 : Math.PI) : Math.atan2(y, x);
      const pitch = capital ? 0 : -Math.atan2(z, Math.hypot(x, y));
      body.root.rotation.set(0, pitch, yaw, 'ZYX');
      body.fighter?.rig(0, ramp(u.age, u.ignition, u.ignition + 3));
      body.drive.visible = u.age > u.ignition && u.load > 0.01;
    }
  }

  return {
    root,
    marker,
    update,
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
      marked.drive.visible = source.drive.visible;
      marked.fighter?.rig(0, ramp(unit.age, unit.ignition, unit.ignition + 3));
      marker.scale.setScalar(size / unit.length);
    },
    dispose() {
      root.removeFromParent();
      marker.removeFromParent();
      for (const model of fleet.values()) model.dispose();
      if (parts)
        for (const geometry of [...Object.values(parts.bodies), ...parts.wings, parts.struts]) geometry.dispose();
      for (const mesh of [dart, heavy]) mesh.geometry.dispose();
      for (const mat of [paint, ...halos]) mat.dispose();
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
