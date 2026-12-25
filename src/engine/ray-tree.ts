import { Box3, Ray, Vector3, type BufferGeometry } from 'three';

// Finds the first triangle a ray meets without asking every triangle of the
// mesh. Triangles are halved into boxes until a box holds a few, and a ray
// opens only the boxes on its way. For checks that cast thousands of rays at
// a hull. Which way a face looks does not matter.
const LEAF = 8;
type Node = { box: Box3; from: number; to: number; halves?: [Node, Node] };

export function rayTree(mesh: BufferGeometry) {
  const { position } = mesh.attributes,
    index = mesh.index;
  const count = (index?.count ?? position.count) / 3;
  const corner = (triangle: number, k: number, into: Vector3) => {
    const i = triangle * 3 + k;
    return into.fromBufferAttribute(position, index ? index.getX(i) : i);
  };
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3(),
    met = new Vector3();
  const middles = new Float32Array(count * 3),
    order = Uint32Array.from({ length: count }, (_, i) => i);
  for (let i = 0; i < count; i++) {
    corner(i, 0, a)
      .add(corner(i, 1, b))
      .add(corner(i, 2, c))
      .toArray(middles, i * 3);
  }
  const grow = (from: number, to: number): Node => {
    const box = new Box3(),
      spread = new Box3();
    for (let n = from; n < to; n++) {
      for (let k = 0; k < 3; k++) box.expandByPoint(corner(order[n], k, a));
      spread.expandByPoint(a.fromArray(middles, order[n] * 3));
    }
    const node: Node = { box, from, to };
    if (to - from <= LEAF) return node;
    const { x, y, z } = spread.getSize(a);
    const axis = x >= y && x >= z ? 0 : y >= z ? 1 : 2;
    order.subarray(from, to).sort((p, q) => middles[p * 3 + axis] - middles[q * 3 + axis]);
    const half = (from + to) >> 1;
    node.halves = [grow(from, half), grow(half, to)];
    return node;
  };
  const root = count ? grow(0, count) : undefined;
  const ray = new Ray();

  /** How far away the first face is, or undefined when there is none within `far`. The way has length 1. */
  return (from: Vector3, way: Vector3, far = Infinity): number | undefined => {
    ray.set(from, way);
    let best = far,
      found = false;
    const open = root ? [root] : [];
    for (let node = open.pop(); node; node = open.pop()) {
      if (!node.box.containsPoint(from)) {
        const at = ray.intersectBox(node.box, met);
        if (!at || at.distanceTo(from) > best) continue;
      }
      if (node.halves) {
        open.push(...node.halves);
        continue;
      }
      for (let n = node.from; n < node.to; n++) {
        const at = ray.intersectTriangle(
          corner(order[n], 0, a),
          corner(order[n], 1, b),
          corner(order[n], 2, c),
          false,
          met,
        );
        const distance = at?.distanceTo(from);
        if (distance === undefined || distance > best) continue;
        best = distance;
        found = true;
      }
    }
    return found ? best : undefined;
  };
}
