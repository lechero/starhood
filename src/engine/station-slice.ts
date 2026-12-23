// Shared by the tests that lay a built hull against its measured stations.
import type { BufferGeometry } from 'three';

// Slice the mesh across the keel and return its reach out, up and down.
export function slice(mesh: BufferGeometry, x: number) {
  const p = mesh.attributes.position,
    index = mesh.index!;
  let half = 0,
    crown = -Infinity,
    keel = Infinity;
  for (let i = 0; i < index.count; i += 3)
    for (let e = 0; e < 3; e++) {
      const a = index.getX(i + e),
        b = index.getX(i + ((e + 1) % 3));
      const u = p.getX(a) - x,
        v = p.getX(b) - x;
      if (u * v > 0 || u === v) continue;
      const t = u / (u - v);
      const y = p.getY(a) + (p.getY(b) - p.getY(a)) * t,
        z = p.getZ(a) + (p.getZ(b) - p.getZ(a)) * t;
      half = Math.max(half, Math.abs(y));
      crown = Math.max(crown, z);
      keel = Math.min(keel, z);
    }
  return [half, crown, keel];
}
export const rms = (a: number[]) => Math.sqrt(a.reduce((n, v) => n + v * v, 0) / a.length);
