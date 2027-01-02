import { BufferAttribute, BufferGeometry } from 'three';
import type { Answer, Parcel } from './shape-worker';
import type { Shape, Wish } from './shapes';

// Every hull that the camera has asked for. One is built once and shared.

const keyOf = ({ model, part = 'hull', detail, length }: Wish) => [model, part, detail, length.toFixed(1)].join('/');

const unpacked = ({ parts, index, ...rest }: Parcel): Shape => {
  const geometry = new BufferGeometry();
  for (const { name, array, size } of parts) geometry.setAttribute(name, new BufferAttribute(array, size));
  if (index) geometry.setIndex(new BufferAttribute(index, 1));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return { geometry, ...rest };
};

export function makeStock(wake: () => void, { here = typeof Worker === 'undefined' } = {}) {
  const shelf = new Map<string, Shape | null>();
  const asked = new Map<number, string>();
  let worker: Worker | undefined,
    serial = 0,
    gone = false;
  const put = (key: string, shape: Shape | undefined) => {
    if (gone) shape?.geometry.dispose();
    else shelf.set(key, shape ?? null);
    wake();
  };
  // A browser that will not start the worker builds them on the page.
  function onPage(key: string, wish: Wish) {
    setTimeout(async () => {
      const { shapeOf } = await import('./shapes');
      if (!gone) put(key, shapeOf(wish));
    });
  }
  const wishes = new Map<string, Wish>();
  function send(key: string, wish: Wish) {
    if (here) return onPage(key, wish);
    if (!worker) {
      worker = new Worker(new URL('./shape-worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data: { id, parcel } }: MessageEvent<Answer>) => {
        const name = asked.get(id);
        asked.delete(id);
        if (name) put(name, parcel && unpacked(parcel));
      };
      worker.onerror = () => {
        worker?.terminate();
        worker = undefined;
        here = true;
        for (const name of asked.values()) onPage(name, wishes.get(name)!);
        asked.clear();
      };
    }
    asked.set(++serial, key);
    worker.postMessage({ id: serial, wish });
  }
  return {
    /** The hull, or undefined while it is being built. Null is a thing that has none. */
    get(wish: Wish): Shape | null | undefined {
      const key = keyOf(wish);
      if (!wishes.has(key)) {
        wishes.set(key, wish);
        send(key, wish);
      }
      return shelf.get(key);
    },
    get waiting() {
      return wishes.size - shelf.size;
    },
    dispose() {
      gone = true;
      worker?.terminate();
      for (const shape of shelf.values()) shape?.geometry.dispose();
      shelf.clear();
    },
  };
}
export type Stock = ReturnType<typeof makeStock>;
