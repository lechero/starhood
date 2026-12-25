// Run with node --import tsx scripts/exforce-figures.ts <output directory> <species ...>.
// Draws the sculpted figures of the Expeditionary Force species on one sheet
// each: front, three quarters, side and back at the same scale, then the face.
// A species is the name of its file in src/engine/exforce/figures.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Box3, BufferGeometry, Float32BufferAttribute, Matrix4, Vector3 } from 'three';
import { figureMeshes, type Figure } from '../src/engine/exforce/figure';
import { paint, png, type View } from './model-views';

const from = (azimuth: number, elevation = 0.06): View => {
  const toward = new Vector3(
    Math.cos(elevation) * Math.cos(azimuth),
    Math.cos(elevation) * Math.sin(azimuth),
    Math.sin(elevation),
  );
  const right = new Vector3(0, 0, 1).cross(toward).normalize();
  return { toward, right, up: toward.clone().cross(right) };
};
function joined(parts: BufferGeometry[]) {
  const mesh = new BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3], ['glow', 1]] as const)
    mesh.setAttribute(name, new Float32BufferAttribute(parts.flatMap((p) => [...p.attributes[name].array]), size));
  let base = 0;
  mesh.setIndex(parts.flatMap((p) => {
    const run = [...p.index!.array].map((i) => i + base);
    base += p.attributes.position.count;
    return run;
  }));
  return mesh;
}
type Picture = ReturnType<typeof paint>;
function row(pictures: Picture[], gap = 12) {
  const width = pictures.reduce((w, p) => w + p.width + gap, gap),
    height = Math.max(...pictures.map((p) => p.height)) + 2 * gap;
  const rgb = new Uint8Array(width * height * 3).fill(34);
  let left = gap;
  for (const p of pictures) {
    const top = height - gap - p.height;
    for (let y = 0; y < p.height; y++)
      rgb.set(p.rgb.subarray(y * p.width * 3, (y + 1) * p.width * 3), ((top + y) * width + left) * 3);
    left += p.width + gap;
  }
  return png(width, height, rgb);
}

const [folder, ...names] = process.argv.slice(2);
if (!folder || !names.length)
  throw new Error('Usage: node --import tsx scripts/exforce-figures.ts <output directory> <species ...>');
await mkdir(folder, { recursive: true });
for (const name of names) {
  const { figure } = (await import(`../src/engine/exforce/figures/${name}.ts`)) as { figure: Figure };
  const started = performance.now(),
    { clay, extras } = figureMeshes(figure),
    took = performance.now() - started;
  const parts = extras ? [...clay, extras] : clay;
  const mesh = joined(parts);
  const box = new Box3().setFromBufferAttribute(mesh.attributes.position as Float32BufferAttribute),
    tall = box.max.z - box.min.z,
    wide = Math.max(box.max.x - box.min.x, box.max.y - box.min.y);
  const scale = Math.min(1500 / tall, 1100 / wide);
  const look = (azimuth: number) => paint(mesh, from(azimuth), [], scale, 0.04, 0.6, 0.012);
  await writeFile(join(folder, `${name}.png`), row([look(0), look(0.75), look(Math.PI / 2), look(Math.PI)]));
  // The portrait: cut everything further from the face than the frame is wide.
  const reach = figure.face.distance * 0.42,
    [x, y, z] = figure.face.at;
  const p = mesh.attributes.position,
    keep: number[] = [],
    index = mesh.index!.array;
  for (let i = 0; i < index.length; i += 3) {
    const near = [0, 1, 2].every((k) => {
      const v = index[i + k];
      return Math.max(Math.abs(p.getX(v) - x), Math.abs(p.getY(v) - y), Math.abs(p.getZ(v) - z)) < reach;
    });
    if (near) keep.push(index[i], index[i + 1], index[i + 2]);
  }
  const head = new BufferGeometry();
  for (const key of ['position', 'normal', 'color', 'glow']) head.setAttribute(key, mesh.attributes[key].clone());
  // Points no face uses must not stretch the picture.
  const used = new Set(keep),
    q = head.attributes.position;
  for (let i = 0; i < q.count; i++) if (!used.has(i)) q.setXYZ(i, x, y, z);
  head.setIndex(keep);
  head.applyMatrix4(new Matrix4());
  const close = (azimuth: number) => paint(head, from(azimuth), [], 1100 / (2 * reach), 0.02, 0.6, 0.012);
  await writeFile(join(folder, `${name}-face.png`), row([close(0), close(0.7), close(Math.PI / 2)]));
  console.log(
    `${name}: ${mesh.index!.count / 3} triangles in ${took.toFixed(0)} ms, stands ${box.min.z.toFixed(3)} to ${box.max.z.toFixed(3)} m (says ${figure.height}), ${(box.max.y - box.min.y).toFixed(2)} m wide, ${(box.max.x - box.min.x).toFixed(2)} m deep`,
  );
}
