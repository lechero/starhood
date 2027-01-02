import { FIGHTER_RANGE, SORTIE_RANGE } from '../../../lib/flight/ranges';
import type { PlotLayer } from '../types';
import { font, ink } from '../theme';
import { ring } from './floor';

// How far things can reach: the carrier's close weapons, how far a fighter
// may go out, and the guns of the flight in hand.
export const reach: PlotLayer = {
  name: 'reach',
  paint(scene) {
    const { ctx, frame, air, chosen, taken } = scene;
    const rings: [metres: number, at: readonly number[], color: string, name: string][] = [
      [air.screen, [0, 0, 0], ink.ship, 'Point defense'],
      [1000 * SORTIE_RANGE, [0, 0, 0], ink.plan, 'Fighters turn back'],
    ];
    if (chosen && !chosen.lead.held) rings.push([1000 * FIGHTER_RANGE, chosen.lead.at, ink.ours, 'Guns']);
    ctx.font = font(11);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const [metres, at, color, name] of rings) {
      const size = metres * frame.pixels;
      if (size < 26 || size > 4000) continue;
      ring(scene, metres, at);
      ctx.fillStyle = color + '0b';
      ctx.fill();
      ctx.setLineDash([6, 5]);
      ctx.strokeStyle = color + 'a0';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.setLineDash([]);
      // The far side of the ring, which is the top of it on the screen.
      const { yaw } = scene.view;
      const p = frame.project([at[0] + metres * Math.sin(yaw), at[1] + metres * Math.cos(yaw), at[2]]);
      const w = ctx.measureText(name).width + 10;
      if (taken.some((b) => p.x - w / 2 < b.x + b.w && p.x + w / 2 > b.x && Math.abs(p.y - b.y - b.h / 2) < 16))
        continue;
      ctx.fillStyle = ink.plate;
      ctx.fillRect(p.x - w / 2, p.y - 8, w, 16);
      ctx.fillStyle = color;
      ctx.fillText(name, p.x, p.y);
      taken.push({ x: p.x - w / 2, y: p.y - 8, w, h: 16 });
    }
  },
};
