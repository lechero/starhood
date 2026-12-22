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
import { landingMark } from './deck-markings';
import { makePetrel } from './petrel';
import { launchTubes, sides } from './shell';
import { bronze, gold, HullBuilder, ice, navy, silver, slate, steel } from './mesh';
import {
  apronDeck,
  apronX,
  apronY,
  deckScale,
  fighterDeck,
  fighterFeet,
  petrelFeet,
  fighterPadZ,
  fighterX,
  fighterY,
  reserveX,
} from './airframes';
import type { Maneuver } from './flight-physics';
import { eaglePose, liftDrop, localTime, petrelPose, ramp, type Flights } from './sortie';

type Pose = Pick<ReturnType<Maneuver['pose']>, 'x' | 'y' | 'z' | 'yaw' | 'pitch' | 'bank'>;
function place(root: Group, p: Pose, scale: number) {
  root.position.set(p.x, p.y, p.z);
  root.rotation.set(p.bank, -p.pitch, p.yaw, 'ZYX');
  root.scale.setScalar(scale);
}

function elevator(material: Material, side: number, lead: boolean) {
  const root = new Group();
  const x = fighterX(lead),
    y = side * fighterY;
  const b = new HullBuilder();
  b.box(0, 0, -0.08, 8.94, 7.72, 0.34, steel);
  b.box(0, 0, 0.082, 8.7, 7.6, 0.164, navy);
  b.box(0, 0, 0.17, 6.69, 5.67, 0.02, slate);
  for (const s of sides) {
    b.box(0, s * 3.55, 0.22, 5, 0.21, 0.08, silver);
    for (const a of sides) {
      b.box(a * 3.74, s * 2.7, 0.204, 0.185, 1.3, 0.04, gold, 0.5);
      b.box(a * 3.25, s * 3.34, 0.204, 1.15, 0.12, 0.04, gold, 0.5);
    }
    b.box(s * 3.14, 0, 0.192, 0.053, 5.65, 0.012, navy);
  }
  landingMark(b, 0, 0, 0.18, lead ? 2 : 1);
  const platform = new Mesh(b.geometry(), material);
  root.add(platform);
  const slot = launchTubes[lead ? 0 : 1];
  // Capacitor banks light in sequence as the transfer rail reaches the bow.
  const strip = new HullBuilder();
  for (const s of sides) strip.box(0, s * 1.14, 0, 0.33, 0.62, 0.042, ice, 2.4);
  const indicator = strip.geometry();
  const banks = Array.from({ length: 4 }, (_, i) => {
    const light = new Mesh(indicator, material);
    light.position.set(slot.x - 0.56 - 0.86 * (3 - i), side * slot.y, slot.z + 1.739);
    root.add(light);
    return light;
  });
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
    get offset() {
      return platform.position.z - (fighterDeck - 0.18);
    },
    update(t: number) {
      const lower = liftDrop(t) * (1 - ramp(t, 0.356, 0.481));
      platform.position.set(x, y, fighterDeck - 0.18 - lower);
      const sealed = ramp(t, 0.14, 0.187) * (1 - ramp(t, 0.283, 0.35));
      const open = ramp(t, 0.24, 0.316) * (1 - ramp(t, 0.38, 0.454));
      for (const [i, lamp] of banks.entries()) {
        const start = 0.258 + i * 0.02;
        lamp.scale.x = ramp(t, start, start + 0.018) * (1 - ramp(t, start + 0.09, start + 0.114));
        lamp.visible = lamp.scale.x > 0.001;
      }
      for (const { s, hatch, shutter } of panels) {
        hatch.visible = sealed > 0.0001;
        hatch.position.set(x, y + s * (3.95 - 1.975 * sealed), 6.501);
        hatch.scale.y = sealed;
        shutter.visible = open < 0.9999;
        shutter.position.set(slot.x + 0.28, side * slot.y + s * 0.8 * (1 + open), slot.z);
        shutter.scale.set(1, (1.6 / 2.526) * (1 - open), 2.4 / 3.8);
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
  // Paint light pools parallel to the pad so a low tracking shot never
  // clips the lower half of a billboard through the flight deck.
  const pool = (color: number) =>
    new MeshBasicMaterial({
      map: dot,
      color,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    });
  const blue = pool(0x50cfff),
    green = pool(0x42ffbc),
    amber = pool(0xff8125);
  const plume = new PlaneGeometry(1, 1, 1, 20);
  const plane = new PlaneGeometry();
  function engine(
    parent: Object3D,
    x: number,
    y: number,
    z: number,
    axis: 'main' | 'retro' | 'up' | 'down' | 'side' = 'main',
  ) {
    const jet = new Mesh(plume, plumeMaterial(true));
    const main = axis === 'main';
    jet.scale.setScalar(main ? 0.143 : 0.068);
    const quarter = Math.PI / 2;
    if (axis === 'up' || axis === 'down') jet.rotation.x = axis === 'up' ? -quarter : quarter;
    else if (axis === 'side') jet.rotation.z = y < 0 ? Math.PI : 0;
    else jet.rotation.z = main ? quarter : -quarter;
    jet.position.set(x, y, z);
    jet.frustumCulled = false;
    const glow = new Sprite(lamp);
    glow.position.copy(jet.position);
    parent.add(jet, glow);
    return (power: number, time: number) => {
      jet.visible = glow.visible = power > 0.003;
      jet.material.uniforms.power.value = Math.sqrt(power);
      jet.material.uniforms.phase.value = time * 5;
      jet.material.uniforms.reach.value = main ? 113 : 58;
      glow.scale.setScalar((main ? 5.4 : 2.4) * Math.sqrt(power));
    };
  }
  // The same local force components drive the exhaust in both the flight
  // reel and the freight viewer, including the braking and attitude jets.
  function engines(body: Group, pods?: Mesh[]) {
    const outlets = sides.map((s, i) => ({
      main: pods ? engine(pods[i], -1.72, 0, 0) : engine(body, -6.48, s * 1.72, 0),
      lift: pods ? undefined : engine(body, -2.16, s * 1.73, -1.03, 'up'),
      down: pods ? engine(body, -1, s * 0.87, 1.4, 'down') : engine(body, -2.5, s * 1.72, 1.2, 'down'),
      retro: pods ? engine(body, 2.72, s * 1.49, -0.02, 'retro') : engine(body, 3.54, s * 0.72, -0.16, 'retro'),
      side: pods ? engine(body, 2.31, s * 1.56, 0, 'side') : engine(body, -1.55, s * 2.98, 0.28, 'side'),
    }));
    return (p: ReturnType<Maneuver['pose']>, time: number) => {
      for (const [i, nozzle] of outlets.entries()) {
        nozzle.main(p.thrust, time);
        nozzle.lift?.(p.lift, time);
        nozzle.down(p.down, time);
        nozzle.retro(p.brake, time);
        nozzle.side(Math.max(0, -sides[i] * p.lateral), time);
      }
    };
  }
  // Contact patches stay on their own pad while the aircraft rises.
  function pad(x: number, y: number, z: number, w: number, h: number, shuttle = false) {
    const shade = new Mesh(
      plane,
      new MeshBasicMaterial({ map: dot, color: 0x020811, transparent: true, depthWrite: false }),
    );
    shade.position.set(x, y, z);
    const markers = [-1, 1].flatMap((s) =>
      sides.map((a) => {
        const light = new Mesh(plane, amber);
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
        const light = new Mesh(plane, blue);
        light.position.set(x + w * (i - 2.5) * 0.136, y + s * h * 0.39, z + 0.067);
        return light;
      }),
    );
    root.add(shade, ...markers, ...clamps, ...guide);
    return (
      p: Pick<Pose, 'x' | 'y' | 'z'>,
      local: number,
      outbound: boolean,
      time: number,
      { offset = 0, absent = false } = {},
    ) => {
      const active = !absent && local > 0 && local < 1 && (outbound ? local < (shuttle ? 0.31 : 0.24) : local > 0.46);
      const lock = outbound ? 1 - ramp(local, 0, 0.052) : ramp(local, shuttle ? 0.904 : 0.956, 1);
      const scale = deckScale(shuttle ? 'petrel' : wing);
      const grip = scale * (shuttle ? 1.24 : 2.06);
      shade.position.z = z + offset;
      for (const [i, clamp] of clamps.entries()) {
        clamp.position.set(
          x - scale * (shuttle ? 3.34 : 2.95),
          y + sides[i] * (h * 0.427 - lock * (h * 0.427 - grip)),
          z + offset,
        );
        clamp.visible = !absent && lock > 0.002;
        clamp.scale.set(scale * 1.4, scale * 1.2, scale * lock * 1.7);
      }
      for (const [i, light] of guide.entries()) {
        const wave = (time * 1.6) % 1;
        light.visible = active;
        light.position.z = z + offset + 0.067;
        light.material = lock > 0.3 ? green : blue;
        light.scale.setScalar(lock > 0.3 ? 1.06 : 0.34 + 1.23 * Math.max(0, 1 - 4 * Math.abs(wave - (i % 6) / 6)));
      }
      const gap = Math.max(0, p.z - shade.position.z - scale * (shuttle ? petrelFeet : fighterFeet));
      const fade = 1 - ramp(gap + Math.abs(p.x - x) + Math.abs(p.y - y), 1, 10);
      shade.visible = !absent && fade > 0;
      shade.material.opacity = 0.92 * fade;
      const shadow = scale * (1 + 0.13 * gap);
      shade.scale.set((shuttle ? 19 : 21) * shadow, (shuttle ? 9 : 15) * shadow, 1);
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
      spare.root.scale.setScalar(deckScale(wing));
      spare.root.position.set(reserveX(lead), side * fighterY, fighterPadZ(wing));
      spare.rig(1, 0);
      const fire = engines(escort.root);
      const lights = pad(fighterX(lead), side * fighterY, fighterDeck + 0.012, 4.7, 3.85);
      const lift = elevator(material, side, lead);
      root.add(escort.root, spare.root, lift.root);
      return { escort, spare, lead, side, fire, lights, lift, airborne: false };
    }),
  );
  const shuttles = sides.map((side) => {
    const ship = makePetrel(material);
    ship.root.name = side < 0 ? 'Petrel 01' : 'Petrel 02';
    const fire = engines(ship.root, ship.pods);
    const lights = pad(apronX, side * apronY, apronDeck + 0.018, 8.3, 4.55, true);
    root.add(ship.root);
    return { ship, side, fire, lights, airborne: false };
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
        previousEagles = undefined;
        for (const { escort, spare, lead, side } of fighters) {
          escort.equip(model);
          spare.equip(model);
          spare.root.scale.setScalar(deckScale(wing));
          spare.root.position.z = fighterPadZ(wing);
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
          const { escort, lead, side, fire, lights, lift } = fighter;
          const t = localTime(eagles, 'eagles', !lead);
          const p = eaglePose(side, lead, t, eagles.outbound, wing);
          lift.update(eagles.outbound ? t : 0);
          const airborne = eagles.outbound ? ramp(t, 0.337, 0.5) : 1 - ramp(t, 0.58, 0.82);
          fighter.airborne = airborne > 0;
          place(escort.root, p, deckScale(wing));
          escort.root.visible = !p.internal && (!fighter.airborne || visibility > 0);
          escort.rig(p.gear, p.spread);
          fire(p, eagles.time);
          lights(p, t, eagles.outbound, eagles.time, { offset: lift.offset });
        }
      if (previousPetrels !== petrels || previousVisibility !== visibility || previousAway !== away)
        for (const shuttle of shuttles) {
          const { ship, side, fire, lights } = shuttle;
          const t = localTime(petrels, 'petrels', side > 0);
          const p = petrelPose(side, t, petrels.outbound);
          const airborne = petrels.outbound ? ramp(t, 0.1, 0.36) : 1 - ramp(t, 0.56, 0.9);
          shuttle.airborne = airborne > 0;
          place(ship.root, p, deckScale('petrel'));
          const absent = side < 0 ? flights.petrelAway : flights.secondAway;
          ship.root.visible = !absent && (!shuttle.airborne || visibility > 0);
          ship.rig(p.gear, p.tilt);
          fire(p, petrels.time);
          lights(p, t, petrels.outbound, petrels.time, { absent });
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
      blue.dispose();
      amber.dispose();
      green.dispose();
    },
  };
}
