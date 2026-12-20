import { createJourney } from './journey';
import type { Fleet, Petrel } from '../../lib/flight/ship-dispatch';
import { cargoBay } from './hold';
import { DirectionalLight, HemisphereLight, PerspectiveCamera, Scene, Vector3 } from 'three';
import { OrbitInput } from '../camera';
import { shipOrbit } from '../ship-transit';
import { planet } from '../ship-worlds';
import { createSky } from '../sky';
import { makeGlowTexture } from '../textures';
import type { InteriorFrame } from '../aurora/interior/view';
import type { DeckStatus } from '../ship-ports';
import { inOrbit, type Site } from './catalog';
import { disposeModel } from './parts';
import { buildSite } from './model';

// Use Aurora's existing WebGL context. Only one settlement and one backdrop
// are resident at a time, independent of flight position and the ship clock.
export function outpostView(
  canvas: HTMLCanvasElement,
  read: () => {
    site: Site;
    shot: number;
    time: number;
    status: DeckStatus;
    flight?: { fleet: Fleet; id: Petrel; hold: boolean; secured: boolean };
  },
  cameras: (names: string[]) => void,
  wake: () => void,
) {
  const scene = new Scene(),
    camera = new PerspectiveCamera(42, 1, 0.21, 30000);
  const input = new OrbitInput(canvas, wake),
    resize = new ResizeObserver(wake);
  resize.observe(canvas);
  input.minDistance = 0.37;
  input.maxDistance = 1.94;
  const fullOrbit = input.maxPolar;
  const light = new DirectionalLight(0xffecc9, 2.52);
  light.position.set(-130, -126, 160);
  light.castShadow = true;
  Object.assign(light.shadow.camera, { left: -155, right: 155, top: 155, bottom: -155, near: 1, far: 560 });
  light.shadow.camera.updateProjectionMatrix();
  light.shadow.mapSize.set(2048, 2048);
  light.shadow.bias = -0.00015;
  light.shadow.normalBias = 0.07;
  const fill = new HemisphereLight(0xcbe2ff, 0xa0adce, 1.18);
  fill.position.set(0, 0, 1);
  const edge = new DirectionalLight(0xaccdff, 1.16);
  edge.position.set(1, 2, 0.66);
  const dot = makeGlowTexture(0.05),
    sky = createSky(dot, Math.min(window.devicePixelRatio, 2));
  sky.group.scale.setScalar(210);
  sky.setOpacity(0.96);
  scene.add(light, fill, edge, sky.group);
  let world: ReturnType<typeof planet> | undefined, host: string | undefined;
  let bay: ReturnType<typeof cargoBay> | undefined;
  let journey: ReturnType<typeof createJourney> | undefined;
  let model: ReturnType<typeof buildSite> | undefined, active: Site | undefined;
  let preset = '',
    range = 0;
  const pivot = new Vector3(),
    target = new Vector3(),
    sun = new Vector3();
  const reset = () => {
    preset = '';
    wake();
  };
  const render: InteriorFrame = (renderer, dt, reduced) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;
    const { site, time, shot, status, flight } = read();
    camera.aspect = rect.width / rect.height;
    camera.updateProjectionMatrix();
    let moving = false,
      background: ReturnType<ReturnType<typeof createJourney>['update']> | undefined;
    if (flight && model) {
      disposeModel(model.root);
      model = undefined;
    }
    if (bay) bay.root.visible = !!flight?.hold;
    if (journey) journey.root.visible = !flight?.hold;
    if (flight?.hold) {
      if (!bay) {
        bay = cargoBay();
        scene.add(bay.root);
      }
      const focus = bay.update(flight.fleet, flight.id, shot, flight.secured);
      const key = 'bay' + shot + flight.id;
      if (preset !== key) {
        if (!preset.startsWith('bay')) cameras(['Overview', 'Lifter', 'Racks']);
        input.maxPolar = 1.48;
        input.setAngles(focus.az, focus.polar);
        input.setDistance(1);
        preset = key;
      }
      moving = input.update(reduced ? 10 : dt);
      shipOrbit(input.azimuth, input.polar, camera.quaternion);
      camera.position
        .set(0, 0, focus.range * input.distance * Math.max(1, (shot === 0 ? 1.38 : 1.04) / camera.aspect))
        .applyQuaternion(camera.quaternion)
        .add(focus.target);
      camera.updateMatrixWorld();
    } else if (flight) {
      if (!journey) {
        journey = createJourney(dot);
        scene.add(journey.root);
      }
      if (!preset.startsWith('flight')) cameras(['Director', 'Chase', 'Wide']);
      input.maxPolar = fullOrbit;
      const key = 'flight' + shot + flight.id;
      if (preset !== key) {
        input.setAngles(0, Math.PI / 2);
        input.setDistance(1);
        preset = key;
      }
      moving = input.update(reduced ? 10 : dt);
      background = journey.update(flight.fleet, flight.id, time, camera, input, shot, status.reference);
    } else {
      if (journey) {
        journey.dispose();
        journey = undefined;
      }
      const orbital = inOrbit(site);
      if (!model || site !== active) {
        if (model) disposeModel(model.root);
        model = buildSite(site);
        scene.add(model.root);
        active = site;
        input.maxPolar = orbital ? fullOrbit : 1.47;
        cameras(model.shots.map((s) => s.name));
        preset = '';
      }
      model.update(time);
      const focus = model.shots[shot] ?? model.shots[0];
      if (focus.follow) focus.follow.getWorldPosition(target);
      else target.setScalar(0);
      const [x, y, z] = focus.target;
      target.x += x;
      target.y += y;
      target.z += z;
      if (preset !== focus.name) {
        if (!preset || reduced) {
          input.setAngles(focus.az, focus.polar);
          input.setDistance(1);
          pivot.copy(target);
          range = focus.range;
        } else {
          input.turnTo(focus.az, focus.polar);
          input.zoomTo(1);
        }
        preset = focus.name;
      }
      const ease = reduced ? 1 : 1 - Math.exp(-7 * dt);
      range += (focus.range - range) * ease;
      pivot.lerp(target, ease);
      moving = input.update(reduced ? 10 : dt);

      const polar = input.polar;
      shipOrbit(input.azimuth, polar, camera.quaternion);
      const distance = range * input.distance * Math.max(1, 1.24 / camera.aspect);
      camera.position.set(0, 0, distance).applyQuaternion(camera.quaternion).add(pivot);
      camera.updateMatrixWorld();
    }
    const orbital = inOrbit(site);
    const id = flight?.hold
      ? undefined
      : (background?.host ?? (orbital ? site.world : site.world === 'moon' ? 'earth' : undefined));
    if (host !== id) {
      world?.pole.removeFromParent();
      world?.dispose();
      host = id;
      const body = status.bodies.find((p) => p.body.id === id)?.body;
      world = body ? planet(body, wake) : undefined;
      if (world) scene.add(world.pole);
    }
    sky.group.position.copy(camera.position);
    if (world) {
      world.pole.visible = !background || background.scale > 0.001;
      if (background) {
        const { descent, slip, scale } = background;
        world.pole.scale.setScalar(Math.max(0.01, scale) * (2280 + descent * 4400));
        world.pole.position.set((1570 - slip * 3030) * (1 - descent), -2990 * scale - 180 - 3900 * descent, -4600);
      } else if (orbital) {
        world.pole.scale.setScalar(2130);
        world.pole.position.set(1600, -3020, -4360);
      } else {
        world.pole.scale.setScalar(293);
        world.pole.position.set(-1090, 1240 + (1.33 - input.polar) * 3600, -4600);
      }
      world.pole.position.applyQuaternion(camera.quaternion).add(camera.position);
      sun.set(0.56, -0.69, -0.66).applyQuaternion(camera.quaternion);
      world.rotate(status.jd, true, sun.toArray(), [0, 0, 0], camera, 0);
    }
    const surface = renderer.domElement,
      base = surface.getBoundingClientRect(),
      shadows = renderer.shadowMap.enabled;
    renderer.setViewport(rect.left - base.left, base.bottom - rect.bottom, rect.width, rect.height);
    try {
      renderer.shadowMap.enabled = true;
      renderer.render(scene, camera);
    } finally {
      renderer.shadowMap.enabled = shadows;
      renderer.setViewport(0, 0, surface.clientWidth, surface.clientHeight);
    }
    return moving;
  };
  return {
    render,
    reset,
    zoom: (scale: number) => input.zoomBy(scale),
    dispose() {
      resize.disconnect();
      input.dispose();
      if (model) disposeModel(model.root);
      world?.dispose();
      journey?.dispose();
      if (bay) disposeModel(bay.root);
      light.shadow.dispose();
      sky.dispose();
      dot.dispose();
    },
  };
}
