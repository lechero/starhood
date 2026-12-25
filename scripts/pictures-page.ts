// The half of scripts/pictures.ts that runs in the browser.
import { PerspectiveCamera, Vector3, WebGLRenderer } from 'three';
import type { Detail } from '../src/engine/capitals';
import { encyclopedia, entryById, type Entry } from '../src/engine/encyclopedia';
import { encyclopediaView } from '../src/engine/encyclopedia-view';
import { sculpted } from '../src/engine/figure-view';
import { libraryHull } from '../src/engine/library-hulls';
import { isSculpted } from '../src/engine/life/bodies';
import { figure } from '../src/engine/life/figure';
import { libraryView } from '../src/engine/library-view';
import { studio } from '../src/engine/life/studio';
import type { Pose } from '../src/engine/new-species/spec';

// A tab that nobody looks at gets no animation frames and slow timers. A worker keeps its own time.
const clock = new Worker(
  URL.createObjectURL(new Blob(['onmessage = ({ data }) => setTimeout(() => postMessage(0), data)'])),
);
const pause = (ms: number) =>
  new Promise<void>((done) => {
    clock.onmessage = () => done();
    clock.postMessage(ms);
  });
const send = async (canvas: HTMLCanvasElement, name: string, type: string, quality: number) => {
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, type, quality));
  await fetch('/?name=' + name, { method: 'POST', body: blob });
};
const groups: Record<string, (entry: Entry) => boolean> = {
  'all-ships': (entry) => 'hull' in entry.source,
  'all-people': (entry) => 'figure' in entry.source,
  'our-ships': (entry) => ['capital', 'model', 'vessel'].some((kind) => kind in entry.source),
  'all-parts': (entry) => 'part' in entry.source,
};

/** Every people cut out of its room, `grain` pixels to the meter, with the floor at the lower edge. */
async function cutOut(ids: string[], grain: number, turn: number) {
  const say = document.getElementById('say')!,
    // Twice as fine at first, so that hair and claws come out smooth.
    fine = grain * 2,
    [wide, high] = [3.6 * fine, 2.6 * fine],
    canvas = document.createElement('canvas'),
    renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(wide, high, false);
  // From far away, so that everybody is seen from the same height and at the same size.
  const away = 40,
    camera = new PerspectiveCamera((2 * Math.atan(1.3 / away) * 180) / Math.PI, wide / high, away - 4, away + 4),
    sizes: Record<string, [wide: number, high: number]> = {};
  for (const [i, id] of ids.entries()) {
    say.textContent = `${i + 1} of ${ids.length}: ${id}`;
    const name = id.replace('species/', '');
    if (!isSculpted(name)) continue;
    const { body, living } = await sculpted(name),
      set = studio(renderer),
      who = figure(body, living, set.key),
      { min, max } = who.bounds;
    set.room(false);
    set.ruler(false);
    set.scene.add(who.root);
    set.light(new Vector3(0, body.height / 2, 0), Math.max(body.height, max.x - min.x, max.z - min.z) * 0.62);
    camera.position.set(Math.sin(turn) * away, 1.3, Math.cos(turn) * away);
    camera.lookAt(0, 1.3, 0);
    camera.updateMatrixWorld();
    who.update(2.2, camera.position);
    set.render(camera);
    const flat = document.createElement('canvas'),
      pen = flat.getContext('2d')!;
    flat.width = wide;
    flat.height = high;
    pen.drawImage(canvas, 0, 0);
    const { data } = pen.getImageData(0, 0, wide, high);
    let [left, right, top] = [wide, 0, high];
    for (let y = 0; y < high; y++)
      for (let x = 0; x < wide; x++)
        if (data[(y * wide + x) * 4 + 3] > 24) {
          left = Math.min(left, x);
          right = Math.max(right, x);
          top = Math.min(top, y);
        }
    const size: [number, number] = [Math.ceil((right - left) / 2) + 2, Math.ceil((high - top) / 2) + 1],
      out = document.createElement('canvas'),
      ink = out.getContext('2d')!;
    [out.width, out.height] = size;
    ink.imageSmoothingQuality = 'high';
    ink.drawImage(flat, left - 2, high - size[1] * 2, size[0] * 2, size[1] * 2, 0, 0, ...size);
    await send(out, name + (turn === 0.42 ? '' : '-turned') + '.webp', 'image/webp', 0.84);
    sizes[name] = size;
    who.dispose();
    set.dispose();
  }
  await fetch('/?name=line-up.json', { method: 'POST', body: JSON.stringify(sizes, null, 1) });
  document.title = say.textContent = 'Done';
}

export async function take(asked: URLSearchParams) {
  const say = document.getElementById('say')!,
    wide = Number(asked.get('w') ?? 480),
    high = Number(asked.get('h') ?? 300),
    across = Number(asked.get('sheet') ?? 0),
    pose = asked.get('pose')?.split(',').map(Number) as Pose | undefined,
    shot = pose ? 1 : Number(asked.get('shot') ?? 0),
    kind = asked.get('type') ?? 'webp';
  const ids = (asked.get('ids') ?? 'all-ships')
    .split(',')
    .flatMap((id) => (groups[id] ? encyclopedia.filter(groups[id]).map((entry) => entry.id) : [id]));
  if (asked.has('cut')) return cutOut(ids, Number(asked.get('cut')), Number(asked.get('turn') ?? 0.42));
  const canvas = document.createElement('canvas');
  canvas.style.width = wide + 'px';
  canvas.style.height = high + 'px';
  document.body.append(canvas);
  const picture = document.createElement('canvas'),
    pen = picture.getContext('2d')!;
  picture.width = Math.max(1, across) * wide;
  picture.height = Math.ceil(across ? ids.length / across : 1) * high;

  let woken = 0,
    entry = entryById(ids[0])!;
  const wake = () => void (woken = performance.now());
  const read = () => ({
    entry,
    detail: (asked.get('detail') ?? 'Hull') as Detail,
    shot,
    spin: false,
    seconds: Number(asked.get('seconds') ?? 0.71),
    close: asked.has('close'),
    berth: 'arm-a' as const,
    approach: 0,
    track: false,
    test: 'idle' as const,
    awake: Number(asked.get('awake') ?? 1),
  });
  let there = false;
  const pages = pose
    ? undefined
    : encyclopediaView(
        canvas,
        read,
        (names) => {
          there ||= names.length > 0;
          wake();
        },
        wake,
        wake,
      );
  const renderer = pose && new WebGLRenderer({ canvas, antialias: true });
  renderer?.setSize(wide, high, false);
  for (const [i, id] of ids.entries()) {
    say.textContent = `${i + 1} of ${ids.length}: ${id}`;
    const found = entryById(id);
    if (!found) throw new Error('No page called ' + id);
    entry = found;
    there = false;
    const hull = 'hull' in entry.source ? libraryHull(entry.source.hull) : undefined;
    // A look of your own: x, y, z, azimuth, polar and distance.
    if (hull && pose) hull.spec = { ...hull.spec, views: [{ label: 'Own', pose }] };
    const own = hull && renderer && libraryView(canvas, renderer, hull, read, wake, wake);
    // Fur gets thinner when frames are slow, so a figure is told that they are quick.
    const draw = () => (own ? own.render(renderer, 1, true) : pages!.render('figure' in found.source ? 0.02 : 1));
    // Models arrive in their own time. Wait until nothing has asked for a frame for a while.
    wake();
    draw();
    await hull?.load();
    wake();
    const patience = Number(asked.get('patience') ?? 900);
    while (performance.now() - woken < patience || ('figure' in entry.source && !there)) {
      await pause(120);
      draw();
    }
    const x = across ? (i % across) * wide : 0,
      y = across ? Math.floor(i / across) * high : 0;
    draw();
    pen.drawImage(canvas, x, y, wide, high);
    if (across) {
      pen.fillStyle = '#cfe0f0';
      pen.font = '13px system-ui';
      pen.fillText(id + (hull ? ` · ${hull.metres.toLocaleString('en-US')} m` : ''), x + 10, y + 20);
    } else await send(picture, `${id.replaceAll('/', '-')}${shot ? '-' + shot : ''}.${kind}`, 'image/' + kind, 0.86);
    own?.dispose();
  }
  if (across) await send(picture, `${asked.get('name') ?? 'sheet'}.${kind}`, 'image/' + kind, 0.86);
  document.title = say.textContent = 'Done';
}
