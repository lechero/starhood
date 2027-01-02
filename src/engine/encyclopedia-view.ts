import { Box3, Group, InstancedMesh, Mesh, PerspectiveCamera, Scene, Vector3, WebGLRenderer, type Material } from 'three';
import { livingSol } from '../lib/world/system';
import { jdFromUnixMs } from '../lib/astro/time';
import type { BayShow } from './craft/bays/rig';
import type { Berth } from '../lib/flight/ship-docking';
import type { FieldTest } from './capitals';
import { modelNear, OrbitInput } from './camera';
import { shipOrbit } from './ship-transit';
import { planet, makeSun } from './ship-worlds';
import { createSky } from './sky';
import { makeGlowTexture } from './textures';
import { makePetrel } from './aurora/petrel';
import { navy, type NavyId } from '../lib/world/navy';
import { navyBases, type NavyBaseId } from '../lib/world/navy-bases';
import { pointShipIds, pointShips, type PointShipId } from '../lib/world/point-ships';
import { everySpaceNavyId, spaceNavy, type SpaceNavyId } from '../lib/world/space-navy';
import { larkMetres, makeLark } from './uncharted/lark';
import { pointShip } from './point-ships';
import { spaceNavyGeometry } from './space-navy/hulls';
import { navyBases as basesOf } from './uncharted/navy-bases/scene';
import { navyGeometry } from './uncharted/navy-ships';
import { makeWren, wrenMetres } from './uncharted/wren';
import { explorerGeometry } from './aurora/fittings';
import { registryPaint } from './aurora/paint';
import { auroraMaterial } from './aurora/mesh';
import { roundGeometry } from './aurora/ordnance';
import { kestrelGeometry, mammothGeometry, miteGeometry } from './mining-vessels';
import { stationView } from './station-view';
import { outpostView } from './outposts/view';
import { disposeModel } from './outposts/parts';
import { cycle } from './outposts/catalog';
import type { Entry, Specimen } from './encyclopedia-entry';
import { emblemView } from './emblem-view';
import { figureOffer, loading, nothing, type Offer, type StageView } from './exhibit';
import { exforceFigureView } from './exforce-figure-view';
import { arsenal, isArmed, portsFor } from './fleet-arsenal';
import { skippyView } from './skippy-view';
import { partById } from '../lib/fitting/components';
import { partModel } from './fitting/parts';
import { shipOf, usualMate } from './company';
import { shipStage } from './ship-stage';
import { fromExforce } from './ship-stage/from-exforce';
import { fromLibrary } from './ship-stage/from-library';
import { entryOf } from './encyclopedia';
import { pairView } from './pair-view';
import { figureView, sculpted } from './figure-view';
import type { BodyId } from './life/bodies';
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
import { finishMaterial, type Finish } from './finish/finish';
import { hollows } from './finish/hollows';

export type Inspection = {
  entry: Entry;
  detail: StageView;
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
  /** The chosen look of a ship of the books: a ramp down, the cradles full, a hull shot up. */
  look: string;
  /** The ship beside her on the scale view. Empty is the usual one. */
  beside: string;
  /** What the bay view shows, for a craft that has weapons bays. */
  bay?: BayShow;
};

/** The Navy's models are in metres. It keeps its ships smooth and newly painted, and a black boat needs a shine to be seen. */
const grey = (id: NavyId): Finish & { unit: number } => ({
  metres: navy[id].metres,
  unit: 1,
  plated: 0.25,
  open: 0.05,
  worn: 0.12,
  relief: 0.4,
  lamps: 0.1,
  gloss: id === 'barracuda' ? 0.6 : 0,
});
const isNavy = (model: Specimen): model is NavyId => model in navy;
/**
 * Her second flight has more to show: plates, a little wear, and the lamps that her builder
 * put on. Relief is a share of a ship, and these are drawn in metres: as deep as on the
 * small models, each seam would be a ditch and a carrier a wall of bricks. The black boat
 * has tiles of rubber over her plates, and on black any wear is confetti.
 */
const space = (id: SpaceNavyId): Finish & { unit: number } => {
  const { metres } = spaceNavy[id],
    size = { metres, unit: 1 };
  return id === 'barracuda-ii'
    ? { ...size, grown: true, open: 0, worn: 0.1, relief: 0.4 / metres, lamps: 0, gloss: 0.6 }
    : { ...size, plated: 0.4, open: 0.08, worn: 0.15, relief: 1 / metres, lamps: 0.15, gloss: 0 };
};
const isSpaceNavy = (model: Specimen): model is SpaceNavyId => model in spaceNavy;
/** So are those of the balance points, and they have worked for a living: all but the ones with sashes. */
const working = (id: PointShipId): Finish & { unit: number } => ({
  metres: pointShips[id].metres,
  unit: 1,
  plated: 0.35,
  open: 0.05,
  worn: { watch: 0.1, trade: 0.3, raider: 0.6 }[pointShips[id].fleet],
  relief: 0.4,
  lamps: 0.1,
  gloss: 0,
});
const isPointShip = (model: Specimen): model is PointShipId => model in pointShips;
const boat = (metres: number) => ({ metres, unit: 1 / workboatMetresPerUnit });
/** Length in meters, and how many modeling units go to a meter. */
const sizes: Record<Exclude<Specimen, 'aurora'>, Finish & { unit: number }> = {
  petrel: { metres: lengthM.petrel, unit: 1 / petrelMetres },
  wren: { metres: wrenMetres, unit: 1 },
  lark: { metres: larkMetres, unit: 1 },
  yorktown: grey('yorktown'),
  tarawa: grey('tarawa'),
  decatur: grey('decatur'),
  barracuda: grey('barracuda'),
  yellowjacket: grey('yellowjacket'),
  ...(Object.fromEntries(everySpaceNavyId.map((id) => [id, space(id)])) as Record<SpaceNavyId, Finish & { unit: number }>),
  ...(Object.fromEntries(pointShipIds.map((id) => [id, working(id)])) as Record<PointShipId, Finish & { unit: number }>),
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
  } else if (model === 'wren') {
    // As she works: a pod in each bay. What she does not carry is left off the stage.
    const wren = makeWren(skin);
    wren.load('two');
    for (const part of wren.root.children.filter((part) => !part.visible)) {
      wren.root.remove(part);
      (part as Mesh).geometry.dispose();
    }
    root.add(wren.root);
  } else if (model === 'lark') {
    root.add(makeLark(skin).root);
  } else if (isNavy(model)) {
    root.add(new Mesh(navyGeometry(model), skin));
  } else if (isSpaceNavy(model)) {
    root.add(new Mesh(spaceNavyGeometry(model), skin));
  } else if (isPointShip(model)) {
    root.add(new Mesh(pointShip(model, 'display').geometry, skin));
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
function centre(root: Group, bounds = new Box3().setFromObject(root, true)) {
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

// A base of the Navy, with the ships that lie there and whoever flies about it. It has
// its own paint, and is lit from over the shoulder of whoever looks at it.
function navyBase(id: NavyBaseId) {
  const root = new Group(),
    front = new Group(),
    clock = { value: 0 },
    { world } = navyBases[id],
    base = basesOf({ value: new Vector3(-0.52, 0.5, 0.69).normalize() }, clock, Infinity);
  base.update(world, 0);
  // At a berth it is turned towards the visitor. Here it stands straight.
  front.rotation.z = -base.stand.rotation.z;
  root.add(front.add(base.root));
  root.updateMatrixWorld(true);
  // The picture is fitted to what stands there. Those who fly go a long way out.
  const bounds = new Box3();
  for (const part of base.stand.children) if (!(part instanceof InstancedMesh)) bounds.expandByObject(part, true);
  centre(root, bounds);
  return {
    root,
    live(seconds: number) {
      clock.value = seconds;
      base.update(world, seconds);
    },
    dispose: () => base.dispose(),
  };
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
  source: { body: Body } | { model: Specimen } | { sol: Class } | { part: string } | { base: NavyBaseId },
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
      : 'sol' in source
        ? vessel(source.sol)
        : 'part' in source
          ? component(source.part)
          : 'base' in source
            ? navyBase(source.base)
            : undefined;
  if (craft) scene.add(craft.root);
  if (world) scene.add(world.pole);
  if (star) scene.add(star.sun);
  const extent = 'body' in source && source.body.rings ? source.body.rings.outerKm / source.body.radiusKm : 1;
  let previous = -1,
    angle = 0,
    seconds = 0;
  const live = craft && 'live' in craft ? craft.live : undefined;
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
    if (live && !reduced) live((seconds += dt));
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
    return moving || spin || (!!live && !reduced);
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
// Each kind of picture has a stage of its own, and tells the page through
// `offer` what can be done with it.
export function encyclopediaView(
  canvas: HTMLCanvasElement,
  read: () => Inspection,
  offer: (offer: Offer) => void,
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
  type Stage = { render: InteriorFrame; reset(): void; zoom(amount: number): void; dispose(): void };
  let current: Entry | undefined;
  let active: Stage | undefined;
  // The scale view of every ship is one stage: this ship, and any other beside her.
  let pair: Stage | undefined;
  let told = loading,
    mooring: Offer['status'] = 'ready';
  const report = () => offer(mooring === 'ready' ? told : { ...told, status: mooring });
  const mate = () => {
    const { entry, detail, beside } = read();
    return detail === 'Scale' && shipOf(entry) ? (entryOf(beside) ?? usualMate(entry)) : undefined;
  };
  let time = 0;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const angles = ['Angled', 'Top down', 'Side'];
  // Only the stage for ships has a docking view.
  const look = () => {
    const { detail, ...rest } = read();
    return { ...rest, detail: detail === 'Docking' ? ('Hull' as const) : detail };
  };
  // A stage that is still busy when the reader turns the page may say no more.
  const stage = ({ source, color }: Entry): Stage | undefined => {
    const tell = (o: Offer) => {
      if (current?.source !== source) return;
      told = o;
      report();
    };
    const fail = (error: unknown) => {
      console.error(error);
      tell({ ...nothing, status: 'failed' });
    };
    if ('port' in source || 'capital' in source) {
      const port = 'port' in source ? source.port : source.capital;
      const guns = 'hull' in port && isArmed(port.hull) ? port.hull : undefined;
      tell({ ...nothing, weapon: guns ? `${arsenal[guns].name} · ${portsFor(guns).length} guns` : '' });
      return stationView(canvas, () => ({ ...look(), port, status, shift: 'Yard', shiftTime: time }), wake, renderer);
    }
    if ('site' in source)
      return outpostView(
        canvas,
        () => ({ site: source.site, shot: read().shot, time, status }),
        (shots) => tell({ ...nothing, shots }),
        wake,
      );
    if ('exforce' in source)
      return shipStage(canvas, renderer, () => fromExforce(source.exforce), read, tell, wake);
    if ('hull' in source) return shipStage(canvas, renderer, () => fromLibrary(source.hull), read, tell, wake);
    if ('species' in source)
      return exforceFigureView(canvas, source.species.id, source.species.color, read, tell, wake);
    if ('emblem' in source) {
      tell({ ...nothing, shots: ['Angled', 'Front'] });
      return emblemView(canvas, source.emblem, parseInt(color.slice(1), 16), read, wake);
    }
    if ('skippy' in source) return skippyView(canvas, read, tell, wake);
    if ('figure' in source) {
      const id: BodyId = `tns-${source.figure}`;
      tell(loading);
      // The view asks for the same figure, and it is sculpted once.
      sculpted(id).catch(fail);
      return figureView(
        canvas,
        renderer,
        id,
        look,
        (shots) =>
          tell({
            ...nothing,
            ...figureOffer(source.figure === 'human'),
            shots,
          }),
        wake,
      );
    }
    // A chart, a drawing or plain words: nothing to turn.
    if ('chart' in source || 'scene' in source || 'text' in source) return undefined;
    const ship = shipOf(read().entry);
    tell({
      ...nothing,
      shots: angles,
      views: ship
        ? [
            { detail: 'Hull', label: 'Hull' },
            { detail: 'Scale', label: 'Scale' },
          ]
        : [],
    });
    return objectView(canvas, renderer, source, read, wake);
  };
  const show = (entry: Entry) => {
    active?.dispose();
    pair?.dispose();
    active = pair = undefined;
    mooring = 'ready';
    current = entry;
    time = 0;
    active = stage(entry);
  };
  return {
    render(dt: number) {
      const { entry } = read();
      if (!canvas.clientWidth || !canvas.clientHeight) return false;
      const ratio = renderer.getPixelRatio();
      if (
        canvas.width !== Math.floor(canvas.clientWidth * ratio) ||
        canvas.height !== Math.floor(canvas.clientHeight * ratio)
      )
        renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
      if (entry !== current) show(entry);
      if (!active) return false;
      const beside = mate();
      if (beside) {
        pair ??= pairView(
          canvas,
          renderer,
          entry,
          () => mate() ?? beside,
          (status) => {
            mooring = status;
            report();
          },
          wake,
        );
        return pair.render(renderer, dt, reduced.matches);
      }
      if (mooring !== 'ready') {
        mooring = 'ready';
        report();
      }
      if (!reduced.matches) time = (time + dt) % cycle;
      return active.render(renderer, dt, reduced.matches) || ('site' in entry.source && !reduced.matches);
    },
    // Try again after a model failed to load.
    retry() {
      if (current) show(current);
      wake();
    },
    reset() {
      pair?.reset();
      active?.reset();
    },
    zoom: (scale: number) => (mate() ? pair : active)?.zoom(scale),
    dispose() {
      current = undefined;
      resize.disconnect();
      active?.dispose();
      pair?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
