// The half of scripts/uncharted-hulls.ts that runs in the browser.
import { Color, Mesh, OrthographicCamera, Scene, Vector3, WebGLRenderer } from 'three';
import { hullShapes, oldHullGeometry, type HullLook } from '../src/engine/old-hulls';
import { kitMaterial } from '../src/engine/station-kit';
import { hullClasses, hullIds, type HullId, type UseId } from '../src/lib/uncharted/old-hulls';

const post = (query: string, body: BodyInit) => fetch('/?' + query, { method: 'POST', body });
const webp = (canvas: HTMLCanvasElement, quality: number) => new Promise<Blob>((done) => { canvas.toBlob((blob) => done(blob!), 'image/webp', quality); });
/** Where the eye stands: the three-quarter view of the boards, and the sides of a review. */
const views = { board: [-0.62, 0.8, 0.62], flank: [-1, 0, 0.05], top: [-0.02, 0, 1], bow: [-0.25, 1, 0.2], stern: [0.5, -0.9, 0.4] } as const;
type View = keyof typeof views;

function painter(wide: number, high: number) {
  const canvas = document.createElement('canvas');
  const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(wide * 3, high * 3, false);
  /** One ship on the dark, with a few stars and a little of her own colour behind her. */
  return (hull: HullId, look: HullLook, view: View, fill = 0.9) => {
    const scene = new Scene(), geometry = oldHullGeometry(hull, look), material = kitMaterial(hullClasses[hull].metres / 26), ship = new Mesh(geometry, material);
    scene.add(ship);
    const eye = new Vector3(...views[view]).normalize(), up = view === 'top' ? new Vector3(1, 0, 0) : new Vector3(0, 0, 1);
    const camera = new OrthographicCamera();
    camera.up.copy(up);
    camera.position.copy(eye).multiplyScalar(2000);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    // As large as she fits, whichever way she is turned.
    const into = camera.matrixWorldInverse.clone().copy(camera.matrixWorld).invert(), at = geometry.attributes.position, p = new Vector3();
    let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (let i = 0; i < at.count; i++) { p.fromBufferAttribute(at, i).applyMatrix4(into); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    const half = Math.max((x1 - x0) / 2, ((y1 - y0) / 2) * (wide / high)) / fill, [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
    Object.assign(camera, { left: cx - half, right: cx + half, top: cy + (half * high) / wide, bottom: cy - (half * high) / wide, near: 1, far: 5000 });
    camera.updateProjectionMatrix();
    renderer.setClearColor(0x000000, 0);
    renderer.render(scene, camera);
    const picture = document.createElement('canvas');
    [picture.width, picture.height] = [wide, high];
    const pen = picture.getContext('2d')!, tint = new Color(look.use ? hullShapes[hull].fresh : 0x6a6a78), mist = pen.createRadialGradient(wide * 0.62, high * 0.3, 0, wide * 0.5, high * 0.5, wide * 0.62);
    mist.addColorStop(0, `rgb(${[tint.r, tint.g, tint.b].map((c) => Math.round(13 + 46 * Math.sqrt(c))).join(' ')})`);
    mist.addColorStop(1, '#08090c');
    pen.fillStyle = mist;
    pen.fillRect(0, 0, wide, high);
    for (let i = 0; i < 26; i++) { const r = (n: number) => { const v = Math.sin(i * 91.7 + n * 47.3 + hull.length) * 43758.5; return v - Math.floor(v); }; pen.fillStyle = `rgba(226,232,244,${0.2 + 0.6 * r(3)})`; pen.fillRect(r(1) * wide, r(2) * high, 1.3, 1.3); }
    pen.imageSmoothingQuality = 'high';
    pen.drawImage(canvas, 0, 0, wide, high);
    geometry.dispose();
    material.dispose();
    return picture;
  };
}

export async function take(only: HullId[], review: boolean) {
  try {
    const [wide, high] = review ? [420, 300] : [400, 288], paint = painter(wide, high);
    for (const hull of hullIds.filter((id) => only.includes(id))) {
      const uses: (UseId | undefined)[] = [undefined, ...hullClasses[hull].uses];
      if (!review) {
        for (const use of uses) await post('name=hull-' + hull + (use ? '-' + use : '') + '.webp', await webp(paint(hull, { use, sound: 52, seed: 2 }, 'board'), 0.86));
        continue;
      }
      const rows: [string, HullLook][] = uses.map((use) => [use ?? 'found', { use, sound: 52, seed: 2 }]);
      const sheet = document.createElement('canvas'), list = Object.keys(views) as View[];
      [sheet.width, sheet.height] = [wide * list.length, high * rows.length];
      const pen = sheet.getContext('2d')!;
      for (const [j, [name, look]] of rows.entries()) for (const [i, view] of list.entries()) {
        pen.drawImage(paint(hull, look, view), i * wide, j * high);
        pen.fillStyle = '#fff'; pen.font = '14px system-ui'; pen.fillText(hull + ' · ' + name + ' · ' + view, i * wide + 10, j * high + 20);
      }
      await post('name=' + hull + '.webp', await webp(sheet, 0.9));
      await post('said=1', hull + ': ' + uses.map((use) => (use ?? 'found') + ' ' + oldHullGeometry(hull, { use }).index!.count / 3).join(', ') + ' triangles');
    }
    await post('done=1', '');
  } catch (error) {
    await post('done=1', String((error as Error).stack ?? error));
  }
}
