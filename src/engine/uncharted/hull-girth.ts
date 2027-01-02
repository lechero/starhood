import type { BufferGeometry } from 'three';

// How thick a hull is from her stern to her bow, read off her shape.

/** How far a hull reaches from her own axis, in slices from the stern to the bow: to both sides, to the deck and to the keel. */
export interface Girth { stern: number; bow: number; slices: { at: number; side: number; deck: number; keel: number }[]; side: number; deck: number; keel: number }
/** How long a slice is, in metres. */
export const STEP = 7;
export function girthOf(g: BufferGeometry): Girth {
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!, p = g.attributes.position, n = Math.ceil((max.y - min.y) / STEP);
  const slices = Array.from({ length: n }, (_, i) => ({ at: min.y + (i + 0.5) * STEP, side: 0, deck: 0, keel: 0 }));
  // Long plates have corners only at their ends, so every edge is walked and not only its corners.
  const index = g.index!, note = (x: number, y: number, z: number) => {
    const s = slices[Math.min(n - 1, Math.max(0, Math.floor((y - min.y) / STEP)))];
    s.side = Math.max(s.side, Math.abs(x));
    s.deck = Math.max(s.deck, z);
    s.keel = Math.max(s.keel, -z);
  };
  for (let i = 0; i < index.count; i++) {
    const a = index.getX(i), b = index.getX(i % 3 === 2 ? i - 2 : i + 1), long = Math.ceil(Math.abs(p.getY(a) - p.getY(b)) / STEP) || 1;
    for (let k = 0; k <= long; k++) {
      const t = k / long;
      note(p.getX(a) + (p.getX(b) - p.getX(a)) * t, p.getY(a) + (p.getY(b) - p.getY(a)) * t, p.getZ(a) + (p.getZ(b) - p.getZ(a)) * t);
    }
  }
  return { stern: min.y, bow: max.y, slices, side: Math.max(max.x, -min.x), deck: max.z, keel: -min.z };
}
