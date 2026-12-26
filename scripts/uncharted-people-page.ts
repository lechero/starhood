// The half of scripts/uncharted-people.ts that runs in the browser.
import { bake } from '../src/engine/life/bake';
import { bust } from '../src/engine/uncharted/people/bust';
import { looks } from '../src/engine/uncharted/people/looks';
import { studio, views, type View } from '../src/engine/uncharted/people/stage';

/** The sizes the card asks for. */
const WIDE = 512,
  HIGH = 640,
  ROUND = 96,
  /** A little under the 60 KB of the card. */
  LIMIT = 58_000;

const post = (name: string, body: Blob | string, to = '') => fetch(`/?name=${name}${to && '&to=' + to}`, { method: 'POST', body });
const blobOf = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob>((done, fail) => canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error('No picture'))), type, quality));
const sheetOf = (wide: number, high: number) => {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [wide, high];
  const pen = canvas.getContext('2d')!;
  pen.fillStyle = '#050810';
  pen.fillRect(0, 0, wide, high);
  return { canvas, pen };
};

/** A smaller copy: half the size again and again, which keeps thin lines. */
function shrunk(from: HTMLCanvasElement, wide: number, high: number) {
  let last = from;
  while (last.width > wide) {
    const next = document.createElement('canvas'),
      share = Math.max(0.5, wide / last.width);
    next.width = Math.max(wide, Math.round(last.width * share));
    next.height = next.width === wide ? high : Math.round(last.height * share);
    const pen = next.getContext('2d')!;
    pen.imageSmoothingQuality = 'high';
    pen.drawImage(last, 0, 0, next.width, next.height);
    last = next;
  }
  return last;
}
/** Leaves only what is inside the circle. */
function rounded(from: HTMLCanvasElement) {
  const pen = from.getContext('2d')!,
    r = from.width / 2;
  pen.globalCompositeOperation = 'destination-in';
  pen.beginPath();
  pen.arc(r, r, r, 0, 2 * Math.PI);
  pen.fill();
  return from;
}

async function run(asked: URLSearchParams) {
  const say = document.getElementById('say')!,
    ids = asked.get('ids')?.split(',') ?? Object.keys(looks),
    rough = Number(asked.get('rough') ?? 1),
    turns = asked.has('turns');
  const unknown = ids.filter((id) => !looks[id]);
  if (unknown.length) throw new Error('No look for ' + unknown.join(', '));
  const canvas = document.createElement('canvas'),
    room = studio(canvas);
  const across = Math.min(10, ids.length),
    down = Math.ceil(ids.length / across),
    small = sheetOf(across * (ROUND + 8) + 8, down * (ROUND + 8) + 8),
    perRow = Math.min(6, ids.length),
    large = sheetOf(perRow * 260, Math.ceil(ids.length / perRow) * 344),
    sides = turns ? sheetOf(4 * 260, ids.length * 325) : undefined;

  for (const [i, id] of ids.entries()) {
    say.textContent = `${i + 1} of ${ids.length}: ${id}`;
    const look = looks[id],
      began = performance.now(),
      made = bust(look),
      baked = bake(made.body, undefined, rough),
      who = room.seat(made, baked, look);
    const copy = (view: View, wide: number, high: number, grain: number) => {
      const full = document.createElement('canvas');
      [full.width, full.height] = [wide * grain, high * grain];
      full.getContext('2d')!.drawImage(room.shoot(who, look, view, wide * grain, high * grain), 0, 0);
      return shrunk(full, wide, high);
    };
    const picture = copy(views.bust, WIDE, HIGH, 2);
    let quality = 0.9,
      file = await blobOf(picture, 'image/webp', quality);
    while (file.size > LIMIT && quality > 0.5) file = await blobOf(picture, 'image/webp', (quality -= 0.04));
    await post(id + '.webp', file);
    const face = rounded(copy(views.face, ROUND, ROUND, 6));
    await post(id + '-small.webp', await blobOf(face, 'image/webp', 0.92));

    small.pen.drawImage(face, 8 + (i % across) * (ROUND + 8), 8 + Math.floor(i / across) * (ROUND + 8));
    const [x, y] = [(i % perRow) * 260, Math.floor(i / perRow) * 344];
    large.pen.drawImage(picture, x + 2, y + 2, 256, 320);
    large.pen.fillStyle = '#cfe0f0';
    large.pen.font = '13px system-ui';
    large.pen.fillText(`${id} · ${Math.round(file.size / 1024)} kB · ${Math.round((performance.now() - began) / 100) / 10} s`, x + 6, y + 338);
    if (sides)
      for (const [n, from] of [-1.2, -0.6, 0.6, 1.2].entries())
        sides.pen.drawImage(room.shoot(who, look, { ...views.bust, from }, 512, 640), n * 260 + 2, i * 325 + 2, 256, 320);
    who.dispose();
  }
  await post('sheet-96.png', await blobOf(small.canvas, 'image/png'), 'review');
  await post('sheet-large.webp', await blobOf(large.canvas, 'image/webp', 0.9), 'review');
  if (sides) await post('sheet-sides.webp', await blobOf(sides.canvas, 'image/webp', 0.88), 'review');
  room.dispose();
  document.title = say.textContent = 'Done';
  await post('done.json', '{}', 'review');
}

export const take = (asked: URLSearchParams) =>
  run(asked).catch((error: unknown) =>
    post('failed.json', error instanceof Error ? `${error.message}\n${error.stack ?? ''}` : String(error), 'review'),
  );
