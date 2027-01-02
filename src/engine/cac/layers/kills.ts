import { stampGlow } from '../sprites';
import { ink, shade } from '../theme';
import type { PlotLayer, PlotScene } from '../types';

const turn = 2 * Math.PI;
/** Seconds the cross of somebody who was lost stays on the plot. */
export const mourned = 6;
const burstLife = { Warhead: 0.9, Guns: 0.3, Stopped: 0.55 };

/** Take over what has just happened. It is shown by the clock on the wall, so
 * a loss can be read when the battle runs at ten times its speed. */
export function witness({ air, memory, seconds, still }: PlotScene) {
  for (const [id, loss] of memory.losses) if ((loss.age += seconds) > mourned) memory.losses.delete(id);
  for (const [key, burst] of memory.bursts)
    if ((burst.age += seconds) > burstLife[burst.how]) memory.bursts.delete(key);
  if (still) {
    memory.losses.clear();
    memory.bursts.clear();
    memory.told.clear();
  }
  const told = new Set<string>();
  for (const { id, at, name, friendly, kind } of air.kills) {
    const key = 'K' + id;
    told.add(key);
    if (!memory.told.has(key)) memory.losses.set(id, { at, name, friendly, big: kind === 'Ship', age: 0 });
  }
  if (!still)
    for (const { key, at, from, how, friendly } of air.hits) {
      told.add(key);
      if (!memory.told.has(key) && memory.bursts.size < 90) memory.bursts.set(key, { at, from, how, friendly, age: 0 });
    }
  memory.told = told;
  if (memory.losses.size || memory.bursts.size) memory.moving ||= !still;
}

// Hits, shots and losses: a tracer for the guns, a flash for a warhead, a puff
// for a round that was stopped, and a cross where somebody was lost.
export const kills: PlotLayer = {
  name: 'kills',
  paint({ ctx, frame, memory, still, close }) {
    ctx.globalCompositeOperation = 'lighter';
    for (const { at, from, how, friendly, age } of memory.bursts.values()) {
      const s = Math.min(1, age / burstLife[how]);
      const p = frame.project(at);
      const color = friendly ? ink.ourRound : ink.round;
      if (how === 'Guns') {
        if (!from) continue;
        const q = frame.project(from);
        const a = Math.max(0, s * 1.5 - 0.5),
          b = Math.min(1, s * 1.5);
        ctx.strokeStyle = shade(color, 0.85 * (1 - 0.5 * s));
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(q.x + (p.x - q.x) * a, q.y + (p.y - q.y) * a);
        ctx.lineTo(q.x + (p.x - q.x) * b, q.y + (p.y - q.y) * b);
        ctx.stroke();
        continue;
      }
      const big = how === 'Warhead' ? 26 : 12;
      ctx.globalAlpha = (1 - s) ** 2;
      stampGlow(ctx, how === 'Warhead' ? ink.flash : color, p.x, p.y, big * (0.6 + 0.6 * s));
      ctx.globalAlpha = 1;
      ctx.strokeStyle = shade(color, 0.8 * (1 - s));
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, big * (0.3 + s), 0, turn);
      ctx.stroke();
    }
    for (const { at, friendly, big, age } of memory.losses.values()) {
      const p = frame.project(at);
      const color = friendly ? ink.ours : ink.theirs;
      const size = (big ? 1.7 : 1) * (close ? 0.7 : 1);
      if (!still && age < 1.1) {
        const s = age / 1.1;
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = (1 - s) ** 1.6;
        stampGlow(ctx, ink.flash, p.x, p.y, size * (16 + 34 * Math.sqrt(s)));
        ctx.globalAlpha = 1;
        ctx.strokeStyle = shade(ink.flash, 0.9 * (1 - s));
        ctx.lineWidth = 2 * (1 - s) + 0.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, size * (6 + 38 * Math.sqrt(s)), 0, turn);
        ctx.stroke();
        ctx.beginPath();
        for (let i = 0; i < 7; i++) {
          const a = (i * turn) / 7 + p.x * 0.01;
          const [u, v] = [size * (8 + 30 * s), size * (12 + 46 * Math.sqrt(s))];
          ctx.moveTo(p.x + u * Math.cos(a), p.y + u * Math.sin(a));
          ctx.lineTo(p.x + v * Math.cos(a), p.y + v * Math.sin(a));
        }
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
      const fade = still ? 0.8 : Math.min(1, (mourned - age) / 2.5);
      const r = 5 * size;
      ctx.strokeStyle = shade(color, 0.9 * fade);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x - r, p.y - r);
      ctx.lineTo(p.x + r, p.y + r);
      ctx.moveTo(p.x + r, p.y - r);
      ctx.lineTo(p.x - r, p.y + r);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
  },
};
