import {
  BufferGeometry,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Sphere,
  Uint16BufferAttribute,
  Uint32BufferAttribute,
} from 'three';

import type { Shape } from './shapes';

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
