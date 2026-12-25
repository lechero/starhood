import {
  AdditiveBlending,
  BackSide,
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
  type WebGLRenderer,
} from 'three';
import { jdFromUnixMs } from '../lib/astro/time';
import { livingSol } from '../lib/world/system';
import { lengthM, petrelMetres } from './aurora/airframes';
import { explorerGeometry } from './aurora/fittings';
import type { InteriorFrame } from './aurora/interior/view';
import { auroraMaterial } from './aurora/mesh';
import { registryPaint } from './aurora/paint';
import { makePetrel } from './aurora/petrel';
import { auroraMetres } from './canon-fleet';
import { modelNear, OrbitInput } from './camera';
import type { Detail } from './capitals';
import { barrels, mountParts, unitsPerMetre } from './fitting/mount';
import { salvo } from './fitting/salvo';
import { yardstick, type LibraryHull } from './library-hulls';
import { orbitOf, type Pose } from './new-species/spec';
import { disposeModel } from './outposts/parts';
import { shipOrbit } from './ship-transit';
import { planet } from './ship-worlds';
import { createSky } from './sky';
import { clutter } from './finish/clutter';
import { daylight, handheld } from './finish/daylight';
import { finishMaterial } from './finish/finish';
import { hollows } from './finish/hollows';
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
  read: () => { detail: Detail; shot: number; spin: boolean; seconds: number; close: boolean; awake: number },
  /** Tells the page how long her salvo runs, in seconds. */
  span: (seconds: number) => void,
  wake: () => void,
) {
  const { spec, ship, metres } = hull;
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
  const skin = finishMaterial({ metres, ...hull.coat }),
    light = daylight(renderer, scene),
    root = new Group();
  scene.add(root);
  const parts = mountParts(ship.frame, ship.standard, skin);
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
    dead = false;
  void hull.load().then((built) => {
    if (dead) return;
    body = new Mesh(built.geometry(), skin);
    body.name = hull.name;
    root.add(body);
    const map = hollows(root, skin);
    skin.shade(map);
    if (hull.coat?.clutter && metres > 40) {
      extras = clutter(body.geometry, map, metres, hull.coat.clutter, skin, handheld() ? 700 : undefined);
      root.add(extras);
    }
    root.traverse((o) => {
      if (o instanceof Mesh) o.castShadow = o.receiveShadow = true;
    });
    wake();
  });

  let guns: ReturnType<typeof salvo> | undefined, other: ReturnType<typeof beside> | undefined;
  const [half, crown, keel] = [0, 1, 2].map((n) => 0.4 * Math.max(...spec.outline.map((row) => Math.abs(row[n]))));
  const tall = Math.max(crown, keel),
    whole = Math.hypot(400, 2 * half, 2 * tall);

  /** Where the camera looks for each choice on the page. */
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

  const middle = new Vector3(),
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
    const { detail, shot, spin, seconds, close, awake } = read();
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
    const [x, y, z, azimuth, polar, distance] = pose(detail, shot, close);
    const key = [detail, shot, close].join();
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
    camera.updateProjectionMatrix();
    shipOrbit(input.azimuth + angle, input.polar, camera.quaternion);
    camera.position.set(0, 0, far).applyQuaternion(camera.quaternion).add(pivot);
    camera.updateMatrixWorld();
    sky.group.position.copy(camera.position);
    // Keeps the stars behind the near plane, however far back the camera stands.
    sky.group.scale.setScalar(Math.max(1, far / 700));
    if (body?.morphTargetInfluences) body.morphTargetInfluences[0] = 1 - awake;
    lamps.visible = !spec.sleeps || awake > 0.5;
    if (other?.root.visible) other.light?.(camera, sun.set(0.56, -0.69, -0.66).applyQuaternion(camera.quaternion));
    if (guns) {
      const time = detail === 'Weapons' ? seconds : -1;
      guns.update(time, (2 * Math.tan((camera.fov * Math.PI) / 360)) / h);
      if (!reduced) parts.turn(time, guns.starts);
    }
    light.render(camera, middle, 0.52 * whole);
    return moving || turning || Math.abs(distance - range) > 0.02 || pivot.distanceToSquared(target) > 0.0001;
  };
  return {
    render,
    reset,
    zoom: (amount: number) => input.zoomBy(amount),
    dispose() {
      dead = true;
      guns?.dispose();
      parts.dispose();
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
