import {
  DirectionalLight,
  Group,
  Mesh,
  MeshStandardMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PointLight,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';
import { launchTubes, lift as well, liftPadZ, liftTop } from '../../aurora/airframes';
import { slidingDoor } from '../../aurora/flight-deck';
import { metresPerUnit } from '../../aurora/profile';
import { bayRig } from '../../craft/bays/rig';
import { BAY_SECONDS, FIRE } from '../../craft/bays/timeline';
import { craftCoat } from '../../craft/coat';
import { craftPlans, isCraftId } from '../../craft/plans';
import { finishMaterial, type Skin } from '../../finish/finish';
import { isJungCraft, isJungShip } from '../../jung-fleet';
import type { AirFilm, AirPicture } from '../types';
import { headOf, isRoundKind, noseOf, type Actor } from './cast';
import { placed, type Box, type Words } from './labels';
import { makeFire, type Place } from './fire';
import { add, clamp, dot, ease, long, scale, unit } from './lens';
import { makeOperator, type Take } from './operator';
import type { Shape, Wish } from './shapes';
import type { CameraId } from './shots';
import { makeSpace } from './space';
import { makeStock } from './stock';

// The flight camera: one renderer, a sky behind and the fight in front of it, in
// metres about whoever is in the middle. It draws when it is told to and keeps
// nothing running by itself.

export type Shot = {
  air: AirPicture;
  film: AirFilm;
  camera: CameraId;
  flight?: string;
  mark?: number;
  /** Seconds since the last picture, as the fight has them: none while the clock is held. */
  dt: number;
  calm: boolean;
};
/** A word on the picture, and its place from 0 to 1. */
export type Label = {
  id: number;
  x: number;
  y: number;
  /** How large she is there, in shares of the height. */
  size: number;
  name: string;
  kind: 'ours' | 'theirs' | 'guess' | 'round';
  metres: number;
  short: boolean;
  target: boolean;
  about: boolean;
  /** Where her name is written, in pixels. */
  words: Words;
};
export type Picture = {
  take: Take;
  labels: Label[];
  /** What she fights with just now. */
  weapon?: string;
  /** There is a hull to look at. */
  ready: boolean;
  /** Something goes on by itself: fire, a turn, a hull that is being built. */
  moving: boolean;
};

const jungCoat = { lamps: 0, open: 0.3, worn: 0.3 };
const fleetCoat = { lamps: 0.25, open: 0.3, worn: 0.25 };
const wings = new Set(['eagle', 'corinari', 'takaran']);
type Body = {
  key: string;
  root: Group;
  skin: Skin | MeshStandardMaterial;
  shape: Shape;
  gear?: Mesh;
  rig?: ReturnType<typeof bayRig>;
  /** The lamp of the bays, which shines through the one lamp of the fire. */
  glow?: PointLight;
  ready: boolean;
  used: number;
};
/** The timeline of a bay starts here when a round is in the air already: the doors are almost open. */
const OPENS = 1;
/** Seconds after which a round has left the picture that the bay makes of it. */
const LEAVES = FIRE - OPENS + 1.5;

export function flightCamera(
  canvas: HTMLCanvasElement,
  wake: () => void,
  { phone = false, here = false, keep = false }: { phone?: boolean; here?: boolean; keep?: boolean } = {},
) {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: keep,
  });
  renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, phone ? 1.5 : 2));
  renderer.autoClear = false;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.3;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene(),
    lens = new PerspectiveCamera(38, 1.6, 0.4, 60_000),
    eyeOfSky = new PerspectiveCamera(38, 1.6, 0.1, 400);
  lens.up.set(0, 0, 1);
  const space = makeSpace(renderer, wake, phone),
    fire = makeFire({ phone }),
    operator = makeOperator(),
    stock = makeStock(wake, here ? { here: true } : undefined);
  const { cast } = operator;

  // The Sun, the world that shines back, and a little light from behind the camera, so that no hull is ever black.
  const sun = new DirectionalLight(0xfff1de, 5.6),
    back = new DirectionalLight(0x9fc4ff, 1),
    fill = new DirectionalLight(0xdfe8f5, 1.15);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(phone ? 1024 : 2048);
  sun.shadow.radius = 2;
  scene.add(sun, sun.target, back, back.target, fill, fill.target, ...fire.parts);

  // ── Hulls ─────────────────────────────────────────────────────────────
  const bodies = new Map<number, Body>(),
    /** When somebody's bay began to open, and which. */
    runs = new Map<number, { start: number; bay: string; module?: string }>(),
    spare: Body[] = [];
  let frames = 0,
    now = 0,
    width = 320,
    height = 200,
    exposure = 1.3,
    gone = false;
  const fine = phone ? 0.7 : 1,
    coarse = phone ? 0.35 : 0.45;

  const wishFor = (a: Pick<Actor, 'model' | 'length' | 'kind'>, close: boolean): Wish | undefined =>
    a.model === 'unknown' || a.model === 'Slugs' || a.model === 'Drones'
      ? undefined
      : { model: a.model, length: a.length, detail: close && a.kind === 'Fighter' ? fine : coarse };
  /** The finest hull there is of her by now. */
  function shapeFor(a: Pick<Actor, 'model' | 'length' | 'kind'>, close: boolean): [Wish, Shape] | undefined {
    for (const near of close ? [true, false] : [false]) {
      const wish = wishFor(a, near),
        shape = wish && stock.get(wish);
      if (wish && shape) return [wish, shape];
    }
    return undefined;
  }
  function coatOf(model: string, length: number) {
    if (isCraftId(model)) return { metres: length, unit: 1, ...craftCoat, ...craftPlans[model].coat };
    if (isJungCraft(model) || model === 'jung')
      return { metres: length, unit: 1, ...jungCoat, lamps: 0, plated: 0.5, loose: true };
    if (isJungShip(model)) return { metres: length, unit: 1, ...jungCoat };
    return { metres: length, unit: 1, ...fleetCoat, loose: true };
  }
  const keyOf = ({ model, detail, length }: Wish) => [model, detail, length.toFixed(1)].join('/');
  const stone = () => new MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
  function dress(a: Actor, wish: Wish, shape: Shape): Body {
    const { model, detail } = wish,
      key = keyOf(wish);
    const old = spare.findIndex((b) => b.key === key);
    if (old >= 0) {
      const [body] = spare.splice(old, 1);
      scene.add(body.root);
      return body;
    }
    const root = new Group(),
      // A rock has no plates and no paint.
      paint = model === 'karuzara' ? undefined : finishMaterial(coatOf(model, a.length)),
      skin = paint ?? stone(),
      hull = new Mesh(shape.geometry, skin);
    hull.castShadow = hull.receiveShadow = !!paint;
    root.add(hull);
    const body: Body = { key, root, skin, shape, ready: false, used: frames };
    const plan = isCraftId(model) ? craftPlans[model] : undefined;
    if (paint && plan?.bays.length && detail > 0.6) {
      body.rig = bayRig(plan, plan.metres / plan.mesh, paint, shape.geometry, { range: false });
      body.glow = body.rig.root.children.find((o): o is PointLight => o instanceof PointLight);
      // One lamp more or less would compile every paint in the picture again.
      body.glow?.removeFromParent();
      body.rig.root.traverse((o) => {
        o.castShadow = o.receiveShadow = true;
      });
      root.add(body.rig.root);
      body.rig.update({ bay: plan.bays[0].id, seconds: 0 });
    }
    root.visible = false;
    scene.add(root);
    // The first picture of a new paint would hold the page up.
    void renderer.compileAsync(root, lens, scene).then(() => {
      body.ready = true;
      wake();
    });
    return body;
  }
  function shelve(id: number) {
    const body = bodies.get(id);
    if (!body) return;
    bodies.delete(id);
    body.root.removeFromParent();
    spare.push(body);
  }

  // ── The carrier and what moves on her ─────────────────────────────────
  type Carrier = { model: string; root: Group; skin: Skin; ready: boolean; deck?: ReturnType<typeof deckOf> };
  let ship: Carrier | undefined;
  function deckOf(root: Group, skin: Skin, plate: Shape) {
    const lifts = [-1, 1].map((side) => {
      const mesh = new Mesh(plate.geometry, skin);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.position.set(well.x * metresPerUnit, side * well.y * metresPerUnit, liftTop * metresPerUnit);
      root.add(mesh);
      return { mesh, side, low: 0 };
    });
    const frame = new Group();
    frame.scale.setScalar(metresPerUnit);
    root.add(frame);
    const doors = [-1, 1].flatMap((side) =>
      [true, false].map((lead) => {
        const door = slidingDoor(skin, side, lead);
        frame.add(door.root);
        return { ...door, side, lead };
      }),
    );
    const top = liftTop * metresPerUnit;
    return {
      update(actors: Iterable<Actor>, dt: number) {
        const craft = [...actors].filter((a) => a.deck);
        for (const lift of lifts) {
          const on = craft.find(
            ({ deck, at }) => deck!.stage === 'Lift down' && deck!.phase < 0.83 && Math.sign(at[1]) === lift.side,
          );
          if (on)
            lift.low = clamp(
              liftPadZ(wings.has(on.model) ? (on.model as 'eagle') : 'eagle') * metresPerUnit - on.at[2],
              0,
              60,
            );
          // It comes up again for the next one.
          else lift.low = Math.max(0, lift.low - 9 * dt);
          lift.mesh.position.z = top - lift.low;
        }
        for (const door of doors) {
          const through = craft.find(
            ({ deck, at }) =>
              (deck!.stage === 'Catapult' || deck!.stage === 'Clear bow') &&
              Math.sign(at[1]) === door.side &&
              Math.abs(at[1]) < ((launchTubes[0].y + launchTubes[1].y) / 2) * metresPerUnit === door.lead,
          );
          door.update(through ? through.deck!.phase : 0);
        }
      },
      dispose() {
        for (const door of doors) door.dispose();
      },
    };
  }
  function carrier(air: AirPicture) {
    const { model, length } = air.carrier;
    const plain = model as string;
    const wish: Wish = { model: plain, length, detail: phone ? 0.5 : 0.8 };
    const shape = stock.get(wish),
      plate = plain === 'aurora' ? stock.get({ model: plain, part: 'lift', length, detail: 1 }) : null;
    if (ship && ship.model !== plain) {
      ship.root.removeFromParent();
      ship.deck?.dispose();
      ship.skin.dispose();
      ship = undefined;
    }
    if (ship || !shape || plate === undefined) return;
    const root = new Group(),
      skin = finishMaterial(coatOf(plain, length)),
      hull = new Mesh(shape.geometry, skin);
    hull.castShadow = hull.receiveShadow = true;
    root.add(hull);
    const made: Carrier = {
      model: plain,
      root,
      skin,
      ready: false,
      deck: plate ? deckOf(root, skin, plate) : undefined,
    };
    ship = made;
    root.visible = false;
    scene.add(root);
    void renderer.compileAsync(root, lens, scene).then(() => {
      made.ready = true;
      wake();
    });
  }
  const shipShape = (air: AirPicture) =>
    stock.get({ model: air.carrier.model, length: air.carrier.length, detail: phone ? 0.5 : 0.8 });

  // ── One picture ───────────────────────────────────────────────────────
  const at = new Vector3(),
    up = new Vector3(),
    way = new Vector3(),
    side = new Vector3(),
    mark = new Vector3();

  function light(take: Take, film: AirFilm, reach: number) {
    const { sky } = film;
    const env = space.set(sky, eyeOfSky);
    if (env) scene.environment = env;
    scene.environmentIntensity = sky.lit ? 1.05 : 1.5;
    sun.intensity = sky.lit ? 5.6 : 0.3;
    const middle = take.deck ? add(take.frame.look, take.frame.eye, 0) : ([0, 0, 0] as Vec3);
    sun.target.position.set(...middle);
    sun.position.set(...add(middle, sky.sun, reach * 3));
    const c = sun.shadow.camera;
    c.left = c.bottom = -reach;
    c.right = c.top = reach;
    c.near = 0.5 * reach;
    c.far = 5.5 * reach;
    c.updateProjectionMatrix();
    sun.shadow.normalBias = reach / 700;
    sun.shadow.bias = -0.0003;
    // The eye gets used to a hull that is lit from where it stands.
    const seen =
      take.cut.shot === 'Gun' && take.middle
        ? unit(add(headOf(take.middle), noseOf(take.middle), 0.7))
        : unit(add(take.frame.eye, take.frame.look, -1));
    const glare = sky.lit ? Math.max(0, dot(seen, sky.sun)) : 0,
      wanted = 1.38 / (1 + (take.cut.shot === 'Gun' ? 1.5 : 0.45) * glare);
    exposure += (wanted - exposure) * (take.fresh ? 1 : 0.06);
    renderer.toneMappingExposure = exposure;
    const { shine } = space;
    back.color.setRGB(...shine.tint);
    back.intensity = 1.9 * shine.power;
    back.target.position.set(0, 0, 0);
    back.position.set(...scale(shine.way, 100));
    // Over the left shoulder of whoever looks.
    way.set(-0.55, 0.5, 0.67).applyQuaternion(lens.quaternion);
    fill.intensity = take.cut.shot === 'Bay' ? 2.6 : 1.15;
    fill.target.position.set(0, 0, 0);
    fill.position.copy(way.multiplyScalar(100));
  }

  function point({ frame }: Take, calm: boolean) {
    const { eye, look, up: head, fov } = frame;
    const shake = calm ? 0 : fire.shake;
    at.set(...eye);
    way.set(...look).sub(at);
    const far = way.length();
    if (shake > 0) {
      const wave = (k: number) => Math.sin(now * k) * 0.6 + Math.sin(now * k * 1.73 + 2) * 0.4;
      side.set(wave(47), wave(53), wave(41)).multiplyScalar(0.011 * shake * far);
      way.add(side);
    }
    lens.position.copy(at);
    lens.up.copy(up.set(...head));
    lens.lookAt(at.add(way));
    lens.fov = fov;
    lens.aspect = width / height;
    lens.updateProjectionMatrix();
    lens.updateMatrixWorld();
    eyeOfSky.fov = fov;
    eyeOfSky.aspect = lens.aspect;
    eyeOfSky.quaternion.copy(lens.quaternion);
    eyeOfSky.updateProjectionMatrix();
    eyeOfSky.updateMatrixWorld();
  }

  /** The part of the picture that the craft in the middle fills. The gun camera sits on her, and sees no more than her nose. */
  function outline({ cut, middle, seat, carrier: home }: Take, hull?: Shape | null): Box | undefined {
    if (cut.shot === 'Gun' || (middle && middle.gone !== undefined)) return undefined;
    const half = middle ? bodies.get(middle.id)?.shape.half : hull?.half,
      turn = middle ? middle.turn : ship?.root.quaternion;
    if (!half || !turn) return undefined;
    const box: Box = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity },
      at = middle ? seat(middle) : home;
    for (const axis of [0, 1, 2])
      for (const side of [-1, 1]) {
        mark.set(0, 0, 0).setComponent(axis, side * half[axis]);
        mark.applyQuaternion(turn);
        mark.set(mark.x + at[0], mark.y + at[1], mark.z + at[2]).project(lens);
        const [x, y] = [((mark.x + 1) / 2) * width, ((1 - mark.y) / 2) * height];
        box.left = Math.min(box.left, x);
        box.right = Math.max(box.right, x);
        box.top = Math.min(box.top, y);
        box.bottom = Math.max(box.bottom, y);
      }
    return box;
  }
  function labels(take: Take, hidden: (a: Actor) => boolean, hull?: Shape | null): Label[] {
    const found: Omit<Label, 'words'>[] = [];
    const focal = 1 / Math.tan((lens.fov * Math.PI) / 360);
    for (const a of cast.actors.values()) {
      const main = take.cut.shot === 'Target' ? take.target : take.hero;
      if (a === main || hidden(a) || (a.gone !== undefined && now - a.gone > 0.6)) continue;
      // Nobody reads a name through a deck.
      if (
        a.kind === 'Slug' ||
        a.deck?.stage === 'Transfer rail' ||
        a.deck?.stage === 'Lift down' ||
        (a.deck?.stage === 'Catapult' && a.deck.phase < 0.36)
      )
        continue;
      const seat = take.seat(a);
      mark.set(...seat).applyMatrix4(lens.matrixWorldInverse);
      if (mark.z > -1) continue;
      const depth = -mark.z;
      mark.applyMatrix4(lens.projectionMatrix);
      if (Math.abs(mark.x) > 0.97 || Math.abs(mark.y) > 0.95) continue;
      const { metres, short } = take.away(a);
      found.push({
        id: a.id,
        x: (mark.x + 1) / 2,
        y: (1 - mark.y) / 2,
        size: (a.length * take.sizeOf(a) * focal) / (2 * depth),
        name: a.name,
        kind: a.model === 'unknown' ? 'guess' : isRoundKind(a.kind) ? 'round' : a.friendly ? 'ours' : 'theirs',
        metres,
        short,
        target: a === take.target || (take.cut.shot === 'Target' && a === take.hero),
        about: !!a.deck,
      });
    }
    const weight = (l: Omit<Label, 'words'>) =>
      (l.target ? 4 : l.kind === 'theirs' ? 2 : l.kind === 'round' ? 0 : 1) + l.size;
    found.sort((a, b) => weight(b) - weight(a));
    return placed(found, width, height, phone ? 4 : 6, outline(take, hull));
  }

  return {
    renderer,
    operator,
    get waiting() {
      return stock.waiting;
    },
    resize(w: number, h: number) {
      if (w === width && h === height) return;
      [width, height] = [w, h];
      renderer.setSize(w, h, false);
    },
    draw({ air, film, camera, flight, mark: marked, dt, calm }: Shot): Picture {
      frames++;
      now += dt;
      const take = operator.look({
        air,
        film,
        now,
        dt,
        camera,
        flight,
        mark: marked,
        aspect: width / height,
        calm,
        perch: (a) => shapeFor(a, true)?.[1].perch,
        bay: (a) => {
          const plan = isCraftId(a.model) ? craftPlans[a.model] : undefined,
            bay = plan?.bays.find((b) => b.id === runs.get(a.id)?.bay) ?? plan?.bays[0];
          return bay && { at: scale(bay.at, plan!.metres / plan!.mesh), out: bay.out };
        },
      });
      const { actors } = cast,
        { hero, target, news, cut } = take;
      const close = new Set([hero?.id, cut.shot === 'Target' ? target?.id : undefined]);

      carrier(air);
      // Ask for every hull in the fight now, so that nobody waits for one later.
      for (const a of actors.values()) if (isCraftId(a.model)) void shapeFor(a, true);

      // ── Who is there ──
      for (const a of actors.values()) {
        const near = long(add(take.seat(a), take.frame.eye, -1)),
          // A hull too small to be seen is only the light of her drives.
          small = ((a.length * take.sizeOf(a)) / Math.max(1, near)) * height < 3;
        const burnt = fire.burnt(a, now) || take.out(a);
        const found = burnt || small ? undefined : shapeFor(a, close.has(a.id));
        let body = bodies.get(a.id);
        if (!found) {
          if (body) shelve(a.id);
          continue;
        }
        const [wish, shape] = found,
          key = keyOf(wish);
        if (body && body.key !== key) {
          // The finer hull takes her place once it can be drawn.
          const better = spare.find((b) => b.key === key && b.ready);
          if (better || !body.ready) {
            shelve(a.id);
            body = undefined;
          } else if (!spare.some((b) => b.key === key)) {
            const made = dress(a, wish, shape);
            made.root.removeFromParent();
            spare.push(made);
          }
        }
        if (!body) bodies.set(a.id, (body = dress(a, wish, shape)));
      }
      for (const id of bodies.keys()) if (!actors.has(id)) shelve(id);

      for (const { by, round } of news.launches) {
        const a = actors.get(by),
          plan = a && isCraftId(a.model) ? craftPlans[a.model] : undefined,
          run = runs.get(by);
        // A second round of the same salvo leaves through the same doors.
        if (!plan?.bays.length || (run && now - run.start < BAY_SECONDS - OPENS)) continue;
        const from = film.bodies.get(round)?.bay,
          bay = plan.bays.find((b) => b.id === from) ?? plan.bays[0];
        runs.set(by, { start: now, bay: bay.id, module: bay.module });
      }
      // The camera comes a moment after the order. Here the doors wait for it.
      if (take.fresh && cut.shot === 'Bay' && hero && runs.has(hero.id)) runs.get(hero.id)!.start = now;
      for (const [id, run] of runs) if (!actors.has(id) || now - run.start > BAY_SECONDS) runs.delete(id);
      /** Seconds since a round came out of the bay, in the picture that is made of it. Below zero the bay itself still shows it. */
      const since = (a: Actor) => {
        const run = a.launcher === undefined ? undefined : runs.get(a.launcher);
        return run && bodies.get(a.launcher!)?.rig ? now - run.start - LEAVES : now - a.born;
      };
      const hidden = (a: Actor) => since(a) < 0 || take.out(a);
      const seats = new Map<number, Vec3>();
      const seat = (a: Actor): Vec3 => {
        let place = seats.get(a.id);
        if (place) return place;
        place = take.seat(a);
        const from = a.launcher === undefined ? undefined : actors.get(a.launcher);
        const t = since(a);
        if (from && t < 3) {
          // From the bay out to where she really is by now.
          way
            .set(1, 0, -0.16)
            .applyQuaternion(from.turn)
            .multiplyScalar(14 + 26 * Math.max(0, t) ** 1.6);
          const start = add(take.seat(from), way.toArray());
          const k = ease(t, 0.4, 3);
          place = add(scale(start, 1 - k), place, k);
        }
        seats.set(a.id, place);
        return place;
      };

      for (const [id, body] of bodies) {
        const a = actors.get(id)!;
        body.used = frames;
        body.root.visible = body.ready && !hidden(a);
        body.root.position.set(...seat(a));
        body.root.scale.setScalar(take.sizeOf(a));
        body.root.quaternion.copy(a.turn);
        const gear = a.deck?.gear ?? 0;
        if (gear > 0.02 && wings.has(a.model) && !body.gear) {
          const legs = stock.get({ model: a.model, part: 'gear', length: a.length, detail: 0.6 });
          if (legs) {
            body.gear = new Mesh(legs.geometry, body.skin);
            body.gear.castShadow = true;
            body.root.add(body.gear);
          }
        }
        if (body.gear) {
          body.gear.visible = gear > 0.02;
          body.gear.scale.z = Math.max(0.02, gear);
        }
        if (body.rig) {
          const run = runs.get(id) ?? { start: 0, bay: craftPlans[a.model as 'eagle'].bays[0].id };
          body.rig.update({ ...run, seconds: runs.has(id) ? Math.min(BAY_SECONDS, OPENS + now - run.start) : 0 }, calm);
          if (body.glow && body.glow.intensity > 0.01) {
            body.root.updateMatrixWorld();
            mark.copy(body.glow.position).applyMatrix4(body.rig.root.matrixWorld);
            const { r, g, b } = body.glow.color;
            fire.shine(mark.toArray(), Math.min(1.4, body.glow.intensity / 40), [r, g, b]);
          }
        }
      }
      if (ship) {
        ship.root.visible = ship.ready;
        ship.root.position.set(...take.carrier);
        side.set(...air.carrier.nose);
        ship.root.rotation.set(0, 0, Math.atan2(side.y, side.x));
        ship.deck?.update(actors.values(), dt);
      }

      const place: Place = {
        actors,
        seat,
        spot: take.spot,
        hidden,
        shape: (a) => bodies.get(a.id)?.shape ?? shapeFor(a, false)?.[1],
        hero: hero?.id,
        stream:
          take.deck || !hero || cut.shot === 'Wreck'
            ? undefined
            : add([0, 0, 0], body3(hero), -clamp(20 + 0.06 * long(hero.velocity), 20, 60)),
        eye: take.frame.eye,
        look: take.frame.look,
      };
      fire.happen(news, now, place);
      // Her own drives glow too.
      const hull = ship?.ready ? shipShape(air) : undefined;
      fire.draw(
        now,
        place,
        calm,
        hull ? { at: take.carrier, shape: hull, push: film.carrier, nose: air.carrier.nose } : undefined,
      );

      point(take, calm);
      light(
        take,
        film,
        cut.shot === 'Deck' ? 0.58 * air.carrier.length : take.deck ? 95 : 1.25 * (take.middle?.length ?? 20),
      );
      renderer.clear();
      renderer.render(space.scene, eyeOfSky);
      renderer.clearDepth();
      renderer.render(scene, lens);

      const main = cut.shot === 'Target' ? target : hero;
      const ready =
        take.cut.shot === 'Deck' || !main
          ? !!ship?.ready
          : main.model === 'unknown' || main.gone !== undefined || !!bodies.get(main.id)?.ready;
      const arms = hero && isCraftId(hero.model) ? craftPlans[hero.model] : undefined,
        weapon = hero && runs.has(hero.id) ? 'Missile away' : arms?.gun.name;
      return {
        take,
        labels: labels(take, hidden, hull),
        weapon,
        ready,
        moving: fire.busy || stock.waiting > 0 || !ready,
      };
    },
    /** What it keeps on the graphics card. */
    get load() {
      const { memory, render, programs } = renderer.info;
      return {
        geometries: memory.geometries,
        textures: memory.textures,
        triangles: render.triangles,
        calls: render.calls,
        programs: programs?.length ?? 0,
      };
    },
    dispose() {
      if (gone) return;
      gone = true;
      for (const body of [...bodies.values(), ...spare]) {
        body.rig?.dispose();
        body.skin.dispose();
      }
      ship?.deck?.dispose();
      ship?.skin.dispose();
      stock.dispose();
      fire.dispose();
      space.dispose();
      sun.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
  function body3(a: Actor): Vec3 {
    return up.set(1, 0, 0).applyQuaternion(a.turn).toArray();
  }
}
export type FlightCamera = ReturnType<typeof flightCamera>;
