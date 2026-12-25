import {
  AdditiveBlending,
  BackSide,
  Group,
  Mesh,
  ShaderMaterial,
  SphereGeometry,
  type Object3D,
  type PerspectiveCamera,
  Vector3,
} from 'three';
import { jdFromUnixMs } from '../../lib/astro/time';
import { livingSol } from '../../lib/world/system';
import { lengthM, petrelMetres } from '../aurora/airframes';
import { explorerGeometry } from '../aurora/fittings';
import { auroraMaterial } from '../aurora/mesh';
import { registryPaint } from '../aurora/paint';
import { makePetrel } from '../aurora/petrel';
import { auroraMetres } from '../canon-fleet';
import { unitsPerMetre } from '../fitting/mount';
import { yardstick } from '../library-hulls';
import type { Pose } from '../exforce/model';
import { disposeModel } from '../outposts/parts';
import { planet } from '../ship-worlds';

// Any two ships lie side by side in ../pair-view.ts. A station is no ship and
// a world is too large for one, so something we know stands beside those here.

const EARTH = livingSol.bodies.find((b) => b.id === 'earth')!;

/** The model, with its half beam and its length in units of the host. */
function known(metres: number, wake: () => void) {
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

/** Something we know at the same scale beside a hull with this half beam. */
export function besideHer(metres: number, half: number, wake: () => void) {
  const { root, half: wide, length, light, dispose } = known(metres, wake),
    gap = 0.16 * Math.max(half, wide),
    sun = new Vector3();
  root.position.y = -(half + gap + wide);
  const pose: Pose = [0, -(gap / 2 + wide), 0, 0, 0.06, 1.62 * Math.max(400, length, 2 * half + gap + 2 * wide)];
  return {
    root,
    pose,
    /** The sun keeps to the shoulder of whoever looks. */
    shine: (camera: PerspectiveCamera) =>
      light?.(camera, sun.set(0.56, -0.69, -0.66).applyQuaternion(camera.quaternion)),
    dispose,
  };
}

/** Thin air round a hull that passes for a world: a rim of light, and nothing in front of her. */
export const thinAir = () =>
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
