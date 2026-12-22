// Run with node --import tsx scripts/aurora-views.ts <output directory>.
// Draws the Aurora and her chart symbol square-on from above, from port,
// from the bow and from the stern, ten pixels to the unit. The two long
// views carry the mould line traced from the published sheets in red, so a
// refit can be judged against the drawings before and after.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { crc32, deflateSync } from 'node:zlib';
import { Vector3, type BufferGeometry } from 'three';
import { outline, stationX, units } from '../src/engine/aurora/canon';
import { explorerGeometry, explorerSymbol } from '../src/engine/aurora/fittings';

const scale = 20,
  margin = 6;
// Screen axes and the direction towards the viewer. The long views both put
// the bow on the left, so they line up one above the other.
const views = {
  top: { right: new Vector3(-1, 0, 0), up: new Vector3(0, -1, 0), toward: new Vector3(0, 0, 1) },
  port: { right: new Vector3(-1, 0, 0), up: new Vector3(0, 0, 1), toward: new Vector3(0, 1, 0) },
  bow: { right: new Vector3(0, 1, 0), up: new Vector3(0, 0, 1), toward: new Vector3(1, 0, 0) },
  stern: { right: new Vector3(0, -1, 0), up: new Vector3(0, 0, 1), toward: new Vector3(-1, 0, 0) },
};
const mould = {
  top: [1, -1].map((side) => outline.stations.map(([s, w]) => [stationX(s), side * units(w), 0])),
  port: [2, 3].map((column) => outline.stations.map((row) => [stationX(row[0]), 0, units(row[column])])),
};

function png(width: number, height: number, rgb: Uint8Array) {
  const rows = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) rows.set(rgb.subarray(y * width * 3, (y + 1) * width * 3), y * (width * 3 + 1) + 1);
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data]),
      out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function draw(hull: BufferGeometry, { right, up, toward }: (typeof views)['top'], lines: number[][][] = []) {
  const { position, normal, color, glow } = hull.attributes,
    index = hull.index!.array;
  const point = (i: number) => new Vector3().fromBufferAttribute(position, i);
  const points = Array.from({ length: position.count }, (_, i) => point(i));
  const span = (axis: Vector3) => points.map((p) => p.dot(axis)).reduce(([lo, hi], v) => [Math.min(lo, v), Math.max(hi, v)], [Infinity, -Infinity]);
  const [left, east] = span(right),
    [floor, top] = span(up);
  const width = 2 * Math.ceil(((east - left + 2 * margin) * scale) / 2),
    height = 2 * Math.ceil(((top - floor + 2 * margin) * scale) / 2);
  const px = (p: Vector3) => [(p.dot(right) - left + margin) * scale, (top + margin - p.dot(up)) * scale, p.dot(toward)];
  const depth = new Float32Array(width * height).fill(-Infinity),
    image = new Float32Array(width * height * 3).fill(0.004);
  const sun = toward.clone().multiplyScalar(0.72).addScaledVector(up, 0.56).addScaledVector(right, 0.4).normalize();
  // Lit vertex colors, with the glow of lamps and glass added on top.
  const lit = Array.from({ length: position.count }, (_, i) => {
    const n = new Vector3().fromBufferAttribute(normal, i);
    if (n.dot(toward) < 0) n.negate();
    const light = 0.2 + 0.95 * Math.max(0, n.dot(sun)) + glow.getX(i);
    return [color.getX(i) * light, color.getY(i) * light, color.getZ(i) * light];
  });
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => px(points[index[t + k]]));
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(area) < 1e-9) continue;
    const tones = [0, 1, 2].map((k) => lit[index[t + k]]);
    for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))); y <= Math.min(height - 1, Math.max(a[1], b[1], c[1])); y++)
      for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))); x <= Math.min(width - 1, Math.max(a[0], b[0], c[0])); x++) {
        const u = ((b[0] - x - 0.5) * (c[1] - y - 0.5) - (b[1] - y - 0.5) * (c[0] - x - 0.5)) / area,
          v = ((c[0] - x - 0.5) * (a[1] - y - 0.5) - (c[1] - y - 0.5) * (a[0] - x - 0.5)) / area,
          w = 1 - u - v;
        if (u < 0 || v < 0 || w < 0) continue;
        const z = u * a[2] + v * b[2] + w * c[2];
        if (z <= depth[y * width + x]) continue;
        depth[y * width + x] = z;
        for (let k = 0; k < 3; k++) image[(y * width + x) * 3 + k] = u * tones[0][k] + v * tones[1][k] + w * tones[2][k];
      }
  }
  for (const line of lines)
    for (let i = 1; i < line.length; i++) {
      const a = px(new Vector3(...line[i - 1])),
        b = px(new Vector3(...line[i]));
      const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));
      for (let s = 0; s <= steps; s++)
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const x = Math.round(a[0] + ((b[0] - a[0]) * s) / steps) + dx,
              y = Math.round(a[1] + ((b[1] - a[1]) * s) / steps) + dy;
            if (x >= 0 && y >= 0 && x < width && y < height) image.set([1, 0.03, 0.02], (y * width + x) * 3);
          }
    }
  // Average each two-by-two block and encode linear light as sRGB.
  const out = new Uint8Array((width / 2) * (height / 2) * 3);
  for (let y = 0; y < height / 2; y++)
    for (let x = 0; x < width / 2; x++)
      for (let k = 0; k < 3; k++) {
        const at = (dx: number, dy: number) => Math.min(1, image[((2 * y + dy) * width + 2 * x + dx) * 3 + k]);
        const v = (at(0, 0) + at(1, 0) + at(0, 1) + at(1, 1)) / 4;
        out[(y * (width / 2) + x) * 3 + k] = Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
      }
  return png(width / 2, height / 2, out);
}

const folder = process.argv[2];
if (!folder) throw new Error('Usage: node --import tsx scripts/aurora-views.ts <output directory>');
await mkdir(folder, { recursive: true });
const hull = explorerGeometry(),
  symbol = explorerSymbol();
for (const [name, view] of Object.entries(views))
  await writeFile(join(folder, `aurora-${name}.png`), draw(hull, view, mould[name as keyof typeof mould]));
for (const name of ['top', 'port'] as const) await writeFile(join(folder, `symbol-${name}.png`), draw(symbol, views[name]));
console.log('Six views written to ' + folder);
