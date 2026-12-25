// The half of scripts/pictures.ts that runs in the browser.
import { Matrix4, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import type { Detail } from '../src/engine/capitals';
import { encyclopedia, entryOf, type Entry } from '../src/engine/encyclopedia';
import { encyclopediaView } from '../src/engine/encyclopedia-view';
import type { Offer } from '../src/engine/exhibit';
import { carvedFigure } from '../src/engine/exforce-figure-view';
import { sculpted } from '../src/engine/figure-view';
import { isSculpted } from '../src/engine/life/bodies';
import { figure } from '../src/engine/life/figure';
import { studio } from '../src/engine/life/studio';
import { orbitOf, type Pose } from '../src/engine/new-species/spec';
import { shipStage } from '../src/engine/ship-stage';
import { fromExforce } from '../src/engine/ship-stage/from-exforce';
import { fromLibrary } from '../src/engine/ship-stage/from-library';
import { fileOf } from '../src/components/encyclopedia/pictures';
import { thumb } from '../src/components/encyclopedia/Thumb';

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
const isPeople = ({ source }: Entry) => 'figure' in source || 'species' in source;
const groups: Record<string, (entry: Entry) => boolean> = {
  'all-ships': (entry) => 'hull' in entry.source,
  'all-people': isPeople,
  'our-ships': (entry) => ['capital', 'model', 'sol'].some((kind) => kind in entry.source),
  'exforce-ships': (entry) => 'exforce' in entry.source,
  ports: (entry) => entry.category === 'Ports',
  'all-parts': (entry) => 'part' in entry.source,
  index: (entry) => !!thumb(entry),
};

/** A figure of any series alone on nothing, looking along +Z, with up along +Y. */
async function modelOf({ source }: Entry, renderer: WebGLRenderer) {
  if ('species' in source) {
    const { root, dispose } = await carvedFigure(source.species.id),
      scene = new Scene();
    // It was carved with up along +Z and looks along +X.
    root.applyMatrix4(new Matrix4().set(0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1));
    scene.add(root);
    return { render: (camera: PerspectiveCamera) => renderer.render(scene, camera), dispose };
  }
  const name = 'figure' in source ? 'tns-' + source.figure : '';
  if (!isSculpted(name)) return undefined;
  const { body, living } = await sculpted(name),
    set = studio(renderer),
    who = figure(body, living, set.key),
    { min, max } = who.bounds;
  set.room(false);
  set.ruler(false);
  set.scene.add(who.root);
  set.light(new Vector3(0, body.height / 2, 0), Math.max(body.height, max.x - min.x, max.z - min.z) * 0.62);
  return {
    render(camera: PerspectiveCamera) {
      who.update(2.2, camera.position);
      set.render(camera);
    },
    dispose() {
      who.dispose();
      set.dispose();
    },
  };
}

/** Every people cut out of its room, `grain` pixels to the meter, with the floor at the lower edge. */
async function cutOut(ids: string[], grain: number, turn: number) {
  const say = document.getElementById('say')!,
    // Twice as fine at first, so that hair and claws come out smooth.
    fine = grain * 2,
    // Room for the legs of a spider and for the antennas of a beetle.
    [across, up] = [6.4, 3.4],
    [wide, high] = [across * fine, up * fine],
    canvas = document.createElement('canvas'),
    renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(wide, high, false);
  // From far away, so that everybody is seen from the same height and at the same size.
  const away = 40,
    camera = new PerspectiveCamera((2 * Math.atan(up / 2 / away) * 180) / Math.PI, wide / high, away - 4, away + 4),
    sizes: Record<string, [wide: number, high: number]> = {};
  for (const [i, id] of ids.entries()) {
    say.textContent = `${i + 1} of ${ids.length}: ${id}`;
    const name = fileOf(id),
      model = await modelOf(entryOf(id)!, renderer);
    if (!model) continue;
    camera.position.set(Math.sin(turn) * away, up / 2, Math.cos(turn) * away);
    camera.lookAt(0, up / 2, 0);
    camera.updateMatrixWorld();
    model.render(camera);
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
    model.dispose();
  }
  await fetch('/?name=line-up.json', { method: 'POST', body: JSON.stringify(sizes, null, 1) });
  document.title = say.textContent = 'Done';
}

/** The part of a picture that holds the model, with a little room, in the shape of the whole. */
function cropped(from: HTMLCanvasElement): HTMLCanvasElement {
  // So small that a star is too faint to count.
  const map = shrunk(from, 90),
    { data } = map.getContext('2d')!.getImageData(0, 0, map.width, map.height);
  let [left, right, top, low] = [map.width, 0, map.height, 0];
  for (let y = 0; y < map.height; y++)
    for (let x = 0; x < map.width; x++) {
      const i = (y * map.width + x) * 4;
      if (Math.max(data[i], data[i + 1]) < 26) continue;
      [left, right, top, low] = [Math.min(left, x), Math.max(right, x + 1), Math.min(top, y), Math.max(low, y + 1)];
    }
  if (right <= left) return from;
  const share = Math.min(1, 1.14 * Math.max((right - left) / map.width, (low - top) / map.height)),
    [wide, high] = [from.width * share, from.height * share],
    hold = (middle: number, size: number, all: number) => Math.max(0, Math.min(all - size, middle - size / 2));
  const out = document.createElement('canvas');
  [out.width, out.height] = [Math.round(wide), Math.round(high)];
  out
    .getContext('2d')!
    .drawImage(
      from,
      -hold(((left + right) / 2 / map.width) * from.width, wide, from.width),
      -hold(((top + low) / 2 / map.height) * from.height, high, from.height),
    );
  return out;
}

/** Half the size again and again, which keeps thin lines. */
function shrunk(from: HTMLCanvasElement, wide: number) {
  let last = from;
  while (last.width > wide) {
    const next = document.createElement('canvas'),
      share = Math.max(0.5, wide / last.width);
    next.width = Math.round(last.width * share);
    next.height = Math.round(last.height * share);
    next.getContext('2d')!.drawImage(last, 0, 0, next.width, next.height);
    last = next;
  }
  return last;
}

export async function take(asked: URLSearchParams) {
  const say = document.getElementById('say')!,
    wide = Number(asked.get('w') ?? 480),
    high = Number(asked.get('h') ?? 300),
    across = Number(asked.get('sheet') ?? 0),
    pose = asked.get('pose')?.split(',').map(Number) as Pose | undefined,
    small = Number(asked.get('small') ?? 0),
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
    // The one that comes to dock, unless the address names another.
    guest = '',
    entry = entryOf(ids[0])!;
  const wake = () => void (woken = performance.now());
  const read = () => ({
    entry,
    detail: (asked.get('detail') ?? 'Hull') as Detail,
    // In the list a people is known by its face.
    shot: small && isPeople(entry) ? 1 : shot,
    spin: false,
    seconds: Number(asked.get('seconds') ?? 0.71),
    close: asked.has('close'),
    berth: 'arm-a' as const,
    approach: Number(asked.get('approach') ?? 0),
    track: false,
    test: 'idle' as const,
    awake: Number(asked.get('awake') ?? 1),
    look: asked.get('look') ?? '',
    beside: asked.get('beside') ?? (asked.get('detail') === 'Docking' ? guest : ''),
  });
  let there = false;
  const heard = (offer: Offer) => {
    there = offer.status === 'ready';
    guest = offer.guest;
    if (offer.status === 'failed') throw new Error('No model for ' + entry.id);
    wake();
  };
  const pages = pose ? undefined : encyclopediaView(canvas, read, heard, wake);
  const renderer = pose && new WebGLRenderer({ canvas, antialias: true });
  renderer?.setSize(wide, high, false);
  for (const [i, id] of ids.entries()) {
    say.textContent = `${i + 1} of ${ids.length}: ${id}`;
    const found = entryOf(id);
    if (!found) throw new Error('No page called ' + id);
    entry = found;
    there = false;
    guest = '';
    const { source } = entry;
    // A look of your own: x, y, z, azimuth, polar and distance.
    const load = async () => {
      const ship = 'hull' in source ? await fromLibrary(source.hull) : 'exforce' in source && (await fromExforce(source.exforce));
      if (!ship) throw new Error('A look of your own is for ships of the books, and not for ' + id);
      return { ...ship, views: [{ label: 'Own', pose: orbitOf(pose!) }] };
    };
    const own = renderer && shipStage(canvas, renderer, load, read, heard, wake);
    // Fur gets thinner when frames are slow, so a figure is told that they are quick.
    const draw = () => (own ? own.render(renderer!, 1, true) : pages!.render(isPeople(found) ? 0.02 : 1));
    // Models arrive in their own time. Wait until nothing has asked for a frame for a while.
    wake();
    draw();
    const patience = Number(asked.get('patience') ?? 900),
      began = performance.now();
    // A station never holds still, so nobody waits longer than this for one.
    const waiting = () => performance.now() - woken < patience && performance.now() - began < patience * 8;
    while (waiting() || !there) {
      await pause(120);
      draw();
    }
    const x = across ? (i % across) * wide : 0,
      y = across ? Math.floor(i / across) * high : 0;
    draw();
    // Fur is a little see-through, and would show the picture before this one.
    pen.fillStyle = '#05080d';
    pen.fillRect(x, y, wide, high);
    pen.drawImage(canvas, x, y, wide, high);
    if (small)
      await send(
        shrunk(isPeople(found) ? picture : cropped(picture), small),
        thumb(entry)!.split('/').at(-1)!,
        'image/webp',
        0.8,
      );
    else if (across) {
      pen.fillStyle = '#cfe0f0';
      pen.font = '13px system-ui';
      pen.fillText(id + (found.metres ? ` · ${found.metres.toLocaleString('en-US')} m` : ''), x + 10, y + 20);
    } else await send(picture, `${id.replaceAll('/', '-')}${shot ? '-' + shot : ''}.${kind}`, 'image/' + kind, 0.86);
    own?.dispose();
  }
  if (across) await send(picture, `${asked.get('name') ?? 'sheet'}.${kind}`, 'image/' + kind, 0.86);
  document.title = say.textContent = 'Done';
}
