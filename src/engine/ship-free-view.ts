import { type Object3D, type PerspectiveCamera, Vector3 } from 'three';
import { pickSurface } from './admiral-pick';
import { modelNear, OrbitInput } from './camera';
import { shipOrbit } from './ship-transit';

// A separate input keeps the main zoom ruler, bearing lock and tracked
// contact intact. The pivot lives on the model, even while it manoeuvres.
export function shipFreeView(
  surface: HTMLElement,
  camera: PerspectiveCamera,
  bearing: Pick<OrbitInput, 'azimuth' | 'polar'>,
  wake: () => void,
) {
  const input = new OrbitInput(surface, wake);
  input.minPolar = 0;
  input.maxPolar = Math.PI;
  input.zoomFrequency = 14;
  // Measure zoom in subject lengths, so it follows the dolly from a
  // launch aperture to the much smaller fighter without losing user input.
  input.minDistance = 1 / 150;
  const center = new Vector3();
  const local = new Vector3();
  const pivot = new Vector3();
  const offset = new Vector3();
  const back = new Vector3();
  let subject: Object3D | undefined;
  let home = 1;

  function reset() {
    local.copy(center);
    input.setAngles(bearing.azimuth, bearing.polar);
    input.setDistance(home);
    wake();
  }

  function pan(dx: number, dy: number) {
    if (!subject) return;
    const units = (2 * camera.position.distanceTo(pivot)) / (surface.clientHeight * camera.projectionMatrix.elements[5]);
    offset.set(-dx, dy, 0).applyQuaternion(camera.quaternion).multiplyScalar(units);
    subject.localToWorld(local).add(offset);
    subject.worldToLocal(local);
    wake();
  }
  input.onAlternatePan = pan;

  function focus(event: MouseEvent) {
    if (!subject || event.defaultPrevented) return;
    const rect = surface.getBoundingClientRect();
    const x = (2 * (event.clientX - rect.left)) / rect.width - 1;
    const y = 1 - (2 * (event.clientY - rect.top)) / rect.height;
    const hit = pickSurface([subject], camera, x, y, true);
    if (!hit) return;
    subject.worldToLocal(local.copy(hit.point));
    wake();
  }
  surface.addEventListener('click', focus);

  return {
    reset,
    pan(enabled: boolean) {
      input.onPan = enabled ? pan : undefined;
    },
    zoom(direction: 'in' | 'out') {
      input.zoomBy(direction === 'in' ? 0.7 : 1 / 0.7);
    },
    update(dt: number, root: Object3D, length: number, depth: number, aperture?: Vector3) {
      const fit = 1.35 / Math.min(1, camera.aspect);
      input.maxDistance = Math.max(12, fit);
      home = Math.min(fit, Math.max(0.7, depth / length));
      // During catapult travel the focus moves along the carrier. Keep
      // the pilot's pan relative to that point until the fighter takes over.
      local.sub(center);
      if (aperture) center.copy(aperture);
      else center.setScalar(0);
      local.add(center);
      if (root !== subject) {
        if (!subject) reset();
        else local.copy(center);
        subject = root;
      }
      const moving = input.update(dt);
      shipOrbit(input.azimuth, input.polar, camera.quaternion);
      back.set(0, 0, 1).applyQuaternion(camera.quaternion);
      root.localToWorld(pivot.copy(local));
      root.getWorldPosition(offset);
      offset.subVectors(pivot, offset);
      // Once the camera reaches the ship's bounding sphere, continue
      // optically. Keep exactly the same scale at the pivot through the
      // changeover, including when orbiting a fitting on the far side.
      const span = aperture ? 236 * root.scale.x : length;
      const radius = input.distance * length;
      const distance = Math.max(radius, span * 0.56 - offset.dot(back));
      camera.position.copy(pivot).addScaledVector(back, distance);
      camera.zoom = distance / radius;
      camera.near = modelNear(distance);
      camera.clearViewOffset();
      return moving;
    },
    dispose() {
      surface.removeEventListener('click', focus);
      input.dispose();
    },
  };
}
