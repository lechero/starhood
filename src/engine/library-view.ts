import {
  AdditiveBlending,
  BackSide,
  Box3,
  Group,
  InstancedMesh,
  Mesh,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
  type BufferGeometry,
  type Object3D,
  Raycaster,
  type WebGLRenderer,
} from 'three';
import { jdFromUnixMs } from '../lib/astro/time';
import { livingSol } from '../lib/world/system';
import { lengthM, petrelMetres } from './aurora/airframes';
import { explorerGeometry } from './aurora/fittings';
import type { InteriorFrame } from './aurora/interior/view';
import { auroraMaterial, maxWounds } from './aurora/mesh';
import { registryPaint } from './aurora/paint';
import { makePetrel } from './aurora/petrel';
import { alive } from './black-ship/alive';
import { burning } from './black-ship/fire';
import { places, type Company } from './black-ship/company';
import type { Wound } from './black-ship/wounds';
import { auroraMetres } from './canon-fleet';
import { modelNear, OrbitInput } from './camera';
import type { Detail } from './capitals';
import { barrels, mountParts, unitsPerMetre } from './fitting/mount';
import { salvo } from './fitting/salvo';
import { librarySize } from './library';
import { libraryHull, yardstick, type LibraryHull } from './library-hulls';
import { orbitOf, type Pose } from './new-species/spec';
import { disposeModel } from './outposts/parts';
import { shipOrbit } from './ship-transit';
import { planet } from './ship-worlds';
import { createSky } from './sky';
import { clutter } from './finish/clutter';
import { daylight, handheld } from './finish/daylight';
import { finishMaterial, type Skin } from './finish/finish';
import { hollows, type Hollows } from './finish/hollows';
import { makeGlowTexture } from './textures';

const EARTH = livingSol.bodies.find((b) => b.id === 'earth')!;

/** What stands beside her, in her units, with its half beam and its length. */
function beside(metres: number, wake: () => void) {
  const scale = unitsPerMetre(metres),
    kind = yardstick(metres);
  if (kind === 'earth') {
    const world = planet(EARTH, wake),
      radius = EARTH.radiusKm * 1000 * scale;
    world.pole.scale.setScalar(radius);
    return {
      root: world.pole as Object3D,
      half: radius,
      length: 2 * radius,
      light: (camera: PerspectiveCamera, sun: Vector3) =>
        world.rotate(jdFromUnixMs(Date.now()), true, sun.toArray(), [0, 0, 0], camera, 0),
      dispose: () => world.dispose(),
    };
  }
  const registry = kind === 'aurora' ? registryPaint() : undefined,
    skin = auroraMaterial(registry),
    root = new Group();
  if (kind === 'aurora') {
    const hull = new Mesh(explorerGeometry(), skin);
    hull.scale.setScalar((auroraMetres * scale) / 236);
    root.add(hull);
  } else {
    const petrel = makePetrel(skin);
    petrel.rig(0, 0);
    petrel.root.rotation.z = Math.PI / 2;
    petrel.root.scale.setScalar(petrelMetres * scale);
    root.add(petrel.root);
  }
  const length = (kind === 'aurora' ? auroraMetres : lengthM.petrel) * scale;
  return {
    root: root as Object3D,
    half: length * (kind === 'aurora' ? 0.17 : 0.45),
    length,
    light: undefined,
    dispose() {
      registry?.dispose();
      disposeModel(root);
      skin.dispose();
    },
  };
}

/** A formation of more ships than this is one draw call, without the guns nobody could make out. */
const FEW = 12;
const turnOf = (degrees = 0) => (degrees * Math.PI) / 180;
/** The box round a ship and all her company, in her units. */
function reachOf({ metres }: LibraryHull, own: Vector3, { guests }: Company) {
  const box = new Box3(own.clone().negate(), own.clone()),
    scale = unitsPerMetre(metres);
  for (const guest of guests) {
    const { metres: long, beam, height } = librarySize(guest.hull),
      [c, s] = [Math.cos(turnOf(guest.turn)), Math.sin(turnOf(guest.turn))].map(Math.abs);
    const half = new Vector3(long * c + beam * s, long * s + beam * c, height).multiplyScalar(scale / 2);
    for (const place of places(guest)) {
      const at = new Vector3(...place).multiplyScalar(scale);
      box.expandByPoint(at.clone().add(half)).expandByPoint(at.sub(half));
    }
  }
  return box;
}
/** Her company at true scale, each in the coat of her own fleet. Each shape loads now, and not before. Her own
 * class flies with her, so its drives are lit. All others are guests with cold engines. */
function gather(host: LibraryHull, { guests }: Company, shade: Hollows | undefined, lamps: Group, wake: () => void) {
  const root = new Group(),
    skins: Skin[] = [],
    parts: ReturnType<typeof mountParts>[] = [],
    sinking: typeof parts = [],
    gone: (() => void)[] = [];
  let dead = false;
  for (const row of guests) {
    const guest = libraryHull(row.hull)!,
      { metres, coat, hides } = guest,
      skin = finishMaterial({ metres, unit: unitsPerMetre(host.metres), ...coat, hides }),
      many = places(row).map((place) => {
        const ship = new Group();
        ship.position.set(...place).multiplyScalar(unitsPerMetre(host.metres));
        ship.rotation.z = turnOf(row.turn);
        ship.scale.setScalar(guest.metres / host.metres);
        ship.updateMatrix();
        if (guest.spec === host.spec) ship.add(lamps.clone());
        return ship;
      });
    // A guest in a dock lies in the shade of the dock.
    if (shade) skin.shade(shade);
    skins.push(skin);
    root.add(...many);
    void guest.load().then((built) => {
      if (dead) return;
      const geometry = built.geometry();
      gone.push(() => geometry.dispose());
      if (many.length > FEW) {
        const mesh = new InstancedMesh(geometry, skin, many.length);
        many.forEach((ship, i) => mesh.setMatrixAt(i, ship.matrix));
        gone.push(() => mesh.dispose());
        root.add(mesh);
      } else
        for (const ship of many) {
          ship.add(new Mesh(geometry, skin));
          if (row.stripped) continue;
          const guns = mountParts(guest.ship.frame, guest.ship.standard, skin);
          parts.push(guns);
          if (hides) sinking.push(guns);
          ship.add(guns.root);
        }
      castShadows(root);
      wake();
    });
  }
  return {
    root,
    /** Those that can go dark do, together with her. */
    hide(quiet: number, hum: number) {
      for (const { uniforms } of skins) {
        uniforms.quiet.value = quiet;
        uniforms.veil.value = 1;
        uniforms.hum.value = hum;
      }
      for (const guns of sinking) guns.sink(quiet);
    },
    dispose() {
      dead = true;
      for (const skin of skins) skin.dispose();
      for (const free of gone) free();
      for (const guns of parts) guns.dispose();
    },
  };
}

const castShadows = (root: Object3D) =>
  root.traverse((o) => {
    if (o instanceof Mesh) o.castShadow = o.receiveShadow = true;
  });

/** Puts out every light a hull has in her own shape, and on again. Dark glass stays where they were. */
export function lightsOf(geometry: BufferGeometry) {
  const { glow, color } = geometry.attributes,
    [lit, paint] = [glow.array.slice(), color.array.slice()];
  return (on: boolean) => {
    glow.array.set(lit);
    color.array.set(paint);
    for (let i = 0; !on && i < glow.count; i++)
      if (glow.getX(i) > 0.02) {
        glow.setX(i, 0);
        color.setXYZ(i, 0.012, 0.016, 0.022);
      }
    glow.needsUpdate = color.needsUpdate = true;
  };
}

/** The plating at a wound, seen from outside her. */
export function plating(mesh: Mesh, [along, angle]: Wound) {
  const turn = turnOf(angle),
    out = new Vector3(0, Math.sin(turn), Math.cos(turn));
  const from = new Vector3(200 - 0.4 * along, 0, 0).addScaledVector(out, 500);
  return new Raycaster(from, out.negate()).intersectObject(mesh, false)[0]?.point;
}

/** Thin air round a hull that passes for a world: a rim of light, and nothing in front of her. */
const thinAir = () =>
  new Mesh(
    new SphereGeometry(205, 72, 48),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: BackSide,
      blending: AdditiveBlending,
      vertexShader: `
        varying vec3 n,eye;
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          n=normalMatrix*normal; eye=-p.xyz;
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader: `
        varying vec3 n,eye;
        void main(){
          float rim=clamp(-dot(normalize(n),normalize(eye))*3.6,0.,1.);
          gl_FragColor=vec4(.42,.55,.72,.6*pow(rim,5.)*smoothstep(-.9,.7,n.y-n.x*.5));
          #include <colorspace_fragment>
        }`,
    }),
  );

// The picture of a ship that is only in the encyclopedia: turned by hand, seen
// close, fired on the range and set beside something we know.
export function libraryView(
  canvas: HTMLCanvasElement,
  renderer: WebGLRenderer,
  hull: LibraryHull,
  read: () => {
    detail: Detail;
    shot: number;
    spin: boolean;
    seconds: number;
    close: boolean;
    awake: number;
    hurt: boolean;
    company: number;
    look: number;
  },
  /** Tells the page how long her salvo runs, in seconds. */
  span: (seconds: number) => void,
  wake: () => void,
) {
  const { spec, ship, metres, hides, hurt: damage, company = [], looks = [] } = hull;
  const scene = new Scene(),
    camera = new PerspectiveCamera(38, 1, 0.1, 40_000);
  const input = new OrbitInput(canvas, wake);
  input.minPolar = 0;
  input.minDistance = 0.05;
  input.maxDistance = 2.4;
  const dot = makeGlowTexture(0.06),
    sky = createSky(dot, Math.min(window.devicePixelRatio, 2));
  sky.setOpacity(0.93);
  scene.add(sky.group);
  const scarred = !!damage || looks.some((look) => look.burns);
  const skin = finishMaterial({ metres, ...hull.coat, scarred, hides, flickers: !!spec.alive?.flickers }),
    paint = skin.uniforms,
    light = daylight(renderer, scene),
    root = new Group();
  // Her guns are here before her hull is. Until then there is only the sky.
  root.visible = false;
  scene.add(root);
  const parts = mountParts(ship.frame, ship.standard, skin);
  let sunk = 0;
  root.add(parts.root);
  // A light in every drive.
  const glow = new SpriteMaterial({
    map: dot,
    color: spec.plume,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const lamps = new Group();
  for (const [y, z, r, x = spec.lips] of spec.drives)
    for (const side of y ? [1, -1] : [1]) {
      const lamp = new Sprite(glow);
      lamp.position.set(x, y * side, z);
      lamp.scale.setScalar(r);
      lamps.add(lamp);
    }
  root.add(lamps);
  const air = spec.sleeps && thinAir();
  if (air) root.add(air);

  let body: Mesh<BufferGeometry> | undefined,
    extras: Group | undefined,
    /** Where her own shape keeps the light out, and the map her material reads now. */
    own: Hollows | undefined,
    shade: Hollows | undefined,
    /** For a wreck without power. */
    lights: ReturnType<typeof lightsOf> | undefined,
    lit = true,
    /** What moves about her, and how long her wreck has been tumbling. */
    life: ReturnType<typeof alive> | undefined,
    tumbling = 0,
    dead = false;
  void hull.load().then((built) => {
    if (dead) return;
    body = new Mesh((built.cage ?? built.geometry)(), skin);
    body.name = hull.name;
    root.add(body);
    root.visible = true;
    if (damage) scar(body, damage);
    // Before anything stands on her or moves about her.
    own = mapOf(root);
    if (hull.coat.clutter && metres > 40) {
      extras = clutter(body.geometry, own, metres, hull.coat.clutter, skin, handheld() ? 700 : undefined);
      root.add(extras);
    }
    if (damage?.unlit) lights = lightsOf(body.geometry);
    if (spec.alive) {
      life = alive(spec, metres, built.inner?.(), skin, wake);
      root.add(life.root);
    }
    castShadows(root);
    wake();
  });

  /** Finds the plating at each wound, and tells the paint where it burned. */
  function scar(mesh: Mesh, { wounds, heat }: NonNullable<typeof damage>) {
    mesh.updateMatrixWorld();
    wounds.slice(0, maxWounds).forEach((wound, i) => {
      const hit = plating(mesh, wound);
      if (hit) paint.wounds.value[i].set(...hit.toArray(), wound[2]);
      paint.woundHeat.value[i] = heat;
    });
  }

  let guns: ReturnType<typeof salvo> | undefined,
    other: ReturnType<typeof beside> | undefined,
    fire: ReturnType<typeof burning> | undefined;
  const friends = new Map<Company, ReturnType<typeof gather>>(),
    /** Her other shapes, each made when somebody first asks for it. */
    shapes = new Map<() => Promise<BufferGeometry>, { mesh: Mesh; map: Hollows } | undefined>(),
    maps: Hollows[] = [];
  function mapOf(object: Object3D) {
    const map = hollows(object, skin);
    maps.push(map);
    return map;
  }
  const [half, crown, keel] = [0, 1, 2].map((n) => 0.4 * Math.max(...spec.outline.map((row) => Math.abs(row[n]))));
  const tall = Math.max(crown, keel),
    whole = Math.hypot(400, 2 * half, 2 * tall);

  // With her company, the camera goes where the row says or holds them all.
  const crowds = company.map((group) => {
    const crowd = reachOf(hull, new Vector3(200, half, tall), group),
      spread = crowd.getSize(new Vector3()).length();
    const around: Pose = group.pose
      ? orbitOf(group.pose)
      : [...crowd.getCenter(new Vector3()).toArray(), 0.62, 0.98, 1.2 * spread];
    return { group, spread, around, middle: crowd.getCenter(new Vector3()) };
  });

  /** One of her other shapes, once it has loaded. */
  function otherShape(load: () => Promise<BufferGeometry>) {
    if (!shapes.has(load)) {
      shapes.set(load, undefined);
      void load().then((geometry) => {
        if (dead) return geometry.dispose();
        if (load === damage?.shape && damage.unlit) lightsOf(geometry)(false);
        const mesh = new Mesh(geometry, skin);
        geometry.computeBoundingSphere();
        shapes.set(load, { mesh, map: mapOf(mesh) });
        root.add(mesh);
        castShadows(mesh);
        wake();
      });
    }
    return shapes.get(load);
  }

  /** Where the camera looks for each other choice on the page. */
  function pose(detail: Detail, shot: number, close: boolean): Pose {
    if (detail === 'Scale') {
      const { half: wide, length } = other!;
      const gap = 0.16 * Math.max(half, wide),
        across = 2 * half + gap + 2 * wide;
      return [0, -(gap / 2 + wide), 0, 0, 0.06, 1.62 * Math.max(400, length, across)];
    }
    if (detail === 'Weapons') {
      const first = close ? barrels(ship.frame, ship.standard)[0] : undefined;
      if (!first) return [...guns!.middle.toArray(), 0.6, 0.98, 2 * whole];
      const long = first.part.length * unitsPerMetre(metres);
      return [first.at[0], first.at[1], first.at[2], 0.78, 1.12, Math.min(whole, Math.max(6, long * 7))];
    }
    const near = spec.views[shot - 1];
    return near ? orbitOf(near.pose) : [0, 0, 0, 0.62, 1.02, 1.2 * whole];
  }

  const nowhere = new Vector3(),
    pivot = new Vector3(),
    target = new Vector3(),
    sun = new Vector3();
  let held = '',
    angle = 0,
    range = 0;
  const reset = () => {
    held = '';
    angle = 0;
    wake();
  };
  const render: InteriorFrame = (_renderer, dt, reduced) => {
    const { detail, shot, spin, seconds, close, awake, hurt, company: asked, look: chosen } = read();
    const together = detail === 'Hull' ? crowds[asked - 1] : undefined,
      look = detail === 'Hull' ? looks[chosen - 1] : undefined;
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return false;
    if (detail === 'Scale' && !other) {
      other = beside(metres, wake);
      other.root.position.y = -(half + 0.16 * Math.max(half, other.half) + other.half);
      scene.add(other.root);
    }
    if (other) other.root.visible = detail === 'Scale';
    if (detail === 'Weapons' && !guns) {
      guns = salvo(ship.frame, ship.standard, skin);
      scene.add(guns.root);
      span(guns.seconds);
    }
    const [x, y, z, azimuth, polar, distance] =
      together?.around ?? (look?.pose ? orbitOf(look.pose) : pose(detail, shot, close));
    const key = [detail, shot, close, asked, chosen].join();
    if (key !== held) {
      target.set(x, y, z);
      if (!held || reduced || detail === 'Scale' || held.startsWith('Scale')) {
        pivot.copy(target);
        range = distance;
        input.setAngles(azimuth, polar);
        input.setDistance(1);
      } else {
        input.setAngles(input.azimuth + angle, input.polar);
        input.turnTo(azimuth, polar);
        input.zoomTo(1);
      }
      angle = 0;
      held = key;
    }
    const turning = spin && detail === 'Hull';
    if (turning) angle += dt * 0.23;
    const ease = reduced ? 1 : 1 - Math.exp(-7 * dt);
    pivot.lerp(target, ease);
    range += (distance - range) * ease;
    const moving = input.update(reduced ? 10 : dt);
    camera.aspect = w / h;
    const far = range * Math.max(1, 1.24 / camera.aspect) * input.distance;
    camera.near = modelNear(far);
    // The stars stay behind everything, however far the camera steps back.
    const horizon = far + Math.max(whole, distance, together?.spread ?? 0);
    camera.far = Math.max(40_000, 1.5 * horizon);
    sky.group.scale.setScalar(horizon / 60);
    camera.updateProjectionMatrix();
    shipOrbit(input.azimuth + angle, input.polar, camera.quaternion);
    camera.position.set(0, 0, far).applyQuaternion(camera.quaternion).add(pivot);
    camera.updateMatrixWorld();
    sky.group.position.copy(camera.position);
    if (body?.morphTargetInfluences) body.morphTargetInfluences[0] = 1 - awake;
    // A ship that hides starts lit, so that a reader sees her first.
    const quiet = hides && detail === 'Hull' && !hurt ? 1 - awake : 0,
      down = !!damage && hurt && !!damage.dark;
    // Until another shape has loaded, her own stays in the picture.
    const load = look?.load ?? (hurt ? damage?.shape : undefined),
      shape = load && otherShape(load),
      bare = shape && (look ? look.bare : true);
    if (body) body.visible = !shape;
    if (extras) extras.visible = !shape;
    for (const other of shapes.values()) if (other) other.mesh.visible = other === shape;
    const map = shape?.map ?? own;
    if (map && map !== shade) skin.shade((shade = map));
    parts.root.visible = !bare;
    lamps.visible = !down && !bare && !(shape && look?.dark) && (!spec.sleeps || awake > 0.5);
    glow.opacity = 1 - quiet;
    // Her skin hums. A wreck is silent.
    const hums = hides && detail === 'Hull' && !hurt && !shape;
    paint.quiet.value = quiet;
    paint.veil.value = hums ? 1 : 0;
    if (hums && !reduced) paint.hum.value += dt;
    paint.wounded.value = hurt;
    const lives = !!life && detail === 'Hull' && !reduced,
      tumbles = !!damage?.tumbles && hurt && detail === 'Hull' && !shot && !reduced;
    if (lives) life!.update(dt);
    if (life) life.root.visible = !shape;
    tumbling = tumbles ? tumbling + dt : 0;
    root.rotation.set(0.07 * tumbling, 0.045 * tumbling, 0);
    if (damage?.tumbles) skin.follow(root);
    if (lights && lit === hurt) lights((lit = !hurt));
    if (look?.burns && !fire) {
      fire = burning(skin, dot);
      scene.add(fire.root);
    }
    if (fire && !look?.burns) fire.restart();
    if (fire) fire.root.visible = !!look?.burns;
    if (look?.burns) fire?.update(dt, renderer.domElement.height, reduced);
    // Her lamps are set by now, and her own class copies them.
    if (together && own && !friends.has(together.group)) {
      const made = gather(hull, together.group, own, lamps, wake);
      friends.set(together.group, made);
      scene.add(made.root);
    }
    for (const [group, made] of friends) {
      made.root.visible = group === together?.group;
      if (made.root.visible && hides) made.hide(quiet, paint.hum.value);
    }
    if (hides && quiet !== sunk) parts.sink((sunk = quiet));
    if (other?.root.visible) other.light?.(camera, sun.set(0.56, -0.69, -0.66).applyQuaternion(camera.quaternion));
    if (guns) {
      const time = detail === 'Weapons' ? seconds : -1;
      guns.update(time, (2 * Math.tan((camera.fov * Math.PI) / 360)) / h);
      if (!reduced) parts.turn(time, guns.starts);
    }
    // The shadows cover what is in the picture, and no more.
    const ball = shape?.mesh.geometry.boundingSphere;
    if (together) light.render(camera, together.middle, 0.52 * together.spread);
    else if (ball) light.render(camera, ball.center, 1.04 * ball.radius);
    else light.render(camera, nowhere, 0.52 * whole);
    return (
      moving ||
      turning ||
      lives ||
      tumbles ||
      (hums && !reduced) ||
      (look?.burns && !reduced) ||
      Math.abs(distance - range) > 0.02 ||
      pivot.distanceToSquared(target) > 0.0001
    );
  };
  return {
    render,
    reset,
    zoom: (amount: number) => input.zoomBy(amount),
    dispose() {
      dead = true;
      guns?.dispose();
      parts.dispose();
      fire?.dispose();
      life?.dispose();
      for (const made of friends.values()) made.dispose();
      for (const other of shapes.values()) other?.mesh.geometry.dispose();
      for (const { map } of maps) map.dispose();
      other?.dispose();
      body?.geometry.dispose();
      extras?.traverse((o) => {
        if (o instanceof InstancedMesh) {
          o.geometry.dispose();
          o.dispose();
        }
      });
      if (air) {
        air.geometry.dispose();
        air.material.dispose();
      }
      skin.dispose();
      light.dispose();
      glow.dispose();
      input.dispose();
      sky.dispose();
      dot.dispose();
    },
  };
}
