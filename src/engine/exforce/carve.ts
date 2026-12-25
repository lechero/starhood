import type { BufferGeometry } from 'three';
import { figureMeshes, type Figure } from './figure';
import { loadFigure } from './figure-files';

// A carved figure as plain arrays, which a worker can hand to the page.
export type Clay = { attributes: { name: string; size: number; array: Float32Array }[]; index?: ArrayLike<number> };
export type Carved = { clay: Clay[]; extras?: Clay; height: number; face: Figure['face'] };

const packed = (mesh: BufferGeometry): Clay => ({
  attributes: Object.entries(mesh.attributes).map(([name, a]) => ({
    name,
    size: a.itemSize,
    array: a.array as Float32Array,
  })),
  index: mesh.index?.array,
});

export async function carve(id: string): Promise<Carved> {
  const figure = await loadFigure(id);
  const { clay, extras } = figureMeshes(figure);
  return { clay: clay.map(packed), extras: extras && packed(extras), height: figure.height, face: figure.face };
}
