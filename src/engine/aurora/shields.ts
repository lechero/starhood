import {
  AdditiveBlending,
  Group,
  Line,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
  type Texture,
  type Material,
  type BufferGeometry,
  type ShaderMaterial,
} from 'three';
import { roundGeometry } from './ordnance';
import { burnTrack } from './flight-tracks';
import { burnState, gravity, type Burn } from './flight-physics';
import { lanes, rounds } from './ordnance-flight';
import { metresPerUnit } from './profile';
import { rangeEffects } from './range-effects';
import { ramp } from './sortie';
import { approaches, shieldReadout, type ShieldRun } from './shield-run';
import { fieldPoint, interceptPoint, makeField } from './shield-field';

const up = new Vector3(0, 0, 1);
const forward = new Vector3(0, 1, 0);

// Raycast in an untransformed hull frame once. Use that same point for
// direct hits on bare armor and for energy leaking through a charged field.
export function contactPoint(hull: Mesh, x: number, bearing: number) {
  const field = fieldPoint(x, bearing);
  const dir = new Vector3(0, Math.cos(bearing), -Math.sin(bearing));
  const hullHit = new Raycaster(field, dir).intersectObject(hull, false)[0];
  if (!hullHit) throw new Error('No armor at impact site ' + x);
  return { field, armor: hullHit.point, dir };
}

function projectiles(parent: Group, hull: Mesh<BufferGeometry, ShaderMaterial>, dot: Texture) {
  const effects = rangeEffects(dot, hull.material);
  const uniforms = hull.material.uniforms;
  const positions = new Map(
    Object.entries(approaches).map(([kind, sites]) => [
      kind,
      sites.map(({ x, bearing }) => contactPoint(hull, x, bearing)),
    ]),
  );
  const shape = roundGeometry('Missiles'),
    orb = new SphereGeometry(1, 16, 12);
  const pulse = new MeshBasicMaterial({ color: 0xc2ffff });
  const dart = new MeshBasicMaterial({ color: 0xffe6b1 });
  const light = (color: number) =>
    new SpriteMaterial({ map: dot, color, blending: AdditiveBlending, depthWrite: false });
  const blue = 0x4abaff,
    fire = 0xff8234,
    jam = 0x8c74ff;
  const point = new Vector3(),
    delta = new Vector3(),
    divert = new Vector3(-1, -1, 0.65).setLength(rounds.Missiles.g * gravity);
  const slots = Array.from({ length: 5 }, (_, i) => {
    const lane = new Group(),
      body = new Group();
    lane.name = 'Incoming ' + (i + 1);
    parent.add(lane);
    const missile = new Mesh(shape, hull.material);
    const plasma = new Mesh(orb, pulse),
      slug = new Mesh(orb, dart);
    const flare = new Sprite(light(blue)),
      trail = new Sprite(light(fire));
    const exhaust = new Mesh(
      orb,
      new MeshBasicMaterial({
        color: 0x419aff,
        transparent: true,
        opacity: 0.81,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    );
    body.add(missile, plasma, slug, flare, trail, exhaust);
    lane.add(body);
    const track = burnTrack(lane, dot);
    const flash = effects.target(lane, 3.8);
    const vent = effects.target(lane, 1.58);
    return (play: ShieldRun) => {
      const shot = play.contacts[i];
      uniforms.strikes.value[i].w = -1;
      lane.visible = !!shot;
      if (!shot) return;
      const t = play.time - shot.time;
      const { field, armor, dir } = positions.get(play.kind)![i];
      if (!shot.intercepted && shot.armor > 0) {
        uniforms.strikes.value[i].set(armor.x, armor.y, armor.z, t - (shot.absorbed ? 0.13 : 0));
        uniforms.severity.value[i] = 2 + Math.sqrt(shot.armor);
      }
      const plasmaHit = play.kind === 'Plasma hit',
        rail = play.kind === 'Rail strike';
      const diverted = !!shot.intercepted && shot.counter === 'ecm';
      point.copy(shot.absorbed ? field : armor);
      if (shot.intercepted) interceptPoint(shot.x, shot.bearing, point);
      body.visible = t > -(rail ? 0.7 : 1.55) && t < (diverted ? 0.9 : 0);
      let approach: Burn | undefined;
      if (body.visible) {
        missile.visible = !plasmaHit && !rail;
        let burning = false;
        if (missile.visible) {
          // Coast nose-first to the recorded contact. The ECM lane has
          // a lower closing speed even if the countermeasure is offline.
          const lane = lanes.Missiles[i % lanes.Missiles.length];
          const speed = lane.speed * (shot.counter === 'ecm' ? 0.5 : 1);
          approach = {
            position: delta
              .copy(point)
              .multiplyScalar(metresPerUnit)
              .addScaledVector(dir, -lane.spec.length / 2)
              .toArray(),
            velocity: delta.copy(dir).multiplyScalar(speed).toArray(),
            acceleration: divert.toArray(),
            ignition: 0,
            duration: diverted ? 0.7 : 0,
          };
          const state = burnState(approach, t);
          body.position.fromArray(state.position).divideScalar(metresPerUnit);
          delta.fromArray(state.velocity);
          burning = state.load > 0;
        } else {
          delta.copy(dir).multiplyScalar(rail ? 206 : 90);
          delta.x = rail ? 8 : -31;
          body.position.copy(point).addScaledVector(delta, t);
        }
        body.quaternion.setFromUnitVectors(up, delta.normalize());
        trail.visible = exhaust.visible = !missile.visible || burning;
        flare.visible = !missile.visible || (diverted && t >= 0);
        plasma.visible = plasmaHit;
        slug.visible = rail;
        slug.scale.set(0.4, 0.4, 6);
        plasma.scale.set(2.62, 2.62, 6.52);
        flare.material.color.setHex(diverted ? jam : plasmaHit ? blue : fire);
        flare.scale.setScalar(diverted ? 13 : plasmaHit ? 27 : rail ? 12 : 5);
        trail.scale.setScalar(plasmaHit ? 14 : rail ? 4 : 9);
        const tail = -rounds.Missiles.length / (2 * metresPerUnit);
        trail.position.z = missile.visible ? tail : plasmaHit ? -8 : -4.6;
        trail.material.color.setHex(plasmaHit ? blue : fire);
        exhaust.material.color.setHex(plasmaHit ? 0x3aaaff : 0xff8622);
        exhaust.scale.set(plasmaHit ? 1.57 : 0.41, plasmaHit ? 1.57 : 0.41, rail ? 21 : 10);
        exhaust.position.z = missile.visible ? tail - 10 : rail ? -19 : -12;
      }
      track(play.camera === 'Impact' ? undefined : approach, t, diverted && t >= 0 ? jam : fire, -1.55);
      flash.root.position.copy(point);
      flash.root.scale.setScalar(shot.intercepted || shot.absorbed ? 2.36 : plasmaHit ? 5.3 : rail ? 3.5 : 3.14);
      flash.root.quaternion.setFromUnitVectors(forward, dir);
      flash.update(diverted ? -1 : t, 0, shot.absorbed ? 0.45 : 0.79);
      vent.root.position.copy(armor);
      vent.root.quaternion.copy(flash.root.quaternion);
      vent.update(shot.absorbed && shot.armor ? t - 0.13 : -1, 0, 0.7);
    };
  });
  return (play: ShieldRun) => {
    for (const slot of slots) slot(play);
  };
}

export function makeShields(hull: Mesh<BufferGeometry, ShaderMaterial>, dot: Texture) {
  const root = new Group();
  const { mesh, uniforms, hits } = makeField();
  const incoming = new Group();
  root.add(mesh, incoming);
  // The display hull rotates with the ship. Keep the range geometry local.
  const armor = new Mesh(hull.geometry, hull.material);
  let render: ReturnType<typeof projectiles> | undefined;
  const point = new Vector3();
  let deployment = 0;
  return {
    root,
    update(charge: number, show: boolean, play: ShieldRun | undefined, dt: number, reduced: boolean) {
      const live = show && charge > 0;
      const goal = live ? 1 : 0;
      deployment = reduced
        ? goal
        : deployment + Math.sign(goal - deployment) * Math.min(Math.abs(goal - deployment), dt * 1.12);
      incoming.visible = !!play;
      hull.material.uniforms.damageVisible.value = !!play;
      for (const u of hits) u.w = -1;
      if (play) {
        render ??= projectiles(incoming, armor, dot);
        render(play);
        const state = shieldReadout(play);
        const raised = play.hit.field > 0;
        mesh.visible = raised && (state.field > 0 || state.collapse > 0);
        uniforms.deploy.value = ramp(play.time, 0, 0.83) * (state.field > 0 ? 1 : state.collapse);
        uniforms.emphasis.value = 1;
        uniforms.charge.value = state.field / 100;
        uniforms.clock.value = play.time;
        play.contacts.forEach(({ x, bearing, time, absorbed }, i) => {
          if (!absorbed) return;
          const p = fieldPoint(x, bearing, point);
          hits[i].set(p.x, p.y, p.z, play.time - time);
        });
      } else {
        mesh.visible = deployment > 0;
        uniforms.deploy.value = deployment;
        uniforms.emphasis.value = 0;
        uniforms.charge.value = charge / 100;
        uniforms.clock.value = 0;
      }
      root.visible = mesh.visible || incoming.visible;
      return !play && deployment !== goal;
    },
    dispose() {
      root.removeFromParent();
      const geometry = new Set<BufferGeometry>(),
        paints = new Set<Material>();
      root.traverse((p) => {
        if (p instanceof Mesh || p instanceof Line) geometry.add(p.geometry);
        if ((p instanceof Mesh || p instanceof Line || p instanceof Sprite) && p.material !== hull.material)
          paints.add(p.material);
      });
      geometry.forEach((g) => g.dispose());
      paints.forEach((m) => m.dispose());
    },
  };
}
