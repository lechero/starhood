import { PerspectiveCamera, Scene, Vector3 } from 'three';
import { OrbitInput } from './camera';
import { makeStation } from './orbital-station';
import type { OrbitalContact, Detail } from './capitals';
import { inspectionPose, makeCapital } from './capital-model';
import type { DeckStatus } from './ship-ports';
import { shipOrbit } from './ship-transit';
import { planet } from './ship-worlds';
import { createSky } from './sky';
import { makeGlowTexture } from './textures';
import type { InteriorFrame } from './aurora/interior/view';

// Normalize each hull for inspection. Keep the orbital horizon in the
// background while the user turns the model on the viewing table.
export function stationView(
  canvas: HTMLCanvasElement,
  read: () => { port: OrbitalContact; status: DeckStatus; detail: Detail; spin: boolean },
  wake: () => void,
) {
  const scene = new Scene(),
    camera = new PerspectiveCamera(38, 1, 0.001, 100);
  const input = new OrbitInput(canvas, wake),
    resize = new ResizeObserver(wake);
  resize.observe(canvas);
  input.minDistance = 0.3;
  input.maxDistance = 2;
  const station = makeStation();
  station.mesh.scale.setScalar(0.001);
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
    const { port, status, detail, spin } = read();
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
      world.pole.scale.setScalar(10);
    }
    camera.aspect = rect.width / rect.height;
    station.mesh.visible = !('hull' in port);
    if (capital && capital.root.name !== port.name) {
      capital.dispose();
      capital = undefined;
      reset();
    }
    let distance: number,
      transitioning = false;
    const rotating = spin && 'hull' in port && detail === 'Hull';
    if ('hull' in port) {
      if (!capital) {
        capital = makeCapital(port, dot);
        capital.root.scale.setScalar(0.002);
        scene.add(capital.root);
      }
      const [x, y, z, az, polar, span] = inspectionPose(port.hull, detail);
      if (preset !== detail) {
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
        preset = detail;
      }
      if (rotating) spinAngle += dt * 0.23;
      const ease = reduced ? 1 : 1 - Math.exp(-7 * dt);
      pivot.lerp(target, ease);
      range += (span - range) * ease;
      transitioning = Math.abs(span - range) > 0.02 || pivot.distanceToSquared(target) > 0.0001;
      distance = range * 0.002 * Math.max(1, 1.24 / camera.aspect);
    } else {
      station.show(port);
      const geometry = station.mesh.geometry;
      if (!geometry.boundingSphere) geometry.computeBoundingSphere();
      const bounds = geometry.boundingSphere!;
      pivot.copy(bounds.center).multiplyScalar(0.001);
      distance = bounds.radius * 0.00348 * Math.max(1, 1 / camera.aspect);
    }
    const moving = input.update(reduced ? 10 : dt);
    camera.updateProjectionMatrix();
    shipOrbit(input.azimuth + spinAngle, input.polar, camera.quaternion);
    distance *= input.distance;
    camera.position
      .set(0, 0, distance)
      .applyQuaternion(camera.quaternion)
      .addScaledVector(pivot, capital ? 0.002 : 1);
    camera.updateMatrixWorld();
    sky.group.position.copy(camera.position);
    world.pole.position
      .set(6, detail === 'Scale' ? -15.75 : -12, -19)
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
    return moving || transitioning || rotating;
  };
  return {
    render,
    reset,
    zoom: (scale: number) => input.zoomBy(scale),
    dispose() {
      resize.disconnect();
      input.dispose();
      station.dispose();
      capital?.dispose();
      world?.dispose();
      sky.dispose();
      dot.dispose();
    },
  };
}
