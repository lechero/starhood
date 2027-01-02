// The half of scripts/bay-views.ts that runs in the browser.
import { Mesh, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import { partById } from '../src/lib/fitting/components';
import { auroraMaterial } from '../src/engine/aurora/mesh';
import { bayPose } from '../src/engine/craft/bays/poses';
import { bayRig } from '../src/engine/craft/bays/rig';
import { bedGeometry, bedPlan, withDoors } from '../src/engine/craft/bays/test-bed';
import { BAY_SECONDS, FIRE } from '../src/engine/craft/bays/timeline';
import { craftGeometry } from '../src/engine/craft/hulls';
import { craftPlans, isCraftId } from '../src/engine/craft/plans';
import type { CraftPlan, WeaponBay } from '../src/engine/craft/types';
import { daylight } from '../src/engine/finish/daylight';
import { finishMaterial } from '../src/engine/finish/finish';
import { hollows } from '../src/engine/finish/hollows';
import { shipOrbit } from '../src/engine/ship-transit';
import { planet } from '../src/engine/ship-worlds';
import { createSky } from '../src/engine/sky';
import { makeGlowTexture } from '../src/engine/textures';

const post = (query: string, body: BodyInit) => fetch('/?' + query, { method: 'POST', body });
const jpeg = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((done) => {
    canvas.toBlob((blob) => done(blob!), 'image/jpeg', 0.9);
  });
export type Ask = {
  craft: string;
  modules: string[];
  moments: number[];
  doors?: WeaponBay['doors'];
  bay?: string;
  size: [number, number];
  plain: boolean;
  calm: boolean;
  stand?: 'in' | 'out';
  columns?: number;
};

export async function take({
  craft,
  modules,
  moments,
  doors,
  bay: only,
  size: [wide, high],
  plain,
  calm,
  stand,
  columns,
}: Ask) {
  try {
    const plan: CraftPlan = isCraftId(craft) ? craftPlans[craft] : bedPlan,
      bays = plan.bays.map((bay) => (doors ? withDoors(bay, doors) : bay));
    const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(wide, high);
    const scene = new Scene(),
      camera = new PerspectiveCamera(38, wide / high, 1, 40_000);
    const geometry = isCraftId(craft)
      ? craftGeometry(craft, { openBays: true })
      : bedGeometry({ openBays: true }, bays);
    const scale = 400 / plan.mesh,
      paint = { metres: plan.metres, unit: 400 / plan.metres };
    const coat = plain ? undefined : finishMaterial(paint),
      inside = plain ? undefined : finishMaterial({ ...paint, lamps: 0, open: 0, worn: 0.2, plated: 0.3, relief: 0.5 });
    const body = new Mesh(geometry.scale(scale, scale, scale), coat ?? auroraMaterial());
    const rig = bayRig({ ...plan, bays }, scale, inside ?? auroraMaterial());
    body.add(rig.root);
    scene.add(body);
    const sky = createSky(makeGlowTexture(0.05), 1);
    sky.setOpacity(0.96);
    sky.group.scale.setScalar(100);
    scene.add(sky.group);
    if (coat) coat.shade(hollows(body, coat));
    const light = coat && daylight(renderer, scene),
      nowhere = new Vector3();
    void planet;
    let slowest = 0;
    for (const module of modules) {
      const size = partById(module)!.size,
        bay = bays.find((b) => (only ? b.id === only : b.size === size))!;
      const across = columns ?? Math.min(4, moments.length),
        sheet = document.createElement('canvas');
      [sheet.width, sheet.height] = [wide * across, high * Math.ceil(moments.length / across)];
      const pen = sheet.getContext('2d')!;
      for (const [i, seconds] of moments.entries()) {
        const fires = stand ? stand === 'out' : seconds >= FIRE - 0.2 && seconds < BAY_SECONDS - 0.6;
        const [x, y, z, azimuth, polar, distance] = bayPose(bay, scale, fires);
        const start = performance.now();
        rig.update({ bay: bay.id, module, seconds }, calm);
        slowest = Math.max(slowest, performance.now() - start);
        shipOrbit(azimuth, polar, camera.quaternion);
        camera.position
          .set(0, 0, distance * Math.max(1, 1.24 / camera.aspect))
          .applyQuaternion(camera.quaternion)
          .add(new Vector3(x, y, z));
        camera.updateMatrixWorld();
        sky.group.position.copy(camera.position);
        for (const skin of [coat, inside]) skin?.follow(body);
        body.traverse((o) => {
          if (o instanceof Mesh) o.castShadow = o.receiveShadow = o.material === coat || o.material === inside;
        });
        if (light) light.render(camera, nowhere, 250);
        else renderer.render(scene, camera);
        const left = (i % across) * wide,
          top = Math.floor(i / across) * high;
        pen.drawImage(renderer.domElement, left, top);
        pen.fillStyle = '#fff';
        pen.font = '14px system-ui';
        pen.fillText(`${module} · ${bay.doors} · ${seconds.toFixed(2)} s`, left + 10, top + 20);
      }
      await post(`name=${module}${doors ? '-' + doors : ''}.jpg`, await jpeg(sheet));
      const { calls, triangles } = renderer.info.render;
      await post('said=1', `${module}: ${calls} calls, ${triangles} triangles in the last picture`);
    }
    await post('said=1', `Slowest move: ${slowest.toFixed(1)} ms`);
    await post('done=1', '');
  } catch (error) {
    await post('done=1', String((error as Error).stack ?? error));
  }
}
