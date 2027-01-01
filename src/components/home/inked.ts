import { BufferGeometry, Color, Float32BufferAttribute, SRGBColorSpace, type Group, type Mesh } from 'three';

import type { Shape } from './plain-shape';

// Models of the game, ready for the ink of the film. The game has its bow along
// x, port along y and up along z. Here ahead is along -z, and up is y.

const rgb = { r: 0, g: 0, b: 0 };
/** One model, so many units to one of its own. */
export function inked(model: BufferGeometry, size: number, line = 0.16): BufferGeometry {
  const from = model.getAttribute('position'),
    facing = model.getAttribute('normal'),
    paint = model.getAttribute('color'),
    glow = model.getAttribute('glow'),
    index = model.index;
  const n = index?.count ?? from.count,
    at = new Float32Array(n * 3),
    normal = new Float32Array(n * 3),
    tint = new Float32Array(n * 3),
    mark = new Float32Array(n * 3),
    color = new Color();
  const corner = (i: number) => index?.getX(i) ?? i;
  for (let i = 0; i < n; i++) {
    const k = corner(i),
      first = corner(i - (i % 3));
    at.set([-from.getY(k) * size, from.getZ(k) * size, -from.getX(k) * size], i * 3);
    normal.set([-facing.getY(k), facing.getZ(k), -facing.getX(k)], i * 3);
    color.fromBufferAttribute(paint, first).getRGB(rgb, SRGBColorSpace);
    tint.set([rgb.r, rgb.g, rgb.b], i * 3);
    // One paint is one piece: the ink runs where two meet, and along the creases. Less than no glow is a row of windows.
    mark.set(
      [Math.round(rgb.r * 97 + rgb.g * 57 + rgb.b * 31) % 89, Math.max(-1, Math.min(1, glow?.getX(k) ?? 0)), line],
      i * 3,
    );
  }
  model.dispose();
  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(at, 3));
  shape.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  shape.setAttribute('tint', new Float32BufferAttribute(tint, 3));
  shape.setAttribute('mark', new Float32BufferAttribute(mark, 3));
  return shape;
}

/** Several of them as one. */
export function joined(shapes: readonly BufferGeometry[]): Shape {
  const parts = Object.entries(shapes[0].attributes).map(([name, { itemSize }]) => {
    const all = shapes.map((shape) => shape.getAttribute(name).array as Float32Array),
      array = new Float32Array(all.reduce((sum, one) => sum + one.length, 0));
    let at = 0;
    for (const one of all) {
      array.set(one, at);
      at += one.length;
    }
    return { name, size: itemSize, array, each: false };
  });
  return { parts };
}

/** A model made of `Parts`: its second mesh, if it has one, is its lights. */
export function inkedParts(model: Group, size: number, line?: number): Shape {
  return joined(
    model.children.map((child, i) => {
      const { geometry } = child as Mesh<BufferGeometry>;
      const count = geometry.getAttribute('position').count;
      if (i) geometry.setAttribute('glow', new Float32BufferAttribute(new Float32Array(count).fill(1), 1));
      return inked(geometry, size, line);
    }),
  );
}
