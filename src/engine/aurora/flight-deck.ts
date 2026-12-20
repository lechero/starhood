import {
  AdditiveBlending,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Sprite,
  SpriteMaterial,
  type Material,
  type Object3D,
  type Texture,
} from 'three';
import { plumeMaterial } from '../ship-effects';
import type { Wing } from '../../lib/flight/aurora/grid';
import { wingName } from '../capitals';
import { eagleParts, makeEagle } from './eagles';
import { deckFreight } from './pod-rack';
import { makePetrel } from './petrel';
import { launchTubes, sides } from './shell';
import { bronze, gold, HullBuilder, ice, navy, silver, slate, steel } from './mesh';
import { eaglePose, localTime, petrelPose, ramp, type Flights } from './sortie';

type Pose = { x: number; y: number; z: number; yaw: number; pitch: number; bank: number };
function place(root: Group, p: Pose, scale: number) {
  root.position.set(p.x, p.y, p.z);
  root.rotation.set(p.bank, -p.pitch, p.yaw, 'ZYX');
  root.scale.setScalar(scale);
  root.visible = scale > 0;
}

function elevator(material: Material, side: number, lead: boolean) {
  const root = new Group();
  const x = lead ? 51.85 : 42,
    y = side * 15.4;
  const b = new HullBuilder();
  b.box(0, 0, -0.08, 8.94, 7.72, 0.34, steel);
  b.box(0, 0, 0.09, 8.7, 7.6, 0.18, navy);
  b.box(0, 0, 0.181, 6.69, 5.67, 0.004, slate);
  for (const s of sides) {
    b.box(0, s * 3.55, 0.22, 5, 0.21, 0.08, silver);
    for (const a of sides) {
      b.box(a * 3.74, s * 2.7, 0.204, 0.185, 1.3, 0.04, gold, 0.5);
      b.box(a * 3.25, s * 3.34, 0.204, 1.15, 0.12, 0.04, gold, 0.5);
    }
    b.box(s * 2.31, 0, 0.192, 0.053, 5.65, 0.012, navy);
  }
  const platform = new Mesh(b.geometry(), material);
  root.add(platform);
  const slot = launchTubes[lead ? 0 : 1];
  const panels = sides.map((s) => {
    const door = new HullBuilder(),
      shield = new HullBuilder();
    door.box(0, 0, 0, 0.13, 2.526, 3.8, steel);
    door.box(0.072, s * 0.335, 0, 0.068, 1.56, 3.45, slate);
    for (let i = 0; i < 5; i++) door.box(0.115, s * 0.335, (i - 2) * 0.608, 0.04, 1.37, 0.108, navy);
    door.box(0.11, -s * 1.094, 0, 0.096, 0.163, 3.75, bronze);
    door.box(0.17, -s * 1.094, 0, 0.028, 0.102, 2.2, ice, 1.2);
    shield.box(0, 0, 0, 9.034, 3.95, 0.144, steel);
    for (let i = 0; i < 6; i++) shield.box((i - 2.5) * 1.46, 0, 0.104, 1.38, 3.62, 0.06, slate);
    shield.box(0, -s * 1.713, 0.162, 8.77, 0.143, 0.05, gold, 0.53);
    const shutter = new Mesh(door.geometry(), material);
    const hatch = new Mesh(shield.geometry(), material);
    root.add(shutter, hatch);
    return { s, shutter, hatch };
  });
  return {
    root,
    platform,
    update(t: number) {
      const lower = ramp(t, 0.055, 0.135) * (1 - ramp(t, 0.356, 0.481));
      platform.position.set(x, y, 6.6 - 3.9 * lower);
      const sealed = ramp(t, 0.14, 0.187) * (1 - ramp(t, 0.283, 0.35));
      const open = ramp(t, 0.203, 0.277) * (1 - ramp(t, 0.38, 0.454));
      for (const { s, hatch, shutter } of panels) {
        hatch.visible = sealed > 0.0001;
        hatch.position.set(x, y + s * (3.95 - 1.975 * sealed), 6.501);
        hatch.scale.y = sealed;
        shutter.visible = open < 0.9999;
        shutter.position.set(slot.x + 0.28, side * slot.y + s * 1.263 * (1 + open), slot.z);
        shutter.scale.y = 1 - open;
      }
    },
  };
}

// A single, shared fleet travels with the hull, even while the camera
// changes between the normal exterior and individual aircraft.
export function makeFlightDeck(material: Material, dot: Texture) {
  const root = new Group();
  const parts = eagleParts();
  let wing: Wing = 'eagle';
  const lamp = new SpriteMaterial({ map: dot, color: 0x50cfff, blending: AdditiveBlending, depthWrite: false });
  const green = new SpriteMaterial({ map: dot, color: 0x42ffbc, blending: AdditiveBlending, depthWrite: false });
  const amber = new SpriteMaterial({ map: dot, color: 0xff8125, blending: AdditiveBlending, depthWrite: false });
  const plume = new PlaneGeometry(1, 1, 1, 20);
  const plane = new PlaneGeometry();
  function engine(parent: Object3D, x: number, y: number, z: number, vertical = false) {
    const jet = new Mesh(plume, plumeMaterial(true));
    jet.scale.setScalar(vertical ? 0.084 : 0.143);
    if (vertical) jet.rotation.x = -Math.PI / 2;
    else jet.rotation.z = x > 0 ? -Math.PI / 2 : Math.PI / 2;
    jet.position.set(x, y, z);
    jet.frustumCulled = false;
    const glow = new Sprite(lamp);
    glow.position.copy(jet.position);
    parent.add(jet, glow);
    return (power: number, time: number) => {
      jet.visible = glow.visible = power > 0.003;
      jet.material.uniforms.power.value = power;
      jet.material.uniforms.phase.value = time * 5;
      jet.material.uniforms.reach.value = vertical ? 54 : 91;
      glow.scale.setScalar((vertical ? 2.45 : 4.7) * power);
    };
  }
  // Contact patches stay on their own pad while the aircraft rises.
  function pad(x: number, y: number, z: number, w: number, h: number) {
    const shade = new Mesh(
      plane,
      new MeshBasicMaterial({ map: dot, color: 0x020811, transparent: true, depthWrite: false }),
    );
    shade.position.set(x, y, z);
    const markers = [-1, 1].flatMap((s) =>
      sides.map((a) => {
        const light = new Sprite(amber);
        light.position.set(x + s * w * 0.41, y + a * h * 0.46, z + 0.17);
        return light;
      }),
    );
    // Magnetic shoes retract before the lift moves. The two rows of
    // approach lights converge on the final contact point.
    const shoe = new HullBuilder();
    shoe.box(0, 0, 0.1, w * 0.26, 0.37, 0.22, slate);
    shoe.box(0, 0, 0.25, w * 0.19, 0.22, 0.11, gold, 0.82);
    const rail = shoe.geometry();
    const clamps = sides.map(() => new Mesh(rail, material));
    const guide = sides.flatMap((s) =>
      Array.from({ length: 6 }, (_, i) => {
        const light = new Sprite(lamp);
        light.position.set(x + w * (i - 2.5) * 0.136, y + s * h * 0.39, z + 0.067);
        return light;
      }),
    );
    root.add(shade, ...markers, ...clamps, ...guide);
    return (p: Pose, local: number, outbound: boolean, time: number, shuttle = false, offset = 0) => {
      const active = local > 0 && local < 1 && (outbound ? local < (shuttle ? 0.31 : 0.24) : local > 0.46);
      const lock = outbound ? 1 - ramp(local, 0, 0.052) : ramp(local, shuttle ? 0.904 : 0.956, 1);
      shade.position.z = z + offset;
      for (const [i, clamp] of clamps.entries()) {
        clamp.position.set(
          x - (shuttle ? 3.34 : 1.55),
          y + sides[i] * (h * 0.427 - lock * (h * 0.427 - 1.24)),
          z + offset,
        );
        clamp.visible = lock > 0.002;
        clamp.scale.z = lock;
      }
      for (const [i, light] of guide.entries()) {
        const wave = (time * 1.6) % 1;
        light.visible = active;
        light.position.z = z + offset + 0.067;
        light.material = lock > 0.3 ? green : lamp;
        light.scale.setScalar(lock > 0.3 ? 1.06 : 0.34 + 1.23 * Math.max(0, 1 - 4 * Math.abs(wave - (i % 6) / 6)));
      }
      const gap = Math.max(0, p.z - z - 1);
      const fade = 1 - ramp(gap + Math.abs(p.x - x) + Math.abs(p.y - y), 1, 10);
      shade.visible = fade > 0;
      shade.material.opacity = 0.92 * fade;
      shade.scale.set(w * (1.15 + 0.09 * gap), h * (1.2 + 0.09 * gap), 1);
      for (const [i, light] of markers.entries()) {
        light.position.z = z + offset + 0.17;
        light.material = lock > 0.42 ? green : amber;
        light.visible = active;
        light.scale.setScalar(1.7 + 0.9 * Math.sin(time * 8 + i * 2));
      }
    };
  }
  const fighters = sides.flatMap((side) =>
    [true, false].map((lead) => {
      const escort = makeEagle(parts, material);
      const spare = makeEagle(parts, material);
      escort.root.name = 'Eagle ' + (lead ? 'Alpha' : 'Bravo') + (side < 0 ? ' 1' : ' 2');
      spare.root.name = 'Reserve ' + escort.root.name;
      spare.root.scale.setScalar(0.52);
      spare.root.position.set(lead ? 71.55 : 61.7, side * 15.4, 7.6);
      spare.rig(1, 0);
      const thrust = sides.map((s) => engine(escort.root, -6.42, s * 1.72, 0));
      const jets = sides.map((s) => engine(escort.root, -2.16, s * 1.73, -1.03, true));
      // Fore jets arrest the last metres of lateral drift before touchdown.
      const retro = sides.map((s) => engine(escort.root, 3.54, s * 0.72, -0.16, false));
      const lights = pad(lead ? 51.85 : 42, side * 15.4, 6.795, 8.52, 7.52);
      const lift = elevator(material, side, lead);
      root.add(escort.root, spare.root, lift.root);
      return { escort, spare, lead, side, thrust, jets, retro, lights, lift, airborne: false };
    }),
  );
  const shuttles = sides.map((side) => {
    const ship = makePetrel(material);
    ship.root.name = side < 0 ? 'Petrel 01' : 'Petrel 02';
    const thrust = ship.pods.map((pod) => engine(pod, -1.72, 0, 0));
    const lights = pad(21.3, side * 5.8, 3.713, 12, 4.7);
    root.add(ship.root);
    return { ship, side, thrust, lights, airborne: false };
  });
  const freight = new Map<number, ReturnType<typeof deckFreight>>();
  let previousEagles: Flights['eagles'] | undefined,
    previousPetrels: Flights['petrels'] | undefined,
    previousAway = 0,
    previousVisibility = -1;
  return {
    root,
    fighters,
    shuttles,
    update(flights: Flights, visibility: number, model: Wing = 'eagle') {
      if (wing !== model) {
        wing = model;
        for (const { escort, spare, lead, side } of fighters) {
          escort.equip(model);
          spare.equip(model);
          escort.root.name = wingName[model] + ' ' + (lead ? 'Alpha' : 'Bravo') + (side < 0 ? ' 1' : ' 2');
          spare.root.name = 'Reserve ' + escort.root.name;
        }
      }
      const { eagles, petrels } = flights;
      const away = Number(!!flights.petrelAway) + 2 * Number(!!flights.secondAway);
      for (const { side, ship } of shuttles) {
        const count = side < 0 ? flights.pods : flights.secondPods;
        if (count && !freight.has(side)) {
          const rack = deckFreight();
          ship.root.add(rack.root);
          freight.set(side, rack);
        }
        freight.get(side)?.show(count ?? 0);
      }
      if (previousEagles !== eagles || previousVisibility !== visibility)
        for (const fighter of fighters) {
          const { escort, lead, side, thrust, jets, retro, lights, lift } = fighter;
          const t = localTime(eagles, 'eagles', !lead);
          const p = eaglePose(side, lead, t, eagles.outbound);
          lift.update(eagles.outbound ? t : 0);
          const airborne = eagles.outbound ? ramp(t, 0.28, 0.5) : 1 - ramp(t, 0.58, 0.82);
          fighter.airborne = airborne > 0;
          place(escort.root, p, 0.52 * (1 - (1 - visibility) * airborne));
          escort.root.visible &&= !p.internal;
          escort.rig(p.gear, p.spread);
          for (const burn of thrust) burn(p.thrust, eagles.time);
          for (const burn of jets) burn(p.lift, eagles.time);
          const brake = eagles.outbound
            ? ramp(t, 0.804, 0.861) * (1 - ramp(t, 0.88, 0.95))
            : ramp(t, 0.54, 0.61) * (1 - ramp(t, 0.68, 0.754));
          for (const burn of retro) burn(0.36 * brake, eagles.time);
          lights(p, t, eagles.outbound, eagles.time, false, lift.platform.position.z - 6.6);
        }
      if (previousPetrels !== petrels || previousVisibility !== visibility || previousAway !== away)
        for (const shuttle of shuttles) {
          const { ship, side, thrust, lights } = shuttle;
          const t = localTime(petrels, 'petrels', side > 0);
          const p = petrelPose(side, t, petrels.outbound);
          const airborne = petrels.outbound ? ramp(t, 0.1, 0.36) : 1 - ramp(t, 0.56, 0.9);
          shuttle.airborne = airborne > 0;
          place(ship.root, p, 1 - (1 - visibility) * airborne);
          if (side < 0 ? flights.petrelAway : flights.secondAway) ship.root.visible = false;
          ship.rig(p.gear, p.tilt);
          for (const burn of thrust) burn(p.thrust, petrels.time);
          lights(p, t, petrels.outbound, petrels.time, true);
        }
      previousEagles = eagles;
      previousPetrels = petrels;
      previousAway = away;
      previousVisibility = visibility;
    },
    // The parent renderer disposes all meshes in the ship traversal.
    dispose() {
      // Only the mounted airframe is released by the parent traversal.
      for (const [name, geo] of Object.entries(parts.bodies)) if (name !== wing) geo.dispose();
      lamp.dispose();
      amber.dispose();
      green.dispose();
    },
  };
}
