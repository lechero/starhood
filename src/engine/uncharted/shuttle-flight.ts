import { AdditiveBlending, Group, Mesh, Quaternion, Sprite, SpriteMaterial, Vector3, type Texture } from 'three';
import { enclosed, type Berth } from '../../lib/flight/ship-docking';
import { hullPose } from '../../lib/flight/steering';
import { captainOf, returnPort } from '../../lib/uncharted/captains';
import { manifestOf, shuttleFlight, type ShuttleFlight, type Trip } from '../../lib/uncharted/shuttle-flight';
import type { Game } from '../../lib/uncharted/types';
import { HullBuilder } from '../aurora/mesh';
import { makeCapital } from '../capital-model';
import { fleetKey, fleetPositions } from '../capitals';
import { amber, ice, navy, silver } from '../classes/kit';
import { magpieMetresPerUnit } from '../classes/magpie';
import { armContacts, assignedDock } from '../docking';
import { facilityKey, facilityPositions, orbitQuarter, stationOf } from '../facilities';
import { hullMaterial } from '../hull-material';
import { makeStation, type StationPier } from '../orbital-station';
import type { Tender, TenderFrame } from '../player-hull';
import { onCradlePath } from './cradles';
import { ease, makeLanding } from './shuttle-dock';
import { makeShuttle } from './lark';

const up = new Vector3(0, 0, 1);
interface Fix { position: Vector3; quaternion: Quaternion }

function cradle(i: number, t: number, ship: Fix, keel: number) {
  const { at, heading } = onCradlePath(i, 'launch', t);
  const position = new Vector3(...at).multiplyScalar(magpieMetresPerUnit);
  position.x += keel;
  return {
    position: position.applyQuaternion(ship.quaternion),
    quaternion: ship.quaternion.clone().multiply(new Quaternion().setFromAxisAngle(up, heading)),
  };
}

function apron(pad: Fix, t: number) {
  const position = new Vector3(-12 * t * t, -28 * t * t, 14 * t).applyQuaternion(pad.quaternion);
  return { position: position.add(pad.position), quaternion: pad.quaternion };
}

// Separate the last metres from the orbital arc. Otherwise a ship coming in
// from thousands of kilometres away docks in the space of a single frame.
export function crossing(a: Fix, b: Fix, centre: Vector3, t: number): Fix {
  const start = apron(a, ease(t / .23));
  const end = apron(b, ease((1 - t) / .23));
  const leg = Math.max(0, Math.min(1, (t - .23) / .54));
  // Hold a distant contact in sight as it shrinks from a hull to a point.
  const u = leg < .5 ? .5 * (2 * leg) ** 6 : 1 - .5 * (2 - 2 * leg) ** 6;
  if (!u) return start;
  if (u === 1) return end;
  const quaternion = a.quaternion.clone().slerp(b.quaternion, u);
  const distance = start.position.distanceTo(end.position);
  if (distance < 5000) return { position: start.position.lerp(end.position, u), quaternion };
  // Follow the shorter arc about the planet, never a chord through it.
  const from = start.position.sub(centre);
  const to = end.position.sub(centre);
  const radius = from.length() * (1 - u) + to.length() * u;
  const turn = new Quaternion().setFromUnitVectors(from.normalize(), to.normalize());
  const position = from.applyQuaternion(new Quaternion().slerp(turn, u)).multiplyScalar(radius).add(centre);
  return { position, quaternion };
}

function route(f: ShuttleFlight, launch: Fix, pickup: Fix, delivery: Fix, centre: Vector3) {
  switch (f.phase) {
    case 'launch': case 'recovery': return launch;
    case 'approach': return crossing(launch, pickup, centre, f.t);
    case 'pickup': return pickup;
    case 'loaded': return crossing(pickup, delivery, centre, f.t);
    case 'delivery': return delivery;
    case 'return': return crossing(delivery, launch, centre, f.t);
  }
}

// A service arm from the landing stage to the parent hull, in metres.
function arm(length: number) {
  const b = new HullBuilder();
  for (const z of [-3.6, -1.6]) b.box(-2, length / 2 + 8, z, 3.2, length, .68, navy);
  for (const x of [-3, -1]) b.box(x, length / 2 + 8, -2.6, .7, length, 2, silver);
  const n = Math.min(60, Math.ceil(length / 6));
  for (let i = 0; i < n; i++) {
    const y = 8 + length * i / n;
    b.box(-2, y, -2.6, 3.5, .92, 3.2, amber);
    b.box(-2, y, -.95, 2.4, .44, .14, ice, 1.4);
  }
  return b.geometry();
}

interface Scene {
  frame: TenderFrame;
  ring: ReturnType<TenderFrame['status']['orbitFor']>;
  centre: Vector3;
  /** From the camera's own space to metres about the formation. */
  local: (v: Vector3) => Vector3;
}
/** One end of a run. Its landing stage hangs on a ship, or below the arm of a station. */
interface Stop {
  landing: ReturnType<typeof makeLanding>;
  /** Put the stage in its place for this moment. False when there is no such place in this orbit. */
  place(scene: Scene): boolean;
  /** Draw what it hangs on, if nobody else does. */
  show(scene: Scene, boat: Vector3): void;
  dispose(): void;
}

function shipStop(root: Group, dot: Texture, skin: ReturnType<typeof hullMaterial>, key: string, lane: number, fare: boolean): Stop | undefined {
  const client = captainOf(key);
  if (!client) return;
  const { span } = client.ship;
  const landing = makeLanding(skin, fare, 0xe18032);
  const offset = Math.max(34, span * .29);
  landing.root.add(new Mesh(arm(offset - 8), skin));
  root.add(landing.root);
  let hull: ReturnType<typeof makeCapital> | undefined;
  let pose = new Quaternion(), at = new Vector3(), here = false;
  return {
    landing,
    place({ frame, ring, centre, local }) {
      const fleet = fleetPositions(frame.status, ring).find((p) => fleetKey(p.ship) === key);
      if (!fleet) return false;
      here = frame.company?.name === fleet.ship.name;
      const [x, y, z] = fleet.tangent;
      pose = hullPose(Math.atan2(y, x), Math.atan2(z, Math.hypot(x, y)), new Quaternion());
      at = here ? local(frame.company!.position) : new Vector3(...fleet.offset).multiplyScalar(1000).add(centre);
      landing.root.quaternion.copy(pose);
      landing.root.position.set(32 * lane, -offset, 0).applyQuaternion(pose).add(at);
      return true;
    },
    // Reuse the hull at a local rendezvous. Draw the distant contact only
    // when the shuttle is close enough to resolve it in the foreground.
    show({ frame }, boat) {
      const near = boat.distanceToSquared(landing.root.position) < (span + 9000) ** 2;
      if (!here && near && frame.focus) {
        if (!hull) {
          hull = makeCapital(client.ship, dot);
          root.add(hull.root);
        }
        hull.root.visible = true;
        hull.root.position.copy(at);
        hull.root.quaternion.copy(pose);
        hull.root.scale.setScalar(hull.metresPerModelUnit);
        hull.update('Hull', frame.dt, false);
      } else if (hull) hull.root.visible = false;
      landing.root.visible = here || near;
    },
    dispose() {
      hull?.dispose();
      landing.dispose();
    },
  };
}

/** Without a key it is the port itself: the berth she lies at, or the one this orbit returns to. */
function stationStop(root: Group, skin: ReturnType<typeof hullMaterial>, key: string | undefined, cradle: number, fare: boolean, pier?: StationPier): Stop {
  const landing = makeLanding(skin, fare, 0x219aa4);
  landing.root.add(new Mesh(arm(56), skin));
  const post = new HullBuilder();
  post.box(-2, 63, 31, 3.8, 3.8, 68, silver);
  post.box(-2, 61, 31, .75, .4, 66, ice, .45);
  post.box(-22, 63, 63, 41, 3.8, 3.8, silver);
  landing.root.add(new Mesh(post.geometry(), skin));
  root.add(landing.root);
  let yard: ReturnType<typeof makeStation> | undefined;
  let pose = new Quaternion(), hub = new Vector3(), here = false;
  let port: ReturnType<typeof returnPort>, dock: Berth;
  return {
    landing,
    place({ frame: { status, station }, ring, centre, local }) {
      const mine = status.local?.port;
      port = (key ? stationOf(key) : undefined) ?? mine ?? returnPort(status.reference);
      const site = facilityPositions(status, ring).find((p) => p.port.slot === port.slot);
      if (!site) return false;
      // The station she is docked at stands in the scene already.
      const docked = !key || (!!mine && facilityKey(mine) === key);
      here = docked && !!station;
      const [x, y, z] = orbitQuarter(ring, site.offset);
      pose = here ? station!.quaternion.clone() : hullPose(Math.atan2(y, x), Math.atan2(z, Math.hypot(x, y)), new Quaternion());
      hub = here ? local(station!.position) : new Vector3(...site.offset).multiplyScalar(1000).add(centre);
      // The Wren pads hang below the booked arm, clear of the other ships.
      dock = (docked ? status.local?.dock : undefined) ?? assignedDock(port, status.docks, true);
      const [ax, ay, az] = armContacts[enclosed(dock) ? 'arm-a' : dock];
      landing.root.quaternion.copy(pose);
      landing.root.position.set(ax + 42 + 32 * cradle, ay - 51, az - 65).applyQuaternion(pose).add(hub);
      return true;
    },
    show({ frame }, boat) {
      const near = boat.distanceToSquared(landing.root.position) < 9000 ** 2;
      if (!here && near && frame.focus) {
        if (!yard) {
          yard = makeStation({ twinArms: true, pier });
          root.add(yard.mesh);
        }
        yard.show(port, dock, frame.status.state.elapsed);
        yard.mesh.visible = true;
        yard.mesh.quaternion.copy(pose);
        yard.mesh.position.copy(hub);
      } else if (yard) yard.mesh.visible = false;
      landing.root.visible = here || near;
    },
    dispose() {
      yard?.dispose();
      landing.dispose();
    },
  };
}

function sortie(formation: Group, dot: Texture, trip: Trip, keel: number, lark: boolean, pier?: StationPier) {
  const manifest = manifestOf(trip);
  const root = new Group();
  // Separate approach lanes, even if two bookings use the same captain.
  const lane = [0, -1, 1, -2][trip.cradle];
  const skin = hullMaterial();
  const fare = trip.kind === 'Fare';
  /** A run of the port goes between it and the client. Any other names both of its ends. */
  const stop = (key: string | undefined) => captainOf(key) ? shipStop(root, dot, skin, key!, lane, fare) : stationStop(root, skin, key, trip.cradle, fare, pier);
  const named = !!manifest.from && !!manifest.to;
  if (!named && !captainOf(manifest.captain)) return;
  const pickup = stop(named ? manifest.from : manifest.inbound ? manifest.captain : undefined)!;
  const delivery = stop(named ? manifest.to : manifest.inbound ? undefined : manifest.captain)!;
  root.name = 'Shuttle ' + (trip.cradle + 1);
  formation.add(root);
  const wren = makeShuttle(skin);
  root.add(wren.root);

  const plume = new SpriteMaterial({ map: dot, color: 0x72e7ff, blending: AdditiveBlending, depthWrite: false });
  const jets = new Group();
  for (const x of [3.45, -8.4]) for (const y of [-4.05, 4.05]) {
    const jet = new Sprite(plume);
    jet.position.set(x, y, -1.25);
    jet.scale.set(1.7, 2.7, 1);
    jets.add(jet);
  }
  root.add(jets);

  let eye: TenderFrame['input'] | undefined;
  let zoom = 1;
  function follow(frame: TenderFrame, flight: ShuttleFlight) {
    const { camera, origin, width, height, input, focal } = frame;
    const { phase, t } = flight;
    const unit = formation.scale.x;
    const dock = phase === 'pickup' || phase === 'delivery' ? 1 :
      phase === 'approach' ? ease((t - .74) / .26) :
      phase === 'loaded' ? ease((Math.abs(t - .5) - .24) / .26) :
      phase === 'return' ? ease(1 - t / .26) : 0;
    const home = phase === 'launch' ? 1 - ease(t) : phase === 'recovery' ? ease(t) : 0;
    eye ??= { azimuth: input.azimuth, polar: input.polar };
    const angle = input.azimuth - eye.azimuth - .62 + dock * (fare ? 1.44 : .22);
    const pitch = Math.max(-1.35, Math.min(1.35, eye.polar - input.polar + .31 - home * .58 + dock * (fare ? .04 : -.36)));
    const metres = (32 + home * 14 - dock * (fare ? 17 : 6)) * zoom;
    const range = metres * focal / Math.min(width, height * 1.24);
    const { position, quaternion } = wren.root;
    const target = new Vector3(-dock * (fare ? 5 : 2), -dock * (fare ? 4.8 : 3.5), -dock * (fare ? 0 : 2.4));
    const view = new Vector3(Math.sin(angle) * Math.cos(pitch), -Math.cos(angle) * Math.cos(pitch), Math.sin(pitch));
    target.applyQuaternion(quaternion).add(position).multiplyScalar(unit).add(formation.position);
    camera.position.copy(view).applyQuaternion(quaternion).multiplyScalar(range * unit).add(target);
    const oldUp = camera.up.clone();
    camera.up.copy(up).applyQuaternion(quaternion);
    camera.lookAt(target);
    camera.up.copy(oldUp);
    camera.near = unit * .24;
    camera.setViewOffset(width, height, 0, height < 500 && width > height ? 24 : 38, width, height);
    origin.addScaledVector(position, .001);
  }

  function update(frame: TenderFrame) {
    const { status } = frame;
    const ring = status.orbitFor(status.reference);
    const centre = new Vector3(...ring.position).sub(new Vector3(...status.state.position)).multiplyScalar(1000);
    const local = (v: Vector3) => v.clone().sub(formation.position).divideScalar(formation.scale.x);
    const scene: Scene = { frame, ring, centre, local };
    if (!pickup.place(scene) || !delivery.place(scene)) return false;
    const flight = shuttleFlight(trip, status.state.elapsed);
    const { phase, t } = flight;
    const home = cradle(trip.cradle, phase === 'launch' ? t : phase === 'recovery' ? 1 - t : 1, frame.ship, keel);
    const fix = route(flight, home, pickup.landing.root, delivery.landing.root, centre);
    wren.root.position.copy(fix.position);
    wren.root.quaternion.copy(fix.quaternion);
    wren.load(lark ? 'lark' : fare ? 'cabin' : phase === 'loaded' ? flight.pods === 2 ? 'two' : 'one' : 'empty');
    for (const pod of wren.pods) {
      pod.position.set(0, 0, 0);
      pod.quaternion.identity();
    }
    pickup.landing.service(flight, wren, true);
    delivery.landing.service(flight, wren, false);
    jets.visible = phase !== 'pickup' && phase !== 'delivery';
    jets.position.copy(fix.position);
    jets.quaternion.copy(fix.quaternion);

    for (const end of [pickup, delivery]) end.show(scene, fix.position);
    if (frame.focus) follow(frame, flight);
    else {
      eye = undefined;
      zoom = 1;
    }
    return true;
  }
  return {
    update, root, since: trip.since,
    zoom(factor: number) {
      if (!eye) return false;
      zoom = Math.max(.48, Math.min(2.6, zoom * factor));
      return true;
    },
    dispose() {
      root.removeFromParent();
      pickup.dispose();
      delivery.dispose();
      wren.dispose();
      skin.dispose();
      plume.dispose();
    },
  };
}

export function makeShuttleFlight(dot: Texture, keel: number, pier?: StationPier): Tender {
  const root = new Group();
  root.visible = false;
  const fleet = new Map<number, NonNullable<ReturnType<typeof sortie>>>();
  let followed: ReturnType<typeof sortie>;
  return {
    root,
    update(frame) {
      const { shuttle, craft } = (frame.game as Game | undefined) ?? {};
      const runs = shuttle?.runs ?? [];
      followed = undefined;
      for (const [cradle, boat] of fleet) {
        if (runs.some((r) => r.cradle === cradle && r.since === boat.since)) continue;
        boat.dispose();
        fleet.delete(cradle);
      }
      root.visible = false;
      const selected = frame.cradle ?? runs[0]?.cradle;
      for (const run of runs) {
        const boat = fleet.get(run.cradle) ?? sortie(root, dot, run, keel, craft?.[run.cradle]?.kind === 'lark', pier);
        if (!boat) continue;
        fleet.set(run.cradle, boat);
        const focus = frame.focus && run.cradle === selected;
        boat.root.visible = boat.update({ ...frame, focus });
        if (boat.root.visible) root.visible = true;
        if (focus) followed = boat;
      }
    },
    zoom: (factor) => followed?.zoom(factor) ?? false,
    dispose() {
      for (const boat of fleet.values()) boat.dispose();
      fleet.clear();
      followed = undefined;
    },
  };
}
