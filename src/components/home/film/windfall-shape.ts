import { BufferGeometry, Color, Float32BufferAttribute, SRGBColorSpace } from 'three';

import { HullBuilder } from '~/engine/aurora/mesh';
import { quality } from '~/engine/classes/kit';
import { magpie } from '~/engine/classes/magpie';

/** Hull units to one unit of the film. */
const SCALE = 0.1;

/** Windfall as the game's own yard builds her, nose along -z, ready for the ink. */
export function windfallShape(fine: boolean) {
  const b = new HullBuilder();
  const { lights } = magpie({ ...quality(fine ? 'display' : 'flight'), b, paint: 0x2fb5a8, racks: 6 });
  const hull = b.geometry();
  const from = hull.getAttribute('position'),
    facing = hull.getAttribute('normal'),
    paint = hull.getAttribute('color'),
    glow = hull.getAttribute('glow'),
    index = hull.index!;
  const n = index.count,
    at = new Float32Array(n * 3),
    normal = new Float32Array(n * 3),
    tint = new Float32Array(n * 3),
    mark = new Float32Array(n * 3),
    color = new Color(),
    rgb = { r: 0, g: 0, b: 0 };
  for (let i = 0; i < n; i++) {
    const k = index.getX(i),
      first = index.getX(i - (i % 3));
    at.set([-from.getY(k) * SCALE, from.getZ(k) * SCALE, -from.getX(k) * SCALE], i * 3);
    normal.set([-facing.getY(k), facing.getZ(k), -facing.getX(k)], i * 3);
    color.fromBufferAttribute(paint, first).getRGB(rgb, SRGBColorSpace);
    tint.set([rgb.r, rgb.g, rgb.b], i * 3);
    // One paint is one piece: the ink runs where two meet, and along the creases.
    mark.set([Math.round(rgb.r * 97 + rgb.g * 57 + rgb.b * 31) % 89, Math.min(1, glow.getX(k)), 0.16], i * 3);
  }
  hull.dispose();
  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(at, 3));
  shape.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  shape.setAttribute('tint', new Float32BufferAttribute(tint, 3));
  shape.setAttribute('mark', new Float32BufferAttribute(mark, 3));
  return {
    shape,
    /** The running lights, red to port and green to starboard. */
    lamps: lights.map(([x, y, z]) => [-y * SCALE, z * SCALE, -x * SCALE] as const),
  };
}

/** Where her two drive bells end, and places on her that a label can point at. */
export const BELLS = [
  [-1.5, 0.1, 11.9],
  [1.5, 0.1, 11.9],
] as const;
export const POINTS = {
  pods: [-2.2, 0.7, -0.6],
  drives: [-1.6, 1.2, 9.6],
  cradles: [0, -1, 7.6],
  bridge: [-1.3, 0.9, -7.4],
} as const;
