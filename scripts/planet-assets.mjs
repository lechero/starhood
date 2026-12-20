// node scripts/planet-assets.mjs /path/to/sources
// Input filenames, licenses and download links are in docs/planet-atlas.md.
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';

const source = process.argv[2];
if (!source) throw new Error('Provide the folder with the planetary maps and MOLA grid.');
const dest = 'public/worlds';
mkdirSync(dest, { recursive: true });

function encode(name, file, width, quality) {
  const args = [
    '-quiet',
    '-q',
    String(quality),
    '-m',
    '5',
    '-resize',
    String(width),
    String(width / 2),
    '-o',
    join(dest, name + '.webp'),
  ];
  if (typeof file === 'string') execFileSync('cwebp', [...args, join(source, file)]);
  else execFileSync('cwebp', [...args, '--', '-'], { input: file });
}

const maps = {
  mercury: ['8k_mercury.jpg', 4096],
  venus: ['4k_venus_atmosphere.jpg', 4096],
  mars: ['8k_mars.jpg', 4096],
  jupiter: ['8k_jupiter.jpg', 4096],
  saturn: ['8k_saturn.jpg', 4096],
  uranus: ['2k_uranus.jpg', 2048],
  neptune: ['2k_neptune.jpg', 2048],
  sun: ['2k_sun.jpg', 2048],
  ceres: ['ceres.tif', 2048],
  vesta: ['vesta.tif', 3072],
};
for (const [id, [file, size]] of Object.entries(maps)) {
  encode(id, file, size, 87);
  encode(id + '-small', file, 512, 80);
}
copyFileSync(join(source, '2k_saturn_ring_alpha.png'), join(dest, 'saturn-ring.png'));

function rgb(width, pixels) {
  return Buffer.concat([Buffer.from('P6\n' + width + ' ' + width / 2 + '\n255\n'), pixels]);
}

// Mars Global Surveyor MEGDR. The map starts at 0°E, the color map at
// 180°E. Samples are signed, big-endian metres above the areoid.
const grid = readFileSync(join(source, 'megt90n000eb.img'));
const w = 5760,
  h = w / 2;
if (grid.length !== w * h * 2) throw new Error('Expected 16 pixels per degree MOLA topography');
const elevation = (x, y) => grid.readInt16BE((w * y + ((x + w / 2) % w)) * 2);
const spacing = (Math.PI * 3389500) / h;
const slopes = Buffer.alloc(w * h * 3);
const channel = (v) => Math.max(0, Math.min(255, Math.round(128 + 240 * v)));
for (let y = 0; y < h; y++) {
  const east = spacing * Math.max(0.12, Math.sin((Math.PI * (y + 0.5)) / h));
  for (let x = 0; x < w; x++) {
    const i = 3 * (y * w + x);
    slopes[i] = slopes[i + 2] = channel((elevation(x + 1, y) - elevation(x - 1, y)) / (2 * east));
    slopes[i + 1] = channel((elevation(x, Math.max(0, y - 1)) - elevation(x, Math.min(h - 1, y + 1))) / (2 * spacing));
  }
}
encode('mars-slopes', rgb(w, slopes), 4096, 94);

// Synthetic regolith for targets with no spacecraft mosaic. Periodic
// multi-scale noise and overlapping bowl/rim profiles in longitude/latitude.
function regolith(seed, tint, count) {
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const width = 2048,
    height = width / 2;
  const field = new Float32Array(width * height);
  for (let n = 4; n <= height; n *= 2) {
    const knots = Float32Array.from({ length: 2 * n * (n + 1) }, () => random() - 0.5);
    const amplitude = 40 * (4 / n) ** 0.16;
    const at = (x, y) => knots[y * 2 * n + (x % (2 * n))];
    for (let i = 0; i < field.length; i++) {
      const u = ((i % width) * n) / height,
        v = (Math.floor(i / width) * n) / height;
      const x = Math.floor(u),
        y = Math.floor(v),
        a = u - x,
        b = v - y;
      field[i] +=
        amplitude *
        ((1 - b) * ((1 - a) * at(x, y) + a * at(x + 1, y)) + b * ((1 - a) * at(x, y + 1) + a * at(x + 1, y + 1)));
    }
  }
  for (let k = 0; k < count; k++) {
    const cx = random() * width,
      cy = (Math.acos(2 * random() - 1) * height) / Math.PI;
    const radius = 1.1 + random() ** 9 * (k < 25 ? 95 : 27);
    const depth = 10 + random() * 17;
    const cos = Math.max(0.15, Math.sin((Math.PI * cy) / height));
    const dx = Math.ceil((radius * 1.35) / cos);
    for (let y = Math.max(0, Math.floor(cy - radius * 1.35)); y < Math.min(height, cy + radius * 1.35); y++) {
      for (let x = Math.floor(cx) - dx; x <= cx + dx; x++) {
        const i = y * width + ((x + width) % width);
        const d = Math.hypot((x - cx) * cos, y - cy) / radius + 0.0013 * field[i];
        if (d > 1.35) continue;
        field[i] += depth * (0.65 * Math.exp(-(((d - 0.92) / 0.135) ** 2)) - Math.max(0, 1 - d * d));
      }
    }
  }
  // Blend a polar projection into the plate carrée field so crater
  // rims stay round and the meridians do not pinch at the rotation axis.
  for (let y = 0; y < height; y++) {
    const radius = Math.min(y, height - 1 - y);
    const blend = Math.min(1, Math.max(0, (radius - 64) / 96));
    if (blend === 1) continue;
    const t = blend * blend * (3 - 2 * blend);
    for (let x = 0; x < width; x++) {
      const angle = (Math.PI * 2 * x) / width;
      const u = (y < height / 2 ? width / 4 : width * 0.75) + radius * Math.cos(angle);
      const v = height / 2 + radius * Math.sin(angle);
      const i = Math.floor(u) + Math.floor(v) * width;
      const a = u - Math.floor(u),
        b = v - Math.floor(v);
      const sample =
        (1 - b) * (field[i] * (1 - a) + field[i + 1] * a) + b * (field[i + width] * (1 - a) + field[i + width + 1] * a);
      field[y * width + x] = sample * (1 - t) + t * field[y * width + x];
    }
  }
  const pixels = Buffer.alloc(field.length * 3);
  const slope = Buffer.alloc(pixels.length);
  for (let i = 0; i < field.length; i++) {
    const x = i % width;
    for (let j = 0; j < 3; j++)
      pixels[3 * i + j] = Math.min(255, Math.max(0, (139 + 0.89 * field[i] + 26 * (random() - 0.5)) * tint[j]));
    slope[i * 3] = slope[i * 3 + 2] = channel(
      (field[x === width - 1 ? i - width + 1 : i + 1] - field[x === 0 ? i + width - 1 : i - 1]) * 0.009,
    );
    slope[i * 3 + 1] = channel(((field[i - width] ?? 0) - (field[i + width] ?? 0)) * 0.009);
  }
  return [rgb(width, pixels), rgb(width, slope)];
}
for (const [id, seed, tint, count] of [
  ['pallas', 2, [0.81, 0.86, 0.93], 4300],
  ['psyche', 16, [1.15, 0.98, 0.78], 2700],
]) {
  const [color, slope] = regolith(seed, tint, count);
  encode(id, color, 2048, 83);
  encode(id + '-small', color, 512, 80);
  encode(id + '-slopes', slope, 2048, 87);
}
