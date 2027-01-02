import { paintMark, type Mark } from '../battle-art';

// The marks and the glow of a drive, drawn once and then only copied. A mark
// is up to thirty shapes, and a big fight has a hundred and fifty of them.

const kept = new Map<string, HTMLCanvasElement>();
function sprite(key: string, across: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  let canvas = kept.get(key);
  if (canvas) return canvas;
  // A zoom goes through many sizes. Nobody needs all of them for ever.
  if (kept.size > 400) kept.clear();
  canvas = document.createElement('canvas');
  const ratio = Math.min(2, globalThis.devicePixelRatio || 1);
  canvas.width = canvas.height = Math.ceil(across * ratio);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(ratio, ratio);
  ctx.translate(across / 2, across / 2);
  draw(ctx);
  kept.set(key, canvas);
  return canvas;
}

/** The mark of a class about the origin, with her bow to the right. */
export function stampMark(ctx: CanvasRenderingContext2D, model: Mark, color: string, pixels: number) {
  const size = Math.round(pixels);
  const across = size * 1.25 + 4;
  const image = sprite([model, color, size].join(), across, (c) => paintMark(c, model, color, size));
  ctx.drawImage(image, -across / 2, -across / 2, across, across);
}
/** A soft round light. */
export function stampGlow(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, radius: number) {
  const image = sprite('glow' + color, 64, (c) => {
    const light = c.createRadialGradient(0, 0, 0, 0, 0, 32);
    light.addColorStop(0, color);
    light.addColorStop(0.35, color + '66');
    light.addColorStop(1, color + '00');
    c.fillStyle = light;
    c.fillRect(-32, -32, 64, 64);
  });
  ctx.drawImage(image, x - radius, y - radius, 2 * radius, 2 * radius);
}
/** The flame behind a drive, which lies to the left of the origin. */
export function stampFlame(ctx: CanvasRenderingContext2D, color: string, length: number, wide: number) {
  const image = sprite('flame' + color, 64, (c) => {
    const light = c.createLinearGradient(32, 0, -32, 0);
    light.addColorStop(0, '#ffffff');
    light.addColorStop(0.16, color);
    light.addColorStop(1, color + '00');
    c.fillStyle = light;
    c.beginPath();
    c.moveTo(32, -9);
    c.quadraticCurveTo(10, -13, -32, 0);
    c.quadraticCurveTo(10, 13, 32, 9);
    c.fill();
  });
  ctx.drawImage(image, -length, -wide, length, 2 * wide);
}
