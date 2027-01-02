import { beforeAll, describe, expect, it } from 'vitest';
import { craftIds } from '../craft/plans';
import { simurghGeometry } from './hull';
import { arrange, type Measure } from './layout';
import { measured } from './measure';
import { beam, height } from './page';
import { battery, guards, limit, metres } from './ship';
import { sortie } from './sortie';

// The hull as it is built, in meters, cut into cells of four meters. A cell
// with armor in it is no place for a craft.
const cell = 4;
const key = (x: number, y: number, z: number) =>
  (Math.floor(x / cell) + 1000) * 1e6 + (Math.floor(y / cell) + 500) * 1e3 + Math.floor(z / cell) + 500;
const k = metres / 400;
let points: Float32Array, index: ArrayLike<number> | undefined, box: { min: number[]; max: number[] };
const full = new Set<number>();

beforeAll(() => {
  const geometry = simurghGeometry({ open: true, detail: 0.6 });
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  box = { min: min.toArray().map((v) => v * k), max: max.toArray().map((v) => v * k) };
  points = Float32Array.from(geometry.attributes.position.array, (v) => v * k);
  index = geometry.index?.array;
  const count = index ? index.length : points.length / 3;
  for (let i = 0; i < count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((n) => 3 * (index ? index[i + n] : i + n));
    const long = Math.max(
      Math.hypot(points[b] - points[a], points[b + 1] - points[a + 1], points[b + 2] - points[a + 2]),
      Math.hypot(points[c] - points[a], points[c + 1] - points[a + 1], points[c + 2] - points[a + 2]),
      Math.hypot(points[c] - points[b], points[c + 1] - points[b + 1], points[c + 2] - points[b + 2]),
    );
    const n = Math.ceil(long / (cell * 0.7));
    for (let u = 0; u <= n; u++)
      for (let v = 0; u + v <= n; v++) {
        const [s, t] = [u / (n || 1), v / (n || 1)];
        const at = (d: number) =>
          points[a + d] + s * (points[b + d] - points[a + d]) + t * (points[c + d] - points[a + d]);
        full.add(key(at(0), at(1), at(2)));
      }
  }
});

/** How far the nearest corner of the hull is from a place. */
function nearest([x, y, z]: readonly number[]) {
  let best = Infinity;
  for (let i = 0; i < points.length; i += 3)
    best = Math.min(best, (points[i] - x) ** 2 + (points[i + 1] - y) ** 2 + (points[i + 2] - z) ** 2);
  return Math.sqrt(best);
}

describe('the hull of the Simurgh', () => {
  it('is as long, as wide and as high as her page says', () => {
    expect(box.max[0]).toBeCloseTo(metres / 2, 1);
    expect(box.min[0]).toBeCloseTo(-metres / 2, 1);
    expect(Math.abs(box.max[1] - box.min[1] - beam)).toBeLessThan(4);
    expect(Math.abs(box.max[2] - box.min[2] - height)).toBeLessThan(4);
  });
  it('carries every gun on her skin', () => {
    for (const at of [...battery, ...guards.map((g) => g.at)]) expect(nearest(at), at.join()).toBeLessThan(9);
  });
  it('lets every craft out, round and home again without touching her', () => {
    const largest: Measure = { ...limit, foot: -limit.height / 2, middle: 0 };
    const wing = [
      ...craftIds.map((id) => ({ id: id as string, m: measured(id) })),
      { id: 'the largest she takes', m: largest },
    ];
    const { stands } = arrange(wing);
    const hits: string[] = [];
    for (const { id, m } of wing) {
      const trip = sortie(
        stands.find((s) => s.id === id)!,
        m,
      );
      for (let t = trip.shot; t <= trip.back; t += 0.1) {
        const { at, heading, bank, pitch } = trip.at(t);
        const [c, s] = [Math.cos(heading), Math.sin(heading)];
        // What is less than a cell over the deck would count as touching it.
        for (let u = -0.5; u <= 0.5; u += Math.min(0.5, 3 / m.length))
          for (let v = -0.5; v <= 0.5; v += Math.min(0.5, 3 / m.span)) {
            const x = u * m.length,
              y = v * m.span * Math.cos(bank),
              z = at[2] + v * m.span * Math.sin(bank) + x * Math.sin(pitch);
            // The Corinari is lower than a cell, so her top is looked for a little over her.
            const top = Math.max(m.height, cell - 0.6) - m.height / 2;
            for (const up of [cell + 0.6 - m.height / 2, top])
              if (full.has(key(at[0] + c * x - s * y, at[1] + s * x + c * y, z + up)))
                hits.push(`${id} at ${t.toFixed(1)} s, ${trip.phase(t)}, ${at.map(Math.round).join()}`);
          }
      }
    }
    expect([...new Set(hits)].slice(0, 8)).toEqual([]);
    // The cells do hold her armor: both walls of the lane, and the crest of the tower.
    for (const side of [-1, 1])
      expect(
        [...Array(12)].some((_, i) => full.has(key(-300, side * (44 + i * cell), 34))),
        `wall ${side}`,
      ).toBe(true);
  });
});
