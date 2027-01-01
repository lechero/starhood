import {
  BufferGeometry,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Sphere,
  Uint16BufferAttribute,
  Uint32BufferAttribute,
  type BufferAttribute,
} from 'three';

// A shape as plain numbers, the way it comes out of a worker.

export interface Shape {
  parts: { name: string; size: number; array: Float32Array; each: boolean }[];
  index?: Uint16Array | Uint32Array;
  /** How many times it is drawn, for the rocks of the Belt. */
  count?: number;
}

export const plain = (shape: BufferGeometry): Shape => ({
  parts: Object.entries(shape.attributes).map(([name, part]) => ({
    name,
    size: part.itemSize,
    array: (part as BufferAttribute).array as Float32Array,
    each: 'isInstancedBufferAttribute' in part,
  })),
  index: shape.index?.array as Shape['index'],
  count: 'instanceCount' in shape ? (shape.instanceCount as number) : undefined,
});

/** What a worker can hand over without a copy. */
export const buffersOf = (shapes: readonly Shape[]) => [
  ...new Set(
    shapes.flatMap(({ parts, index }) => [...parts.map((part) => part.array.buffer), ...(index ? [index.buffer] : [])]),
  ),
];

/** Plain numbers as a shape that can be drawn. */
export function shapeOf({ parts, index, count }: Shape) {
  const shape = count === undefined ? new BufferGeometry() : new InstancedBufferGeometry();
  for (const { name, size, array, each } of parts)
    shape.setAttribute(
      name,
      each ? new InstancedBufferAttribute(array, size) : new Float32BufferAttribute(array, size),
    );
  if (index)
    shape.setIndex(
      index instanceof Uint16Array ? new Uint16BufferAttribute(index, 1) : new Uint32BufferAttribute(index, 1),
    );
  if (count !== undefined) (shape as InstancedBufferGeometry).instanceCount = count;
  // Nothing here is left out for being out of view, so nobody has to measure how big it is.
  shape.boundingSphere = new Sphere();
  return shape;
}

/** Work for a worker, or for the page itself where there is none. */
export function inWorker<T>(open: () => Worker, ask: unknown, alone: () => Promise<T>) {
  return new Promise<T>((resolve, reject) => {
    const here = () => alone().then(resolve, reject);
    try {
      const worker = open();
      worker.onmessage = ({ data }: MessageEvent<T>) => {
        worker.terminate();
        resolve(data);
      };
      worker.onerror = () => {
        worker.terminate();
        void here();
      };
      worker.postMessage(ask);
    } catch {
      void here();
    }
  });
}
