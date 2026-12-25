import { shipModel, hullKey, type HullMesh } from '../lib/flight/ship-model';
import type { VisibleDesign as Design } from '../lib/flight/ship-model';

// Small orthographic renders of the actual flight mesh. Use a depth buffer
// instead of spinning up WebGL contexts for each ship on the chart.
export function renderHull(canvas: HTMLCanvasElement, model: HullMesh, yaw: number, elevation: number) {
  const { width: w, height: h } = canvas;
  const c = canvas.getContext('2d')!;
  const image = c.createImageData(w, h);
  const pixels = image.data;
  const depth = new Float32Array(w * h).fill(-Infinity);
  const { vertices, colors } = model;
  const sin = Math.sin(yaw),
    cos = Math.cos(yaw),
    up = Math.sin(elevation),
    tilt = Math.cos(elevation);
  const span = 242 * Math.abs(sin) + 112 * Math.abs(cos);
  const scale =
    Math.min(w / (242 * Math.abs(cos) + 112 * Math.abs(sin)), h / (span * Math.abs(up) + 68 * Math.abs(tilt))) * 0.97;
  const p = new Float32Array(vertices.length);
  for (let i = 0; i < p.length; i += 3) {
    const x = vertices[i],
      y = vertices[i + 1],
      z = vertices[i + 2];
    const v = x * sin + y * cos;
    p[i] = w / 2 + scale * (x * cos - y * sin);
    p[i + 1] = h / 2 - scale * (v * up + z * tilt);
    p[i + 2] = z * up - v * tilt;
  }
  // The hull is lit from its normals: a key from the upper left of the
  // picture and a little fill, with its lamps left bright.
  const { normals, glow } = model;
  const lit = new Float32Array(vertices.length / 3);
  for (let i = 0; i < lit.length; i++) {
    const x = normals[3 * i],
      y = normals[3 * i + 1],
      z = normals[3 * i + 2];
    const v = x * sin + y * cos;
    let across = x * cos - y * sin,
      rise = v * up + z * tilt,
      toward = z * up - v * tilt;
    // Whichever face of the plate is turned to the viewer is the lit one.
    if (toward < 0) {
      across = -across;
      rise = -rise;
      toward = -toward;
    }
    const key = Math.max(0, -0.42 * across + 0.5 * rise + 0.76 * toward);
    lit[i] = 0.34 + 0.86 * key + 0.1 * Math.max(0, across) + glow[i];
  }
  for (let i = 0; i < p.length; i += 9) {
    const ax = p[i],
      ay = p[i + 1],
      az = p[i + 2];
    const bx = p[i + 3] - ax,
      by = p[i + 4] - ay,
      bz = p[i + 5] - az;
    const cx = p[i + 6] - ax,
      cy = p[i + 7] - ay,
      cz = p[i + 8] - az;
    const area = bx * cy - cx * by;
    if (Math.abs(area) < 0.001) continue;
    const color = colors[i / 9];
    const left = Math.max(0, Math.floor(ax + Math.min(0, bx, cx))),
      right = Math.min(w, Math.ceil(ax + Math.max(0, bx, cx)));
    const top = Math.max(0, Math.floor(ay + Math.min(0, by, cy))),
      bottom = Math.min(h, Math.ceil(ay + Math.max(0, by, cy)));
    for (let y = top; y < bottom; y++)
      for (let x = left; x < right; x++) {
        const u = ((x + 0.5 - ax) * cy - (y + 0.5 - ay) * cx) / area;
        const v = ((y + 0.5 - ay) * bx - (x + 0.5 - ax) * by) / area;
        if (u < 0 || v < 0 || u + v > 1) continue;
        const z = az + u * bz + v * cz,
          index = y * w + x;
        if (z < depth[index]) continue;
        depth[index] = z;
        const t = i / 3,
          light = lit[t] + u * (lit[t + 1] - lit[t]) + v * (lit[t + 2] - lit[t]);
        pixels[4 * index] = Math.min(255, (color >> 16) * light);
        pixels[4 * index + 1] = Math.min(255, ((color >> 8) & 255) * light);
        pixels[4 * index + 2] = Math.min(255, (color & 255) * light);
        pixels[4 * index + 3] = 255;
      }
  }
  c.putImageData(image, 0, 0);
}

const sprites = new Map<string, HTMLCanvasElement>();
export function hullSprite(design: Design, accent = '#74e8ff', closeUp = false) {
  const detail = closeUp ? 'display' : 'symbol';
  const key = hullKey(design, accent, detail);
  let canvas = sprites.get(key);
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.width = closeUp ? 512 : 240;
    canvas.height = canvas.width / 2;
    renderHull(canvas, shipModel(design, accent, detail), 0, Math.PI / 2);
    if (sprites.size >= 64) sprites.delete(sprites.keys().next().value!);
    sprites.set(key, canvas);
  }
  return canvas;
}

export function paintHull(
  c: CanvasRenderingContext2D,
  design: Design,
  accent: string,
  x: number,
  y: number,
  angle: number,
  size: number,
  closeUp = false,
) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.drawImage(hullSprite(design, accent, closeUp), -size / 2, -size / 4, size, size / 2);
  c.restore();
}
