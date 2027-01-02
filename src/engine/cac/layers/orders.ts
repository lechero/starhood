import type { Vec3 } from '../../../lib/astro/kepler';
import { ink } from '../theme';
import type { PlotLayer } from '../types';

// Who was sent where: a line from each flight to whom she is after or whom
// she guards, and a brighter one for the order that waits to be sent.
export const orders: PlotLayer = {
  name: 'orders',
  paint({ ctx, frame, air, chosen, plan, now, still }) {
    const place = (id?: number): Vec3 | undefined =>
      id === air.carrier.id ? [0, 0, 0] : air.tracks.find((t) => t.id === id)?.at;
    const line = (from: Vec3, to: Vec3, color: string, width: number, dash: number[]) => {
      const a = frame.project(from),
        b = frame.project(to);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.setLineDash(dash);
      ctx.lineDashOffset = still ? 0 : -now * 18;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineDashOffset = 0;
    };
    for (const flight of air.flights) {
      const to = place(flight.order?.target);
      if (!to || (plan && flight.id === plan.flight)) continue;
      const attack = flight.order!.kind === 'Attack';
      line(flight.lead.at, to, (attack ? ink.theirs : ink.ours) + (flight === chosen ? 'd0' : '55'), 1.25, [7, 6]);
    }
    if (!plan) return;
    const flight = air.flights.find((f) => f.id === plan.flight);
    const to = plan.at ?? place(plan.target);
    if (flight && to) line(flight.lead.at, to, plan.blocked ? ink.lost : ink.plan, 2.5, [10, 7]);
  },
};
