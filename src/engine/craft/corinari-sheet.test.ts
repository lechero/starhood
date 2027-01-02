import { Triangle, Vector3, type BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../lib/astro/kepler';
import { corinariGeometry } from '../aurora/corinari';
import { corinariFrame as frame, corinariMarks, drawn, views, type Pixel } from './corinari-sheet';
import { corinari } from './plans/corinari';

// All figures are in the units of the sheet: thousandths of her half-span.
const starboard = ([s, y, z]: Vec3): Vec3 => [s, -y, z];
const built = (([s, y, z]: Vec3) =>
  new Vector3(frame.nose - frame.unit * s, frame.unit * y, frame.unit * (z + frame.rise))) satisfies (
  at: Vec3,
) => Vector3;
const hull = corinariGeometry();

/** Every face of the mesh, in the units of the sheet. */
function faces(mesh: BufferGeometry) {
  const pos = mesh.getAttribute('position'),
    index = mesh.index!;
  const at = (i: number): Vec3 => [
    (frame.nose - pos.getX(i)) / frame.unit,
    pos.getY(i) / frame.unit,
    pos.getZ(i) / frame.unit - frame.rise,
  ];
  return Array.from({ length: index.count / 3 }, (_, i) => [0, 1, 2].map((k) => at(index.getX(3 * i + k))));
}
const skin = faces(hull);

/** The distance from a place to the nearest face of the mesh. */
function offMesh(at: Vec3) {
  const pos = hull.getAttribute('position'),
    index = hull.index!,
    face = new Triangle(),
    from = built(at),
    near = new Vector3();
  let best = Infinity;
  for (let i = 0; i < index.count; i += 3) {
    face.setFromAttributeAndIndices(pos, index.getX(i), index.getX(i + 1), index.getX(i + 2));
    best = Math.min(best, face.closestPointToPoint(from, near).distanceToSquared(from));
  }
  return Math.sqrt(best) / frame.unit;
}

/** How far her outline reaches at a cut: cut across `along`, and read on the axis `on`. */
function outline(along: 0 | 1, value: number, on: 0 | 1 | 2) {
  let low = Infinity,
    high = -Infinity;
  for (const face of skin)
    face.forEach((a, k) => {
      const b = face[(k + 1) % 3];
      if ((a[along] - value) * (b[along] - value) > 0 || a[along] === b[along]) return;
      const reach = a[on] + ((b[on] - a[on]) * (value - a[along])) / (b[along] - a[along]);
      low = Math.min(low, reach);
      high = Math.max(high, reach);
    });
  return { low, high };
}
const mark = (name: string) => corinariMarks.find((m) => m.name === name)!.at;
/** A straight edge between two marks, read at a place on one axis. */
const edge = (from: string, to: string, by: 0 | 1, read: 0 | 1 | 2) => (v: number) => {
  const a = mark(from),
    b = mark(to);
  return a[read] + ((b[read] - a[read]) * (v - a[by])) / (b[by] - a[by]);
};

describe('the two cameras of the author’s drawing', () => {
  it.each(corinariMarks)('explain the $name', ({ at, above, below, star, loose }) => {
    // A half-span is 720 to 780 pixels, so 28 pixels are under 4 percent of it. He drew her by hand.
    const limit = loose ? 45 : 28;
    const read: [Vec3, keyof typeof views, Pixel | undefined][] = [
      [at, 'above', above],
      [at, 'below', below],
      [starboard(at), 'above', star?.above],
      [starboard(at), 'below', star?.below],
    ];
    expect(read.some(([, , pixel]) => pixel)).toBe(true);
    for (const [place, view, pixel] of read) {
      if (!pixel) continue;
      const [u, v] = drawn(views[view], place);
      expect(Math.hypot(u - pixel[0], v - pixel[1]), view).toBeLessThan(limit);
    }
  });

  it('are off by 17 pixels over all readings together', () => {
    const misses = corinariMarks.flatMap(({ at, above, below, star }) =>
      (
        [
          [at, 'above', above],
          [at, 'below', below],
          [starboard(at), 'above', star?.above],
          [starboard(at), 'below', star?.below],
        ] as [Vec3, keyof typeof views, Pixel | undefined][]
      ).flatMap(([place, view, pixel]) => {
        if (!pixel) return [];
        const [u, v] = drawn(views[view], place);
        return [(u - pixel[0]) ** 2 + (v - pixel[1]) ** 2];
      }),
    );
    expect(misses).toHaveLength(41);
    expect(Math.sqrt(misses.reduce((sum, m) => sum + m, 0) / misses.length)).toBeLessThan(17);
  });
});

describe('the Corinari that is built', () => {
  it.each(corinariMarks)('has her $name where it was measured, on both sides', ({ at, loose }) => {
    expect(offMesh(at)).toBeLessThan(loose ? 12 : 4);
    expect(offMesh(starboard(at))).toBeLessThan(loose ? 12 : 4);
  });

  it('has the outline of the drawing from the top', () => {
    const leading = edge('wing root, leading edge', 'wingtip, front corner', 0, 1),
      tip = edge('wingtip, front corner', 'wingtip, rear corner', 0, 1);
    for (const s of [550, 650, 750, 850, 950])
      expect(Math.abs(outline(0, s, 1).high - leading(s)), `${s}`).toBeLessThan(10);
    for (const s of [1000, 1100, 1200, 1260]) expect(Math.abs(outline(0, s, 1).high - tip(s)), `${s}`).toBeLessThan(10);
    // Her stern is one straight line from tip to tip, and the nose its point.
    for (const y of [0, 300, 600, 900, 1080]) expect(Math.abs(outline(1, y, 0).high - 1269), `${y}`).toBeLessThan(10);
    expect(outline(1, 0, 0).low).toBeCloseTo(0, 1);
  });

  it('has the outline of the drawing from the side', () => {
    for (const name of [
      'canopy, fore end',
      'canopy, first bow',
      'canopy, second bow',
      'canopy, third bow',
      'crest, fore corner',
    ])
      expect(Math.abs(outline(0, mark(name)[0], 2).high - mark(name)[2]), name).toBeLessThan(10);
    for (const name of ['keel, first corner', 'keel, second corner', 'wingtip, front corner'])
      expect(Math.abs(outline(0, mark(name)[0], 2).low - mark(name)[2]), name).toBeLessThan(10);
    const fin = edge('fin, top of the leading edge', 'fin, top of the trailing edge', 0, 2);
    for (const s of [1040, 1120, 1240]) expect(Math.abs(outline(0, s, 2).high - fin(s)), `fin ${s}`).toBeLessThan(10);
  });

  it('has the outline of the drawing from the front', () => {
    const fin = edge('fin, top of the leading edge', 'fin, top of the trailing edge', 1, 2),
      tip = edge('wingtip, front corner', 'wingtip, rear corner', 1, 2);
    for (const y of [795, 820, 850]) expect(Math.abs(outline(1, y, 2).high - fin(y)), `fin ${y}`).toBeLessThan(10);
    // The mark of the tip lies on the middle of its edge.
    for (const y of [1010, 1050, 1090]) {
      const { low, high } = outline(1, y, 2);
      expect(Math.abs((low + high) / 2 - tip(y)), `tip ${y}`).toBeLessThan(5);
    }
  });

  it('opens the skin over each bay when the doors are off', () => {
    const open = corinariGeometry(1, true);
    expect(corinari.bays.map(({ id, at }) => [id, Math.sign(at[1])])).toEqual([
      ['bay-fore', 1],
      ['bay-aft', -1],
    ]);
    expect(open.index!.count).not.toBe(hull.index!.count);
  });
});
