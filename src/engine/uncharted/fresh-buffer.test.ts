import { BufferAttribute, Matrix4, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { lampCloud, writer } from './fresh-buffer';

const buffer = (n: number, wide: number) => new BufferAttribute(new Float32Array(n * wide), wide);
describe('a buffer that is sent when it is new', () => {
  it('goes out once for a change, and not at all without one', () => {
    const a = buffer(8, 3), w = writer(a), first = a.version;
    w.put(0, 0.1, 0.2, 0.3);
    w.put(1, 4, 5, 6);
    w.send(2);
    expect(a.version).toBe(first + 1);
    expect(a.updateRanges).toEqual([{ start: 0, count: 6 }]);
    // Drawn: three.js sends it and forgets the ranges.
    a.clearUpdateRanges();
    w.put(0, 0.1, 0.2, 0.3);
    w.put(1, 4, 5, 6);
    w.send(2);
    expect(a.version).toBe(first + 1);
    w.put(1, 4, 5, 7);
    w.send(2);
    expect(a.version).toBe(first + 2);
  });
  it('keeps what nobody has drawn yet', () => {
    const a = buffer(8, 1), w = writer(a);
    for (let i = 0; i < 6; i++) w.put(i, i + 1);
    w.send(6);
    w.put(0, 9);
    w.send(1);
    expect(a.updateRanges).toEqual([{ start: 0, count: 6 }]);
  });
  it('places a thing as a matrix would', () => {
    const a = buffer(2, 16), w = writer(a), m = new Matrix4().compose(new Vector3(3, -4, 5), new Quaternion(), new Vector3(0.5, 0.5, 0.5));
    w.place(1, 3, -4, 5, 0.5);
    expect([...a.array].slice(16)).toEqual(m.elements);
  });
  it('holds as many lamps as there is room for', () => {
    const cloud = lampCloud(2);
    for (let i = 0; i < 4; i++) cloud.put(i, i, 0, 0, 1, 1, 1, 9);
    cloud.send(4);
    expect(cloud.geometry.drawRange.count).toBe(2);
  });
});
