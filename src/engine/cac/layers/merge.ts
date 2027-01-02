import { plotDistance } from '../../vessel-battle';
import { findKnot, freshMemory, pace } from '../layout';
import { font, ink, shade } from '../theme';
import type { Box, PlotScene } from '../types';
import { closeUp, ringStep, type PlotView } from '../view';
import { scaleBar } from './floor';

/** Where the close-up lies: the lower left of the free part, and small enough to leave the rest. */
export function insetBox({ free }: Pick<PlotScene, 'free'>): Box {
  // A phone that is held upright has height to spare.
  const w = Math.round(Math.max(118, Math.min(280, free.w * (free.h > 1.1 * free.w ? 0.52 : 0.36))));
  const h = Math.round(Math.max(96, Math.min(w * 0.8, free.h * 0.42)));
  return { x: free.x + 8, y: free.y + free.h - h - 8, w, h };
}
const head = 20;

/** Follow the fight that needs a close-up. True while there is one to draw. */
export function watchKnot(scene: PlotScene) {
  const { memory, marks, seconds, view, frame } = scene;
  const found = findKnot(marks, frame, memory.knot?.ids);
  const box = insetBox(scene);
  let { knot } = memory;
  if (found) {
    const members = found.flatMap((m) => m.members);
    const { center, reach } = closeUp(
      view,
      members.map((t) => t.at),
    );
    // Zoomed in on it already, the plot itself is the close-up.
    const worth = 0.44 * Math.min(box.w, box.h) > 1.7 * frame.sizeAt(center, reach);
    if (!knot && worth) {
      knot = memory.knot = { ids: new Map(), center, reach, idle: 0, shown: 0, memory: freshMemory() };
    }
    if (knot) {
      // It flies with the fight, however fast the clock runs. Only what is left of the way is smooth.
      const stayed = members.filter((t) => knot!.ids.has(t.id));
      const gone = [0, 1, 2].map((i) => stayed.reduce((sum, t) => sum + t.at[i] - knot!.ids.get(t.id)![i], 0));
      knot.center = knot.center.map((x, i) => x + gone[i] / Math.max(1, stayed.length)) as typeof center;
      knot.ids = new Map(members.map((t) => [t.id, t.at]));
      const part = pace(seconds, 3);
      // Jump to another fight, glide along with this one.
      const far = Math.hypot(...center.map((x, i) => x - knot!.center[i])) > 3 * (reach + knot.reach);
      knot.center = far ? center : (knot.center.map((x, i) => x + (center[i] - x) * part) as typeof center);
      knot.reach = far ? reach : Math.exp(Math.log(knot.reach) + Math.log(reach / knot.reach) * part);
      knot.idle = worth ? 0 : knot.idle + seconds;
    }
  } else if (knot) knot.idle += seconds || 9;
  if (!knot) return false;
  const gone = knot.idle > 1.5;
  knot.shown += (Number(!gone) - knot.shown) * pace(seconds, 7);
  if (knot.idle || Math.abs(knot.shown - Number(!gone)) > 0.01) memory.moving = true;
  if (gone && knot.shown < 0.03) {
    memory.knot = undefined;
    return false;
  }
  return true;
}

/** Draw the close-up with the plot's own layers, to scale. */
export function paintInset(scene: PlotScene, box: Box, paint: (inner: PlotScene) => void) {
  const { ctx, view, memory, units, frame, width, height } = scene;
  const knot = memory.knot!;
  const { shown } = knot;
  // The piece of the wide plot it shows, and two lines to it.
  const p = frame.project(knot.center);
  const size = Math.max(16, Math.min(90, frame.sizeAt(knot.center, knot.reach)));
  ctx.globalAlpha = shown;
  if (p.x > 0 && p.y > 0 && p.x < width && p.y < height) {
    ctx.strokeStyle = shade(ink.plan, 0.75);
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, size, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = shade(ink.plan, 0.35);
    ctx.beginPath();
    for (const corner of [
      { x: box.x + box.w, y: box.y },
      { x: box.x + box.w, y: box.y + box.h },
    ]) {
      const d = Math.hypot(corner.x - p.x, corner.y - p.y);
      if (d < size + 4) continue;
      ctx.moveTo(p.x + ((corner.x - p.x) * size) / d, p.y + ((corner.y - p.y) * size) / d);
      ctx.lineTo(corner.x, corner.y);
    }
    ctx.stroke();
  }
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.w, box.h, 12);
  ctx.fillStyle = '#080d14f2';
  ctx.fill();
  ctx.clip();
  ctx.translate(box.x, box.y);
  const inner: PlotView = { ...view, follow: undefined, near: undefined, center: knot.center, reach: knot.reach };
  const free = { x: 4, y: head + 2, w: box.w - 8, h: box.h - head - 6 };
  const hits: PlotScene['hits'] = [];
  paint({
    ...scene,
    width: box.w,
    height: box.h,
    view: inner,
    memory: knot.memory,
    free,
    covered: [],
    taken: [],
    hits,
  });
  if (knot.memory.moving) memory.moving = true;
  ctx.fillStyle = '#0d131cd9';
  ctx.fillRect(0, 0, box.w, head);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = font(11, 600);
  ctx.fillStyle = ink.plan;
  ctx.fillText('Close-up', 9, head / 2 + 0.5);
  const step = ringStep(knot.reach);
  const wide = (step * Math.min(box.w, box.h) * 0.44) / knot.reach;
  scaleBar(ctx, plotDistance(step, units), wide, box.w - 9, head / 2);
  ctx.restore();
  ctx.strokeStyle = shade(ink.plan, 0.6);
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.w, box.h, 12);
  ctx.stroke();
  ctx.globalAlpha = 1;
  // What the close-up lies on does not answer any more, and what is in it does.
  const inside = (h: { x: number; y: number }) =>
    h.x > box.x && h.x < box.x + box.w && h.y > box.y && h.y < box.y + box.h;
  const kept = scene.hits.filter((h) => !inside(h));
  scene.hits.length = 0;
  scene.hits.push(...kept);
  for (const h of hits)
    if (h.x > 0 && h.y > head && h.x < box.w && h.y < box.h) scene.hits.push({ ...h, x: h.x + box.x, y: h.y + box.y });
  const middle = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
  scene.hits.push({ ...middle, radius: Math.min(box.w, box.h) / 2, handle: 'close-up', behind: true });
}
