import { Mesh, Sphere, PerspectiveCamera, type BufferGeometry, type ShaderMaterial, Scene, Vector3 } from 'three';
import { OrbitInput } from './camera';
import { metresPerUnit } from './aurora/shell';
import { explorerGeometry } from './aurora/fittings';
import { auroraMaterial } from './aurora/mesh';
import type { ShiftView } from './mining-shift';
import { makeStation, stationReference, stationScale } from './orbital-station';
import { hasModule } from './facilities';
import { mammothGeometry, binGeometry } from './mining-vessels';
import type { OrbitalContact, Detail, FieldTest } from './capitals';
import { inspectionPose, makeCapital } from './capital-model';
import type { DeckStatus } from './ship-ports';
import { shipOrbit } from './ship-transit';
import { planet } from './ship-worlds';
import { createSky } from './sky';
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
      ship.scale.setScalar(1.7 * scale);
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

// Normalize each hull for inspection. Keep the orbital horizon in the
// background while the user turns the model on the viewing table.
export function stationView(
  canvas: HTMLCanvasElement,
  read: () => {
    port: OrbitalContact;
    status: DeckStatus;
    detail: Detail;
    spin: boolean;
    track: boolean;
    test: FieldTest;
    seconds: number;
    shift: ShiftView;
    shiftTime: number;
    close: boolean;
  },
  wake: () => void,
) {
  const scene = new Scene(),
    camera = new PerspectiveCamera(38, 1, 0.001, 100);
  const input = new OrbitInput(canvas, wake),
    resize = new ResizeObserver(wake);
  resize.observe(canvas);
  input.minDistance = 0.3;
  input.maxDistance = 2;
  let reference: Mesh<BufferGeometry, ShaderMaterial> | undefined;
  const sphere = new Sphere(),
    shipBounds = new Sphere();
  const station = makeStation();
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
  let preset = '',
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
    const { port, status, detail, spin, track, test, seconds, close, shift, shiftTime } = read();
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
    let distance: number,
      transitioning = false;
    const rotating = spin && 'hull' in port && detail === 'Hull';
    if ('hull' in port) {
      if (!capital) {
        capital = makeCapital(port, dot);
        capital.root.scale.setScalar(0.002);
        scene.add(capital.root);
      }
      const follow = track && detail === 'Bays' ? capital.duty : undefined;
      const key = follow ? 'Track' : detail === 'Weapons' && close ? 'Hardpoint' : detail;
      animated = capital.update(detail, dt, reduced && !follow, test, seconds);
      const [x, y, z, az, polar, span] = follow
        ? [0, 0, 0, 0.59, 1.05, 0.59]
        : inspectionPose(port.hull, detail, close);
      if (preset !== key) {
        capital.compare(detail === 'Scale');
        target.set(x, y, z);
        if (!preset || reduced || preset === 'Scale' || detail === 'Scale') {
          pivot.copy(target);
          range = span;
          input.setAngles(az, polar);
          input.setDistance(1);
        } else {
          input.setAngles(input.azimuth + spinAngle, input.polar);
          input.turnTo(az, polar);
          input.zoomTo(1);
        }
        spinAngle = 0;
        preset = key;
      }
      if (rotating) spinAngle += dt * 0.23;
      const ease = reduced ? 1 : 1 - Math.exp(-7 * dt);
      if (follow) {
        target.copy(follow.position);
        pivot.copy(target);
      } else pivot.lerp(target, ease);
      range += (span - range) * ease;
      transitioning = Math.abs(span - range) > 0.02 || pivot.distanceToSquared(target) > 0.0001;
      distance = range * 0.002 * Math.max(1, (detail === 'Weapons' ? 1.38 : 1.24) / camera.aspect);
    } else {
      const compare = detail === 'Scale';
      station.show(port, compare);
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
      if (compare && preset !== detail) input.setAngles(1.09, 0.49);
      if (compare) {
        if (!reference) {
          reference = new Mesh(explorerGeometry(), auroraMaterial());
          reference.scale.setScalar(metresPerUnit * 0.001);
          reference.geometry.computeBoundingSphere();
          scene.add(reference);
        }
        const { x, y, z, angle } = stationReference(port);
        reference.visible = true;
        reference.position.set(x, y, z).multiplyScalar(0.001);
        reference.rotation.z = angle;
        reference.updateMatrix();
        // Yard cradles are inside the station envelope. Transfer berths
        // extend beyond the end of the capture arm.
        if (!angle) {
          shipBounds.copy(reference.geometry.boundingSphere!).applyMatrix4(reference.matrix);
          sphere.union(shipBounds);
        }
      }
      const industrial = station.inspect(shift, shiftTime, target);
      if (industrial && !compare) {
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
        distance = sphere.radius * Math.max(compare ? 2.67 : 3.42, 3.15 / camera.aspect);
        if (industrial) {
          pivot.set(0, 0.99, 0.03);
          distance = 5.1 * Math.max(1, 1.2 / camera.aspect);
        }
      }
    }
    const moving = input.update(reduced ? 10 : dt);
    camera.near = capital ? Math.min(0.001, distance * 0.027) : 0.001;
    camera.updateProjectionMatrix();
    shipOrbit(input.azimuth + spinAngle, input.polar, camera.quaternion);
    distance *= input.distance;
    camera.position
      .set(0, 0, distance)
      .applyQuaternion(camera.quaternion)
      .addScaledVector(pivot, capital ? 0.002 : 1);
    camera.updateMatrixWorld();
    sky.group.position.copy(camera.position);
    const horizon = Math.max(1, distance / 9);
    world.pole.scale.setScalar(10 * horizon);
    world.pole.position
      .set(6, detail === 'Weapons' ? -16.6 : detail === 'Scale' ? -15.75 : -12, -19)
      .multiplyScalar(horizon)
      .applyQuaternion(camera.quaternion)
      .add(camera.position);
    // A fixed three-quarter daylight pass for the catalogue.
    sun.set(0.56, -0.69, -0.66).applyQuaternion(camera.quaternion);
    world.rotate(status.jd, true, sun.toArray(), [0, 0, 0], camera, 0);
    const surface = renderer.domElement,
      base = surface.getBoundingClientRect();
    renderer.setViewport(rect.left - base.left, base.bottom - rect.bottom, rect.width, rect.height);
    renderer.render(scene, camera);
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
      reference?.geometry.dispose();
      reference?.material.dispose();
      capital?.dispose();
      world?.dispose();
      sky.dispose();
      dot.dispose();
    },
  };
}
