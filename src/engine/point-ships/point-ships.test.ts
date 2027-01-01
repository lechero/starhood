import { Box3, Vector3, type BufferAttribute, type BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { lagrangePoints } from '../../lib/flight/lagrange';
import { orbitalPort } from '../../lib/flight/ship-stations';
import { pointShipIds, pointShips, type PointShipId } from '../../lib/world/point-ships';
import { mooredAt, stance } from '../moored-ships';
import { pointShip } from '.';

/** The most triangles at each distance. */
const most = { display: 18_000, flight: 10_500, symbol: 7_000 } as const;
const details = Object.keys(most) as (keyof typeof most)[];
const triangles = (shape: BufferGeometry) => (shape.index?.count ?? shape.attributes.position.count) / 3;
function sound(shape: BufferGeometry) {
  let sum = 0;
  for (const { array } of Object.values(shape.attributes) as BufferAttribute[])
    for (let i = 0; i < array.length; i++) sum += Math.abs(array[i]);
  return Number.isFinite(sum);
}
const boxes = new Map<PointShipId, Box3>();
function boxOf(id: PointShipId) {
  let box = boxes.get(id);
  if (!box) {
    const { geometry } = pointShip(id, 'symbol');
    geometry.computeBoundingBox();
    boxes.set(id, (box = geometry.boundingBox!.clone()));
  }
  return box;
}

describe('the ships of the balance points', () => {
  it.each(pointShipIds)('has %s whole, as long as her page says and with engines', (id) => {
    for (const detail of details) {
      const { geometry, bells } = pointShip(id, detail);
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox!,
        long = (max.x - min.x) / pointShips[id].metres;
      expect(sound(geometry), detail).toBe(true);
      expect(long, detail).toBeGreaterThan(0.95);
      expect(long, detail).toBeLessThan(1.02);
      expect(triangles(geometry), detail).toBeLessThan(most[detail]);
      // Her engines are behind her, and nobody flies without one.
      expect(bells.length, detail).toBeGreaterThan(0);
      for (const [x, , , r] of bells) {
        expect(x).toBeLessThan(0);
        expect(r).toBeGreaterThan(0);
      }
    }
  });
  it('costs less the further off she is', () => {
    for (const id of pointShipIds) {
      const [near, far, dot] = details.map((detail) => triangles(pointShip(id, detail).geometry));
      expect(near, id).toBeGreaterThan(far);
      expect(far, id).toBeGreaterThan(dot);
    }
  });
});

describe('the ships at their moorings', () => {
  it('lie clear of one another at every station', () => {
    const touching: string[] = [];
    for (const { id } of lagrangePoints)
      for (let slot = 0; slot < 8; slot++) {
        const all = mooredAt(orbitalPort(id, slot)).map(({ ship, at, bow, up }) => {
          const box = boxOf(ship),
            half = box.getSize(new Vector3()).divideScalar(2),
            r = Math.min(half.y, half.z),
            turn = stance(at, bow, up);
          // Balls along her, as thick as she is the thin way.
          const balls = Array.from({ length: 9 }, (_, i) =>
            new Vector3((i / 4 - 1) * (half.x - r), 0, 0).add(box.getCenter(new Vector3())).applyMatrix4(turn),
          );
          return { ship, balls, r };
        });
        for (const [i, a] of all.entries())
          for (const b of all.slice(i + 1))
            if (a.balls.some((p) => b.balls.some((q) => p.distanceTo(q) < a.r + b.r)))
              touching.push(`${id} ${slot}: ${a.ship} and ${b.ship}`);
      }
    expect(touching).toEqual([]);
  });
});
