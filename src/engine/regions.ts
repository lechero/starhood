import type { Region } from '../lib/astro/types';

/** Small repeatable PRNG, so a region looks the same on every visit. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rand: () => number): number {
  return Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
}

/**
 * True positions (AU, system frame) for the particles that stand in for a
 * belt or cloud. Statistical only: these are not catalogued objects.
 */
export function regionParticles(region: Region, seed: number): Float32Array {
  const rand = mulberry32(seed);
  const out = new Float32Array(region.particles * 3);
  const { innerAu, outerAu } = region;

  for (let k = 0; k < region.particles; k++) {
    let x: number;
    let y: number;
    let z: number;
    if (region.kind === 'shell') {
      // Log-uniform in radius: equal numbers per decade, as far as anyone can say.
      const r = innerAu * Math.pow(outerAu / innerAu, rand());
      const cosTheta = 2 * rand() - 1;
      const sinTheta = Math.sqrt(1 - cosTheta * cosTheta);
      const phi = 2 * Math.PI * rand();
      // The inner cloud is thought to be a flattened torus that opens into a sphere.
      const open = Math.min(1, Math.log(r / innerAu) / Math.log(10));
      const flatten = 0.3 + 0.7 * open * open;
      x = r * sinTheta * Math.cos(phi);
      y = r * sinTheta * Math.sin(phi);
      z = r * cosTheta * flatten;
    } else {
      // Denser toward the middle of the belt, thinning at both edges.
      const t = (rand() + rand() + rand()) / 3;
      const r = innerAu + (outerAu - innerAu) * t;
      const phi = 2 * Math.PI * rand();
      const inc = (Math.abs(gaussian(rand)) * (region.spreadDeg ?? 8) * Math.PI) / 180;
      const node = 2 * Math.PI * rand();
      x = r * Math.cos(phi);
      y = r * Math.sin(phi);
      z = r * Math.sin(inc) * Math.sin(phi - node);
    }
    out[k * 3] = x;
    out[k * 3 + 1] = y;
    out[k * 3 + 2] = z;
  }
  return out;
}
