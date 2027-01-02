import { FIGHTER_RANGE, SORTIE_RANGE } from '../../../lib/flight/ranges';
import type { Vec3 } from '../../../lib/astro/kepler';
import type { PlotLayer } from '../types';
import { font, ink, shade } from '../theme';
import { ring } from './floor';

// How far things can reach: the carrier's close weapons, how far a fighter
// may go out, and the guns of the flight in hand.
export const reach: PlotLayer = {
  name: 'reach',
  paint(scene) {
    const { ctx, frame, air, chosen, taken, view, width, height } = scene;
    const home: Vec3 = [0, 0, 0];
    const rings: { metres: number; at: Vec3; color: string; name: string }[] = [];
    const add = (metres: number, at: Vec3, color: string, name: string) => {
      // Two that lie on one another are one line with two names.
      const same = rings.find((r) => r.at === at && Math.abs(r.metres / metres - 1) < 0.04);
      if (same) same.name += ' · ' + name.toLowerCase();
      else rings.push({ metres, at, color, name });
    };
    add(air.screen, home, ink.ship, 'Point defense');
    add(1000 * SORTIE_RANGE, home, ink.plan, 'Fighters turn back');
    if (chosen && !chosen.lead.held) add(1000 * FIGHTER_RANGE, chosen.lead.at, ink.ours, chosen.name + ' guns');
    ctx.font = font(11);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const { metres, at, color, name } of rings) {
      const size = frame.sizeAt([at[0] + metres, at[1], at[2]], metres);
      if (size < 26 || size > 1.35 * frame.rim + Math.hypot(width, height) * Number(frame.flat)) continue;
      ring(scene, metres, at);
      ctx.fillStyle = shade(color, 0.035);
      ctx.fill();
      ctx.setLineDash([2, 5]);
      ctx.strokeStyle = shade(color, 0.7);
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.setLineDash([]);
      // The name stands where the ring is highest on the screen, or beside that if something is there.
      const w = ctx.measureText(name).width + 10;
      for (const turn of [0, 0.35, -0.35, 0.7, -0.7]) {
        const a = Math.PI / 2 - view.yaw + turn;
        const p = frame.project([at[0] + metres * Math.cos(a), at[1] + metres * Math.sin(a), at[2]]);
        const box = { x: p.x - w / 2, y: p.y - 8, w, h: 16 };
        if (box.x < 4 || box.y < 4 || box.x + w > width - 4 || box.y > height - 20) continue;
        if (taken.some((b) => box.x < b.x + b.w && box.x + w > b.x && box.y < b.y + b.h && box.y + 16 > b.y)) continue;
        ctx.fillStyle = ink.plate;
        ctx.fillRect(box.x, box.y, w, 16);
        ctx.fillStyle = color;
        ctx.fillText(name, p.x, p.y + 0.5);
        taken.push(box);
        break;
      }
    }
  },
};
