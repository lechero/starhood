import type { PlotLayer, PlotScene } from './types';
import { plotFrame } from './view';
import { floor } from './layers/floor';
import { names } from './layers/names';
import { orders } from './layers/orders';
import { reach } from './layers/reach';
import { tracks } from './layers/tracks';
import { weapons } from './layers/weapons';

/** What the plot is painted from, the farthest first. */
export const layers: PlotLayer[] = [floor, reach, weapons, orders, tracks, names];

/** Paint the plot on a canvas and say what on it answers a tap. */
export function paintPlot(
  canvas: HTMLCanvasElement,
  scene: Omit<PlotScene, 'ctx' | 'frame' | 'hits' | 'taken'>,
): PlotScene['hits'] {
  const { width, height } = scene;
  const ctx = canvas.getContext('2d');
  if (!ctx || !width || !height) return [];
  const ratio = Math.min(2, globalThis.devicePixelRatio || 1);
  const w = Math.round(width * ratio),
    h = Math.round(height * ratio);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  const whole: PlotScene = { ...scene, ctx, frame: plotFrame(width, height, scene.view), hits: [], taken: [] };
  for (const layer of layers) {
    ctx.save();
    layer.paint(whole);
    ctx.restore();
  }
  return whole.hits;
}
