import {
  AdditiveBlending,
  BufferAttribute,
  ConeGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  ShaderMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
  type BufferGeometry,
  type Object3D,
  type Texture,
} from 'three';
import { HullBuilder } from '../aurora/mesh';
import { green, navy } from '../classes/kit';
import { magpieCradleRig, magpieMetresPerUnit } from '../classes/magpie';
import { partsGeometry } from '../fitting/mount';
import { hullGeometry, hullMaterial } from '../hull-material';
import type { EngineId } from '../../lib/uncharted/types';
import type { DriveLook, PlayerHull, PlayerHullSpec } from '../player-hull';
import { makeColliderLoop } from './collider-loop';
import { makeEarthRing, ringParts } from './earth-ring';
import { createRealSky } from '../real-sky';
import { powerUniforms } from '../aurora/power-lights';
import { classShip, magpieStart } from '../../lib/fitting/class-frames';
import { loadoutOf } from '../../lib/fitting/locker';
import { displayDesign, registry } from '../../lib/flight/registry';
import { shipModel } from '../../lib/flight/ship-model';
import { mixedLoad } from '../../lib/uncharted/pods';
import { magpie } from '../../lib/uncharted/ship';
import { cargoDeck } from './cargo-handling';
import { companyHull } from './company-hull';
import { crawlerAt } from './engine-parts';
import { cradleCount, flightSeconds, onCradleFlight, windfallCradles } from './cradles';
import { burnOf, withoutBells } from './engine-bells';
import { bellShutters, nameBoards, ventAt, ventWay, windfallDamage, windfallDress } from './windfall-dress';
import { smallShipPier } from './small-ship-pier';
import { makeShuttle, shuttleParts } from './lark';
import { makeShuttleFlight } from './shuttle-flight';
import { windfallAlive } from './windfall-alive';
import { bellHeat, radiatorHeat } from './windfall-heat';
import { stock, taken } from '../shelf';
import { dressOf, hurtOf, windfallArm, windfallLook, windfallLookVersion, type CradleLook } from './windfall-look';

// Windfall on the main view: the Magpie class hull, set in the 236-unit keel
// frame the view flies Aurora in. On it ride what her game says of her: the
// pods in her racks and the arm that lifts them, her shuttles in the cradles with
// a lamp to each, the guns on her mounts, what the yards have added, what a fight has left and the shell
// of a shield once she has one. She carries no flight deck and no drill
// battery, so those answers are empty.

/** What her first racks hold. On the chart a fuller ship looks as full as that. */
const PODS = magpie.pods;
const paint = registry.Magpie.paint,
  teal = parseInt(paint.slice(1), 16);
/** Her hull without the pods and the arm, which are parts that move. */
const bare = () => shipModel({ ...displayDesign('Magpie', 0), live: true }, paint, 'display');
/** The same without her built bells, for another engine to hang there. */
const bellless = () => withoutBells(bare());
/** Her sign on the chart, with her load drawn on it. */
const sign = (pods: number) => shipModel(displayDesign('Magpie', registry.Magpie.hold * Math.min(1, pods / PODS)), paint, 'symbol');

/** Her hull from stern to bow and across, in the units of her own frame. */
function extent() {
  const { vertices } = bare();
  let aft = Infinity,
    fore = -Infinity,
    beam = 0;
  for (let i = 0; i < vertices.length; i += 3) {
    aft = Math.min(aft, vertices[i]);
    fore = Math.max(fore, vertices[i]);
    // The docking arm meets her amidships, on the pod racks.
    if (Math.abs(vertices[i]) < 14) beam = Math.max(beam, Math.abs(vertices[i + 1]));
  }
  return { aft, fore, beam };
}
const size = extent();
/** Keel units to one unit of her frame: her length is laid on the frame's 236. */
const fit = 236 / (size.fore - size.aft);
/** How an engine burns, with its bells where they are in the frame the view flies her in. */
const scaled = (() => {
  const made = new Map<DriveLook, DriveLook>();
  return (id: EngineId, mark: number) => {
    const look = burnOf(id, mark);
    if (look && !made.has(look)) made.set(look, { ...look, at: look.at.map((y) => y * fit) });
    return look && made.get(look);
  };
})();
const metres = (size.fore - size.aft) * magpieMetresPerUnit;

/** The parts on her mounts as one mesh, in the 400-unit frame a fitting screen draws her in. */
const gunsKey = (parts: Readonly<Record<string, string>>) => 'Guns/' + JSON.stringify(parts);
function gunsOf(parts: Readonly<Record<string, string>>) {
  const ship = classShip('Magpie');
  return partsGeometry(ship.frame, loadoutOf(ship, { fit: { ...parts } }), { caps: false });
}

/** A lamp to each cradle she has: green over a craft, a dark lens over an empty frame. Hull units. */
function cradleLamps(lit: boolean[]) {
  const b = new HullBuilder();
  const { level, half, from, berth } = magpieCradleRig;
  lit.forEach((on, i) => {
    const [x, y] = windfallCradles[i],
      side = Math.sign(y),
      tone = on ? green : navy,
      glow = on ? 2.2 : 0;
    // Over her back, on the outboard rail and on the after end of the frame.
    b.box(x, y, level - 0.72, 1.7, 1.7, 0.56, tone, glow);
    b.box(x, y + side * (half + 0.8), level, 2.4, 0.4, 1, tone, glow);
    b.box(x - (berth - from) - 0.2, y, level, 0.4, 2.4, 1, tone, glow);
  });
  return b.geometry();
}
/** Where the lamp on a cradle's outboard rail is. Hull units. */
const railLamp = (i: number) => {
  const [x, y] = windfallCradles[i];
  return new Vector3(x, y + Math.sign(y) * (magpieCradleRig.half + 1.1), magpieCradleRig.level);
};

// The shell of a small shield: a thin skin that shows at its edge and hardly at all face on.
function shieldShell() {
  const material = new ShaderMaterial({
    uniforms: { strength: { value: 1 } },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 N,eye;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        eye=-p.xyz; N=normalMatrix*normal;
        gl_Position=projectionMatrix*p;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      #include <logdepthbuf_pars_fragment>
      uniform float strength;
      varying vec3 N,eye;
      void main(){
        #include <logdepthbuf_fragment>
        float rim=1.-abs(dot(normalize(N),normalize(eye)));
        gl_FragColor=vec4(vec3(.33,.82,1.)*(.012+.5*pow(rim,5.))*strength,1.);
        #include <colorspace_fragment>
      }`,
  });
  const shell = new Mesh(new SphereGeometry(1, 64, 32), material);
  shell.name = 'Shield';
  // Round the whole of her, radiators and mast and cradles too.
  shell.scale.set(131, 60, 40);
  shell.position.set(0, 0, 3);
  shell.renderOrder = 3;
  return shell;
}

// Reaction mass boiling off through a hole: two pale cones from the hole outward.
function ventPlume() {
  const cone = new ConeGeometry(1, 1, 14, 8, true).rotateX(Math.PI).translate(0, 0.5, 0);
  // Gas thins as it spreads: bright at the hole, nothing where the cone ends.
  const along = cone.attributes.position;
  const thin = new Float32Array(along.count * 3);
  for (let i = 0; i < along.count; i++) thin.fill((1 - Math.min(1, along.getY(i))) ** 1.6, 3 * i, 3 * i + 3);
  cone.setAttribute('color', new BufferAttribute(thin, 3));
  const gas = new MeshBasicMaterial({
    color: 0xbfe6ff,
    vertexColors: true,
    transparent: true,
    opacity: 0.3,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
  });
  const root = new Group();
  root.name = 'Venting tank';
  root.position.set(...ventAt);
  root.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(...ventWay));
  const jets = [
    [5.5, 30],
    [2.6, 20],
  ].map(([wide, long]) => {
    const jet = new Mesh(cone, gas);
    jet.scale.set(wide, long, wide);
    jet.frustumCulled = false;
    root.add(jet);
    return { jet, wide, long };
  });
  let clock = 0;
  return {
    root,
    /** Let it flutter. */
    tick(dt: number) {
      clock += dt;
      jets.forEach(({ jet, wide, long }, i) => {
        const breath = 1 + 0.12 * Math.sin(clock * (5.3 + 2.1 * i)) * Math.sin(clock * 1.7 + i);
        jet.scale.set(wide * breath, long * (2 - breath), wide * breath);
      });
      gas.opacity = 0.3 + 0.06 * Math.sin(clock * 7.9);
    },
    dispose() {
      cone.dispose();
      gas.dispose();
    },
  };
}

function make(dot: Texture): PlayerHull {
  const material = hullMaterial();
  // The view lights a power grid on the hull it flies. Hers has no such lamps: the values go nowhere.
  Object.assign(material.uniforms, powerUniforms());
  const ship = new Group();
  // Her own frame inside the keel frame: scaled to it, stern on the drive lamps.
  const frame = new Group();
  frame.scale.setScalar(fit);
  frame.position.x = -118 - size.aft * fit;
  ship.add(frame);

  const shapes = new Map<string, BufferGeometry>();
  const shape = (key: string, model: () => ReturnType<typeof bare>) => {
    let made = shapes.get(key);
    if (!made) shapes.set(key, (made = hullGeometry(model())));
    return made;
  };
  const charted = (pods: number) => shape('sign/' + Math.round((8 * Math.min(pods, PODS)) / PODS), () => sign(pods));
  const hull = new Mesh(shape('hull', bare), material);
  hull.name = magpie.name + ' · ' + magpie.registry;
  const symbol = new Mesh(charted(0), material);
  symbol.visible = false;
  frame.add(hull, symbol);

  // What changes with her look rides on the hull mesh, so the chart hides and sizes it with her.
  // Each is made when it is first wanted and given back when the look moves on.
  const worn = new Map<string, { key: string; mesh: Mesh }>();
  function wear(name: string, key: string, build: () => BufferGeometry | undefined, place?: (mesh: Mesh) => void) {
    const had = worn.get(name);
    if (had?.key === key) return;
    if (had) {
      had.mesh.removeFromParent();
      had.mesh.geometry.dispose();
      worn.delete(name);
    }
    const geometry = key ? build() : undefined;
    if (!geometry) return;
    const part = new Mesh(geometry, material);
    part.name = name;
    place?.(part);
    hull.add(part);
    worn.set(name, { key, mesh: part });
  }

  // A shuttle to each cradle, in metres about her own middle, and a glow for the lamp on its rail.
  const boats = new Group();
  boats.name = 'Cradles';
  const fleet = windfallCradles.map((at) => {
    const boat = makeShuttle(material);
    boat.root.scale.setScalar(1 / magpieMetresPerUnit);
    boat.root.position.set(...at);
    boat.root.visible = false;
    boats.add(boat.root);
    return boat;
  });
  const lampGlow = new SpriteMaterial({ map: dot, color: green, blending: AdditiveBlending, depthWrite: false });
  const glows = windfallCradles.map((_, i) => {
    const glow = new Sprite(lampGlow);
    glow.position.copy(railLamp(i));
    glow.scale.setScalar(7);
    glow.visible = false;
    boats.add(glow);
    return glow;
  });
  frame.add(boats);

  const shield = shieldShell();
  const shieldRoot = new Group();
  shieldRoot.visible = false;
  shieldRoot.add(shield);
  frame.add(shieldRoot);

  const vent = ventPlume();
  vent.root.visible = false;
  hull.add(vent.root);

  const radiators = radiatorHeat();
  hull.add(radiators.root);

  const boards = new Mesh(nameBoards(magpie.name), material);
  boards.name = 'Name boards';
  hull.add(boards);

  const deck = cargoDeck(material);
  hull.add(deck.root);

  let shuttered = 'twins0';
  // Shutters across her bells. They stay open until a view says what her drive is doing.
  const shutters = new Mesh(bellShutters(), material);
  shutters.name = 'Bell shutters';
  shutters.visible = false;
  hull.add(shutters);
  const embers = bellHeat();
  embers.hang('twins', 0);
  hull.add(embers.light);
  const alive = windfallAlive(material);
  hull.add(alive.root);

  let shown = -1,
    engine: EngineId = 'twins',
    mark = 0,
    hurt = 0,
    shielded = false,
    // The arm works for whoever watches: once a view keeps time for her, her drive is out and her game has said what she carries.
    timed = false,
    burning = false,
    drives = 0,
    found = false;
  // A shuttle between her cradle and where she is lost to sight: which way she flies and how far she has come.
  const flights: ({ way: 'launch' | 'recovery'; t: number } | undefined)[] = fleet.map(() => undefined);
  let before: readonly (CradleLook | undefined)[] | undefined;
  let paidFlights: readonly number[] | undefined;
  const place = (i: number, way: 'launch' | 'recovery', t: number) => {
    const { at, heading } = onCradleFlight(i, way, t);
    fleet[i].root.position.set(...at);
    fleet[i].root.rotation.set(0, 0, heading);
  };
  /** Move every shuttle that is under way. True while one still flies. */
  function fly(dt: number, still: boolean) {
    let flying = false;
    flights.forEach((flight, i) => {
      if (!flight) return;
      flight.t = still ? 1 : Math.min(1, flight.t + dt / flightSeconds);
      if (flight.t < 1) {
        place(i, flight.way, flight.t);
        flying = true;
        return;
      }
      // Out of sight, or home in her clamps.
      flights[i] = undefined;
      place(i, 'launch', 0);
      fleet[i].root.visible = flight.way === 'recovery';
    });
    return flying;
  }
  // The escort screen travels with Windfall in the ship view. Keep it
  // off the distant chart symbol and reuse its geometry on the next crossing.
  let formation: Group | undefined;
  let formed = '';
  // Where each of them flies, in metres from Windfall: ahead and above first.
  const slots: [x: number, y: number, z: number][] = [[135, 115, 30], [-110, -115, -25], [85, -235, 95], [-190, 150, 60]];
  const convoy = (lead: string, wing: string): NonNullable<NonNullable<ReturnType<typeof windfallLook>['escorts']>['hulls']> => [
    { name: lead, hull: 'Cutter', paint: registry.Cutter.paint },
    { name: wing, hull: 'Cutter', paint: registry.Cutter.paint },
    { name: 'Convoy freighter', hull: 'Hauler', paint: registry.Hauler.paint },
  ];
  const lengths = { Cutter: 100, Hauler: 225, Magpie: metres, Courier: 106 };
  function formUp(escorts: ReturnType<typeof windfallLook>['escorts']) {
    formation ??= hull.add(new Group()).children.at(-1) as Group;
    formation.visible = !!escorts;
    if (!escorts) return;
    const ships = escorts.hulls ?? (escorts.ours ? (escorts.guard ? [{ name: escorts.guard, hull: 'Cutter' as const, paint: registry.Cutter.paint }] : []) : convoy(escorts.lead, escorts.wing));
    const word = ships.map((s) => s.name + s.hull + s.paint).join() + (escorts.ours?.map((s) => s.name + s.hull + s.use).join() ?? '');
    if (word === formed) return;
    formed = word;
    formation.clear();
    ships.slice(0, slots.length).forEach(({ name, hull: type, paint }, i) => {
      const key = 'formation/' + type + paint;
      let geometry = shapes.get(key);
      if (!geometry) {
        geometry = hullGeometry(shipModel(displayDesign(type, 0.8), paint, 'display'));
        geometry.computeBoundingBox();
        shapes.set(key, geometry);
      }
      const vessel = new Mesh(geometry, material);
      vessel.name = name;
      vessel.scale.setScalar(lengths[type] / geometry.boundingBox!.getSize(new Vector3()).x);
      vessel.position.set(...slots[i]);
      formation!.add(vessel);
    });
    // Our own ships are as long as they are. Their bows stay behind her stern, so that she is always in sight, and each lies outside the one before her.
    const out = [55, 55];
    escorts.ours?.forEach(({ name, hull: type, use }, i) => {
      const key = 'formation/ours/' + type + use;
      let geometry = shapes.get(key);
      if (!geometry) {
        geometry = companyHull({ hull: type, use, sound: 100 }, 0.6).rotateZ(-Math.PI / 2);
        // The light of this view is in the paint of the hull, and that asks every corner whether it glows.
        geometry.setAttribute('glow', new BufferAttribute(new Float32Array(geometry.attributes.position.count), 1));
        geometry.computeBoundingBox();
        shapes.set(key, geometry);
      }
      const { min, max } = geometry.boundingBox!, side = i % 2, beam = max.y - min.y, vessel = new Mesh(geometry, material);
      vessel.name = name;
      vessel.position.set(-115 - 75 * Math.floor(i / 2) - max.x, (side ? -1 : 1) * (out[side] + beam / 2) - (min.y + max.y) / 2, -35 - 22 * i);
      out[side] += beam + 45;
      formation!.add(vessel);
    });
  }
  function dressed() {
    if (shown === windfallLookVersion()) return;
    shown = windfallLookVersion();
    const look = windfallLook(),
      dress = dressOf(look),
      pods = Math.max(0, Math.round(look.pods));
    formUp(look.escorts);
    symbol.geometry = charted(pods);
    deck.show(look.cargo ?? mixedLoad(pods), dress.hold, timed && found && !burning && hull.visible);
    found = shown > 0;
    engine = look.engine ?? 'twins';
    mark = look.mark ?? 0;
    hull.geometry = engine === 'twins' ? shape('hull', bare) : shape('hull without bells', bellless);
    wear('Yard work', Object.values(dress).join('') + engine + mark, () => windfallDress(dress, teal, engine, mark));
    const shut = engine + dress.drive;
    if (shut !== shuttered) {
      shuttered = shut;
      shutters.geometry.dispose();
      shutters.geometry = bellShutters(engine, dress.drive);
      embers.hang(engine, dress.drive);
    }

    const parts = look.fit ?? magpieStart.fit,
      fitted = Object.keys(parts)
        .filter((mount) => parts[mount])
        .sort()
        .map((mount) => mount + '=' + parts[mount])
        .join(',');
    wear(
      'Fitted parts',
      fitted,
      () => taken(gunsKey(parts as Record<string, string>), () => gunsOf(parts as Record<string, string>)),
      (guns) => {
        // A fitting screen draws her 400 units long about her middle.
        guns.scale.setScalar((size.fore - size.aft) / 400);
        guns.position.x = (size.fore + size.aft) / 2;
      },
    );

    wear('Hull crawler', look.crawler === undefined ? '' : String(look.crawler), () => crawlerAt(look.crawler!, teal));
    hurt = hurtOf(look.hull);
    wear('Battle damage', hurt ? String(hurt) : '', () => windfallDamage(hurt as 1 | 2 | 3, bare().lights, teal));
    vent.root.visible = hurt >= 3;
    shielded = !!look.shield;

    const cradles = cradleCount[Math.min(3, dress.cradles)],
      states = fleet.map((_, i) => (i < cradles ? look.cradles[i] : undefined)),
      held = states.map((state) => (state && state !== 'away' ? state : undefined));
    fleet.forEach((boat, i) => {
      const load = held[i],
        was = before?.[i],
        flown = flights[i];
      // She leaves her cradle and comes home to it under her own power, carrying what she carried. A turn
      // on the way starts from where she is. The first look is how she is found: nobody flies then.
      if (paidFlights?.includes(i) || look.flying?.includes(i)) {
        flights[i] = undefined;
        place(i, 'launch', 0);
      } else if (before && was && was !== 'away' && states[i] === 'away') flights[i] = { way: 'launch', t: flown ? 1 - flown.t : 0 };
      else if (before && was === 'away' && load) flights[i] = { way: 'recovery', t: flown ? 1 - flown.t : 0 };
      else if (!states[i]) {
        flights[i] = undefined;
        place(i, 'launch', 0);
      }
      const flight = flights[i];
      if (flight) place(i, flight.way, flight.t);
      boat.root.visible = !!load || !!flight;
      if (load) boat.load(load);
      glows[i].visible = !!load;
    });
    before = states;
    paidFlights = look.flying;
    wear('Cradle lamps', held.slice(0, cradles).map((load) => (load ? 1 : 0)).join(''), () =>
      cradleLamps(held.slice(0, cradles).map((load) => !!load)),
    );
  }
  dressed();

  const nothing = new Group();
  nothing.visible = false;
  return {
    ship,
    hull: hull as unknown as { material: ShaderMaterial } as PlayerHull['hull'],
    engines: bare().engines.map((y) => y * fit),
    craft: { root: boats, tracked: [], update: () => {} } as unknown as PlayerHull['craft'],
    drill: { battery: nothing, update: () => {} },
    shields: {
      root: shieldRoot,
      // No field to play a strike on: the shell is up while a shield is fitted and the view wants it seen.
      update(charge: number, show: boolean) {
        dressed();
        shieldRoot.visible = shielded && show && hull.visible;
        shieldRoot.scale.copy(hull.scale);
        shield.material.uniforms.strength.value = 0.55 + 0.45 * Math.min(1, Math.max(0, charge) / 100);
        return false;
      },
    } as unknown as PlayerHull['shields'],
    damage: {
      // The scorch stays in her plating. Only the gas is put away.
      hide() {
        vent.root.visible = false;
      },
      // Her own hurt comes with her look, not with the grid of the ship the view was built for.
      update(_damage: unknown, dt: number, _viewport: number, still = false) {
        dressed();
        timed = true;
        const flying = [
          fly(dt, still),
          deck.tick(dt, still || burning || !hull.visible, windfallArm()),
          hull.visible && radiators.tick(dt, still),
          hull.visible && embers.tick(dt, drives, still),
        ].some(Boolean);
        alive.tick(dt, still);
        vent.root.visible = hurt >= 3;
        if (hurt < 3 || still || !hull.visible) return flying;
        vent.tick(dt);
        return true;
      },
    },
    chart(small: boolean, magnification = 1, keepHull = false): Object3D {
      dressed();
      boats.visible = !small;
      symbol.visible = small && !keepHull;
      hull.visible = !symbol.visible;
      hull.scale.setScalar(magnification);
      boats.scale.setScalar(magnification);
      return symbol.visible ? symbol : hull;
    },
    // The view hands over Aurora's fit. Hers comes with her look.
    dress: () => dressed(),
    // Her bells are dark while she is not burning: the shutters close, and the view's drive lamps go out with them.
    bells(drive: number) {
      drives = drive;
      burning = drive > 0.001;
      shutters.visible = !burning;
      return Math.min(1, Math.max(0, drive) / 0.04);
    },
    burns: () => scaled(engine, mark),
    dispose() {
      for (const made of shapes.values()) made.dispose();
      for (const { mesh: part } of worn.values()) part.geometry.dispose();
      worn.clear();
      for (const boat of fleet) boat.dispose();
      lampGlow.dispose();
      shield.geometry.dispose();
      shield.material.dispose();
      vent.dispose();
      radiators.dispose();
      embers.dispose();
      alive.dispose();
      boards.geometry.dispose();
      deck.dispose();
      shutters.geometry.dispose();
      material.dispose();
    },
  };
}

const keel = -(size.fore + size.aft) * magpieMetresPerUnit / 2;
const halfBeam = size.beam * magpieMetresPerUnit;
const pier = smallShipPier(keel, halfBeam);

/** Windfall, for the deck to fly in place of Aurora. */
export const windfallHull: PlayerHullSpec = {
  metres,
  halfBeam,
  pier,
  ring: makeEarthRing,
  loop: makeColliderLoop,
  sky: createRealSky,
  tender: (dot) => makeShuttleFlight(dot, keel, pier),
  make,
  *parts(moored) {
    const { pods, fit } = windfallLook();
    bare();
    yield;
    sign(pods);
    const parts = (fit ?? magpieStart.fit) as Record<string, string>;
    const guns = gunsOf(parts);
    if (guns) stock(gunsKey(parts), () => guns);
    yield;
    // One to each cradle, and one that flies around the pier.
    yield* shuttleParts(windfallCradles.length + 1);
    if (pier.parts) yield* pier.parts(moored);
    yield* ringParts();
  },
};
export default windfallHull;
