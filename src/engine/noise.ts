function lattice(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ seed;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Value noise that wraps in x with the given period, so the texture has no seam. */
function noise(x: number, y: number, period: number, seed: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = smooth(x - x0);
  const fy = smooth(y - y0);
  const xa = ((x0 % period) + period) % period;
  const xb = (xa + 1) % period;
  const a = lattice(xa, y0, seed);
  const b = lattice(xb, y0, seed);
  const c = lattice(xa, y0 + 1, seed);
  const d = lattice(xb, y0 + 1, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

/** Fractal noise in [0, 1]; `u` wraps. */
export function fbm(u: number, v: number, fx: number, fy: number, seed: number, octaves = 5): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    const scale = 1 << o;
    sum += amp * noise(u * fx * scale, v * fy * scale, fx * scale, seed + o * 1013);
    norm += amp;
    amp *= 0.5;
  }
  return sum / norm;
}
