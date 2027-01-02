import { Vector3, type BufferAttribute, type BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { navy } from '../../lib/world/navy';
import { everySpaceNavyId, spaceNavy, spaceNavyIds } from '../../lib/world/space-navy';
import { entryOf } from '../encyclopedia';
import { usualMate } from '../company';
import { insideOut } from './faces';
import { collarsOf, spaceHulls, spaceNavyGeometry } from './hulls';

const triangles = (shape: BufferGeometry) => (shape.index?.count ?? shape.attributes.position.count) / 3;
/** Nothing in it that a graphics card cannot draw. */
function sound(shape: BufferGeometry) {
  let sum = 0;
  for (const { array } of Object.values(shape.attributes) as BufferAttribute[])
    for (let i = 0; i < array.length; i++) sum += Math.abs(array[i]);
  return Number.isFinite(sum);
}
/** The harbor draws all of them at once, on a phone too. */
const most = { display: 60_000, flight: 8_000, far: 300 };

describe('the second flight of the Navy', () => {
  it.each(everySpaceNavyId)('has %s whole, in the room that the harbor keeps for her', (id) => {
    const { metres, room, before, number } = spaceNavy[id];
    for (const detail of ['display', 'flight'] as const) {
      const shape = spaceNavyGeometry(id, detail);
      shape.computeBoundingBox();
      const { min, max } = shape.boundingBox!;
      expect(sound(shape)).toBe(true);
      expect(triangles(shape), detail).toBeLessThanOrEqual(most[detail]);
      expect((max.x - min.x) / metres).toBeGreaterThan(0.97);
      expect((max.x - min.x) / metres).toBeLessThan(1.01);
      expect(Math.max(max.x, -min.x) / metres).toBeLessThan(0.51);
      expect(2 * Math.max(max.y, -min.y), 'beam').toBeLessThanOrEqual(room.beam);
      expect(max.z, 'up').toBeLessThanOrEqual(room.up);
      expect(-min.z, 'down').toBeLessThanOrEqual(room.down);
    }
    // She is as long as the ship of the sea that lies beside her, and has a number of her own.
    if (before) expect(metres).toBe(navy[before].metres);
    expect(Object.values(navy).some((old) => old.number === number)).toBe(false);
  });
  // A hole that somebody looks into from behind counts too, so it is never quite nothing.
  it.each(everySpaceNavyId)('has %s with the front of her faces outwards, or her shadows are wrong', (id) => {
    for (const detail of ['display', 'flight'] as const)
      expect(insideOut(spaceNavyGeometry(id, detail)), detail).toBeLessThan(0.015);
  });
  it.each(everySpaceNavyId)('can moor %s on both sides, or carry her', (id) => {
    const collars = collarsOf(id);
    if (spaceHulls[id].far) {
      const far = spaceHulls[id].far!();
      expect(sound(far)).toBe(true);
      expect(triangles(far)).toBeLessThanOrEqual(most.far);
      return;
    }
    expect(collars.some((c) => c.out === 'port') && collars.some((c) => c.out === 'starboard')).toBe(true);
    const { position } = spaceNavyGeometry(id, 'display').attributes,
      reach = (5 * spaceNavy[id].metres) / 240;
    for (const { at } of collars) {
      const spot = new Vector3(...at),
        p = new Vector3();
      let near = Infinity;
      for (let i = 0; i < position.count; i++) near = Math.min(near, p.fromBufferAttribute(position, i).distanceTo(spot));
      expect(near, 'a collar that touches her').toBeLessThan(reach);
    }
  });
  it('shows nobody a ship that is not done, and every other beside the first flight', () => {
    for (const id of everySpaceNavyId) {
      const page = entryOf(id);
      expect(Boolean(page), id).toBe(spaceNavyIds.includes(id));
      if (page && spaceNavy[id].before) expect(usualMate(page)?.id).toBe(spaceNavy[id].before);
    }
  });
});
