// The half of scripts/uncharted-pictures.ts that runs in the browser.
import { WebGLRenderer } from 'three';
import { portScene } from '../src/engine/uncharted/port-scene';
import { roomScene } from '../src/engine/uncharted/rooms';
import { isFarTown } from '../src/lib/uncharted/far-ports';
import { placeName, towns } from '../src/lib/uncharted/towns';
import { townIds, type NearTownId, type PlaceId, type TownId } from '../src/lib/uncharted/types';

// A tab that nobody looks at gets no animation frames and slow timers. A worker keeps its own time.
const clock = new Worker(
  URL.createObjectURL(new Blob(['onmessage = ({ data }) => setTimeout(() => postMessage(0), data)'])),
);
const pause = (ms: number) =>
  new Promise<void>((done) => {
    clock.onmessage = () => done();
    clock.postMessage(ms);
  });
const post = (query: string, body: BodyInit) => fetch('/?' + query, { method: 'POST', body });
const tell = (text: string) => post('said=1', text);

/** Drawn twice as fine as it is kept, so that a truss or a wire comes out smooth. */
const FINE = 2;
const kinds = {
  ports: { wide: 1920, high: 1080, limit: 250_000, small: 960, best: 0.9 },
  // Forty-six rooms in two sizes are to stay under 4 MB together.
  rooms: { wide: 1280, high: 720, limit: 180_000, small: 640, best: 0.82 },
} as const;

function sized(from: HTMLCanvasElement, wide: number) {
  let last = from;
  // Half the size again and again, which keeps thin lines.
  while (last.width > wide) {
    const next = document.createElement('canvas'),
      share = Math.max(0.5, wide / last.width);
    next.width = Math.round(last.width * share);
    next.height = Math.round(last.height * share);
    const pen = next.getContext('2d')!;
    pen.imageSmoothingQuality = 'high';
    pen.drawImage(last, 0, 0, next.width, next.height);
    last = next;
  }
  return last;
}
/** As a WebP no heavier than the limit: as good as fits. */
async function webp(canvas: HTMLCanvasElement, limit: number, best: number) {
  let blob: Blob | null = null;
  for (let quality = best; quality >= 0.42; quality -= 0.04) {
    blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/webp', quality));
    if (blob && blob.size <= limit * 0.97) break;
  }
  return blob!;
}

export async function take(asked: URLSearchParams) {
  const say = document.getElementById('say')!;
  const failed: string[] = [];
  try {
    const only = asked.get('only')?.split(','),
      ports = (asked.get('ports')?.split(',') ?? townIds) as TownId[],
      review = asked.has('review');
    const wanted = (name: string) => !only || only.includes(name);
    const canvas = document.createElement('canvas');
    const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    const gl = renderer.getContext(),
      info = gl.getExtension('WEBGL_debug_renderer_info');
    await tell('Drawn by ' + (info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'an unnamed renderer'));

    let woken = 0;
    const wake = () => void (woken = performance.now());
    /** Maps arrive in their own time. Wait until nothing has asked for a frame for a while. */
    async function settled(draw: () => void, patience = 2500) {
      const began = performance.now();
      wake();
      draw();
      while (performance.now() - woken < patience && performance.now() - began < 20_000) {
        await pause(100);
        draw();
      }
      draw();
    }
    const smalls = new Map<string, HTMLCanvasElement>();
    async function keep(kind: keyof typeof kinds, name: string) {
      const { wide, limit, small, best } = kinds[kind];
      const large = sized(canvas, wide),
        little = sized(large, small);
      smalls.set(kind + '/' + name, little);
      await post(`name=${kind}/${name}.webp`, await webp(large, limit, best));
      await post(`name=${kind}/${name}-small.webp`, await webp(little, limit / 3, best));
    }

    for (const id of ports) {
      if (!wanted(id) && !wanted('ports')) continue;
      say.textContent = id;
      const { wide, high } = kinds.ports;
      renderer.setSize(wide * FINE, high * FINE, false);
      try {
        // Other places to stand, to choose between: only the sheet shows them.
        const tries = asked.get('cams')?.split(';').map((numbers) => numbers.split(',').map(Number));
        for (const [i, n] of (tries ?? [undefined]).entries()) {
          const stage = portScene(id, towns[id].name, towns[id].ink, wake, n && { at: [n[0], n[1], n[2]], look: [n[3], n[4], n[5]], fov: n[6] });
          await settled(() => stage.render(renderer));
          if (n) smalls.set(`ports/${id} ${i + 1}: ${n.join(',')}`, sized(canvas, 960));
          else await keep('ports', id);
          stage.dispose();
        }
      } catch (error) {
        failed.push(id);
        await tell(`${id}: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}`);
      }
    }

    // The rooms of each port: one stage each, built, drawn and put away.
    for (const id of ports.filter((id) => !isFarTown(id)))
      for (const place of towns[id].places) {
        const name = `${id}-${place}`;
        if (!wanted(name) && !wanted('rooms')) continue;
        say.textContent = name;
        const { wide, high } = kinds.rooms;
        renderer.setSize(wide * FINE, high * FINE, false);
        try {
          const stage = roomScene(id as NearTownId, place, wake);
          await settled(() => stage.render(renderer));
          await keep('rooms', name);
          if (stage.triangles > 60_000) await tell(`${name}: ${Math.round(stage.triangles)} triangles`);
          stage.dispose();
        } catch (error) {
          failed.push(name);
          await tell(`${name}: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}`);
        }
      }

    if (review) {
      // One sheet for each port, and one for each kind of room, to look at side by side.
      const sheet = async (name: string, cells: [string, HTMLCanvasElement][], across: number, cell = 640) => {
        if (!cells.length) return;
        const high = (cell * 9) / 16,
          paper = document.createElement('canvas'),
          pen = paper.getContext('2d')!;
        paper.width = Math.min(across, cells.length) * cell;
        paper.height = Math.ceil(cells.length / across) * high;
        cells.forEach(([label, picture], i) => {
          const x = (i % across) * cell,
            y = Math.floor(i / across) * high;
          pen.drawImage(picture, x, y, cell, high);
          pen.font = '600 15px system-ui';
          pen.fillStyle = '#000a';
          pen.fillRect(x, y, pen.measureText(label).width + 16, 24);
          pen.fillStyle = '#fff';
          pen.fillText(label, x + 8, y + 17);
        });
        const blob = await new Promise<Blob | null>((done) => paper.toBlob(done, 'image/webp', 0.9));
        await post(`name=review/${name}.webp`, blob!);
      };
      const arrivals = [...smalls].filter(([key]) => key.startsWith('ports/'));
      await sheet('ports', arrivals.map(([key, picture]) => [key.slice(6), picture]), 2, 960);
      for (const id of ports)
        await sheet(
          'rooms-of-' + id,
          towns[id].places
            .filter((place) => smalls.has(`rooms/${id}-${place}`))
            .map((place) => [`${id} · ${placeName(towns[id], place)}`, smalls.get(`rooms/${id}-${place}`)!]),
          3,
        );
      for (const place of ['harbour', 'exchange', 'yard', 'bar', 'jobs', 'claims'] as PlaceId[])
        await sheet(
          'every-' + place,
          ports.filter((id) => smalls.has(`rooms/${id}-${place}`)).map((id) => [`${id} · ${place}`, smalls.get(`rooms/${id}-${place}`)!]),
          3,
        );
    }
  } catch (error) {
    failed.push('everything');
    await tell(error instanceof Error ? (error.stack ?? error.message) : String(error));
  }
  document.title = say.textContent = 'Done';
  await post('done=1', failed.join(', '));
}
