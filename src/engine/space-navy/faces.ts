import type { BufferGeometry } from 'three';

/**
 * How much of what can be seen of a shape is the back of a face, from 0 to 1, over
 * fourteen directions. The finish draws both sides, so a face that is wound the
 * wrong way is there all the same, but its shadow is wrong. Flat pictures do not
 * show it. `where` gets the first corner in the index of every face that is seen from
 * behind, and how many dots of it. Paint is left out: it is a skin with no inside.
 */
export function insideOut(shape: BufferGeometry, dots = 220, where?: (corner: number, n: number) => void) {
  const { position, glow } = shape.attributes,
    index = shape.index!.array;
  const ways: number[][] = [];
  for (const x of [-1, 0, 1])
    for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if ([1, 3].includes(Math.abs(x) + Math.abs(y) + Math.abs(z))) ways.push([x, y, z]);
  shape.computeBoundingSphere();
  const { center, radius } = shape.boundingSphere!;
  let seen = 0,
    back = 0;
  const depth = new Float32Array(dots * dots),
    face = new Int32Array(dots * dots);
  for (const way of ways) {
    const l = Math.hypot(...way),
      [dx, dy, dz] = way.map((v) => v / l);
    // Two axes of the picture, at right angles to the way that somebody looks from.
    const flat = Math.hypot(dx, dy),
      [ax, ay, az] = flat > 0.01 ? [-dy / flat, dx / flat, 0] : [1, 0, 0];
    const [bx, by, bz] = [dy * az - dz * ay, dz * ax - dx * az, dx * ay - dy * ax];
    depth.fill(-Infinity);
    face.fill(0);
    const k = dots / 2 / radius;
    const at = (i: number) => {
      const [x, y, z] = [position.getX(i) - center.x, position.getY(i) - center.y, position.getZ(i) - center.z];
      return [(x * ax + y * ay + z * az) * k + dots / 2, (x * bx + y * by + z * bz) * k + dots / 2, x * dx + y * dy + z * dz];
    };
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = [at(index[t]), at(index[t + 1]), at(index[t + 2])];
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (Math.abs(area) < 1e-9) continue;
      const tag = (t + 1) * (area > 0 ? 1 : -1);
      const [x0, x1] = [Math.ceil(Math.min(a[0], b[0], c[0]) - 0.5), Math.floor(Math.max(a[0], b[0], c[0]) - 0.5)];
      const [y0, y1] = [Math.ceil(Math.min(a[1], b[1], c[1]) - 0.5), Math.floor(Math.max(a[1], b[1], c[1]) - 0.5)];
      for (let y = Math.max(0, y0); y <= Math.min(dots - 1, y1); y++)
        for (let x = Math.max(0, x0); x <= Math.min(dots - 1, x1); x++) {
          const u = ((b[0] - x - 0.5) * (c[1] - y - 0.5) - (b[1] - y - 0.5) * (c[0] - x - 0.5)) / area,
            v = ((c[0] - x - 0.5) * (a[1] - y - 0.5) - (c[1] - y - 0.5) * (a[0] - x - 0.5)) / area,
            w = 1 - u - v;
          if (u < 0 || v < 0 || w < 0) continue;
          const deep = u * a[2] + v * b[2] + w * c[2],
            n = y * dots + x;
          if (deep <= depth[n]) continue;
          depth[n] = deep;
          face[n] = tag;
        }
    }
    const found = new Map<number, number>();
    for (const tag of face) {
      if (!tag) continue;
      const t = Math.abs(tag) - 1,
        light = glow.getX(index[t]);
      if (light > 0 && light < 0.01) continue;
      seen++;
      if (tag > 0) continue;
      back++;
      found.set(t, (found.get(t) ?? 0) + 1);
    }
    if (where) for (const [t, n] of found) where(t, n);
  }
  return back / seen;
}
