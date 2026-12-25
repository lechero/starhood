import {
  AdditiveBlending,
  Group,
  Mesh,
  PerspectiveCamera,
  Scene,
  Sprite,
  SpriteMaterial,
  Vector3,
  type BufferGeometry,
  type Object3D,
  type WebGLRenderer,
} from 'three';
import type { Vec3 } from '../lib/astro/kepler';
import { auroraMaterial } from './aurora/mesh';
import type { InteriorFrame } from './aurora/interior/view';
import { modelNear, OrbitInput } from './camera';
import { anyShip, type AnyShip } from './any-ship';
import { shipOf } from './company';
import { entryOf } from './encyclopedia';
import { backdrop } from './exforce/backdrop';
import {
  approach,
  berth,
  clampMesh,
  clampParts,
  dock,
  type Bay,
  type Grip,
} from './exforce/docking';
import { loadHull } from './exforce/load';
import { aboard, muzzlesOf, type Moving, type Pose, type ShipModel, type State } from './exforce/model';
import { person } from './exforce/person';
import { finishOf, type HullFinish } from './exforce/finish';
import { exforceShip, type ExforceShip } from './exforce-fleet';
import { daylight } from './finish/daylight';
import { hollows, type Hollows } from './finish/hollows';
import { salvoDuration, type Profile } from './fleet-arsenal';
import { firingRange } from './fleet-range';
import { loading, nothing, type Offer } from './exhibit';
import { shipOrbit } from './ship-transit';
import { createSky } from './sky';
import { makeGlowTexture } from './textures';
import type { Inspection } from './encyclopedia-view';

// The stage for the ships of the Expeditionary Force books. One hull stands
// over a world of its people. A hull is 400 units long, whatever its true size,
// and 100 units are one unit of the scene.
const unit = 0.01;
const arrival = 1.25;
type Look = Pick<Inspection, 'detail' | 'spin' | 'seconds' | 'close' | 'look' | 'beside' | 'approach'>;

// Stand each barrel's shots a little apart and end inside the display.
export function armament(model: ShipModel, muzzles: Vec3[]) {
  const guns = model.guns;
  if (!guns || !muzzles.length) return undefined;
  // Forty barrels would be forty targets. Every bank keeps some of its guns.
  const step = Math.max(1, Math.ceil(muzzles.length / 16));
  const firing = muzzles.filter((_, i) => Math.floor(i / 2) % step === 0);
  const volleys = Math.min(guns.volleys ?? 4, 5);
  const cycle = Math.min(1.2, 3.9 / volleys);
  const profile: Profile = {
    name: guns.name,
    bolt: guns.bolt,
    color: guns.color,
    volleys,
    cycle,
    gap: Math.min(guns.gap ?? 0.11, 1.1 / firing.length),
    speed: guns.bolt === 'rail' ? 530 : 470,
    range: 214,
    size: 0.92,
  };
  return { profile, ports: firing.map((muzzle, order) => ({ muzzle, angle: 0, order })), guns: muzzles.length };
}
const last = (p: Profile, ports: number) => 0.38 + ports * p.gap + (p.volleys - 1) * p.cycle + p.range / p.speed;
export const inTime = (p: Profile, ports: number) => last(p, ports) < salvoDuration;

// The buttons for a ship's states. The first is always the ship as she is
// first seen, so a model that names only what changes gets one for that.
export function looksOf({ states = [], still }: ShipModel, ship: Pick<ExforceShip, 'category'>) {
  const looks = states.map(({ id, label }) => ({ id, label }));
  const [first] = states;
  if (!first || !(first.geometry || first.cargo || first.docked || first.people || first.moving || first.swarm || first.dark)) return looks;
  return [{ id: 'still', label: still ?? (ship.category === 'Ships' ? 'Under way' : 'In flight') }, ...looks];
}

// The looks of a ship that have a bay for a guest, the present look first.
const free = (bays: Bay[], kind: Bay['kind']) => bays.filter((b) => b.kind === kind && !b.load);
const harbours = (model: ShipModel, kind: Bay['kind']) =>
  [undefined, ...(model.states ?? [])]
    .map((look) => ({ look, bays: free(aboard(model, look).bays, kind) }))
    .filter(({ bays }) => bays.length);
// What may come in: ships where there are clamps, small craft where there are
// pads.
export const takesOf = (model: ShipModel) => ({
  ships: Boolean(model.clamp) && harbours(model, 'clamp').length > 0,
  craft: harbours(model, 'pad').length > 0,
});
// The one that comes to the docking view before the reader picks one.
export function firstGuest(model: ShipModel) {
  const { ships, craft } = takesOf(model);
  if (!ships && !craft) return '';
  const known = [...(model.states ?? []).map((s) => s.docked), model.docked].flatMap((d) => Object.values(d ?? {}));
  return known.find((id) => exforceShip(id)?.category === (ships ? 'Ships' : 'Small craft')) ?? (ships ? 'kristang-frigate' : 'dodo');
}

/** Whatever stands in the sun throws a shadow and takes one. */
function sunlit<T extends Object3D>(thing: T) {
  thing.traverse((o) => {
    if (o instanceof Mesh) o.castShadow = o.receiveShadow = true;
  });
  return thing;
}

export function exforceView(
  canvas: HTMLCanvasElement,
  renderer: WebGLRenderer,
  ship: ExforceShip,
  read: () => Look,
  offer: (offer: Offer) => void,
  wake: () => void,
) {
  const scene = new Scene(),
    camera = new PerspectiveCamera(38, 1, 0.001, 100),
    input = new OrbitInput(canvas, wake);
  input.minDistance = 0.16;
  input.maxDistance = 2.4;
  const dot = makeGlowTexture(0.05),
    sky = createSky(dot, Math.min(window.devicePixelRatio, 2)),
    world = backdrop(ship.species),
    light = daylight(renderer, scene);
  sky.setOpacity(0.96);
  const root = new Group();
  root.name = ship.name;
  root.scale.setScalar(unit);
  scene.add(sky.group, world, root);

  const metres = ship.metres / 400;
  // Units of the hull to a meter: every plate on this stage is as large as it says.
  const grain = 400 / ship.metres;
  const shades = new Map<BufferGeometry, Hollows>();
  const owned: BufferGeometry[] = [];
  const keep = <T extends BufferGeometry>(g: T) => (owned.push(g), g);
  const measured = (g: BufferGeometry) => {
    g.computeBoundingBox();
    return keep(g);
  };
  const plain = auroraMaterial();
  let dead = false,
    model: ShipModel | undefined,
    glow: SpriteMaterial | undefined,
    body: Mesh<BufferGeometry, HullFinish> | undefined,
    range: ReturnType<typeof firingRange> | undefined,
    state: State | undefined,
    skin: HullFinish | undefined;
  const halos = new Group(),
    dressing = new Group(),
    quay = new Group(),
    flash = new Sprite();
  const meshes = new Map<State | undefined, BufferGeometry>();
  const movers: { part: Group; move: Moving }[] = [];
  const flock: { mesh: Mesh; home: Vec3; pace: number }[] = [];
  let clock = 0,
    entered = 0;

  // Another ship of the encyclopedia. A dozen of a kind share one mesh.
  const guests: AnyShip[] = [];
  const known = new Map<string, Promise<AnyShip | undefined>>();
  async function fetch(id: string) {
    const page = entryOf(id),
      source = page && shipOf(page),
      guest = source && (await anyShip(source, dot, grain));
    if (!guest) return undefined;
    if (dead) {
      guest.dispose();
      return undefined;
    }
    // The plating keeps its scale on a small guest.
    guest.skin.follow?.(root);
    guests.push(guest);
    return guest;
  }
  function other(id: string) {
    let found = known.get(id);
    if (!found) {
      known.set(id, (found = fetch(id)));
      found.catch(() => known.delete(id));
    }
    return found;
  }
  // One of them, at her true size beside this one.
  async function visitor(id: string) {
    const guest = await other(id);
    if (!guest || dead) return undefined;
    const mesh = new Mesh(guest.flying?.() ?? guest.mesh, guest.skin);
    mesh.scale.setScalar(guest.metres / ship.metres);
    return mesh;
  }
  function moored(guest: AnyShip) {
    const mesh = new Mesh(guest.mesh, guest.skin);
    if (guest.parts) mesh.add(guest.parts);
    sunlit(mesh);
    mesh.matrixAutoUpdate = false;
    return mesh;
  }

  // The clamps, and the ships in them. Only the latest call counts, for the
  // reader may turn to another state while a guest is still loading.
  let visit = 0,
    clamps: Mesh | undefined;
  function setClamps(bays: Bay[], grips?: ReadonlyMap<string, Grip>) {
    if (clamps) {
      clamps.removeFromParent();
      clamps.geometry.dispose();
      clamps = undefined;
    }
    if (!model?.clamp || !bays.some((b) => b.kind === 'clamp')) return;
    clamps = sunlit(new Mesh(clampMesh(model.clamp, bays, ship.metres, grips), body!.material));
    quay.add(clamps);
  }
  async function fill(next: State | undefined) {
    const mine = ++visit;
    quay.clear();
    coming = undefined;
    const { bays, docked } = aboard(model!, next);
    setClamps(bays);
    const grips = new Map<string, Grip>();
    await Promise.all(
      Object.entries(docked).map(async ([id, name]) => {
        const bay = bays.find((b) => b.id === id),
          guest = await other(name).catch(() => undefined);
        if (!bay || !guest || dead || mine !== visit) return;
        const rest = dock(bay, ship.metres, guest);
        if ('refused' in rest) return;
        const mesh = moored(guest);
        mesh.matrix.copy(rest.matrix);
        quay.add(mesh);
        grips.set(id, rest);
        wake();
      }),
    );
    if (dead || mine !== visit || !grips.size) return;
    setClamps(bays, grips);
    wake();
  }

  // One guest on her way to one bay, for the docking view.
  type Arrival = { id: string; bay?: Bay; guest?: AnyShip; rest?: Grip; mesh?: Mesh; parts?: Mesh[] };
  let coming: Arrival | undefined;
  async function welcome(id: string) {
    const mine = ++visit;
    const next: Arrival = (coming = { id });
    quay.clear();
    const page = entryOf(id),
      kind = page?.category === 'Small craft' ? 'pad' : 'clamp',
      places = harbours(model!, kind);
    const guest = await other(id).catch(() => undefined);
    if (!page || !guest || !places.length || dead || mine !== visit) return;
    // The present look first, or another one of hers with a bay that will do.
    const trials = places.map(({ look, bays }) => ({ look, bays, rests: bays.map((bay) => ({ bay, rest: berth(bay, guest) })) }));
    const taken = trials.find(({ rests }) => rests.some(({ rest }) => !('refused' in rest))) ?? trials[0];
    const { look, bays, rests } = taken,
      good = rests.find(({ rest }) => !('refused' in rest));
    if (state !== look) dress(look, false);
    const all = aboard(model!, look).bays;
    setClamps(all);
    if (!good || 'refused' in good.rest) {
      const reasons = rests.map(({ rest }) => ('refused' in rest ? rest.refused : ''));
      const word = reasons.includes('beam') ? 'wide' : reasons.includes('height') ? 'tall' : 'long';
      tell({ dock: `${page.name} is too ${word} for the bays here.` });
      return wake();
    }
    const count = rests.filter(({ rest }) => !('refused' in rest)).length;
    setClamps(all.filter((b) => b !== good.bay));
    const mesh = moored(guest);
    const parts = moving(good.bay, good.rest).map(({ part }) => {
      const piece = sunlit(new Mesh(keep(part()), body!.material));
      piece.matrixAutoUpdate = false;
      return piece;
    });
    quay.add(mesh, ...parts);
    Object.assign(next, { bay: good.bay, guest, rest: good.rest, mesh, parts });
    const shown = look ? ` Shown: ${look.label.toLowerCase()}.` : '';
    tell({ dock: `${good.bay.name}. ${count} of ${bays.length} ${kind === 'pad' ? 'landing places' : 'bays'} can take ${kind === 'pad' ? 'this craft' : 'her'}.${shown}` });
    preset = '';
    wake();
  }
  // A pad has no moving parts.
  const moving = (bay: Bay, grip: Grip) => (bay.kind === 'clamp' ? clampParts(model!.clamp!, bay, ship.metres, grip) : []);
  function bringIn(t: number) {
    const { bay, guest, rest, mesh, parts } = coming ?? {};
    if (!bay || !guest || !rest || !mesh || !parts) return;
    const now = approach(bay, ship.metres, guest, rest, t);
    mesh.matrix.copy(now.matrix);
    for (const [i, { matrix }] of moving(bay, now).entries()) parts[i].matrix.copy(matrix);
  }

  // The hollows of a hull are mapped once for each of her shapes.
  function shaded(mesh: BufferGeometry) {
    let map = shades.get(mesh);
    if (!map) shades.set(mesh, (map = hollows(new Mesh(mesh, body!.material), body!.material)));
    body!.material.shade(map);
  }
  function shape(next: State | undefined) {
    const key = next?.geometry ? next : undefined;
    let mesh = meshes.get(key);
    if (!mesh) meshes.set(key, (mesh = measured((next?.geometry ?? model!.geometry)())));
    return mesh;
  }

  // `crewed` puts the ships and craft of that look in their bays.
  function dress(next: State | undefined, crewed = true) {
    state = next;
    body!.geometry = shape(next);
    shaded(body!.geometry);
    halos.visible = !next?.dark;
    body!.material.live.power.value = next?.dark ? 0 : 1;
    dressing.clear();
    movers.length = 0;
    flock.length = 0;
    for (const move of next?.moving ?? model!.moving ?? []) {
      const part = new Group();
      part.position.set(...move.pivot);
      const mesh = new Mesh(keep(move.geometry()), body!.material);
      mesh.position.set(...move.pivot).negate();
      part.add(mesh);
      dressing.add(part);
      movers.push({ part, move });
    }
    if (next?.people?.length) {
      const someone = keep(person());
      for (const [i, feet] of next.people.entries()) {
        const mesh = new Mesh(someone, plain);
        mesh.position.set(...feet);
        mesh.scale.setScalar(1 / metres);
        mesh.rotation.z = i * 2.4 + 0.4;
        dressing.add(mesh);
      }
    }
    for (let i = 0; i < (next?.swarm ?? 0); i++) {
      const mesh = new Mesh(body!.geometry, body!.material);
      // A loose cone behind the leader. The golden angle keeps them apart.
      const ring = 0.62 + 0.34 * Math.sqrt(i + 1),
        turn = i * 2.39996;
      const home: Vec3 = [-430 * ring, Math.cos(turn) * 330 * ring, Math.sin(turn) * 210 * ring];
      mesh.position.set(...home);
      dressing.add(mesh);
      flock.push({ mesh, home, pace: 0.35 + 0.05 * (i % 7) });
    }
    for (const cargo of next?.cargo ?? [])
      void visitor(cargo.ship)
        .then((mesh) => {
          if (!mesh || state !== next) return;
          mesh.position.set(...cargo.at);
          mesh.rotation.set(cargo.roll ?? 0, 0, cargo.yaw ?? 0, 'ZYX');
          dressing.add(sunlit(mesh));
          wake();
        })
        .catch(() => undefined);
    for (const part of [body!, dressing]) sunlit(part);
    if (crewed) void fill(next);
    turn(0);
  }

  function turn(time: number) {
    for (const { part, move } of movers) {
      const angle = move.sway
        ? move.sway * Math.sin(time * move.rate + (move.offset ?? 0))
        : time * move.rate + (move.offset ?? 0);
      part.quaternion.setFromAxisAngle(new Vector3(...move.axis).normalize(), angle);
    }
    for (const [i, { mesh, home, pace }] of flock.entries())
      mesh.position.set(
        home[0] + 12 * Math.sin(time * pace + i),
        home[1] + 9 * Math.cos(time * pace * 1.3 + i * 2),
        home[2] + 9 * Math.sin(time * pace * 0.9 + i * 3),
      );
  }

  let told = loading;
  function tell(news: Partial<Offer>) {
    told = { ...told, ...news };
    offer(told);
  }
  tell({});
  loadHull(ship.hull)
    .then((loaded) => {
      if (dead) return;
      model = loaded;
      skin = finishOf(model, ship.metres);
      skin.follow(root);
      const mesh = measured(model.geometry());
      meshes.set(undefined, mesh);
      body = new Mesh(mesh, skin);
      body.name = ship.name;
      glow = new SpriteMaterial({ map: dot, color: model.glow, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
      for (const [y, z, size, x = -201, alone] of model.drives)
        for (const side of y && !alone ? [-1, 1] : [1]) {
          const halo = new Sprite(glow);
          halo.position.set(x, side * y, z);
          halo.scale.setScalar(size);
          halos.add(halo);
        }
      flash.material = new SpriteMaterial({
        map: dot,
        color: model.glow,
        blending: AdditiveBlending,
        depthWrite: false,
        depthTest: false,
        toneMapped: false,
      });
      flash.visible = false;
      root.add(body, halos, dressing, quay, flash);
      dress(undefined);
      const armed = armament(model, muzzlesOf(mesh));
      tell({
        ...nothing,
        views: [
          { detail: 'Hull', label: ship.category === 'Ships' ? 'Hull' : 'Craft' },
          { detail: 'Battery', label: model.close[0].label },
          { detail: 'Bays', label: model.close[1].label },
          ...(armed ? [{ detail: 'Weapons' as const, label: 'Weapons' }] : []),
          ...(firstGuest(model) ? [{ detail: 'Docking' as const, label: 'Docking' }] : []),
          { detail: 'Scale', label: 'Scale' },
        ],
        looks: looksOf(model, ship),
        guest: firstGuest(model),
        takes: takesOf(model),
        weapon: armed ? `${armed.profile.name} · ${armed.guns} ${armed.guns === 1 ? 'gun' : 'guns'}` : '',
      });
      wake();
    })
    .catch((error: unknown) => {
      if (dead) return;
      console.error(error);
      tell({ ...nothing, status: 'failed' });
    });

  const target = new Vector3(),
    pivot = new Vector3(),
    middle = new Vector3();
  let preset = '',
    span = 0,
    spun = 0;
  const reset = () => {
    preset = '';
    spun = 0;
    input.setDistance(1);
    wake();
  };

  // Stand off the side of the bay, far enough to see all of the way in.
  function pier(): Pose {
    const { bay, guest } = coming ?? {};
    if (!bay || !guest) return [0, 0, 0, 0.64, 0.94, 620];
    const long = (400 * guest.metres) / ship.metres,
      out = new Vector3(...bay.out),
      ahead = new Vector3(...bay.ahead);
    if (bay.lane) {
      // Look into the hangar from beside the way in.
      const home = new Vector3(...bay.at),
        way = new Vector3(...bay.lane[0]).sub(home).normalize();
      const eye = way.clone().addScaledVector(ahead, 0.62).add(new Vector3(0, 0, 0.42)).normalize(),
        [x, y, z] = home.addScaledVector(way, 0.4 * long).toArray();
      return [x, y, z, Math.atan2(eye.y, eye.x) + Math.PI / 2, Math.acos(eye.z), 5.2 * long];
    }
    const [x, y, z] = new Vector3(...bay.at).addScaledVector(out, 0.3 * long).toArray();
    const from = out.clone().cross(ahead);
    if (from.z < 0) from.negate();
    from.addScaledVector(ahead, 0.75).addScaledVector(out, 0.35).normalize();
    return [x, y, z, Math.atan2(from.y, from.x) + Math.PI / 2, Math.acos(from.z), 3.1 * long];
  }

  function stand(detail: Look['detail'], close: boolean): Pose {
    if (detail === 'Weapons') {
      if (!close) return [84, 0, 1, -0.23, 0.86, 844];
      const [x, y, z] = muzzlesOf(meshes.get(undefined)!)[0];
      return [x - 14, -Math.abs(y), z, 0.66, 1.14, ship.metres > 500 ? 120 : 210];
    }
    if (detail === 'Battery') return model!.close[0].pose;
    if (detail === 'Bays') return model!.close[1].pose;
    if (detail === 'Docking') return pier();
    if (state?.shot) return state.shot.pose;
    // Stand further back from a broad or a tall ship.
    const { min, max } = body!.geometry.boundingBox!;
    const bulk = Math.max(max.y - min.y, (max.z - min.z) * 1.25);
    return [0, 0, (max.z + min.z) / 2, 0.64, 0.94, 515 + Math.max(0, bulk - 130) * 1.05];
  }

  const render: InteriorFrame = (_renderer, dt, reduced) => {
    const { detail, spin, seconds, close, look, beside: mateId, approach: way } = read();
    const width = canvas.clientWidth,
      height = canvas.clientHeight;
    if (!width || !height) return false;
    camera.aspect = width / height;
    let distance = 5.9,
      moving = false,
      animated = false;
    if (model && body) {
      const docking = detail === 'Docking';
      // While a guest is coming in, `welcome` picks the look.
      const wanted = detail === 'Weapons' ? undefined : docking ? state : model.states?.find((s) => s.id === look);
      if (wanted !== state) dress(wanted);
      const guest = docking ? mateId || firstGuest(model) : '';
      if (docking && coming?.id !== guest) void welcome(guest);
      if (!docking && coming) void fill(state);
      if (docking) bringIn(way);
      if (detail === 'Weapons' && !range) {
        const armed = armament(model, muzzlesOf(meshes.get(undefined)!));
        if (armed) {
          range = firingRange(armed.profile, armed.ports, 1, dot, plain);
          root.add(range.root);
        }
      }
      range?.update(detail === 'Weapons' ? seconds : -1);

      const pose = stand(detail, close),
        [x, y, z, azimuth, polar, back] = pose;
      const key = [detail, close && detail === 'Weapons', state?.id, docking ? guest : ''].join('/');
      if (preset !== key) {
        target.set(x, y, z);
        if (!preset || reduced) {
          pivot.copy(target);
          span = back;
          input.setAngles(azimuth, polar);
          input.setDistance(1);
        } else {
          input.setAngles(input.azimuth + spun, input.polar);
          input.turnTo(azimuth, polar);
          input.zoomTo(1);
        }
        spun = 0;
        preset = key;
      }
      const ease = reduced ? 1 : 1 - Math.exp(-7 * dt);
      pivot.lerp(target, ease);
      span += (back - span) * ease;
      moving = Math.abs(back - span) > 0.4 || pivot.distanceToSquared(target) > 0.05;
      if (spin && detail !== 'Weapons') spun += dt * 0.23;

      if (!reduced) clock += dt;
      turn(clock);
      for (const { live } of [skin!, ...guests.map((g) => g.skin)]) if (live) live.time.value = clock;
      animated = !reduced && (movers.length > 0 || flock.length > 0 || Boolean(model.skin?.phase));

      // She jumps in: a point of light, a flash, and the ship is there.
      if (reduced) entered = arrival;
      const t = (entered += dt);
      const here = t > 0.2;
      body.visible = here;
      dressing.visible = here;
      quay.visible = here;
      halos.visible = here && !state?.dark;
      flash.visible = t < arrival;
      if (flash.visible) {
        const swell = t < 0.2 ? (t / 0.2) ** 2 : Math.exp(-(t - 0.2) * 5.2);
        flash.scale.set(60 + 1500 * swell, 60 + (t < 0.2 ? 260 : 900) * swell, 1);
        flash.material.opacity = Math.min(1, 0.2 + swell);
        animated = true;
      }
      if (glow && !reduced) glow.opacity = Math.min(1, Math.max(0, (t - 0.25) * 1.6));
      distance = span * unit * Math.max(1, (detail === 'Weapons' ? 1.38 : 1.24) / camera.aspect);
    }
    const turning = input.update(reduced ? 10 : dt);
    distance *= input.distance;
    camera.near = modelNear(distance);
    const horizon = Math.max(1, distance / 9);
    camera.far = 100 * horizon;
    camera.updateProjectionMatrix();
    shipOrbit(input.azimuth + spun, input.polar, camera.quaternion);
    camera.position.set(0, 0, distance).applyQuaternion(camera.quaternion).addScaledVector(pivot, unit);
    camera.updateMatrixWorld();
    sky.group.position.copy(camera.position);
    sky.group.scale.setScalar(horizon);
    world.scale.setScalar(10 * horizon);
    world.position
      .set(6.4, detail === 'Weapons' ? -16.6 : -12.4, -19)
      .multiplyScalar(horizon)
      .applyQuaternion(camera.quaternion)
      .add(camera.position);
    // The sun throws shadows as far from her middle as she reaches.
    const size = body?.geometry.boundingBox;
    light.render(camera, middle, 0.56 * unit * (size ? size.max.distanceTo(size.min) : 400));
    return turning || moving || animated || (spin && detail !== 'Weapons');
  };

  return {
    render,
    reset,
    zoom: (amount: number) => input.zoomBy(amount),
    dispose() {
      dead = true;
      light.dispose();
      for (const { map } of shades.values()) map.dispose();
      clamps?.geometry.dispose();
      input.dispose();
      for (const g of owned) g.dispose();
      for (const guest of guests) guest.dispose();
      skin?.dispose();
      const effects = new Set<Mesh>();
      range?.root.traverse((node) => {
        if (node instanceof Mesh) effects.add(node);
      });
      for (const mesh of effects) {
        mesh.geometry.dispose();
        for (const m of [mesh.material].flat()) m.dispose();
      }
      plain.dispose();
      glow?.dispose();
      flash.material.dispose();
      world.geometry.dispose();
      world.material.dispose();
      sky.dispose();
      dot.dispose();
    },
  };
}
