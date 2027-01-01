import { nextTurn } from '~/engine/turns';
import { WORLDS } from './flight-plan';
import type { Built } from './shapes';

// What the film is made from, apart from its code: the maps of its worlds and
// the shapes of everything that is built. None of it needs the page, so it can
// come in while the first screen gets going.

export type Picture = ImageBitmap | HTMLImageElement;
export interface Stores {
  built: Promise<Built>;
  /** In the order of WORLDS. */
  maps: Promise<Picture>[];
}

/** Upside down, as the graphics card wants it, and with its colours as they are. */
const TURNED: ImageBitmapOptions = {
  imageOrientation: 'flipY',
  premultiplyAlpha: 'none',
  colorSpaceConversion: 'none',
};
/** Whether this browser can turn a picture while it unpacks it. Some say they can, and do not. */
const turns = async () => {
  try {
    const dots = new ImageData(new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 0, 255]), 1, 2);
    const ctx = document.createElement('canvas').getContext('2d')!;
    ctx.drawImage(await createImageBitmap(dots, TURNED), 0, 0);
    return ctx.getImageData(0, 0, 1, 2).data[4] > 200;
  } catch {
    return false;
  }
};
let turning: Promise<boolean> | undefined;
/** A picture, unpacked away from the page. That takes a phone longer than a whole picture of the film may. */
async function image(src: string): Promise<Picture> {
  if (await (turning ??= turns())) {
    const answer = await fetch(src);
    if (!answer.ok) throw new Error(`${src}: ${answer.status}`);
    return createImageBitmap(await answer.blob(), TURNED);
  }
  const picture = new Image();
  picture.src = src;
  await picture.decode();
  return picture;
}

/** Everything in the film that has to be built, made in a worker, or on the page where there is none. */
function shapesFor(light: boolean) {
  return new Promise<Built>((resolve, reject) => {
    const alone = () => import('./shapes').then(({ build }) => build(light, nextTurn)).then(resolve, reject);
    try {
      const worker = new Worker(new URL('./shapes.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }: MessageEvent<Built>) => {
        worker.terminate();
        resolve(data);
      };
      worker.onerror = () => {
        worker.terminate();
        void alone();
      };
      worker.postMessage(light);
    } catch {
      void alone();
    }
  });
}

/** Sends for all of it, and says what has come, or what never will. */
export function fetchStores(light: boolean, came: (name: 'shapes' | (typeof WORLDS)[number]['name']) => void): Stores {
  const told = <T>(one: Promise<T>, name: Parameters<typeof came>[0]) => {
    one.then(
      () => came(name),
      () => came(name),
    );
    return one;
  };
  return {
    built: told(shapesFor(light), 'shapes'),
    maps: WORLDS.map((world) => told(image(world.map), world.name)),
  };
}
