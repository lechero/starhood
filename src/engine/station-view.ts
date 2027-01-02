import {
  Mesh,
  Sphere,
  PerspectiveCamera,
  type BufferGeometry,
  type ShaderMaterial,
  Scene,
  Vector3,
  type Object3D,
  type WebGLRenderer,
} from 'three';
import { modelNear, OrbitInput } from './camera';
import { metresPerUnit } from './aurora/shell';
import { explorerGeometry } from './aurora/fittings';
import { registryPaint } from './aurora/paint';
import { auroraMaterial } from './aurora/mesh';
import type { ShiftView } from './mining-shift';
import { makeStation } from './orbital-station';
import { approachPose, stationScale, workboatMetresPerUnit } from './docking';
import type { Berth } from '../lib/flight/ship-docking';
import { hasModule } from './facilities';
import { mammothGeometry, binGeometry } from './mining-vessels';
import { isCraft, type OrbitalContact, type Detail, type FieldTest, type Hull } from './capitals';
import { lineupMetresPerUnit, makeCapital } from './capital-model';
import { craftPlans, isCraftId } from './craft/plans';
import type { ModelSky } from './ship-ports';
import { shipOrbit } from './ship-transit';
import { planet } from './ship-worlds';
import { createSky } from './sky';
import type { BayShow } from './craft/bays/rig';
import { watches } from './craft/bays/timeline';
import { daylight } from './finish/daylight';
import { finishMaterial, type Coat } from './finish/finish';
import { hollows } from './finish/hollows';
import { isJungShip } from './jung-fleet';
import { makeGlowTexture } from './textures';
import type { InteriorFrame } from './aurora/interior/view';

// A pier lighter shuttles containers between the warehouse and the cranes.
// The long-haul freighter on the dial remains outside until the market tick.
function makeLighter() {
  const paint = auroraMaterial();
  const ship = new Mesh(mammothGeometry(), paint);
  const bin = binGeometry(0xffaa4d);
  for (const side of [-1, 1])
    for (const bay of [-1, 0, 1]) {
      const cargo = new Mesh(bin, paint);
      cargo.position.set(11 * bay, 7 * side, 1.24);
      ship.add(cargo);
    }
  ship.rotation.z = -Math.PI / 2;
  let time = 0;
  return {
    ship,
    move(scale: number, dt: number) {
      time += dt;
      const progress = 0.5 + 0.5 * Math.cos((time * Math.PI) / 18);
      ship.scale.setScalar(workboatMetresPerUnit);
      ship.position.set(
        84 * scale,
        21 + (284 + 194 * progress) * scale,
        (87 + 46 * Math.sin(progress * Math.PI)) * scale,
      );
    },
    dispose() {
      ship.removeFromParent();
      ship.geometry.dispose();
      bin.dispose();
      paint.dispose();
    },
  };
}

const shadeOwn = (coat: ReturnType<typeof finishMaterial> | undefined, root: Object3D) =>
  coat?.shade(hollows(root, coat));
/** The Jung keep their ships dark, and light nothing that need not be lit. */
const jungCoat = { lamps: 0, open: 0.3, worn: 0.3 };
/**
 * A small craft is a pressed shell without lamps or open armor. The stage shows
 * her at a few hundred-thousandths of her size, and a seam gets deeper by as
 * much: at its full relief every plate would catch another part of the sky.
 */
const craftCoat = { lamps: 0, open: 0, worn: 0.25, relief: 0.0001, loose: true };
/** What a hull wears that differs from the common finish: the coat of her fleet, or her own. */
export const coatOf = (hull: Hull): Coat | undefined =>
  isJungShip(hull)
    ? jungCoat
    : isCraftId(hull)
      ? { ...craftCoat, ...craftPlans[hull].coat }
      : hull === 'simurgh'
        ? { loose: true }
        : undefined;

/** The rooms behind bay doors: painted machinery, with no windows and no wear of their own. */
export const roomCoat = { lamps: 0, open: 0, worn: 0.2, plated: 0.3, relief: 0.5 };
const sameBay = (a: string, b: string) => a.startsWith('Doors ') && a.slice(0, a.lastIndexOf(' ')) === b.slice(0, b.lastIndexOf(' '));

// One world unit is a kilometre. Fit each hull by moving the camera.
export function stationView(
  canvas: HTMLCanvasElement,
  read: () => {
    port: OrbitalContact;
    status: ModelSky;
    detail: Detail;
    berth: Berth;
    approach: number;
    spin: boolean;
    track: boolean;
    test: FieldTest;
    seconds: number;
    shift: ShiftView;
    shiftTime: number;
    close: boolean;
    /** What the bay view shows, for a craft that has weapons bays. */
    bay?: BayShow;
  },
  wake: () => void,
  /** Shows ships in the finish of the encyclopedia: true metal, with shadows. */
  finish?: WebGLRenderer,
) {
  const scene = new Scene(),
    camera = new PerspectiveCamera(38, 1, 0.001, 100);
  const input = new OrbitInput(canvas, wake),
    resize = new ResizeObserver(wake);
  resize.observe(canvas);
  input.minDistance = 0.3;
  input.maxDistance = 2;
  let registry: ReturnType<typeof registryPaint> | undefined;
  let reference: Mesh<BufferGeometry, ShaderMaterial> | undefined;
  const sphere = new Sphere();
  const station = makeStation({ twinArms: true });
  let lighter: ReturnType<typeof makeLighter> | undefined;
  station.mesh.scale.setScalar(0.001);
  station.mesh.updateMatrix();
  station.sunlight.set(-0.56, 0.69, 0.66).normalize();
  const dot = makeGlowTexture(0.05),
    sky = createSky(dot, Math.min(window.devicePixelRatio, 2));
  sky.setOpacity(0.96);
  scene.add(station.mesh, sky.group);
  const pivot = new Vector3(),
    sun = new Vector3();
  let host = '',
    world: ReturnType<typeof planet> | undefined;
  let capital: ReturnType<typeof makeCapital> | undefined;
  const wears: { coat?: ReturnType<typeof finishMaterial>; rooms?: ReturnType<typeof finishMaterial> } = {};
  const light = finish && daylight(finish, scene),
    nowhere = new Vector3(),
    near = new Vector3();
  let preset = '',
    turned = 0,
    spinAngle = 0,
    range = 0;
  const target = new Vector3();
  const reset = () => {
    preset = '';
    spinAngle = 0;
    input.setAngles(0.84, 0.99);
    input.setDistance(1);
    wake();
  };
  reset();
  const render: InteriorFrame = (renderer, dt, reduced) => {
    const { port, status, detail, berth, approach, spin, track, test, seconds, close, shift, shiftTime, bay } = read();
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;
    const site = status.bodies.find((p) => p.body.id === port.id)!;
    if (!world || host !== port.id) {
      if (world) {
        scene.remove(world.pole);
        world.dispose();
      }
      host = port.id;
      world = planet(site.body, wake);
      scene.add(world.pole);
    }
    camera.aspect = rect.width / rect.height;
    if (reference) reference.visible = false;
    if (lighter) lighter.ship.visible = false;
    station.mesh.visible = !('hull' in port);
    if (capital && capital.root.name !== port.name) {
      capital.dispose();
      capital = undefined;
      reset();
    }
    let animated = false;
    let unit = 1;
    let distance: number,
      transitioning = false;
    const rotating = spin && 'hull' in port && detail === 'Hull';
    if ('hull' in port) {
      if (!capital) {
        delete wears.coat;
        delete wears.rooms;
        capital = makeCapital(
          port,
          dot,
          light && port.hull !== 'karuzara'
            ? (metres, unit) =>
                (wears.coat = finishMaterial({ metres, unit, ...coatOf(port.hull) }))
            : undefined,
          light && ((metres, unit) => (wears.rooms = finishMaterial({ metres, unit, ...roomCoat }))),
        );
        scene.add(capital.root);
        shadeOwn(wears.coat, capital.root);
      }
      unit = 0.001 * (detail === 'Scale' && isCraft(port.hull) ? lineupMetresPerUnit : capital.metresPerModelUnit);
      capital.root.scale.setScalar(unit);
      const follow = track && detail === 'Bays' ? capital.duty : undefined;
      const key = follow
        ? 'Track'
        : detail === 'Weapons' && close
          ? 'Hardpoint'
          : detail === 'Doors' && bay
            ? `Doors ${bay.bay} ${watches(bay.seconds) ? 'out' : 'in'}`
            : detail;
      animated = capital.update(detail, dt, reduced && !follow, test, seconds, bay);
      const [x, y, z, az, polar, span] = follow
        ? [0, 0, 0, 0.59, 1.05, 0.59]
        : capital.pose(detail, close, bay);
      if (preset !== key) {
        capital.compare(detail === 'Scale');
        target.set(x, y, z);
        if (!preset || reduced || preset === 'Scale' || detail === 'Scale') {
          pivot.copy(target);
          range = span;
          input.setAngles(az, polar);
          input.setDistance(1);
        } else if (input.rotationGeneration === turned || !(bay && sameBay(preset, key))) {
          // A shot moves the camera back. Whoever turned it by hand keeps the side they chose.
          input.setAngles(input.azimuth + spinAngle, input.polar);
          input.turnTo(az, polar);
          input.zoomTo(1);
        }
        spinAngle = 0;
        preset = key;
        turned = input.rotationGeneration;
      }
      if (rotating) spinAngle += dt * 0.23;
      const ease = reduced ? 1 : 1 - Math.exp(-7 * dt);
      if (follow) {
        target.copy(follow.position);
        pivot.copy(target);
      } else pivot.lerp(target, ease);
      range += (span - range) * ease;
      transitioning = Math.abs(span - range) > 0.02 || pivot.distanceToSquared(target) > 0.0001;
      distance = range * unit * Math.max(1, (detail === 'Weapons' ? 1.38 : 1.24) / camera.aspect);
    } else {
      const compare = detail === 'Scale';
      station.show(port, compare ? berth : undefined);
      if (hasModule(port, 'gantry')) {
        if (!lighter) {
          lighter = makeLighter();
          station.mesh.add(lighter.ship);
        }
        lighter.ship.visible = true;
        lighter.move(stationScale(port), reduced ? 0 : dt);
        animated = !reduced;
      }
      const geometry = station.mesh.geometry;
      if (!geometry.boundingSphere) geometry.computeBoundingSphere();
      sphere.copy(geometry.boundingSphere!).applyMatrix4(station.mesh.matrix);
      if (compare) {
        if (!reference) {
          registry = registryPaint();
          reference = new Mesh(explorerGeometry(), auroraMaterial(registry));
          reference.scale.setScalar(metresPerUnit * 0.001);
          scene.add(reference);
        }
        const { x, y, z, angle } = approachPose(port, berth, approach);
        reference.visible = true;
        reference.position.set(x, y, z).multiplyScalar(0.001);
        reference.rotation.z = angle;
        if (preset !== berth) {
          input.setAngles(angle ? 2.67 : 0.42, angle ? 0.62 : 0.78);
          input.setDistance(1);
        }
      }
      const industrial = station.inspect(shift, shiftTime, target);
      if (compare && reference) {
        preset = berth;
        pivot.copy(reference.position);
        pivot.y += reference.rotation.z ? -0.15 : 0.36;
        distance = 2.65 * Math.max(1, 1.1 / camera.aspect);
      } else if (industrial) {
        const [az, polar, span] = {
          Yard: [-2.55, 0.91, 4.52],
          Cutter: [-0.36, 1.03, 0.51],
          Hauler: [2.82, 1.08, 0.61],
          Tug: [0.64, 1, 0.41],
          Plant: [-2.85, 0.78, 0.85],
        }[shift];
        if (preset !== shift) {
          input.setAngles(az, polar);
          input.setDistance(1);
        }
        preset = shift;
        pivot.copy(target);
        distance = span * Math.max(1, 1.14 / camera.aspect);
      } else {
        preset = detail;
        pivot.copy(sphere.center);
        distance = sphere.radius * Math.max(3.42, 3.15 / camera.aspect);
      }
    }
    const moving = input.update(reduced ? 10 : dt);
    distance *= input.distance;
    camera.near = modelNear(distance);
    const horizon = Math.max(1, distance / 9);
    camera.far = 100 * horizon;
    camera.updateProjectionMatrix();
    shipOrbit(input.azimuth + spinAngle, input.polar, camera.quaternion);
    camera.position.set(0, 0, distance).applyQuaternion(camera.quaternion).addScaledVector(pivot, unit);
    camera.updateMatrixWorld();
    sky.group.position.copy(camera.position);
    sky.group.scale.setScalar(horizon);
    world.pole.scale.setScalar(10 * horizon);
    world.pole.position
      .set(6, detail === 'Weapons' || detail === 'Doors' ? -16.6 : detail === 'Scale' ? -15.75 : -12, -19)
      .multiplyScalar(horizon)
      .applyQuaternion(camera.quaternion)
      .add(camera.position);
    // A fixed three-quarter daylight pass for the catalogue.
    sun.set(0.56, -0.69, -0.66).applyQuaternion(camera.quaternion);
    world.rotate(status.jd, true, sun.toArray(), [0, 0, 0], camera, 0);
    const surface = renderer.domElement,
      base = surface.getBoundingClientRect();
    renderer.setViewport(rect.left - base.left, base.bottom - rect.bottom, rect.width, rect.height);
    const { coat } = wears;
    if (light && coat && capital) {
      const { root } = capital;
      coat.follow(root);
      wears.rooms?.follow(root);
      root.traverse((o) => {
        if (o instanceof Mesh) o.castShadow = o.receiveShadow = o.material === coat || o.material === wears.rooms;
      });
      // Close to a bay the shadows are as fine as the picture.
      if (detail === 'Doors') light.render(camera, near.copy(pivot).multiplyScalar(unit), range * unit);
      else light.render(camera, nowhere, 0.62 * unit * ('hull' in port ? port.span / capital.metresPerModelUnit : 1));
    } else renderer.render(scene, camera);
    renderer.setViewport(0, 0, surface.clientWidth, surface.clientHeight);
    return moving || transitioning || rotating || animated;
  };
  return {
    render,
    reset,
    zoom: (scale: number) => input.zoomBy(scale),
    dispose() {
      resize.disconnect();
      input.dispose();
      lighter?.dispose();
      station.dispose();
      registry?.dispose();
      reference?.geometry.dispose();
      reference?.material.dispose();
      capital?.dispose();
      light?.dispose();
      world?.dispose();
      sky.dispose();
      dot.dispose();
    },
  };
}
