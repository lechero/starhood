import { fbm } from './noise';

// Bake the dust and distant stars once, leaving the GPU free for the ships
// and atlas textures. Cabin motion translates this layer by a few pixels.
export function paintSky(canvas: HTMLCanvasElement) {
  let seed = 43;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const dust = document.createElement('canvas');
  const w = (dust.width = 960),
    h = (dust.height = 600);
  const ctx = dust.getContext('2d')!;
  const pixels = ctx.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const u = (i % w) / w,
      v = Math.floor(i / w) / h;
    const flow = fbm(u, v, 4, 3, 10, 4) - 0.5;
    const d = v + 0.56 * u - 0.66 + flow * 0.45;
    const band = Math.exp(-9 * d * d);
    const folds = fbm(u + flow * 0.2, v, 8, 6, 928, 7);
    const soot = fbm(u, v + folds * 0.16, 11, 11, 53, 6);
    const light = band * (0.25 + 4 * folds ** 3) * (0.4 + soot) * (1 + Math.exp(-80 * d * d));
    const violet = Math.max(0, 0.5 - u) * 2;
    const grain = rand() * 2.5;
    pixels.data[i * 4] = 2 + grain + light * (6 + 12 * violet);
    pixels.data[i * 4 + 1] = 5 + grain + light * (19 - violet * 11);
    pixels.data[i * 4 + 2] = 12 + grain + light * (34 + violet * 5);
    pixels.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
  canvas.width = w * 2;
  canvas.height = h * 2;
  const sky = canvas.getContext('2d')!;
  sky.drawImage(dust, 0, 0, w * 2, h * 2);
  sky.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6900; i++) {
    const x = rand() * w * 2,
      y = rand() * h * 2;
    const r = 0.33 + rand() ** 9 * 1.24;
    const color = ['#b2d8ff', '#a8bbfe', '#ffd6aa', '#d2f3ff'][i % 4];
    sky.fillStyle = color;
    sky.globalAlpha = 0.14 + 0.64 * rand();
    sky.beginPath();
    sky.arc(x, y, r, 0, Math.PI * 2);
    sky.fill();
    if (r > 1.3) {
      const size = i % 5 ? 7 : 19;
      const halo = sky.createRadialGradient(x, y, 0, x, y, size);
      halo.addColorStop(0, color);
      halo.addColorStop(0.18, color + '50');
      halo.addColorStop(1, color + '00');
      sky.fillStyle = halo;
      sky.fillRect(x - size, y - size, size * 2, size * 2);
    }
  }
}
