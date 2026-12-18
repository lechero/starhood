import { TAU } from '../lib/astro/constants';

// A repeatable, illustrative lunar surface. Vary basin size and depth
// before projecting them so they foreshorten as they reach the limb.
export function lunarSurface() {
  const tile = document.createElement('canvas');
  tile.width = 768;
  tile.height = 384;
  const ctx = tile.getContext('2d')!;
  let seed = 147;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  ctx.fillStyle = '#cecac6';
  ctx.fillRect(0, 0, tile.width, tile.height);
  for (let i = 0; i < 1800; i++) {
    const x = random() * tile.width,
      y = random() * tile.height;
    const basin = i < 80;
    const r = basin ? 16 + random() * 42 : 1 + random() ** 5 * 12;
    const shade = ctx.createRadialGradient(x - r * 0.16, y - r * 0.16, 0, x, y, r);
    shade.addColorStop(0, basin ? '#3f404e80' : '#42435355');
    shade.addColorStop(0.66, basin ? '#5553614a' : '#5f606755');
    if (!basin) shade.addColorStop(0.83, '#fff9e887');
    shade.addColorStop(1, '#c7c7c700');
    ctx.fillStyle = shade;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  const image = ctx.getImageData(0, 0, tile.width, tile.height);
  for (let i = 0; i < image.data.length; i += 4) {
    const value = (random() - 0.5) * 55;
    for (let j = 0; j < 3; j++) image.data[i + j] += value;
  }
  ctx.putImageData(image, 0, 0);
  return tile;
}

/** Cache the orthographic projection and lighting. Rotation only shifts
 * texture columns, with no new geometry or canvas readback per frame. */
export function createGlobe(texture: HTMLImageElement | HTMLCanvasElement, size: number, lunar = false) {
  const sphere = document.createElement('canvas'),
    source = document.createElement('canvas');
  sphere.width = sphere.height = size;
  source.width = Math.min(texture.width, size * 5);
  source.height = source.width / 2;
  const src = source.getContext('2d')!,
    ctx = sphere.getContext('2d')!;
  src.drawImage(texture, 0, 0, source.width, source.height);
  const pixels = src.getImageData(0, 0, source.width, source.height).data;
  const image = ctx.createImageData(size, size);
  const columns = new Uint16Array(size * size);
  const rows = new Uint32Array(size * size);
  const lights = new Float32Array(size * size);
  const rims = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) {
    const x = (2 * ((i % size) + 0.5)) / size - 1,
      y = 1 - (2 * (Math.floor(i / size) + 0.5)) / size;
    const z = Math.sqrt(1 - x * x - y * y);
    if (!Number.isFinite(z)) continue;
    const u = (0.535 + Math.atan2(x, z) / TAU) % 1,
      v = 0.5 - Math.asin(y) / Math.PI;
    columns[i] = Math.floor(u * source.width);
    rows[i] = Math.floor(v * source.height) * source.width;
    const sun = Math.max(0, -0.75 * x + 0.45 * y + 0.45 * z);
    lights[i] = 0.105 + 1.12 * Math.sqrt(sun);
    rims[i] = (1 - z) ** 3 * (0.5 + sun) * (lunar ? 0.12 : 1);
    image.data[4 * i + 3] = 255;
  }
  let previous = -1;
  return (turns = 0) => {
    const w = source.width;
    const shift = Math.floor((turns - Math.floor(turns)) * w);
    if (shift === previous) return sphere;
    previous = shift;
    const data = image.data;
    for (let i = 0; i < columns.length; i++) {
      const light = lights[i];
      if (!light) continue;
      const p = 4 * (rows[i] + ((columns[i] + shift) % w));
      const rim = rims[i];
      data[i * 4] = pixels[p] * light * (lunar ? 1 : 0.87) + rim * 70 + 2;
      data[i * 4 + 1] = pixels[p + 1] * light + rim * 167 + 7;
      data[i * 4 + 2] = pixels[p + 2] * light + rim * 245 + (lunar ? 12 : 20);
    }
    ctx.putImageData(image, 0, 0);
    return sphere;
  };
}
