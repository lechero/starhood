import { Box3, Group, Mesh, PerspectiveCamera, Scene, Vector3, WebGLRenderer, type Material } from 'three';
import { livingSol } from '../lib/world/system';
import { jdFromUnixMs } from '../lib/astro/time';
import type { Berth } from '../lib/flight/ship-docking';
import type { Detail, FieldTest } from './capitals';
import { modelNear, OrbitInput } from './camera';
import { shipOrbit } from './ship-transit';
import { planet, makeSun } from './ship-worlds';
import { createSky } from './sky';
import { makeGlowTexture } from './textures';
import { makePetrel } from './aurora/petrel';
import { explorerGeometry } from './aurora/fittings';
import { registryPaint } from './aurora/paint';
import { auroraMaterial } from './aurora/mesh';
import { roundGeometry } from './aurora/ordnance';
import { kestrelGeometry, mammothGeometry, miteGeometry } from './mining-vessels';
import { stationView } from './station-view';
import { outpostView } from './outposts/view';
import { disposeModel } from './outposts/parts';
import { cycle } from './outposts/catalog';
import type { Entry, Specimen } from './encyclopedia';
import { partById } from '../lib/fitting/components';
import { partModel } from './fitting/parts';
import { libraryHull } from './library-hulls';
import { libraryView } from './library-view';
import { figureView } from './figure-view';
import { isSculpted, type BodyId } from './life/bodies';
import type { InteriorFrame } from './aurora/interior/view';
import type { Body } from '../lib/astro/types';
import { displayDesign, registry, type Class } from '../lib/flight/registry';
import { shipModel } from '../lib/flight/ship-model';
import { hullGeometry } from './hull-material';
import { lengthM, petrelMetres } from './aurora/airframes';
import { rounds } from './aurora/ordnance-flight';
import { metresPerUnit } from './aurora/shell';
import { workboatMetresPerUnit } from './docking';
import { daylight } from './finish/daylight';
import { finishMaterial } from './finish/finish';
import { hollows } from './finish/hollows';

export type Inspection = {
  entry: Entry;
  detail: Detail;
  shot: number;
  spin: boolean;
  seconds: number;
  close: boolean;
  berth: Berth;
  approach: number;
  track: boolean;
  test: FieldTest;
  /** From 0, asleep or hidden, to 1. Only for a ship that sleeps or hides. */
  awake: number;
  /** Show what a battle did to her. */
  hurt: boolean;
  /** Which group of ships that go with her, counted from 1. 0 shows none. */
  company: number;
  /** Which other look, counted from 1. 0 is her own. */
  look: number;
};

const boat = (metres: number) => ({ metres, unit: 1 / workboatMetresPerUnit });
/** Length in meters, and how many modeling units go to a meter. */
const sizes: Record<Exclude<Specimen, 'aurora'>, { metres: number; unit: number }> = {
  petrel: { metres: lengthM.petrel, unit: 1 / petrelMetres },
  Cutter: boat(60),
  Hauler: boat(150),
  Tug: boat(30),
  Missiles: { metres: rounds.Missiles.length, unit: 1 / metresPerUnit },
  Torpedoes: { metres: rounds.Torpedoes.length, unit: 1 / metresPerUnit },
};
function specimen(model: Specimen) {
  const root = new Group();
  const registry = model === 'aurora' ? registryPaint() : undefined;
  // Aurora has her name in her own paint. The rest take the finish, in true size.
  const skin = model === 'aurora' ? auroraMaterial(registry) : finishMaterial(sizes[model]);
  if (model === 'petrel') {
    const petrel = makePetrel(skin);
    petrel.rig(0, 0);
    root.add(petrel.root);
  } else {
    const geometry =
      model === 'aurora'
        ? explorerGeometry()
        : model === 'Cutter'
          ? kestrelGeometry()
          : model === 'Hauler'
            ? mammothGeometry()
            : model === 'Tug'
              ? miteGeometry()
              : roundGeometry(model).rotateY(Math.PI / 2);
    root.add(new Mesh(geometry, skin));
  }
  centre(root);
  return {
    root,
    ...worn(root, skin),
    dispose() {
      registry?.dispose();
      disposeModel(root);
    },
  };
}
// What the light needs to know of a model in the finish.
function worn(root: Group, skin: Material) {
  if (!('shade' in skin)) return {};
  const coat = skin as ReturnType<typeof finishMaterial>;
  coat.shade(hollows(root, coat));
  coat.follow(root);
  root.traverse((o) => {
    if (o instanceof Mesh) o.castShadow = o.receiveShadow = true;
  });
  return { coat };
}
// Every specimen is drawn the same size, about its own middle.
function centre(root: Group) {
  const bounds = new Box3().setFromObject(root, true);
  const size = bounds.getSize(new Vector3());
  root.scale.setScalar(2 / Math.max(size.x, size.y, size.z));
  root.position.copy(bounds.getCenter(new Vector3())).multiplyScalar(-root.scale.x);
}
// A registry class with its default fit and a full hold, in its operator's
// paint: the model the registry, the charts and the flight scene draw.
function vessel(hull: Class) {
  const spec = registry[hull];
  const model = shipModel(displayDesign(hull, spec.hold), spec.paint, 'display');
  const root = new Group();
  const geometry = hullGeometry(model);
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!,
    // The registry states no length. Her plates are drawn as on a ship of this size.
    metres = 200;
  const skin = finishMaterial({ metres, unit: (max.x - min.x) / metres });
  root.add(new Mesh(geometry, skin));
  centre(root);
  return { root, ...worn(root, skin), dispose: () => disposeModel(root) };
}

// A part of the catalog, alone and turning. Its model is shared, so it is copied.
function component(id: string) {
  const part = partById(id)!,
    root = new Group();
  const skin = finishMaterial({ metres: part.length, unit: 1, machine: true });
  root.add(new Mesh(partModel(part).geometry.clone(), skin));
  centre(root);
  return { root, ...worn(root, skin), dispose: () => disposeModel(root) };
}

function objectView(
  canvas: HTMLCanvasElement,
  renderer: WebGLRenderer,
  source: { body: Body } | { model: Specimen } | { vessel: Class } | { part: string },
  read: () => Inspection,
  wake: () => void,
) {
  const input = new OrbitInput(canvas, wake);
  input.minDistance = 0.36;
  input.maxDistance = 3;
  input.minPolar = 0;
  const scene = new Scene(),
    camera = new PerspectiveCamera(38, 1, 0.01, 150);
  const dot = makeGlowTexture(0.06);
  const sky = createSky(dot, Math.min(window.devicePixelRatio, 2));
  sky.setOpacity(0.93);
  scene.add(sky.group);
  const world = 'body' in source && source.body.kind !== 'star' ? planet(source.body, wake) : undefined;
  const star = 'body' in source && !world ? makeSun(wake) : undefined;
  const craft =
    'model' in source
      ? specimen(source.model)
      : 'vessel' in source
        ? vessel(source.vessel)
        : 'part' in source
          ? component(source.part)
          : undefined;
  if (craft) scene.add(craft.root);
  if (world) scene.add(world.pole);
  if (star) scene.add(star.sun);
  const extent = 'body' in source && source.body.rings ? source.body.rings.outerKm / source.body.radiusKm : 1;
  let previous = -1,
    angle = 0;
  const reset = () => {
    previous = -1;
    wake();
  };
  const light = new Vector3(),
    middle = new Vector3();
  const day = craft && 'coat' in craft && craft.coat ? daylight(renderer, scene) : undefined;
  const jd = jdFromUnixMs(Date.now());
  const render: InteriorFrame = (_renderer, dt, reduced) => {
    const { spin, shot } = read();
    if (shot !== previous) {
      angle = 0;
      input.setAngles(shot === 0 ? 0.68 : 0, shot === 1 ? 0.02 : shot === 2 ? Math.PI / 2 : craft ? 0.98 : 1.28);
      input.setDistance(1);
      previous = shot;
    }
    const moving = input.update(reduced ? 10 : dt);
    if (spin) angle += dt * 0.23;
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    shipOrbit(input.azimuth + angle, input.polar, camera.quaternion);
    const distance = (craft ? 3.7 : 4.15) * Math.max(1, 1 / camera.aspect) * extent * input.distance;
    camera.near = modelNear(distance);
    camera.updateProjectionMatrix();
    camera.position.set(0, 0, distance).applyQuaternion(camera.quaternion);
    camera.updateMatrixWorld();
    sky.group.position.copy(camera.position);
    light.set(0.62, -0.52, -0.73).applyQuaternion(camera.quaternion);
    world?.rotate(jd, true, light.toArray(), [light.x + 1, light.y, light.z], camera, 0);
    if (day) day.render(camera, middle, 1.8);
    else renderer.render(scene, camera);
    return moving || spin;
  };
  return {
    render,
    reset,
    zoom: (amount: number) => input.zoomBy(amount),
    dispose() {
      craft?.dispose();
      day?.dispose();
      world?.dispose();
      star?.dispose();
      input.dispose();
      sky.dispose();
      dot.dispose();
    },
  };
}

// One WebGL context for the entire catalogue. There is no live voyage, save
// or order dispatch here. The station and outpost renderers only need a sky.
export function encyclopediaView(
  canvas: HTMLCanvasElement,
  read: () => Inspection,
  shots: (names: string[]) => void,
  /** How long the salvo of a ship runs, for a ship that is only in the encyclopedia. */
  span: (seconds: number) => void,
  wake: () => void,
) {
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const status = {
    bodies: livingSol.bodies.map((body) => ({ body })),
    reference: 'earth',
    jd: jdFromUnixMs(Date.now()),
  };
  const resize = new ResizeObserver(wake);
  resize.observe(canvas);
  let current: Entry | undefined;
  let active: ReturnType<typeof stationView> | undefined;
  let time = 0;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  return {
    render(dt: number) {
      const { entry } = read();
      const { source } = entry;
      if (!canvas.clientWidth || !canvas.clientHeight) return false;
      const ratio = renderer.getPixelRatio();
      if (
        canvas.width !== Math.floor(canvas.clientWidth * ratio) ||
        canvas.height !== Math.floor(canvas.clientHeight * ratio)
      )
        renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
      if (entry !== current) {
        active?.dispose();
        active = undefined;
        current = entry;
        time = 0;
        if ('port' in source || 'capital' in source) {
          const port = 'port' in source ? source.port : source.capital;
          active = stationView(
            canvas,
            () => ({ ...read(), port, status, shift: 'Yard', shiftTime: time }),
            wake,
            renderer,
          );
        } else if ('site' in source) {
          active = outpostView(canvas, () => ({ site: source.site, shot: read().shot, time, status }), shots, wake);
        } else if ('hull' in source)
          active = libraryView(canvas, renderer, libraryHull(source.hull)!, read, span, wake);
        else if ('body' in source || 'model' in source || 'vessel' in source || 'part' in source)
          active = objectView(canvas, renderer, source, read, wake);
        else if ('figure' in source && isSculpted('tns-' + source.figure))
          active = figureView(canvas, renderer, ('tns-' + source.figure) as BodyId, read, shots, wake);
        // A page with a drawing has nothing to turn.
        else active = undefined;
      }
      if (!active) return false;
      if (!reduced.matches) time = (time + dt) % cycle;
      return active.render(renderer, dt, reduced.matches) || ('site' in source && !reduced.matches);
    },
    reset: () => active?.reset(),
    zoom: (scale: number) => active?.zoom(scale),
    dispose() {
      resize.disconnect();
      active?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
