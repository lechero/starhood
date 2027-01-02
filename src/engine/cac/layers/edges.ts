import { plotDistance } from '../../vessel-battle';
import { font, ink, shade } from '../theme';
import type { AirTrack, Box, PlotLayer } from '../types';
import type { Vec3 } from '../../../lib/astro/kepler';

const inset = 24;
// Who is off the plot, at the edge she is beyond. A tap goes there.
export const edges: PlotLayer = {
  name: 'edges',
  paint({ ctx, frame, air, free, units, hits, taken, marked, chosen, coarse, covered, width, height }) {
    const middle = { x: free.x + free.w / 2, y: free.y + free.h / 2 };
    const half = { x: free.w / 2 - inset, y: free.h / 2 - inset };
    if (half.x < 40 || half.y < 40) return;
    const list: { at: Vec3; lead: AirTrack; color: string; first: boolean }[] = [];
    for (const g of air.groups)
      if (g.kind !== 'Ordnance')
        list.push({ at: g.at, lead: g.members[0], color: ink.theirs, first: marked?.group === g.id });
    for (const f of air.flights)
      if (!f.lead.held) list.push({ at: f.lead.at, lead: f.lead, color: ink.ours, first: f.id === chosen?.id });
    list.push({ at: [0, 0, 0], lead: { id: air.carrier.id } as AirTrack, color: ink.ship, first: false });
    list.sort((a, b) => Number(b.first) - Number(a.first));
    const used: { x: number; y: number }[] = [];
    const told: Box[] = [];
    const words: { x: number; y: number; text: string }[] = [];
    for (const { at, lead, color } of list) {
      const p = frame.project(at);
      const on = p.x > 4 && p.y > 4 && p.x < width - 4 && p.y < height - 4;
      if (on && !covered.some((b) => p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h)) continue;
      const dx = p.x - middle.x,
        dy = p.y - middle.y;
      const k = Math.min(half.x / Math.max(1e-6, Math.abs(dx)), half.y / Math.max(1e-6, Math.abs(dy)));
      if (k >= 1) continue;
      const x = middle.x + dx * k,
        y = middle.y + dy * k;
      if (used.some((u) => Math.hypot(u.x - x, u.y - y) < 40)) continue;
      used.push({ x, y });
      const way = Math.atan2(dy, dx);
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = ink.plate;
      ctx.strokeStyle = shade(color, 0.55);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, 2 * Math.PI);
      ctx.fill();
      ctx.stroke();
      ctx.rotate(way);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(7, 0);
      ctx.lineTo(-4, -5);
      ctx.lineTo(-1.5, 0);
      ctx.lineTo(-4, 5);
      ctx.fill();
      ctx.restore();
      told.push({ x: x - 13, y: y - 13, w: 26, h: 26 });
      if (lead.id !== air.carrier.id) words.push({ x, y, text: plotDistance(Math.hypot(...at), units) });
      hits.push({ x, y, radius: coarse ? 24 : 18, track: lead.id, flight: lead.flight, handle: 'go' });
    }
    // A distance stands on the side of the middle. Where something has that
    // place it goes to the other side, and with no room it stays away.
    ctx.font = font(11);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    for (const { x, y, text } of words) {
      const w = ctx.measureText(text).width + 8;
      const plate = (left: boolean): Box => ({ x: left ? x - 13 - w : x + 13, y: y - 8, w, h: 16 });
      const open = (b: Box) =>
        b.x > 2 &&
        b.x + b.w < width - 2 &&
        ![...told, ...covered].some((o) => b.x < o.x + o.w && b.x + b.w > o.x && b.y < o.y + o.h && b.y + b.h > o.y);
      const side = [x > middle.x, x <= middle.x].map(plate).find(open);
      if (!side) continue;
      ctx.fillStyle = ink.plate;
      ctx.beginPath();
      ctx.roundRect(side.x, side.y, side.w, side.h, 4);
      ctx.fill();
      ctx.fillStyle = ink.text;
      ctx.fillText(text, side.x + 4, y);
      told.push(side);
    }
    taken.push(...told);
  },
};
