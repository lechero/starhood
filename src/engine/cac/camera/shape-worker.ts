import { shapeOf, type Shape, type Wish } from './shapes';

// Builds hulls beside the page, so that the fight does not stand still for one.

export type Parcel = Omit<Shape, 'geometry'> & {
  parts: { name: string; array: Float32Array; size: number }[];
  index?: Uint32Array;
};
export type Answer = { id: number; parcel?: Parcel };

const post = postMessage as (message: Answer, transfer: Transferable[]) => void;
addEventListener('message', ({ data: { id, wish } }: MessageEvent<{ id: number; wish: Wish }>) => {
  const shape = shapeOf(wish);
  if (!shape) return post({ id }, []);
  const { geometry, ...rest } = shape;
  const parts = Object.entries(geometry.attributes).map(([name, { array, itemSize }]) => ({
    name,
    array: array instanceof Float32Array ? array : Float32Array.from(array),
    size: itemSize,
  }));
  const index = geometry.index ? Uint32Array.from(geometry.index.array) : undefined;
  post({ id, parcel: { ...rest, parts, index } }, [
    ...parts.map((p) => p.array.buffer as ArrayBuffer),
    ...(index ? [index.buffer as ArrayBuffer] : []),
  ]);
});
