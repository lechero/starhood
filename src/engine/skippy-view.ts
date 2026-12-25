import { Box3, Group, Mesh, PerspectiveCamera, Scene, Vector3 } from 'three';
import type { InteriorFrame } from './aurora/interior/view';
import { modelNear, OrbitInput } from './camera';
import type { Inspection } from './encyclopedia-view';
import { nothing, type Offer } from './exhibit';
import { hullSkin } from './exforce/skin';
import { skippyAdmiral, skippyGeometry } from './exforce/skippy';
import { shipOrbit } from './ship-transit';
import { createSky } from './sky';
import { makeGlowTexture } from './textures';

// The most powerful being on any page of this encyclopedia is a chrome can the
// size of a beer. He bobs a little when he has something to say, so he bobs.
export function skippyView(
  canvas: HTMLCanvasElement,
  read: () => Pick<Inspection, 'look' | 'spin' | 'shot'>,
  offer: (offer: Offer) => void,
  wake: () => void,
) {
  const scene = new Scene(),
    camera = new PerspectiveCamera(34, 1, 0.01, 200),
    input = new OrbitInput(canvas, wake);
  input.minDistance = 0.4;
  input.maxDistance = 2.4;
  const dot = makeGlowTexture(0.05),
    sky = createSky(dot, Math.min(window.devicePixelRatio, 2));
  sky.setOpacity(0.8);
  const chrome = hullSkin({ seams: 0, gloss: 1.7, sheen: 0xa9c8ff });
  const can = new Group(),
    plain = new Mesh(skippyGeometry(), chrome),
    dressed = new Mesh(skippyAdmiral(), chrome);
  can.add(plain, dressed);
  const box = new Box3().setFromObject(can, true),
    middle = box.getCenter(new Vector3()),
    size = box.getSize(new Vector3());
  const root = new Group();
  can.position.copy(middle).negate();
  root.add(can);
  root.scale.setScalar(2 / Math.max(size.x, size.y, size.z));
  scene.add(sky.group, root);
  offer({
    ...nothing,
    looks: [
      { id: 'plain', label: 'As found' },
      { id: 'admiral', label: 'Lord Admiral' },
    ],
  });
  let fresh = true,
    turn = 0,
    time = 0;
  const reset = () => {
    fresh = true;
    turn = 0;
    wake();
  };
  const render: InteriorFrame = (renderer, dt, reduced) => {
    const { look, spin } = read();
    if (!canvas.clientWidth || !canvas.clientHeight) return false;
    if (fresh) {
      input.setAngles(0.5, 1.24);
      input.setDistance(1);
      fresh = false;
    }
    dressed.visible = look === 'admiral';
    plain.visible = !dressed.visible;
    if (!reduced) time += dt;
    root.position.z = 0.05 * Math.sin(time * 1.4);
    root.rotation.y = 0.03 * Math.sin(time * 0.9);
    const moving = input.update(reduced ? 10 : dt);
    if (spin) turn += dt * 0.4;
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    const distance = 4.9 * Math.max(1, 0.8 / camera.aspect) * input.distance;
    camera.near = modelNear(distance);
    camera.updateProjectionMatrix();
    shipOrbit(input.azimuth + turn, input.polar, camera.quaternion);
    camera.position.set(0, 0, distance).applyQuaternion(camera.quaternion);
    camera.updateMatrixWorld();
    sky.group.position.copy(camera.position);
    renderer.render(scene, camera);
    return moving || spin || !reduced;
  };
  return {
    render,
    reset,
    zoom: (amount: number) => input.zoomBy(amount),
    dispose() {
      input.dispose();
      can.traverse((node) => {
        if (node instanceof Mesh) node.geometry.dispose();
      });
      chrome.dispose();
      sky.dispose();
      dot.dispose();
    },
  };
}
