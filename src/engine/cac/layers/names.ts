import { plotDistance } from '../../vessel-battle';
import { font, ink, isRound, trackInk } from '../theme';
import type { AirTrack, PlotLayer } from '../types';
import { bundles, markWidth } from './tracks';

// A name beside each mark, where nothing else stands. The flight in hand
// and the contact in question come first, and what finds no room goes without.
export const names: PlotLayer = {
  name: 'names',
  paint(scene) {
    const { ctx, frame, air, view, chosen, marked, taken, hits, units, width, height } = scene;
    const first = (t: AirTrack) =>
      Number(t.id === marked?.id) * 8 +
      Number(!!chosen && t.flight === chosen.id) * 4 +
      Number(!t.friendly && !isRound(t)) * 2 +
      Number(!isRound(t));
    const list = bundles(scene).sort((a, b) => first(b.lead) - first(a.lead));
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    const told = new Set<string>();
    for (const { key, lead } of list) {
      if (told.has(key)) continue;
      const p = frame.project(lead.at);
      if (p.x < 0 || p.y < 0 || p.x > width || p.y > height) continue;
      const flight = air.flights.find((f) => f.id === lead.flight);
      const group = air.groups.find((g) => g.id === lead.group);
      const name = flight?.name ?? group?.name ?? lead.name;
      const detail = lead.friendly ? '' : plotDistance(lead.range, units);
      ctx.font = font(12, 600);
      const head = ctx.measureText(name).width;
      ctx.font = font(11);
      const w = head + (detail ? ctx.measureText(detail).width + 8 : 0) + 14;
      const gap = markWidth(lead, view.reach) * 0.7 + 8;
      const color = trackInk(lead, lead.id === marked?.id, !!chosen && lead.flight === chosen.id);
      const spots = [
        [p.x + gap, p.y - 10],
        [p.x - gap - w, p.y - 10],
        [p.x - w / 2, p.y - gap - 20],
        [p.x - w / 2, p.y + gap],
        [p.x + gap, p.y - 34],
        [p.x - gap - w, p.y + 14],
      ];
      const spot = spots.find(
        ([x, y]) =>
          x > 2 &&
          y > 2 &&
          x + w < width - 2 &&
          y + 20 < height - 2 &&
          !taken.some((b) => x < b.x + b.w && x + w > b.x && y < b.y + b.h && y + 20 > b.y),
      );
      if (!spot) continue;
      told.add(key);
      const [x, y] = spot;
      ctx.fillStyle = ink.plate;
      ctx.beginPath();
      ctx.roundRect(x, y, w, 20, 5);
      ctx.fill();
      ctx.font = font(12, 600);
      ctx.fillStyle = color;
      ctx.fillText(name, x + 7, y + 10.5);
      if (detail) {
        ctx.font = font(11);
        ctx.fillStyle = ink.text;
        ctx.fillText(detail, x + head + 15, y + 10.5);
      }
      taken.push({ x, y, w, h: 20 });
      hits.push({ x: x + w / 2, y: y + 10, radius: Math.min(w / 2, 40), track: lead.id, flight: lead.flight });
    }
  },
};
