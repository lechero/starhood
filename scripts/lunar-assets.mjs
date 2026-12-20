// Rebuild the /ship GPU textures from NASA's CGI Moon Kit (SVS 4720).
// node scripts/lunar-assets.mjs /path/to/kit   (requires ffmpeg and cwebp)
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const source = process.argv[2];
if (!source) throw new Error('Provide the folder containing the LROC color and LOLA height TIFFs.');
execFileSync('cwebp', ['-quiet', '-q', '87', join(source, 'lroc_color_poles_4k.tif'), '-o', 'public/moon-lroc.webp']);

execFileSync('cwebp', [
  '-quiet',
  '-q',
  '82',
  '-resize',
  '1024',
  '512',
  join(source, 'lroc_color_poles_4k.tif'),
  '-o',
  'public/moon-overview.webp',
]);

// Derive east and north slopes before quantization. One LOLA count is
// half a metre. Horizontal pixel spacing shrinks toward the poles.
const width = 4096,
  height = width / 2;
const field = execFileSync(
  'ffmpeg',
  [
    '-loglevel',
    'error',
    '-i',
    join(source, 'ldem_16_uint.tif'),
    '-vf',
    'scale=4096:2048:flags=lanczos',
    '-pix_fmt',
    'gray16le',
    '-f',
    'rawvideo',
    '-',
  ],
  { maxBuffer: width * height * 2 + 1024 },
);
if (field.length !== width * height * 2) throw new Error('Unexpected lunar grid size');
const h = (p) => field.readUInt16LE(2 * p);
const spacing = (Math.PI * 1737400) / height;
const encode = (slope) => Math.round(Math.max(0, Math.min(255, 128 + 240 * slope)));
const header = Buffer.from('P6\n' + width + ' ' + height + '\n255\n');
const rgb = Buffer.alloc(width * height * 3);
for (let y = 0; y < height; y++) {
  const east = spacing * Math.max(0.18, Math.sin((Math.PI * (y + 0.5)) / height));
  for (let x = 0; x < width; x++) {
    const p = y * width + x;
    const dx = (h(x === width - 1 ? p - width + 1 : p + 1) - h(x === 0 ? p + width - 1 : p - 1)) / (4 * east);
    const dy = (h(y ? p - width : p) - h(y === height - 1 ? p : p + width)) / (4 * spacing);
    // Opponent channels preserve high-frequency relief in WebP's luma.
    rgb[3 * p] = encode(dx);
    rgb[3 * p + 1] = encode(dy);
    rgb[3 * p + 2] = encode(dx);
  }
}
execFileSync('cwebp', ['-quiet', '-q', '91', '-m', '6', '-o', 'public/moon-slopes.webp', '--', '-'], {
  input: Buffer.concat([header, rgb]),
});
