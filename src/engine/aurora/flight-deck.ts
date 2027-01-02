import { lanePhase, releaseTime } from './catapult';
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
import type { Vec3 } from '../../lib/astro/kepler';
import { plumeMaterial } from '../ship-effects';
import type { Wing } from '../../lib/flight/aurora/grid';
import { wingName } from '../capitals';
import { eagleParts, jets, makeEagle } from './eagles';
import { deckFreight } from './pod-rack';
import { doorEdge, laneDoor, liftPlatform, lockDoor } from './deck-markings';
import { makePetrel } from './petrel';
import { plating, sides } from './shell';
import { gold, HullBuilder, ice, slate } from './mesh';
import {
  apron,
  apronDeck,
  apronSpots,
  apronX,
  apronY,
  locks,
  deckScale,
  fighterDeck,
  fighterFeet,
  petrelFeet,
  fighterPadZ,
  parking,
  fighterY,
  launchTubes,
  lift as well,
  liftTop,
} from './airframes';
import type { Maneuver } from './flight-physics';
import type { DeckCraft } from './live-sortie';
import type { Seat } from './squadrons';
import { eaglePose, liftDrop, localTime, petrelPose, ramp, type Flights } from './sortie';

type Pose = Pick<ReturnType<Maneuver['pose']>, 'x' | 'y' | 'z' | 'yaw' | 'pitch' | 'bank'>;
function place(root: Group, p: Pose, scale: number) {
  root.position.set(p.x, p.y, p.z);
  root.rotation.set(p.bank, -p.pitch, p.yaw, 'ZYX');
  root.scale.setScalar(scale);
}

// One recovery lift a side: a 25 m platform that closes the shaft when it
// is up and carries an aircraft down to B deck.
function recoveryLift(material: Material, side: number) {
  const b = new HullBuilder();
  liftPlatform(b, side);
  const platform = new Mesh(b.geometry(), material);
  platform.name = 'Lift ' + (side < 0 ? 1 : 2);
  platform.position.set(well.x, side * well.y, liftTop);
  return {
    platform,
    // The fraction of the way down to B deck.
    update(lower: number) {
      platform.position.z = liftTop - lower * (liftTop - fighterDeck);
    },
  };
}

// The leaf of one spacecraft lock lowers into its sill for a tow, as sheet
// six has the doors do, and stays down through a combat recovery.
function lockLeaf(material: Material, n: number) {
  const lock = locks[n];
  const b = new HullBuilder();
  lockDoor(b, lock);
  const leaf = new Mesh(b.geometry(), material);
  leaf.name = 'Lock door ' + (n + 1);
  leaf.position.set(apron.fore - 0.32, lock.y, apronDeck + lock.h);
  return {
    leaf,
    update(open: number) {
      leaf.scale.z = 1 - 0.95 * open;
      leaf.position.z = apronDeck + lock.h * leaf.scale.z;
    },
  };
}

// The door over one launch tube lies flush in the bow plating. It draws
// aft under the deck before a shot and closes behind the aircraft, or
// stays back between the shots of a salvo.
export function slidingDoor(material: Material, side: number, lead: boolean) {
  const root = new Group();
  const tube = launchTubes[lead ? 0 : 1],
    // Far enough to draw the forward edge clear of the after one.
    span = Math.max(...tube.door.fore.map((x, i) => x - tube.door.aft[i])) + 0.15;
  const b = new HullBuilder();
  laneDoor(b, side, lead);
  const door = new Mesh(b.geometry(), material);
  door.name = 'Lane door ' + (lead ? 'A' : 'B') + (side < 0 ? 1 : 2);
  root.add(door);
  // A segmented shutter follows the rising crown into its pocket. A flat
  // translation would put the low end through the fighter at the breech.
  const panel = door.geometry.attributes.position;
  const relief = Array.from({ length: panel.count }, (_, i) =>
    panel.getZ(i) - plating(panel.getX(i), panel.getY(i)),
  );
  let previous = 0;
  // Capacitor banks light in sequence down the lane before the shot.
  const strip = new HullBuilder();
  strip.box(0, 0, 0, 0.6, 0.5, 0.05, ice, 2.4);
  const indicator = strip.geometry();
  const banks = Array.from({ length: 4 }, (_, i) => {
    const light = new Mesh(indicator, material);
    light.position.set(doorEdge(tube, 'aft', tube.y) + 0.9 + 1.5 * i, side * tube.y, tube.floor + 0.05);
    root.add(light);
    return light;
  });
  return {
    root,
    door,
    dispose() {
      door.geometry.dispose();
      indicator.dispose();
    },
    update(t: number, held = false) {
      const open = held ? 1 : ramp(t, 0.2, 0.28) * (1 - ramp(t, 0.42, 0.5));
      if (open !== previous) {
        previous = open;
        door.position.set(-span * open, 0, -0.1 * ramp(open, 0, 0.08));
        for (let i = 0; i < panel.count; i++)
          panel.setZ(i, plating(panel.getX(i) + door.position.x, panel.getY(i)) + relief[i]);
        panel.needsUpdate = true;
        door.geometry.computeVertexNormals();
        door.geometry.computeBoundingSphere();
      }
      for (const [i, lamp] of banks.entries()) {
        const start = 0.255 + i * 0.012;
        lamp.scale.x = ramp(t, start, start + 0.018) * (1 - ramp(t, start + 0.09, start + 0.114));
        lamp.visible = lamp.scale.x > 0.001;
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
    const burn = (power: number, time: number) => {
      jet.visible = glow.visible = power > 0.003;
      jet.material.uniforms.power.value = Math.sqrt(power);
      jet.material.uniforms.phase.value = time * 5;
      jet.material.uniforms.reach.value = main ? 113 : 58;
      glow.scale.setScalar((main ? 5.4 : 2.4) * Math.sqrt(power));
    };
    const move = (...to: Vec3) => void (jet.position.set(...to), glow.position.set(...to));
    return Object.assign(burn, { move });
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
    // The jets of a fighter sit where the type on deck has them: see eagles.ts.
    let fitted: Wing | undefined;
    return (p: ReturnType<Maneuver['pose']>, time: number) => {
      if (!pods && fitted !== wing) {
        fitted = wing;
        for (const [i, nozzle] of outlets.entries())
          for (const [name, [x, y, z]] of Object.entries(jets[wing]) as [keyof typeof nozzle, Vec3][])
            nozzle[name]?.move(x, sides[i] * y, z);
      }
      const single = !pods && !jets[wing].main[1];
      for (const [i, nozzle] of outlets.entries()) {
        nozzle.main(single && i ? 0 : p.thrust, time);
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
    const lights = new Group();
    lights.add(shade, ...markers, ...clamps, ...guide);
    root.add(lights);
    return (
      p: Pick<Pose, 'x' | 'y' | 'z'>,
      local: number,
      outbound: boolean,
      time: number,
      { offset = 0, absent = false, clamp: holds = true, at = x } = {},
    ) => {
      lights.position.x = at - x;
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
        clamp.visible = holds && !absent && lock > 0.002;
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
      const fade = 1 - ramp(gap + Math.abs(p.x - at) + Math.abs(p.y - y), 1, 10);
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
  // Both Eagles of a side come home to the same lift, one after the other.
  const lifts = sides.map((side) => {
    const lift = recoveryLift(material, side);
    const beacon = pad(well.x, side * well.y, liftTop + 0.012, 3.5, 3.4);
    root.add(lift.platform);
    return { ...lift, beacon, side };
  });
  const fighters = sides.flatMap((side) =>
    [true, false].map((lead) => {
      const escort = makeEagle(parts, material);
      const spare = makeEagle(parts, material);
      escort.root.name = 'Eagle ' + (lead ? 'Alpha' : 'Bravo') + (side < 0 ? ' 1' : ' 2');
      spare.root.name = 'Reserve ' + escort.root.name;
      spare.root.scale.setScalar(deckScale(wing));
      spare.root.position.set(parking(wing).reserveX(lead), side * fighterY, fighterPadZ(wing));
      spare.rig(1, 0);
      const fire = engines(escort.root);
      const lights = pad(parking(wing).fighterX(lead), side * fighterY, fighterDeck + 0.012, 3.2, 3.4);
      const lift = lifts[side < 0 ? 0 : 1];
      const door = slidingDoor(material, side, lead);
      root.add(escort.root, spare.root, door.root);
      return { escort, spare, lead, side, fire, lights, lift, door, airborne: false, salvo: false };
    }),
  );
  const shuttles = sides.map((side) => {
    const ship = makePetrel(material);
    ship.root.name = side < 0 ? 'Petrel 01' : 'Petrel 02';
    const fire = engines(ship.root, ship.pods);
    const lights = pad(apronX, side * apronY, apronDeck + 0.018, 8.3, 4.2, true);
    root.add(ship.root);
    return { ship, side, fire, lights, airborne: false };
  });
  // A carrier deck that flies squadrons draws each deployed fighter from
  // this pool, made as it is needed. The wing on its stands is the cutaway's.
  const wingPool: {
    escort: ReturnType<typeof makeEagle>;
    fire: ReturnType<typeof engines>;
    airborne: boolean;
    seat?: Seat;
  }[] = [];
  // Every airframe the camera or a chart may follow, by the name on its root.
  const tracked: { flight: { airborne: boolean; seat?: Seat }; root: Group; fighter: boolean }[] = [
    ...fighters.map((flight) => ({ flight, root: flight.escort.root, fighter: true })),
    ...shuttles.map((flight) => ({ flight, root: flight.ship.root, fighter: false })),
  ];
  function seat(i: number) {
    if (!wingPool[i]) {
      const escort = makeEagle(parts, material);
      escort.equip(wing);
      escort.root.visible = false;
      root.add(escort.root);
      wingPool[i] = { escort, fire: engines(escort.root), airborne: false };
      tracked.push({ flight: wingPool[i], root: escort.root, fighter: true });
    }
    return wingPool[i];
  }
  const rest = { x: 0, y: 0, z: 0 };
  const spots = apronSpots.map((spot) => {
    const lights = pad(spot.x, spot.y, apronDeck + 0.016, 3, 2.9);
    // Dark and stowed on its own spot until a fighter is sent to it.
    lights(rest, 0, false, 0, { absent: true });
    return { spot, lights };
  });
  const gates = locks.map((_, n) => {
    const gate = lockLeaf(material, n);
    root.add(gate.leaf);
    return gate;
  });
  let squadron = false;
  // Lifts, lane doors, apron pads and locks follow whoever is using them.
  function fly(members: readonly DeckCraft[], visibility: number, time: number, combat = false) {
    for (const lift of lifts) {
      const users = members.filter((m) => m.side === lift.side && m.route === 'lift' && !m.outbound);
      lift.update(Math.max(0, ...users.filter((m) => m.stage === 'Lift down').map((m) => liftDrop(m.phase, false))));
      const next = users
        .filter((m) => (m.stage === 'Descent' || m.stage === 'Lift down') && m.phase < 0.835)
        .sort((a, b) => b.phase - a.phase)[0];
      lift.beacon(next?.pose ?? rest, next?.phase ?? 0, false, time, {
        offset: lift.platform.position.z - liftTop,
        absent: !next,
        clamp: false,
      });
    }
    for (const duty of fighters) {
      const { door, lead, side, lights, escort, spare } = duty;
      duty.airborne = false;
      // The fighter on the catapult owns the shutter, then the one who has
      // just left. Once a shot is away it stays back for as long as another
      // fighter is on her way to the same tube.
      const lane = members.filter((m) => m.side === side && m.second === !lead && m.outbound);
      const shot = lane.find((m) => m.stage === 'Catapult');
      const gone = lane
        .filter((m) => (m.stage === 'Clear bow' || m.stage === 'Form up') && m.phase < 0.5)
        .sort((a, b) => a.phase - b.phase)[0];
      const due = !!shot || lane.some((m) => m.stage === 'Standby' || m.stage === 'Transfer rail');
      if (!due) duty.salvo = false;
      else if (gone) duty.salvo = true;
      door.update((shot ?? gone)?.phase ?? 0, duty.salvo);
      lights(rest, 0, false, time, { absent: true });
      escort.root.visible = spare.root.visible = false;
    }
    for (const { spot, lights } of spots) {
      const user = members.find((m) => m.spot === spot && m.route === 'apron' && !m.outbound && !m.below);
      lights(user?.pose ?? rest, user?.phase ?? 0, false, time, { absent: !user, clamp: false });
    }
    for (const [n, gate] of gates.entries())
      gate.update(Math.max(Number(combat), ...members.filter((m) => m.spot?.lane === n).map((m) => m.doorway)));
    for (let i = 0; i < Math.max(members.length, wingPool.length); i++) {
      const live = members[i];
      if (!live) {
        wingPool[i].escort.root.visible = wingPool[i].airborne = false;
        wingPool[i].escort.root.name = '';
        continue;
      }
      const rig = seat(i);
      const p = live.pose;
      rig.airborne = live.airborne;
      rig.seat = live.seat;
      rig.escort.root.name = live.name;
      place(rig.escort.root, p, deckScale(wing));
      rig.escort.root.visible = !live.lost && !p.internal && (!live.airborne || visibility > 0);
      rig.escort.rig(p.gear, p.spread);
      rig.fire(p, time);
    }
  }
  const freight = new Map<number, ReturnType<typeof deckFreight>>();
  let battleLanes = false;
  let previousStands: Flights['stands'];
  let previousEagles: Flights['eagles'] | undefined,
    previousPetrels: Flights['petrels'] | undefined,
    previousAway = 0,
    previousVisibility = -1;
  return {
    root,
    fighters,
    shuttles,
    tracked,
    update(
      flights: Flights,
      visibility: number,
      model: Wing = 'eagle',
      battle?: { time: number; laneStart: readonly number[] },
    ) {
      if (wing !== model) {
        wing = model;
        previousEagles = undefined;
        for (const { escort } of wingPool) escort.equip(model);
        for (const { escort, spare, lead, side } of fighters) {
          escort.equip(model);
          spare.equip(model);
          spare.root.scale.setScalar(deckScale(wing));
          spare.root.position.set(parking(wing).reserveX(lead), side * fighterY, fighterPadZ(wing));
          escort.root.name = wingName[model] + ' ' + (lead ? 'Alpha' : 'Bravo') + (side < 0 ? ' 1' : ' 2');
          spare.root.name = 'Reserve ' + escort.root.name;
        }
      }
      const { eagles, petrels } = flights;
      const fighterTime = eagles.shared && eagles.live ? eagles.live.elapsed : eagles.time;
      const shuttleTime = petrels.shared && petrels.live ? petrels.live.elapsed : petrels.time;
      const gone = [
        flights.petrelAway || eagles.wing?.below?.[0],
        flights.secondAway || eagles.wing?.below?.[1],
      ];
      const away = Number(!!gone[0]) + 2 * Number(!!gone[1]);
      for (const { side, ship } of shuttles) {
        const count = side < 0 ? flights.pods : flights.secondPods;
        if (count && !freight.has(side)) {
          const rack = deckFreight();
          ship.root.add(rack.root);
          freight.set(side, rack);
        }
        freight.get(side)?.show(count ?? 0);
      }
      const flown = eagles.wing ? (eagles.live?.members.filter((m) => m.fighter) ?? []) : undefined;
      if (flown) {
        if (previousEagles !== eagles || previousVisibility !== visibility)
          fly(flown, visibility, fighterTime, eagles.wing!.combat);
        squadron = true;
      } else if (
        squadron ||
        previousEagles !== eagles ||
        previousStands !== flights.stands ||
        previousVisibility !== visibility ||
        battleLanes ||
        battle?.laneStart.length
      ) {
        if (squadron) {
          // Back to the four duty fighters of a replay: stow the pool and its gear.
          squadron = false;
          fly([], visibility, fighterTime);
        }
        battleLanes = !!battle?.laneStart.length;
        for (const lift of lifts) {
          // The lift serves whichever Eagle of its side is on it.
          const pair = [false, true].map(
            (second) => eagles.live?.member(lift.side, second).phase ?? localTime(eagles, 'eagles', second),
          );
          lift.update(
            Math.max(
              ...pair.map((t, i) => liftDrop(t, eagles.live?.member(lift.side, !!i).outbound ?? eagles.outbound)),
            ),
          );
          const t = pair[0] < 0.835 ? pair[0] : pair[1];
          const p =
            eagles.live?.member(lift.side, t !== pair[0]).pose ??
            eaglePose(lift.side, t === pair[0], t, eagles.outbound, wing);
          lift.beacon(p, t, false, fighterTime, {
            offset: lift.platform.position.z - liftTop,
            absent: (eagles.live?.member(lift.side, t !== pair[0]).outbound ?? eagles.outbound) || t >= 0.835,
            clamp: false,
          });
        }
        const { stands, fighterX, reserveX } = parking(wing);
        for (const fighter of fighters) {
          const { escort, spare, lead, side, fire, lights, door } = fighter;
          const manned = (x: number) =>
            flights.stands?.[stands.findIndex((s) => s.flying && s.side === side && s.x === x)] ?? true;
          spare.root.visible = manned(reserveX(lead));
          const live = eagles.live?.member(side, !lead);
          const outbound = live?.outbound ?? eagles.outbound;
          const t = live?.phase ?? localTime(eagles, 'eagles', !lead);
          const p = live?.pose ?? eaglePose(side, lead, t, outbound, wing);
          const launch = side < 0 ? battle?.laneStart[Number(!lead)] : undefined;
          const age = launch === undefined ? undefined : battle!.time - launch;
          door.update(
            age !== undefined
              ? lanePhase(Math.min(age, releaseTime)) + Math.max(0, age - releaseTime) * 0.18
              : outbound
                ? t
                : 0,
          );
          const airborne = outbound ? ramp(t, 0.34, 0.5) : 1 - ramp(t, 0.55, 0.72);
          fighter.airborne = live?.airborne ?? airborne > 0;
          place(escort.root, p, deckScale(wing));
          escort.root.visible =
            !eagles.lost?.includes(escort.root.name) &&
            (outbound || t < 1 || manned(fighterX(lead))) &&
            launch === undefined &&
            !p.internal &&
            (!fighter.airborne || visibility > 0);
          escort.rig(p.gear, p.spread);
          fire(p, fighterTime);
          lights(p, t, outbound, fighterTime, { at: fighterX(lead) });
        }
      }
      if (previousPetrels !== petrels || previousVisibility !== visibility || previousAway !== away)
        for (const shuttle of shuttles) {
          const { ship, side, fire, lights } = shuttle;
          const live = petrels.live?.member(side, side > 0);
          const outbound = live?.outbound ?? petrels.outbound;
          const t = live?.phase ?? localTime(petrels, 'petrels', side > 0);
          const p = live?.pose ?? petrelPose(side, t, outbound);
          const airborne = outbound ? ramp(t, 0.1, 0.36) : 1 - ramp(t, 0.56, 0.9);
          shuttle.airborne = live?.airborne ?? airborne > 0;
          place(ship.root, p, deckScale('petrel'));
          const absent = gone[side < 0 ? 0 : 1];
          ship.root.visible =
            !petrels.lost?.includes(ship.root.name) && !absent && (!shuttle.airborne || visibility > 0);
          ship.rig(p.gear, p.tilt);
          fire(p, shuttleTime);
          lights(p, t, outbound, shuttleTime, { absent });
        }
      previousEagles = eagles;
      previousStands = flights.stands;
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
