import { plotDistance } from '../../vessel-battle';
import type { PlotLayer, PlotScene } from '../types';
import { font, ink } from '../theme';
import { ringStep } from '../view';

const turn = 2 * Math.PI;

/** A round line on a plane, as the tilted camera sees it. */
export function ring({ ctx, frame }: PlotScene, radius: number, [x, y, z]: readonly number[] = [0, 0, 0]) {
  const steps = Math.max(36, Math.min(144, Math.round(radius * frame.pixels * 0.5)));
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const a = (i * turn) / steps;
    const p = frame.project([x + radius * Math.cos(a), y + radius * Math.sin(a), z]);
    if (i) ctx.lineTo(p.x, p.y);
    else ctx.moveTo(p.x, p.y);
  }
}

// The plane the carrier flies in: rings at round distances and a bearing
// every thirty degrees. It fades out, so that the plot has no hard edge.
export const floor: PlotLayer = {
  name: 'floor',
  paint(scene) {
    const { ctx, frame, view, width, height, units } = scene;
    const far = Math.hypot(width, height) / 2 / frame.pixels + Math.hypot(view.center[0], view.center[1]);
    const step = ringStep(view.reach);
    const count = Math.min(14, Math.ceil(far / step));
    ctx.lineWidth = 1;
    for (let i = 1; i <= count; i++) {
      const fade = Math.max(0.12, 1 - i / (count + 1));
      ctx.globalAlpha = (i % 5 === 0 ? 0.75 : 0.45) * fade;
      ctx.strokeStyle = ink.floor;
      ring(scene, i * step);
      ctx.stroke();
    }
    const outer = count * step;
    for (let d = 0; d < 360; d += 30) {
      const a = (-d * Math.PI) / 180;
      const from = frame.project([step * Math.cos(a), step * Math.sin(a), 0]);
      const to = frame.project([outer * Math.cos(a), outer * Math.sin(a), 0]);
      const fade = ctx.createLinearGradient(from.x, from.y, to.x, to.y);
      fade.addColorStop(0, ink.floor);
      fade.addColorStop(1, ink.floor + '00');
      ctx.globalAlpha = d % 90 ? 0.22 : 0.5;
      ctx.strokeStyle = fade;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.font = font(11);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = ink.quiet;
    // The bearings stand on the largest ring that is whole on the screen.
    const rim = Math.max(1, Math.floor(view.reach / step)) * step;
    for (let d = 0; d < 360; d += 30) {
      const a = (-d * Math.PI) / 180;
      const p = frame.project([rim * Math.cos(a), rim * Math.sin(a), 0]);
      ctx.fillText(String(d).padStart(3, '0'), p.x, p.y);
      scene.taken.push({ x: p.x - 14, y: p.y - 8, w: 28, h: 16 });
    }
    for (let i = 1; i <= 4; i++) {
      const a = (-15 * Math.PI) / 180;
      const p = frame.project([i * step * Math.cos(a), i * step * Math.sin(a), 0]);
      const text = plotDistance(i * step, units);
      ctx.fillText(text, p.x, p.y);
      const w = ctx.measureText(text).width + 6;
      scene.taken.push({ x: p.x - w / 2, y: p.y - 8, w, h: 16 });
    }
  },
};
