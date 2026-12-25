import type { Solid, V3 } from './clay';

// Folds. Cloth hangs in ridges that wander, run the way the cloth is pulled and
// crowd together where a limb bends.

const hash = (x: number, y: number, z: number) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Soft noise, 0 to 1, with bumps about one unit apart. */
export function noise(x: number, y: number, z: number): number {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z);
  let u = x - i,
    v = y - j,
    w = z - k;
  u *= u * (3 - 2 * u);
  v *= v * (3 - 2 * v);
  w *= w * (3 - 2 * w);
  const row = (b: number, c: number) => hash(i, b, c) * (1 - u) + hash(i + 1, b, c) * u;
  return (row(j, k) * (1 - v) + row(j + 1, k) * v) * (1 - w) + (row(j, k + 1) * (1 - v) + row(j + 1, k + 1) * v) * w;
}

/** Where cloth bunches: a place, how far it reaches and which way the folds run there. */
export type Bunch = { at: V3; reach: number; run: V3; deep?: number };

/**
 * Height of the folds at a place, in meters. `wide` is the gap from ridge to
 * ridge. Away from every bunch the cloth keeps `rest` of its folds, and those
 * run up and down. Give `both` for a garment that is the same on both sides.
 */
export function folds(deep: number, wide: number, bunches: readonly Bunch[], rest = 0.25, both = true): Solid {
  const spots = bunches.flatMap((b) => {
    const size = Math.hypot(...b.run),
      run = b.run.map((v) => v / size) as unknown as V3;
    const one = { at: b.at, reach: b.reach, run, deep: b.deep ?? 1 };
    return both && Math.abs(b.at[0]) > 0.01
      ? [one, { ...one, at: [-b.at[0], b.at[1], b.at[2]] as V3, run: [-run[0], run[1], run[2]] as V3 }]
      : [one];
  });
  const ridge = (x: number, y: number, z: number, run: V3, seed: number) => {
    const along = x * run[0] + y * run[1] + z * run[2],
      s = 1 / wide;
    // Squeezed across the run and drawn out along it.
    const p = x - 0.8 * along * run[0],
      q = y - 0.8 * along * run[1],
      r = z - 0.8 * along * run[2];
    const wander = 0.9 * noise(p * s * 0.6 + seed, q * s * 0.6, r * s * 0.6);
    const n = noise(p * s + wander + seed, q * s + wander, r * s - wander);
    const t = 1 - Math.abs(2 * n - 1);
    return t * t * (3 - 2 * t);
  };
  return (x, y, z) => {
    let sum = rest * ridge(x, y, z, [0, 1, 0], 7.3);
    for (let i = 0; i < spots.length; i++) {
      const { at, reach, run, deep: d } = spots[i];
      const far = ((x - at[0]) ** 2 + (y - at[1]) ** 2 + (z - at[2]) ** 2) / (reach * reach);
      if (far < 1) sum += d * (1 - far) * (1 - far) * ridge(x, y, z, run, 3.1 * i);
    }
    return deep * Math.min(1.4, sum);
  };
}
