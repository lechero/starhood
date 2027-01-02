import {
  AdditiveBlending,
  BackSide,
  Box3,
  BoxGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  DirectionalLight,
  Group,
  InstancedMesh,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Raycaster,
  Scene,
  SpotLight,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
  type BufferGeometry,
} from 'three';
import { jdFromUnixMs } from '../../lib/astro/time';
import { livingSol } from '../../lib/world/system';
import { OrbitInput } from '../camera';
import { craftCoat } from '../craft/coat';
import { craftGeometry } from '../craft/hulls';
import { craftPlans, type CraftId } from '../craft/plans';
import { daylight } from '../finish/daylight';
import { finishMaterial, type Skin } from '../finish/finish';
import { hollows } from '../finish/hollows';
import { plumeMaterial } from '../ship-effects';
import { planet } from '../ship-worlds';
import { createSky } from '../sky';
import { makeGlowTexture } from '../textures';
import { handheld, inTurns } from '../turns';
import { bayDemo, type BayDemo } from './bay-demo';
import * as rooms from './hall';
import { simurghGeometry } from './hull';
import { arrange, plinth, raise, type Measure, type Stand } from './layout';
import { measured } from './measure';
import * as ship from './ship';
import { sights, type SightId } from './sights';
import { restHeading, sortie, type Phase, type Sortie } from './sortie';

// The Simurgh with a real gallery inside her, in meters. Three pictures lie
// over each other, drawn by one camera: the sky, the ship in the sun, and the
// hall under its lamps. So the eye can go from far outside to the nose of a
// fighter without a cut.

export type Place = 'ship' | 'gallery' | 'craft' | 'trip';
export type News = {
  /** How much is built, from 0 to 1. */
  built: number;
  /** There is something to look at. */
  seen: boolean;
  /** What each craft measures, once she is built. */
  sizes: Partial<Record<CraftId, Measure>>;
  place: Place;
  craft?: CraftId;
  sight?: SightId;
  raised: boolean;
  turning: boolean;
  /** Her stand is a turntable. A long craft lies in a fixed berth. */
  turns?: boolean;
  playing: boolean;
  seconds: number;
  end: number;
  phase?: Phase;
  /** When each phase starts, in seconds. */
  starts?: Record<Phase, number>;
  demo?: readonly { id: string; name: string }[];
};
/** Where each marker in sight stands on the screen, in pixels. */
export type Marks = Partial<Record<SightId | CraftId, { x: number; y: number }>>;

const { floor, roof, throat, lift, parts } = ship;
const sides = [-1, 1] as const;
const smooth = (t: number) => {
  const u = MathUtils.clamp(t, 0, 1);
  return u * u * u * (u * (6 * u - 15) + 10);
};

type Exhibit = {
  id: CraftId;
  m: Measure;
  stand: Stand;
  /** Stands at the middle of her box and carries her pose. */
  root: Group;
  /** In her own builder units. */
  frame: Group;
  hull: Mesh;
  skin: Skin;
  table: Mesh;
  post: Mesh;
  jets: Group;
  plume: ReturnType<typeof plumeMaterial>;
  trip: Sortie;
  spin: number;
  up: number;
};

/** The places aft where a hull glows, whoever she is: her exhausts, with the size of each. */
function exhausts(geometry: BufferGeometry) {
  const { position: p, glow } = geometry.attributes,
    { min, max } = geometry.boundingBox!,
    long = max.x - min.x;
  const found: { lo: Vector3; hi: Vector3 }[] = [];
  const at = new Vector3();
  for (let i = 0; i < p.count; i++) {
    if (glow.getX(i) < 1 || p.getX(i) > min.x + 0.22 * long) continue;
    at.fromBufferAttribute(p, i);
    const near = found.find(
      ({ lo, hi }) =>
        at.y > lo.y - 0.018 * long &&
        at.y < hi.y + 0.018 * long &&
        at.z > lo.z - 0.018 * long &&
        at.z < hi.z + 0.018 * long,
    );
    if (near) {
      near.lo.min(at);
      near.hi.max(at);
    } else found.push({ lo: at.clone(), hi: at.clone() });
  }
  return found
    .map(({ lo, hi }) => ({
      x: lo.x,
      y: (lo.y + hi.y) / 2,
      z: (lo.z + hi.z) / 2,
      r: Math.max(hi.y - lo.y, hi.z - lo.z) / 2,
    }))
    .filter(({ r }) => r > 0.006 * long)
    .sort((a, b) => b.r - a.r)
    .slice(0, 6);
}

/** Her name and her length on the floor in front of her stand. */
function nameplate(name: string, length: number) {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [1024, 160];
  const pen = canvas.getContext('2d')!;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillStyle = '#eef6ff';
  pen.font = '700 92px "Geist Variable", system-ui, sans-serif';
  pen.fillText(name.toUpperCase(), 512, 62, 1000);
  pen.fillStyle = '#ffc45c';
  pen.font = '500 46px "Geist Mono Variable", ui-monospace, monospace';
  pen.fillText(`${Math.round(length)} M`, 512, 134);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return new Mesh(
    new PlaneGeometry(1, 160 / 1024),
    new MeshBasicMaterial({ map, transparent: true, opacity: 0.82, depthWrite: false, color: 0xb9c4d2 }),
  );
}

/** What the metal in the hall reflects: rows of lamps over a dark deck, and daylight from ahead. */
function lamps(renderer: WebGLRenderer) {
  const scene = new Scene();
  const box = (x: number, y: number, z: number, l: number, w: number, h: number, color: Color, side = 0) => {
    const mesh = new Mesh(new BoxGeometry(l, w, h), new MeshBasicMaterial({ color, side: side ? BackSide : 0 }));
    mesh.position.set(x, y, z);
    scene.add(mesh);
  };
  const grey = (v: number, tint = 1) => new Color(v * 0.92, v, v * 1.1 * tint);
  box(0, 0, 4, 90, 24, 11, grey(0.26), 1);
  box(0, 0, -1.4, 88, 23.6, 0.1, grey(0.13));
  for (const y of [-8.2, -5, -1.7, 1.7, 5, 8.2])
    for (let x = -36; x <= 36; x += 6) box(x, y, 9.3, 4.4, 0.55, 0.1, new Color(13, 13.4, 14));
  for (const y of sides) for (let x = -33; x <= 33; x += 6) box(x, y * 11.8, 3, 4, 0.1, 1.8, new Color(0.7, 1.3, 2.1));
  box(44, 0, 3, 0.1, 9, 5, new Color(1.6, 2.1, 2.9));
  const maker = new PMREMGenerator(renderer),
    around = maker.fromScene(scene, 0.012, 0.1, 200);
  maker.dispose();
  scene.traverse((o) => {
    if (o instanceof Mesh) {
      o.geometry.dispose();
      (o.material as MeshBasicMaterial).dispose();
    }
  });
  return around;
}

export function carrierShow(
  canvas: HTMLCanvasElement,
  craft: readonly CraftId[],
  wake: () => void,
  tell: (news: News) => void,
) {
  const phone = handheld();
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, phone ? 1.5 : 2));
  renderer.autoClear = false;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.35;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  // ── The three pictures ────────────────────────────────────────────────
  const far = new Scene(),
    outside = new Scene(),
    hall = new Scene();
  const camera = new PerspectiveCamera(38, 1, 1, 20000),
    eyeOfSky = new PerspectiveCamera(38, 1, 0.1, 400);
  const dot = makeGlowTexture(0.06);
  const sky = createSky(dot, Math.min(window.devicePixelRatio, 2));
  sky.setOpacity(0.95);
  far.add(sky.group);
  const home = planet(
    livingSol.bodies.find((b) => b.id === 'earth')!,
    wake,
  );
  home.pole.scale.setScalar(60);
  home.pole.position.set(-20, -26, -68);
  far.add(home.pole);
  // Her orbit crosses the middle latitudes, so the pole lies off to one side.
  home.pole.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(0.45, -0.78, 0.42).normalize());
  // Where the planet lies, seen from the sun: the light comes over the starboard bow, from high up.
  const fromSun = new Vector3(-0.5, 0.45, -0.74).normalize(),
    now = jdFromUnixMs(Date.now());
  const day = daylight(renderer, outside);
  const sun = outside.children.find((o): o is DirectionalLight => o instanceof DirectionalLight && o.castShadow)!;
  // A craft low over the deck needs a finer shadow than a whole ship does.
  if (phone) {
    sun.shadow.mapSize.setScalar(2048);
    sun.shadow.radius = 1.1;
  }

  const around = lamps(renderer);
  hall.environment = around.texture;
  hall.environmentIntensity = 0.95;
  const overhead = new DirectionalLight(0xf4f8ff, 2.3);
  overhead.castShadow = true;
  overhead.shadow.mapSize.setScalar(phone ? 2048 : 4096);
  overhead.shadow.radius = 3;
  overhead.shadow.normalBias = 0.12;
  overhead.shadow.bias = -0.0003;
  hall.add(overhead, overhead.target);
  const key = new SpotLight(0xfff0d6, 0, 0, 0.5, 0.7, 0);
  hall.add(key, key.target);

  // ── Who is there ──────────────────────────────────────────────────────
  const exhibits: Exhibit[] = [];
  const trash: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(thing: T) => (trash.push(thing), thing);
  let gallery = arrange([]);
  let shell: Mesh | undefined;
  let hullSkin: Skin | undefined, hallSkin: Skin | undefined;
  const platform = { in: new Mesh(), out: new Mesh() };
  let sled: Mesh | undefined;
  let news: News = {
    built: 0,
    seen: false,
    sizes: {},
    place: 'ship',
    raised: false,
    turning: !calm.matches,
    playing: false,
    seconds: 0,
    end: 0,
  };
  const say = (change: Partial<News>) => {
    news = { ...news, ...change };
    tell(news);
    wake();
  };
  const chosen = () => exhibits.find((e) => e.id === news.craft);

  // ── Building, a piece at a time ───────────────────────────────────────
  let dead = false;
  function* carrier(): Generator<void> {
    const geometry = keep(simurghGeometry({ open: true, detail: phone ? 0.6 : 1 }));
    geometry.scale(ship.metres / 400, ship.metres / 400, ship.metres / 400);
    yield;
    const skin = (hullSkin = keep(
      finishMaterial({ metres: ship.metres, unit: 1, lamps: 0.2, open: 0.3, worn: 0, plated: 0.7, loose: true }),
    ));
    shell = new Mesh(geometry, skin);
    shell.castShadow = shell.receiveShadow = true;
    outside.add(shell);
    yield;
    skin.shade(hollows(shell, skin));
    skin.follow(shell);
    yield;
    const halo = keep(new SpriteMaterial({ map: dot, color: 0x5bddff, blending: AdditiveBlending, depthWrite: false }));
    for (const [y, z, r] of ship.drives)
      for (const side of sides) {
        const sprite = new Sprite(halo);
        sprite.position.set(ship.lips - 12, side * y, z);
        sprite.scale.setScalar(r * 3.2);
        outside.add(sprite);
      }
  }
  function* inside(): Generator<void> {
    const detail = phone ? 0.5 : craft.length > 6 ? 0.8 : 1;
    // Measure first: the hall is laid out round what she carries.
    const built: { id: CraftId; m: Measure; geometry: BufferGeometry }[] = [];
    for (const id of craft) {
      const geometry = keep(craftGeometry(id, { detail }));
      built.push({ id, geometry, m: measured(id, geometry) });
      yield;
    }
    gallery = arrange(built);
    // Large clean panels: nobody lets a show deck rust.
    const clean = { unit: 1, machine: true, lamps: 0, open: 0, worn: 0, relief: 0.5 };
    const skin = (hallSkin = keep(finishMaterial({ ...clean, metres: 46 })));
    const room = new Mesh(keep(rooms.hallGeometry(gallery)), skin);
    room.receiveShadow = true;
    hall.add(room);
    yield;
    const deck = keep(finishMaterial({ ...clean, metres: 34, relief: 0.2, gloss: 1 }));
    const ground = new Mesh(keep(rooms.floorGeometry(gallery)), deck);
    ground.receiveShadow = true;
    hall.add(ground);
    yield;
    const plates = keep(rooms.platformGeometry());
    platform.in = new Mesh(plates, deck);
    platform.out = new Mesh(plates, hullSkin ?? deck);
    for (const p of [platform.in, platform.out]) p.receiveShadow = true;
    hall.add(platform.in);
    outside.add(platform.out);

    // The overhead light falls a little from ahead, and covers the hall to the lift.
    const middle = (gallery.aft + parts.lift.fore) / 2,
      long = (parts.lift.fore - gallery.aft) / 2 + 12;
    overhead.target.position.set(middle, 0, floor);
    overhead.position.set(middle + 60, 24, floor + 260);
    Object.assign(overhead.shadow.camera, { left: -130, right: 130, bottom: -long, top: long, near: 190, far: 300 });
    // The long side of the map lies along the hall.
    overhead.shadow.camera.up.set(1, 0, 0);
    overhead.shadow.camera.updateProjectionMatrix();
    yield;
    for (const { id, geometry, m } of built) {
      const plan = craftPlans[id],
        stand = gallery.stands.find((s) => s.id === id)!,
        unit = plan.metres / (geometry.boundingBox!.max.x - geometry.boundingBox!.min.x);
      const coat = keep(finishMaterial({ metres: plan.metres, unit: 1, ...craftCoat, ...plan.coat }));
      const root = new Group(),
        frame = new Group(),
        hull = new Mesh(geometry, coat);
      hull.castShadow = hull.receiveShadow = true;
      frame.scale.setScalar(unit);
      frame.position.set(-m.middle, 0, -(m.foot + m.height / 2));
      frame.add(hull);
      root.add(frame);
      coat.shade(hollows(root, coat));
      yield;
      // Her fire, wherever she carries it.
      const plume = keep(plumeMaterial(true)),
        sheet = keep(new PlaneGeometry(1, 1, 1, 22)),
        jets = new Group();
      for (const { x, y, z, r } of exhausts(geometry)) {
        const jet = new Mesh(sheet, plume);
        jet.position.set(x, y, z);
        jet.rotation.z = Math.PI / 2;
        jet.scale.setScalar(r / 4);
        jet.frustumCulled = false;
        jets.add(jet);
      }
      jets.visible = false;
      frame.add(jets);
      const table = new Mesh(keep(rooms.standGeometry(stand, m)), skin),
        post = new Mesh(keep(rooms.postGeometry(m)), skin);
      table.receiveShadow = true;
      table.position.set(stand.x, stand.y, floor);
      post.position.set(stand.x, stand.y, floor + plinth);
      post.visible = false;
      hall.add(root, table, post);
      const sign = nameplate(plan.name, plan.metres),
        wide = Math.min(20, 1.5 * stand.half[1]);
      keep(sign.geometry);
      keep(sign.material);
      keep(sign.material.map!);
      sign.scale.setScalar(wide);
      // Read from the lift, looking aft.
      sign.rotation.z = Math.PI / 2;
      // Nothing is written over the rail in the aisle.
      const beside = stand.side ? 0 : 0.5 * stand.half[1] + 2;
      sign.position.set(stand.x + stand.half[0] - wide * 0.09, stand.y + beside, floor + 0.07);
      hall.add(sign);
      exhibits.push({
        id,
        m,
        stand,
        root,
        frame,
        hull,
        skin: coat,
        table,
        post,
        jets,
        plume,
        trip: sortie(stand, m),
        spin: restHeading(stand),
        up: 0,
      });
      settle(exhibits.at(-1)!);
      yield;
    }
    // The crew, in the colors of their trades.
    const cloth = keep(new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
    const { people, carts } = rooms.crewSpots(gallery, built);
    for (const [spots, geometry] of [
      [people, rooms.crewGeometry()],
      [carts, rooms.cartGeometry()],
    ] as const) {
      const all = keep(new InstancedMesh(keep(geometry), cloth, spots.length)),
        at = new Object3D(),
        tint = new Color();
      spots.forEach(({ x, y, turn, color }, i) => {
        at.position.set(x, y, floor);
        at.rotation.z = turn;
        at.updateMatrix();
        all.setMatrixAt(i, at.matrix);
        all.setColorAt(i, tint.setHex(color));
      });
      all.castShadow = all.receiveShadow = true;
      all.computeBoundingSphere();
      hall.add(all);
    }
  }
  /** Puts a craft back on her stand. */
  function settle({ root, stand, m, spin, up, post, table }: Exhibit) {
    if (root.parent !== hall) hall.add(root);
    root.position.set(stand.x, stand.y, floor + plinth + m.height / 2 + up * raise(m));
    root.rotation.set(0, 0, spin);
    table.rotation.z = spin;
    post.visible = up > 0.001;
    post.scale.z = Math.max(0.001, up * raise(m));
    post.rotation.z = spin;
  }
  async function build(first: Place) {
    const order = first === 'ship' ? [carrier, inside] : [inside, carrier];
    const steps = 4 + craft.length * 3 + 6;
    let done = 0;
    for (const make of order) {
      const counted = function* (): Generator<void> {
        for (const _ of make()) {
          say({ built: Math.min(0.96, ++done / steps) });
          yield;
        }
      };
      await inTurns(counted(), () => dead);
      if (dead) return;
      await renderer.compileAsync(make === carrier ? outside : hall, camera);
      if (dead) return;
      // The ship can be looked at while her hall is still being built.
      if (make === inside) say({ sizes: Object.fromEntries(exhibits.map(({ id, m }) => [id, m])) });
      say({ seen: true });
    }
    platform.out.material = hullSkin!;
    say({ built: 1 });
  }

  // ── The camera ────────────────────────────────────────────────────────
  const input = new OrbitInput(canvas, wake);
  input.minPolar = 0.05;
  const eye = new Vector3(1700, 1500, 950),
    look = new Vector3(0, 0, 10);
  const want = { eye: new Vector3(), look: new Vector3(), fov: 38 };
  const ray = new Vector3(),
    target = new Vector3();
  let move: { t: number; long: number; eyes: Vector3[]; looks: Vector3[]; fov: number } | undefined;
  let shot = '';
  const upright = () => canvas.clientWidth < canvas.clientHeight;
  const away = (azimuth: number, polar: number, distance: number, out: Vector3) =>
    out
      .set(Math.sin(azimuth) * Math.sin(polar), -Math.cos(azimuth) * Math.sin(polar), Math.cos(polar))
      .multiplyScalar(distance);
  const within = (p: Vector3) =>
    p.x < ship.bow && p.x > gallery.aft && p.z < roof + 4 && p.z > floor - 4 && Math.abs(p.y) < 110;

  /** Draws an eye in the hall along its line of sight until it stands clear of every wall. */
  function indoors(from: Vector3, at: Vector3) {
    for (let i = 0; i < 24; i++) {
      const wall = at.x > 824 ? throat.width / 2 - 3 : rooms.wallAt(at.x) - 7;
      const shaft = Math.abs(at.x - lift.x) < lift.length / 2 - 3 && Math.abs(at.y) < lift.width / 2 - 3;
      const top = shaft ? ship.deck + 60 : at.x > 824 ? floor + throat.height - 3 : roof - 4.5;
      if (Math.abs(at.y) < wall && at.z < top && at.z > floor + 1.3 && at.x > gallery.aft + 6) return;
      at.lerp(from, 0.07);
    }
    at.z = Math.max(floor + 1.3, at.z);
  }
  /** Where the lens wants to be for what is on show. */
  function aim() {
    const tall = upright();
    if (news.place === 'ship') {
      const sight = sights.find((s) => s.id === news.sight);
      if (sight) want.look.set(...sight.at);
      else want.look.set(0, 0, 8);
      want.fov = 38;
      const reach = (sight ? sight.view[2] : 2300) * (tall ? 1.6 : 1) * input.distance;
      want.eye.copy(want.look).add(away(input.azimuth, input.polar, reach, ray));
      return;
    }
    want.fov = tall ? 62 : 48;
    if (news.place === 'gallery') {
      if (tall) want.fov = 74;
      want.look.set(parts.gallery.fore - 74, 0, floor + 6);
      want.eye.copy(want.look).add(away(input.azimuth, input.polar, (tall ? 236 : 138) * input.distance, ray));
      indoors(want.look, want.eye);
      return;
    }
    const one = chosen();
    if (!one) return;
    const size = Math.hypot(one.m.length, one.m.span);
    if (news.place === 'craft') {
      want.look.set(one.stand.x, one.stand.y, floor + plinth + one.m.height / 2 + one.up * raise(one.m));
      want.eye.copy(want.look).add(away(input.azimuth, input.polar, size * (tall ? 1.6 : 1.02) * input.distance, ray));
      indoors(want.look, want.eye);
      return;
    }
    ride(one, size);
  }
  /** The cameras of a trip, one after another. */
  function ride({ trip, m }: Exhibit, size: number) {
    const t = news.seconds,
      fix = trip.at(t),
      { starts } = trip,
      tall = upright() ? 1.45 : 1;
    target.set(...fix.at);
    want.look.copy(target);
    const near = (0.95 * size + 9) * tall * input.distance;
    const [cos, sin] = [Math.cos(fix.heading), Math.sin(fix.heading)];
    /** Ahead of her, to her port side and over her, in shares of the distance. */
    const beside = (ahead: number, port: number, over: number, k = 1) =>
      want.eye.set(
        target.x + (ahead * cos - port * sin) * near * k,
        target.y + (ahead * sin + port * cos) * near * k,
        target.z + over * near * k,
      );
    let name: string;
    const phase = trip.phase(t),
      free = t - starts.Away;
    if (phase === 'Stand') {
      name = 'hall';
      want.eye.set(target.x + near * 0.95, target.y * 0.45, target.z + near * 0.28);
    } else if (phase === 'Aisle') {
      name = 'hall';
      want.eye.set(Math.min(target.x + near * 0.95, 900), near * 0.24, target.z + near * 0.2);
    } else if (phase === 'Catapult') {
      name = 'catapult';
      want.eye.set(lift.x - m.length / 2 - 14 * tall, 9, floor + plinth + m.height + 5);
      want.look.lerp(new Vector3(ship.bow + 200, 0, -14), 0.35);
    } else if (free < 3.1) {
      name = 'mouth';
      want.eye.set(ship.bow + 70 + 4.6 * size, -(26 + 2 * size) * tall, -24);
      want.look.x = Math.max(ship.bow - 20, target.x);
    } else if (phase === 'Away') {
      name = 'chase';
      // From her far side, so that the ship she left is always behind her.
      want.eye
        .copy(target)
        .sub(ray.set(250, 0, 40))
        .normalize()
        .multiplyScalar(1.15 * near)
        .add(target);
      want.eye.z += 0.22 * near;
    } else if (phase === 'Pass') {
      name = 'pass';
      // From outboard, with the whole ship behind her.
      beside(0.62, -1.15, 0.16);
    } else if (phase === 'Homeward') {
      name = 'homeward';
      beside(-1.5, 0.2, 0.5);
    } else if (phase === 'Recovery') {
      name = 'homeward';
      const low = smooth((t - starts.Recovery) / 9);
      beside(-1.5, 0.2 + 0.05 * low, 0.5 - 0.06 * low);
      want.eye.y = MathUtils.clamp(want.eye.y, -40, 40);
    } else if (phase === 'Lift') {
      name = 'homeward';
      const k = Math.min(1, 52 / (1.5 * near));
      beside(-1.02, 0.25, 0.44, k);
      // A large one fills the shaft: look down on her from its after corner.
      const more = Math.max(0, near - 40);
      want.eye.add(ray.set(-0.6 * more, Math.min(0.5 * more, 24), 0.8 * more));
      want.eye.x = Math.max(want.eye.x, lift.x - lift.length / 2 + 4);
    } else {
      name = 'berth';
      want.eye.set(Math.min(target.x + near * 0.95, 812), near * 0.22 + target.y * 0.45, target.z + near * 0.24);
    }
    // The reader may look round her from wherever the camera stands.
    ray.subVectors(want.eye, want.look);
    const turn = input.azimuth,
      long = Math.hypot(ray.x, ray.y),
      tip = MathUtils.clamp(Math.atan2(long, ray.z) + (input.polar - Math.PI / 2), 0.08, Math.PI - 0.08),
      reach = ray.length(),
      bearing = Math.atan2(ray.y, ray.x) + turn;
    want.eye
      .set(Math.cos(bearing) * Math.sin(tip), Math.sin(bearing) * Math.sin(tip), Math.cos(tip))
      .multiplyScalar(reach)
      .add(want.look);
    if (trip.inside(t) && name !== 'mouth') indoors(want.look, want.eye);
    if (name !== 'catapult' && name !== 'hall' && name !== 'berth' && phase !== 'Lift') want.fov = 44;
    if (shot !== name) {
      shot = name;
      move = undefined;
    }
  }
  /** Flies from here to there: through the mouth if a wall is between, and never through the hull. */
  function travel(long?: number) {
    shot = '';
    if (calm.matches) {
      move = undefined;
      return;
    }
    aim();
    const going = within(want.eye),
      coming = within(eye);
    const way: [Vector3, Vector3][] = [];
    if (going !== coming) {
      const other = going ? eye : want.eye,
        side = Math.sign(other.y) || -1;
      const gate: [Vector3, Vector3][] = [
        [new Vector3(1560, side * 300, 130), new Vector3(840, 0, 0)],
        [new Vector3(1130, side * 26, -2), new Vector3(800, 0, -14)],
        [new Vector3(915, 0, -12), new Vector3(660, 0, -20)],
      ];
      // From close to the mouth there is no need to go round.
      if (other.x > 1000) gate.shift();
      way.push(...(going ? gate : gate.toReversed()));
    } else if (going && eye.distanceTo(want.eye) > 55) {
      // Down the aisle, over the heads of the crew and under the lamps.
      const mid = eye.clone().lerp(want.eye, 0.5);
      mid.y *= 0.3;
      mid.z = Math.max(mid.z, floor + 20);
      way.push([mid, look.clone().lerp(want.look, 0.6)]);
    } else if (!going && eye.distanceTo(want.eye) > 900) {
      // Round the ship, and not over the deck.
      const mid = eye.clone().lerp(want.eye, 0.5),
        reach = Math.max(900, 0.5 * (eye.length() + want.eye.length()));
      if (mid.length() < reach) mid.setLength(Math.max(mid.length(), reach * 0.85));
      way.push([mid, look.clone().lerp(want.look, 0.5)]);
    }
    const eyes = [eye.clone(), ...way.map(([e]) => e)],
      looks = [look.clone(), ...way.map(([, l]) => l)];
    move = {
      t: 0,
      long: long ?? MathUtils.clamp(0.9 + 0.95 * eyes.length + eye.distanceTo(want.eye) / 2600, 1.5, 5),
      eyes,
      looks,
      fov: camera.fov,
    };
  }
  const curve = new CatmullRomCurve3([], false, 'centripetal');
  function steer(dt: number) {
    aim();
    if (!move) {
      eye.copy(want.eye);
      look.copy(want.look);
      camera.fov = want.fov;
      return false;
    }
    move.t += dt / move.long;
    const t = smooth(move.t);
    curve.points = [...move.eyes, want.eye];
    curve.getPoint(t, eye);
    curve.points = [...move.looks, want.look];
    curve.getPoint(Math.min(1, t * 1.06), look);
    camera.fov = MathUtils.lerp(move.fov, want.fov, t);
    if (move.t >= 1) move = undefined;
    return true;
  }
  /** Sets the lens for a new subject. */
  function frameUp(azimuth: number, polar: number, limits: [number, number]) {
    input.setAngles(azimuth, polar);
    input.setDistance(1);
    [input.minDistance, input.maxDistance] = limits;
  }

  const frameGallery = () => frameUp(Math.PI / 2 - (upright() ? 0.05 : 0.16), upright() ? 1.36 : 1.33, [0.45, 1.15]);

  // ── What may be asked of it ───────────────────────────────────────────
  let demo: { of: CraftId; it: BayDemo; bench?: Object3D } | undefined;
  const endDemo = () => {
    demo?.it.dispose();
    demo?.bench?.removeFromParent();
    demo = undefined;
  };
  function leave() {
    const one = chosen();
    if (one && news.place === 'trip') {
      one.jets.visible = false;
      settle(one);
    }
    endDemo();
  }
  function toShip(sight?: SightId) {
    leave();
    say({ place: 'ship', craft: undefined, sight, raised: false, playing: false, demo: undefined });
    const s = sights.find(({ id }) => id === sight);
    if (s) frameUp(s.view[0], s.view[1], [0.35, 2.4]);
    // On a phone held upright she points at the reader, so that all of her fits.
    else if (upright()) frameUp(1.86, 0.84, [0.3, 2.2]);
    else frameUp(2.3, 1.1, [0.3, 2.2]);
    travel();
  }
  function toGallery() {
    leave();
    say({ place: 'gallery', craft: undefined, sight: undefined, raised: false, playing: false, demo: undefined });
    frameGallery();
    travel();
  }
  function toCraft(id: CraftId) {
    leave();
    const one = exhibits.find((e) => e.id === id);
    if (!one) return;
    say({
      place: 'craft',
      craft: id,
      turns: one.stand.turns,
      sight: undefined,
      raised: false,
      playing: false,
      demo: undefined,
    });
    // From ahead and from the aisle, so that her nose and her name are both in the picture.
    const from = one.stand.side ? Math.PI / 2 - one.stand.side * 0.5 : Math.PI / 2 - 0.45;
    frameUp(from, 1.3, [0.42, 1.9]);
    travel();
  }
  function lift_(up: boolean) {
    const one = chosen();
    if (!one || news.place !== 'craft') return;
    say({ raised: up });
    input.turnTo(input.azimuth, up ? 1.84 : 1.3);
    if (up && bayDemo.make && !demo) {
      const { bench: at } = one.stand;
      const bench = at && new Object3D();
      if (bench) {
        bench.position.set(at.x, at.y, floor);
        hall.add(bench);
      }
      const it = bayDemo.make({
        id: one.id,
        plan: craftPlans[one.id],
        frame: one.frame,
        hull: one.hull,
        unit: one.frame.scale.x,
        bench: bench && { root: bench, length: at!.length, width: at!.width },
        skin: one.skin,
        wake,
      });
      if (it) {
        demo = { of: one.id, it, bench };
        say({ demo: it.modules });
      } else bench?.removeFromParent();
    }
    if (!up) {
      endDemo();
      say({ demo: undefined });
    }
  }
  function launch(id: CraftId) {
    if (news.craft !== id || news.place === 'ship' || news.place === 'gallery') toCraft(id);
    const one = exhibits.find((e) => e.id === id);
    if (!one) return;
    endDemo();
    one.up = 0;
    say({
      place: 'trip',
      craft: id,
      raised: false,
      demo: undefined,
      playing: true,
      seconds: 0,
      end: one.trip.end,
      starts: one.trip.starts,
      phase: 'Stand',
    });
    // In a trip the lens gives only how far the reader has looked round.
    input.setAngles(0, Math.PI / 2);
    input.setDistance(1);
    [input.minDistance, input.maxDistance] = [0.55, 2.6];
    travel(1.5);
  }
  function seek(seconds: number) {
    const one = chosen();
    if (!one || news.place !== 'trip') return;
    const t = MathUtils.clamp(seconds, 0, one.trip.end);
    move = undefined;
    say({ seconds: t, phase: one.trip.phase(t) });
  }

  // ── Every picture ─────────────────────────────────────────────────────
  const size = new Vector2(),
    covered = new Vector2(),
    box = new Box3();
  let pause = 0;
  function fly(one: Exhibit, dt: number) {
    const { trip, root, jets, plume, m } = one;
    if (news.playing && !move) {
      let t = news.seconds;
      if (calm.matches) {
        // A still from each part of the trip, one every three seconds.
        pause += dt;
        if (pause > 3) {
          pause = 0;
          const next = Object.values(trip.starts).find((s) => s > t + 0.01);
          t = next === undefined ? trip.end : next + 0.8;
        }
      } else t += dt;
      const over = t >= trip.end;
      if (over) t = trip.end;
      if (t !== news.seconds) say({ seconds: t, phase: trip.phase(t), playing: !over });
    }
    const t = news.seconds,
      { at, heading, pitch, bank } = trip.at(t),
      indoor = trip.inside(t);
    const scene = indoor ? hall : outside;
    if (root.parent !== scene) scene.add(root);
    root.position.set(...at);
    root.rotation.set(bank, -pitch, heading, 'ZYX');
    const power = trip.burn(t);
    jets.visible = power > 0.02;
    plume.uniforms.power.value = power;
    plume.uniforms.phase.value = (t * 3.1) % 1;
    plume.uniforms.reach.value = 30 + 26 * power;
    // The lift, and the sled that carries her to it.
    const down = trip.platform(t),
      z = MathUtils.lerp(ship.deck, floor + 0.05, down);
    setPlatform(z);
    if (sled) {
      const gone = t > trip.starts.Away && t < trip.back;
      const riding = t >= trip.back && t <= trip.down;
      sled.visible = !gone;
      const scene = riding && z > 0 ? outside : hall;
      if (sled.parent !== scene) scene.add(sled);
      // The catapult keeps its sled inside the mouth.
      // On the lift it comes up out of the platform under her as she settles.
      const under = at[2] - m.height / 2 - 1.55;
      sled.position.set(Math.min(at[0], ship.bow - 40 - m.length * 0.3), at[1], riding ? under : floor);
    }
    return news.playing;
  }
  function setPlatform(z: number) {
    for (const p of [platform.in, platform.out]) p.position.set(lift.x, 0, z);
    platform.in.visible = z < 6;
    platform.out.visible = z >= 6;
  }
  const point = new Vector3();
  /** Where the markers of this picture stand. */
  function markers(): Marks {
    const marks: Marks = {};
    if (move) return marks;
    const put = (id: SightId | CraftId, x: number, y: number, z: number) => {
      point.set(x, y, z).project(camera);
      if (point.z < 1 && Math.abs(point.x) < 1 && Math.abs(point.y) < 1)
        marks[id] = { x: (point.x * 0.5 + 0.5) * size.x, y: (0.5 - point.y * 0.5) * size.y };
    };
    if (news.place === 'ship' && !news.sight)
      for (const { id, at, out } of sights) {
        ray.subVectors(eye, point.set(...at)).normalize();
        if (ray.x * out[0] + ray.y * out[1] + ray.z * out[2] > 0.05) put(id, ...at);
      }
    if (news.place === 'gallery')
      for (const { id, root, m } of exhibits)
        put(id, root.position.x, root.position.y, root.position.z + m.height / 2 + 2.5);
    return marks;
  }
  function render(dt: number): boolean {
    size.set(canvas.clientWidth, canvas.clientHeight);
    if (!size.x || !size.y || dead) return false;
    const ratio = renderer.getPixelRatio();
    if (canvas.width !== Math.floor(size.x * ratio) || canvas.height !== Math.floor(size.y * ratio))
      renderer.setSize(size.x, size.y, false);
    const still = calm.matches;
    let busy = input.update(still ? 10 : dt);

    const one = chosen();
    if (news.place === 'trip' && one) busy = fly(one, dt) || busy;
    else {
      setPlatform(floor + 0.05);
      if (sled) sled.visible = false;
    }
    for (const e of exhibits) {
      if (e === one && news.place === 'trip') continue;
      const up = e === one && news.raised ? 1 : 0;
      const gap = up - e.up;
      if (gap) {
        e.up = still || Math.abs(gap) < 0.002 ? up : e.up + Math.sign(gap) * Math.min(Math.abs(gap), dt * 0.55);
        busy = true;
      }
      // Nobody turns under a visitor who has taken hold of the picture, nor on a raised post.
      const turning =
        news.turning &&
        !still &&
        e.stand.turns &&
        !input.pressed &&
        !e.up &&
        news.place !== 'ship' &&
        (news.place === 'gallery' || e === one);
      if (turning) {
        e.spin += dt * 0.16;
        busy = true;
      }
      if (turning || gap || e === one) settle(e);
    }
    if (demo) busy = demo.it.update(dt, still) || busy;
    busy = steer(dt) || busy;

    // The lamp over the one on show follows her to the lift.
    const shown = one && one.root.parent === hall ? one : undefined;
    key.intensity = MathUtils.lerp(key.intensity, shown ? 2.1 : 0, still ? 1 : 1 - Math.exp(-dt * 4));
    if (shown) {
      const reach = Math.hypot(shown.m.length, shown.m.span) / 2 + 5;
      key.target.position.copy(shown.root.position);
      key.position.copy(shown.root.position).add(ray.set(reach * 0.9, -(shown.stand.side || 1) * reach * 0.55, 0));
      key.position.z = roof - 2;
      key.angle = Math.min(1.1, Math.atan(reach / (roof - 2 - shown.root.position.z)) * 0.8);
      key.target.updateMatrixWorld();
    }

    const deep = within(eye);
    const gap = eye.distanceTo(look);
    camera.up.set(0, 0, 1);
    camera.position.copy(eye);
    camera.lookAt(look);
    camera.aspect = size.x / size.y;
    camera.near = deep ? 0.35 : MathUtils.clamp(gap * 0.02, 0.6, 30);
    camera.far = deep ? 9000 : Math.max(9000, 3 * gap + 3000);
    // What the panels cover is taken off the picture, so the subject stands in the free part.
    for (const c of [camera, eyeOfSky]) c.setViewOffset(size.x, size.y, covered.x / 2, covered.y / 2, size.x, size.y);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    eyeOfSky.fov = camera.fov;
    eyeOfSky.aspect = camera.aspect;
    eyeOfSky.quaternion.copy(camera.quaternion);
    eyeOfSky.updateProjectionMatrix();
    eyeOfSky.updateMatrixWorld();
    home.rotate(now, true, fromSun.toArray(), [0, 0, 0], eyeOfSky, 0);

    for (const e of exhibits) e.skin.follow(e.root);
    renderer.clear();
    renderer.render(far, eyeOfSky);
    // The sky has a depth of its own, and nothing in it may hide a wall.
    renderer.clearDepth();
    const inner = () => {
      if (!exhibits.length) return;
      // Seen from far off the hall is a few lit windows, and its shadows can wait.
      overhead.shadow.autoUpdate = deep || gap < 700;
      renderer.render(hall, camera);
    };
    const outer = () => {
      if (!shell) return;
      const flying = one && one.root.parent === outside ? one : undefined;
      sun.shadow.autoUpdate = !deep;
      if (flying && !deep) day.render(camera, flying.root.position, MathUtils.clamp(gap * 5, phone ? 150 : 190, 1000));
      else if (news.sight && !deep) day.render(camera, look, MathUtils.clamp(gap * 1.5, 300, 1000));
      else day.render(camera, point.set(0, 0, 10), 1030);
    };
    // Whatever is nearer goes first, so that the rest costs little.
    if (deep) {
      inner();
      outer();
    } else {
      outer();
      inner();
    }
    return busy;
  }

  const finder = new Raycaster();
  /** The craft under a point of the picture. */
  function pick(x: number, y: number): CraftId | undefined {
    if (news.place === 'ship' || news.place === 'trip') return;
    finder.setFromCamera(new Vector2((x / canvas.clientWidth) * 2 - 1, 1 - (y / canvas.clientHeight) * 2), camera);
    const [hit] = exhibits
      .map((e) => ({ e, at: finder.ray.intersectBox(box.setFromObject(e.hull), new Vector3()) }))
      .filter(({ at }) => at)
      .sort((a, b) => a.at!.distanceTo(eye) - b.at!.distanceTo(eye));
    return hit?.e.id;
  }

  return {
    /** Builds what the first picture needs, then the rest. */
    open(place: Place, id?: CraftId) {
      if (place === 'ship') toShip();
      else {
        news = { ...news, place: 'gallery' };
        frameGallery();
      }
      move = undefined;
      return build(place).then(() => {
        if (dead) return;
        if (id) {
          toCraft(id);
          move = undefined;
        } else say({});
      });
    },
    toShip,
    toGallery,
    toCraft,
    launch(id: CraftId) {
      const one = exhibits.find((e) => e.id === id);
      if (!one) return;
      sled?.geometry.dispose();
      sled?.removeFromParent();
      sled = new Mesh(rooms.sledGeometry(one.m), hallSkin);
      hall.add(sled);
      launch(id);
    },
    seek,
    play(on: boolean) {
      pause = 3;
      // From the end, once more from the start.
      if (on && news.seconds >= news.end) seek(0);
      say({ playing: on });
    },
    turn: (on: boolean) => say({ turning: on }),
    /** How much of the picture lies under panels, in pixels from the right and from below. */
    cover(right: number, below: number) {
      if (covered.x === right && covered.y === below) return;
      covered.set(right, below);
      wake();
    },
    raise: lift_,
    demo: () => demo?.it,
    zoom: (by: number) => input.zoomBy(by),
    pick,
    markers,
    render,
    /** For tests in the browser: where the lens stands. */
    at: () => ({ eye: eye.toArray(), look: look.toArray(), moving: !!move, calls: renderer.info.render.calls }),
    dispose() {
      dead = true;
      endDemo();
      input.dispose();
      for (const thing of trash) thing.dispose();
      sled?.geometry.dispose();
      overhead.dispose();
      key.dispose();
      around.dispose();
      day.dispose();
      home.dispose();
      sky.dispose();
      dot.dispose();
      renderer.dispose();
    },
  };
}
export type CarrierShow = ReturnType<typeof carrierShow>;
