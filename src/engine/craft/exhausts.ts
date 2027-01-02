import { Vector3, type BufferGeometry } from 'three';

/** The places aft where a hull glows, whoever she is: her exhausts, with the size of each. */
export function exhausts(geometry: BufferGeometry) {
  const { position: p, glow } = geometry.attributes,
    { min, max } = geometry.boundingBox!,
    long = max.x - min.x;
  const found: { lo: Vector3; hi: Vector3 }[] = [];
  const at = new Vector3();
  for (let i = 0; i < p.count; i++) {
    if (glow.getX(i) < 1 || p.getX(i) > min.x + 0.22 * long) continue;
    at.fromBufferAttribute(p, i);
    const near = found.find(
      ({ lo, hi }) =>
        at.y > lo.y - 0.018 * long &&
        at.y < hi.y + 0.018 * long &&
        at.z > lo.z - 0.018 * long &&
        at.z < hi.z + 0.018 * long,
    );
    if (near) {
      near.lo.min(at);
      near.hi.max(at);
    } else found.push({ lo: at.clone(), hi: at.clone() });
  }
  return found
    .map(({ lo, hi }) => ({
      x: lo.x,
      y: (lo.y + hi.y) / 2,
      z: (lo.z + hi.z) / 2,
      r: Math.max(hi.y - lo.y, hi.z - lo.z) / 2,
    }))
    .filter(({ r }) => r > 0.006 * long)
    .sort((a, b) => b.r - a.r)
    .slice(0, 6);
}
