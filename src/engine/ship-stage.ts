import { PerspectiveCamera, Scene, Vector3, type WebGLRenderer } from 'three';
import type { InteriorFrame } from './aurora/interior/view';
import { modelNear, OrbitInput } from './camera';
import { loading, nothing, type Offer } from './exhibit';
import { daylight } from './finish/daylight';
import { performer, type Asked } from './ship-stage/performer';
import type { ShownShip } from './ship-stage/shown';
import { shipOrbit } from './ship-transit';
import { createSky } from './sky';
import { makeGlowTexture } from './textures';

// The one stage for every ship that is only in the encyclopedia, whatever books
// she comes from: turned by hand, seen close, fired on the range, with a guest
// on the way to her dock, and beside something we know. This file has the
// camera, the light and the stars. What a ship can do she says herself, in the
// record of ./ship-stage/shown.ts, and ./ship-stage/performer.ts does it.

export function shipStage(
  canvas: HTMLCanvasElement,
  renderer: WebGLRenderer,
  load: () => Promise<ShownShip>,
  read: () => Asked,
  offer: (offer: Offer) => void,
  wake: () => void,
) {
  const scene = new Scene(),
    camera = new PerspectiveCamera(38, 1, 0.1, 40_000),
    input = new OrbitInput(canvas, wake),
    dot = makeGlowTexture(0.06),
    sky = createSky(dot, Math.min(window.devicePixelRatio, 2)),
    light = daylight(renderer, scene);
  input.minPolar = 0;
  input.minDistance = 0.05;
  input.maxDistance = 2.4;
  sky.setOpacity(0.95);
  scene.add(sky.group);

  let dead = false,
    ship: ReturnType<typeof performer> | undefined,
    told = loading;
  // The page may close, or turn, while she is on her way.
  const tell = (news: Partial<Offer>) => {
    if (!dead) offer((told = { ...told, ...news }));
  };
  tell({});
  load()
    .then((shown) => {
      if (dead) {
        shown.parts?.dispose();
        shown.skin.dispose();
        return;
      }
      ship = performer(shown, scene, camera, dot, tell, wake);
      tell(ship.offer);
      wake();
    })
    .catch((error: unknown) => {
      if (dead) return;
      console.error(error);
      tell({ ...nothing, status: 'failed' });
    });

  const pivot = new Vector3(),
    target = new Vector3(),
    middle = new Vector3(),
    size = new Vector3();
  /** What the camera has gone to. At first that is nothing, and then it does not fly. */
  let held = '',
    angle = 0,
    span = 500;
  const render: InteriorFrame = (_renderer, dt, reduced) => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return false;
    const asked = read(),
      frame = ship?.update(asked, dt, (2 * Math.tan((camera.fov * Math.PI) / 360)) / h, reduced),
      [x, y, z, azimuth, polar, away] = frame?.stand ?? [0, 0, 0, 0.63, 0.98, span];
    target.set(x, y, z);
    if (frame && (frame.cut || frame.key !== held)) {
      // Beside something of another size it would fly for too long.
      if (!held || frame.cut || reduced || [held, frame.key].some((key) => key.startsWith('Scale'))) {
        pivot.copy(target);
        span = away;
        input.setAngles(azimuth, polar);
        input.setDistance(1);
      } else {
        input.setAngles(input.azimuth + angle, input.polar);
        input.turnTo(azimuth, polar);
        input.zoomTo(1);
      }
      angle = 0;
      held = frame.key;
    }
    const turning = asked.spin && asked.detail === 'Hull',
      ease = reduced ? 1 : 1 - Math.exp(-7 * dt);
    if (turning) angle += dt * 0.23;
    pivot.lerp(target, ease);
    span += (away - span) * ease;
    const moving = input.update(reduced ? 10 : dt);
    camera.aspect = w / h;
    const distance = span * Math.max(1, 1.24 / camera.aspect) * input.distance,
      reach = frame ? frame.room.getSize(size).length() : 400,
      // The stars stay behind everything, however far the camera steps back.
      horizon = Math.max(100, (distance + Math.max(reach, away)) / 9);
    camera.near = modelNear(distance);
    camera.far = 100 * horizon;
    camera.updateProjectionMatrix();
    shipOrbit(input.azimuth + angle, input.polar, camera.quaternion);
    camera.position.set(0, 0, distance).applyQuaternion(camera.quaternion).add(pivot);
    camera.updateMatrixWorld();
    sky.group.position.copy(camera.position);
    sky.group.scale.setScalar(horizon);
    // The world below her goes with the camera too, and looks as large from anywhere.
    if (ship?.world) {
      ship.world.scale.setScalar(10 * horizon);
      ship.world.position
        .set(6.4, asked.detail === 'Weapons' ? -16.6 : -12.4, -19)
        .multiplyScalar(horizon)
        .applyQuaternion(camera.quaternion)
        .add(camera.position);
    }
    // The shadows cover what is in the picture, and no more.
    light.render(camera, frame ? frame.room.getCenter(middle) : middle, 0.56 * reach);
    return (
      moving ||
      turning ||
      !!frame?.lively ||
      Math.abs(away - span) > 0.02 ||
      pivot.distanceToSquared(target) > 0.0001
    );
  };

  return {
    render,
    reset() {
      held = '';
      angle = 0;
      wake();
    },
    zoom: (amount: number) => input.zoomBy(amount),
    dispose() {
      dead = true;
      ship?.dispose();
      light.dispose();
      input.dispose();
      sky.dispose();
      dot.dispose();
    },
  };
}
