import { BufferAttribute, BufferGeometry, DynamicDrawUsage } from 'three';

// What moves is written anew on every frame, and most of it has not moved. These
// writers look first: a buffer goes to the graphics card only when a number in
// it is new, and only as far as it is in use. On a phone a send costs more than
// a look.

export interface Writer {
  readonly attribute: BufferAttribute;
  put(i: number, x: number, y?: number, z?: number): void;
  /** A place and a size as a matrix, for a thing that does not turn. */
  place(i: number, x: number, y: number, z: number, scale: number): void;
  /** Any sixteen numbers, or as many as an item has. */
  copy(i: number, from: ArrayLike<number>): void;
  /** Sends the first `n` items, if there is anything new. */
  send(n: number): void;
}
export function writer(attribute: BufferAttribute): Writer {
  const to = attribute.array as Float32Array, wide = attribute.itemSize;
  attribute.setUsage(DynamicDrawUsage);
  let fresh = false;
  const set = (k: number, value: number) => {
    const v = Math.fround(value);
    if (to[k] === v) return;
    to[k] = v;
    fresh = true;
  };
  return {
    attribute,
    put(i, x, y = 0, z = 0) {
      const k = i * wide;
      set(k, x);
      if (wide > 1) set(k + 1, y);
      if (wide > 2) set(k + 2, z);
    },
    place(i, x, y, z, scale) {
      const k = i * 16;
      for (let c = 0; c < 15; c++) set(k + c, c < 12 ? (c % 5 ? 0 : scale) : c === 12 ? x : c === 13 ? y : z);
      set(k + 15, 1);
    },
    copy(i, from) {
      for (let c = 0; c < wide; c++) set(i * wide + c, from[c]);
    },
    send(n) {
      if (!fresh || !n) return;
      fresh = false;
      // What was never drawn has not been sent yet either.
      const waits = attribute.updateRanges[0]?.count ?? 0;
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, Math.max(waits, n * wide));
      attribute.needsUpdate = true;
    },
  };
}
/** A cloud of lamps for `lampMaterial`: a place, an ink and a size each. */
export function lampCloud(most: number) {
  const geometry = new BufferGeometry(), [at, ink, size] = ([['position', 3], ['color', 3], ['size', 1]] as const).map(([name, wide]) => {
    const attribute = new BufferAttribute(new Float32Array(most * wide), wide);
    geometry.setAttribute(name, attribute);
    return writer(attribute);
  });
  return {
    geometry,
    put(i: number, x: number, y: number, z: number, r: number, g: number, b: number, wide: number) {
      if (i >= most) return;
      at.put(i, x, y, z);
      ink.put(i, r, g, b);
      size.put(i, wide);
    },
    send(n: number) {
      geometry.setDrawRange(0, Math.min(most, n));
      for (const one of [at, ink, size]) one.send(Math.min(most, n));
    },
  };
}
