import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  Points,
  PointsMaterial,
  Vector3,
  type PerspectiveCamera,
  type Texture,
} from 'three';
import { durationOf, approachAt, liftSeconds, type Freight, type Stop } from '../../lib/flight/ship-freight';
import { petrels, sister, type Fleet, type Petrel } from '../../lib/flight/ship-dispatch';
import { makeAurora } from '../aurora';
import { securedFlights } from '../aurora/sortie';
import { petrelMetres } from '../aurora/airframes';
import { metresPerUnit } from '../aurora/profile';
import { shipOrbit } from '../ship-transit';
import type { OrbitInput } from '../camera';
import { buildSite } from './model';
import { disposeModel } from './parts';
import { ramp } from './catalog';
import { cargoRig } from './apron';
import { atPort, berth, gearHeight, podPosition, routePose, stopSite } from './route';

function starTrails() {
  const g = new BufferGeometry();
  const positions = new Float32BufferAttribute(new Float32Array(420 * 6), 3);
  g.setAttribute('position', positions);
  const m = new LineBasicMaterial({
    transparent: true,
    opacity: 0.38,
    color: 0x9fdfff,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const lines = new LineSegments(g, m);
  lines.frustumCulled = false;
  return {
    lines,
    update(t: number) {
      const strength = ramp(t, 5, 10) * (1 - ramp(t, 13, 18));
      lines.visible = strength > 0;
      if (!lines.visible) return;
      m.opacity = strength * 0.53;
      for (let i = 0; i < positions.count / 2; i++) {
        const radius = 99 + ((i * 73) % 500);
        const y = radius * Math.cos(i * 2.39),
          z = radius * Math.sin(i * 2.39);
        const x = 970 - ((i * 137 + t * (320 + (i % 7) * 130)) % 1940);
        positions.setXYZ(i * 2, x, y, z);
        positions.setXYZ(i * 2 + 1, x - strength * (15 + (i % 8) * 8), y, z);
      }
      positions.needsUpdate = true;
    },
    dispose() {
      g.dispose();
      m.dispose();
    },
  };
}

// Ballistic fans kicked out by the two pods near an unpressurized pad.
function landingDust(dot: Texture) {
  const geometry = new BufferGeometry();
  const positions = new Float32BufferAttribute(new Float32Array(150 * 3), 3);
  geometry.setAttribute('position', positions);
  const material = new PointsMaterial({
    map: dot,
    size: 12,
    color: 0xdfceb7,
    transparent: true,
    opacity: 0.37,
    depthWrite: false,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  return {
    points,
    update(t: number, contact: number, power: number) {
      points.visible = power > 0.001;
      if (!points.visible) return;
      material.opacity = power * 0.46;
      for (let i = 0; i < positions.count; i++) {
        const u = (t * (0.59 + (i % 13) * 0.09) + i * 0.619) % 1;
        const angle = i * 2.39,
          r = 3 + u * (16 + (i % 27));
        positions.setXYZ(
          i,
          -0.86 * petrelMetres + r * Math.cos(angle),
          (i % 2 ? 1 : -1) * 2.236 * petrelMetres + r * Math.sin(angle),
          1 - contact + 4 * u * (1 - u) * (i % 8),
        );
      }
      positions.needsUpdate = true;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
export function createJourney(dot: Texture) {
  const root = new Group();
  const carrier = makeAurora(dot);
  const dust = landingDust(dot);
  root.add(dust.points);
  const stars = starTrails();
  carrier.craft.update(securedFlights, 1);
  carrier.shields.root.visible = false;
  carrier.drill.update(undefined, false);
  carrier.ship.scale.setScalar(metresPerUnit);
  // Detach both real airframes. They share a local frame whenever they
  // are on approach to the same body, including simultaneous recoveries.
  root.add(carrier.ship, stars.lines);
  const ships = petrels.map((id) => {
    const lead = carrier.craft.shuttles.find((s) => (id === 0 ? s.side < 0 : s.side > 0))!;
    const shuttle = lead.ship.root,
      rig = cargoRig(),
      group = new Group();
    shuttle.scale.setScalar(petrelMetres);
    shuttle.position.setScalar(0);
    shuttle.traverse((m) => {
      if (m instanceof Mesh && !m.material.transparent) m.castShadow = true;
    });
    group.add(shuttle, rig.rails, rig.root);
    root.add(group);
    return { group, lead, shuttle, rig };
  });
  function animate(craft: (typeof ships)[number], f: Freight, pose: ReturnType<typeof routePose>) {
    const { at, x, y, altitude, cruise, t } = pose;
    const order = f.job?.order;
    const current = stopSite(at);
    const contact = gearHeight + altitude;
    const { rig, lead, shuttle } = craft;
    const { rails } = rig;
    shuttle.rotation.set(pose.bank, -pose.pitch, pose.yaw, 'ZYX');
    lead.ship.rig(pose.gear, pose.tilt);
    lead.fire(pose, t);
    rails.quaternion.copy(shuttle.quaternion);
    const lock = 1 - ramp(altitude, 0, 0.5);
    for (const c of rig.clamps) {
      c.body.visible = !!current && !cruise;
      c.body.position.set(c.x * petrelMetres - x, c.side * (13 - (13 - 1.24 * petrelMetres) * lock) - y, -contact);
    }
    rig.drone.visible = false;
    const count = f.cargo?.pods ?? 0;
    rig.pods.forEach((pod, i) => {
      const pos = podPosition(f, i);
      if (pos.aboard) {
        pod.visible = true;
        pod.quaternion.copy(shuttle.quaternion);
        pod.position.set(pos.x, 0, pos.z - gearHeight).applyQuaternion(shuttle.quaternion);
      } else {
        pod.visible = !cruise && !!current && (!atPort(at) || !!(order?.kind === 'sell' && i < count));
        pod.quaternion.identity();
        pod.position.set(pos.x - x, pos.y - y, pos.z - contact);
      }
      if (pos.active) {
        rig.drone.visible = true;
        rig.drone.position.copy(pod.position);
        rig.drone.position.z += pos.release * 82;
        rig.drone.position.y += pos.release * 28;
      }
    });
  }
  const offset = new Vector3(),
    target = new Vector3();
  let model: ReturnType<typeof buildSite> | undefined, active: Stop | undefined;
  const update = (
    fleet: Fleet,
    id: Petrel,
    time: number,
    camera: PerspectiveCamera,
    input: OrbitInput,
    shot: number,
    home: string,
  ) => {
    const f = fleet.shuttles[id];
    const pose = routePose(f, id);
    const peer = sister(id),
      other = fleet.shuttles[peer],
      paired = ships[peer],
      near = routePose(other, peer);
    const { group } = ships[id];
    // On a local cargo job she is off the apron, and has no route to show.
    group.visible = !f.haul;
    group.position.setScalar(0);
    const { at, x, y, altitude, cruise, t, clear } = pose;
    const order = f.job?.order;
    const changing = order?.kind === 'load' || order?.kind === 'sell';
    const pad = berth(at, id);
    const current = stopSite(at);
    // Keep the Petrel at the floating origin. The local frame switches
    // only in open space, with both berths outside the camera frustum.
    const next = order?.kind === 'fly' && t > 11.5 ? order.to : at;
    if (active !== next) {
      if (model) disposeModel(model.root);
      const site = stopSite(next);
      model = site ? buildSite(site) : undefined;
      if (model) root.add(model.root);
      active = next;
    }
    const contact = gearHeight + altitude;
    offset.set(-pad.x - x, -pad.y - y, -pad.z - contact);
    carrier.ship.visible = at === 'aurora' && !cruise;
    if (carrier.ship.visible) {
      carrier.ship.position.copy(offset);
      // Both sets of shoes and guide lights belong to Aurora, even
      // when their airframes have moved into separate local frames.
      for (const k of petrels) {
        const route = k === id ? pose : near;
        const base = berth('aurora', k);
        const point = {
          x: (base.x + route.x) / metresPerUnit,
          y: (base.y + route.y) / metresPerUnit,
          z: (base.z + gearHeight + route.altitude) / metresPerUnit,
        };
        ships[k].lead.lights(point, route.landing ? 1 - route.u : route.u, !route.landing, route.t, {
          absent: !!fleet.shuttles[k].haul || route.at !== 'aurora' || route.cruise,
        });
      }
    }
    if (model) {
      model.root.visible = !cruise;
      model.root.position.copy(offset);
      model.update(time);
    }
    stars.update(t);
    dust.update(t, contact, current && !atPort(at) ? pose.thrust * (1 - ramp(altitude, 0, 23)) : 0);
    const slip = ramp(t, liftSeconds, approachAt);
    animate(ships[id], f, pose);
    paired.group.visible = !other.haul && !cruise && !near.cruise && at === near.at;
    if (paired.group.visible) {
      const base = berth(near.at, peer);
      paired.group.position.set(base.x + near.x, base.y + near.y, base.z + gearHeight + near.altitude).add(offset);
      animate(paired, other, near);
    }
    // Pan with the departure burn, glide past the nose in cruise, then
    // look over the engines at the approaching pad. Drag adds a trim angle.
    const hoist =
      changing && f.job
        ? ramp(f.job.time, 0, 0.56) * (1 - ramp(f.job.time, durationOf(f.job.order) - 0.56, durationOf(f.job.order)))
        : 0;
    const away = ramp(t, 1.6, 6),
      arrive = ramp(t, 16, 24.3);
    const homePad = at === 'aurora' ? 1 - clear : 0;
    const az =
      shot === 1
        ? -1.35
        : shot === 2
          ? 0.35
          : 0.67 - 1.3 * hoist + 0.62 * away - 2.57 * slip + 1.95 * arrive - 0.41 * homePad;
    const polar = shot === 2 ? 0.61 : 0.97 - 0.25 * hoist + 0.34 * away - 0.34 * arrive - 0.32 * homePad;
    const range = shot === 2 ? 358 : shot === 1 ? 82 : 94 + 33 * hoist + 42 * clear - 31 * Math.sin(Math.PI * slip);
    const fit = Math.max(1, 1.04 / camera.aspect);
    shipOrbit(az + input.azimuth, Math.max(0.09, Math.min(1.48, polar + input.polar - Math.PI / 2)), camera.quaternion);
    target.set(0, 10 * hoist, 1 + 7 * hoist);
    camera.position
      .set(0, 0, range * input.distance * fit)
      .applyQuaternion(camera.quaternion)
      .add(target);
    camera.updateMatrixWorld();
    const host = next === 'aurora' ? home : stopSite(next)!.world;
    const surface = next !== 'aurora' && !atPort(next);
    const fade = t <= 11.5 ? 1 - ramp(t, 7.7, 11.5) : ramp(t, 11.5, 15);
    const visible = surface ? (cruise ? 1 : 0) : 1;
    // At a surface transition the body fills the lower frame before
    // cutting to the local mountains. Keep the orbital horizon for ports.
    const descent = surface && cruise ? (t < 11.5 ? 1 - ramp(t, 8, 10) : ramp(t, 13, 15)) : 0;
    return { host, scale: fade * visible, slip, descent };
  };
  return {
    root,
    update,
    dispose() {
      carrier.dispose();
      stars.dispose();
      dust.dispose();
      disposeModel(root);
    },
  };
}
