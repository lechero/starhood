import { isRound, shade, trackInk } from '../theme';
import type { PlotLayer } from '../types';

const bands = 4;
// Where everybody has been. The path fades towards its old end, in a few
// steps, because a stroke for every sample would cost more than all the rest.
export const trails: PlotLayer = {
  name: 'trails',
  paint({ ctx, frame, marks, width, height }) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const { lead, p, mine, hot } of marks) {
      if (lead.kind === 'Slug' || p.x < -200 || p.y < -200 || p.x > width + 200 || p.y > height + 200) continue;
      const round = isRound(lead);
      const path = lead.trail(round ? 12 : 26);
      if (path.length < 2) continue;
      const color = trackInk(lead, hot, mine);
      const points = path.map((at) => frame.project(at));
      points.push(p);
      // The newest legs win. A trail no longer than the mark says nothing.
      const [old] = points;
      if (Math.abs(old.x - p.x) + Math.abs(old.y - p.y) < 6) continue;
      const strong = lead.lost ? 0.3 : mine || hot ? 0.95 : round ? 0.75 : 0.55;
      const legs = points.length - 1;
      for (let b = 0; b < bands; b++) {
        const from = Math.floor((b * legs) / bands),
          to = Math.floor(((b + 1) * legs) / bands);
        if (to <= from) continue;
        const s = (b + 1) / bands;
        ctx.strokeStyle = shade(color, strong * s * s);
        ctx.lineWidth = (mine || hot ? 2.4 : 1.7) * (0.45 + 0.55 * s);
        ctx.beginPath();
        ctx.moveTo(points[from].x, points[from].y);
        for (let i = from + 1; i <= to; i++) ctx.lineTo(points[i].x, points[i].y);
        ctx.stroke();
      }
    }
  },
};
