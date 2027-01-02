import type { Vec3 } from '../../../lib/astro/kepler';
import { stampFlame, stampGlow, stampMark } from '../sprites';
import { font, isRound, ink, shade, trackInk } from '../theme';
import type { PlotMark } from '../layout';
import type { PlotLayer, PlotScene } from '../types';
import { swept } from './floor';

const turn = 2 * Math.PI;
/** Pixels across for the carrier: her own length once that is more than a mark. */
export const homeWidth = ({ air, frame }: Pick<PlotScene, 'air' | 'frame'>) =>
  Math.max(34, Math.min(170, air.carrier.length * frame.pixels));
/** Δv left over after the way home at which a flight is short, in m/s. */
export const shortOfFuel = 400;

/** How high she is: a stem down to the plane the carrier flies in. */
function stem({ ctx, frame, view, plane }: PlotScene, { lead, p, mine, hot }: PlotMark, color: string) {
  const foot = frame.project([lead.at[0], lead.at[1], plane]);
  if (Math.abs(foot.y - p.y) < 4) return;
  const round = isRound(lead);
  // Our own rounds cross half the plot and nobody asks how high they are.
  if (round && lead.friendly && !hot) return;
  const strong = mine || hot ? 0.75 : round ? 0.14 : 0.32;
  ctx.strokeStyle = shade(color, strong);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(foot.x, foot.y);
  ctx.stroke();
  if (round && !hot) return;
  ctx.beginPath();
  ctx.ellipse(foot.x, foot.y, 4, Math.max(1, 4 * Math.sin(view.pitch)), 0, 0, turn);
  ctx.stroke();
}
/** A line back to where she truly is, for a mark that had to make room. */
function leash(ctx: CanvasRenderingContext2D, { p, x, y, width }: PlotMark, color: string) {
  const d = Math.hypot(x - p.x, y - p.y);
  if (d < 5) return;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 1.8, 0, turn);
  ctx.fill();
  const k = Math.max(0, d - width * 0.5) / d;
  if (!k) return;
  ctx.strokeStyle = shade(color, 0.5);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + (x - p.x) * k, p.y + (y - p.y) * k);
  ctx.stroke();
}
/** An arc from the top, clockwise, for what is left of something. */
function gauge(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, part: number, color: string) {
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#ffffff1c';
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, turn);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, -turn / 4, -turn / 4 + turn * Math.max(0.02, part));
  ctx.stroke();
}

// Every contact stands on a stem over the floor, so that the eye can tell how
// high she is, and points where she will be in a minute if nobody burns.
export const tracks: PlotLayer = {
  name: 'tracks',
  paint(scene) {
    const { ctx, frame, air, now, still, hits, coarse, width: across, height } = scene;
    const all = scene.marks
      .filter(({ p }) => p.x > -60 && p.y > -60 && p.x < across + 60 && p.y < height + 60)
      .sort((a, b) => Number(!isRound(a.lead)) - Number(!isRound(b.lead)) || a.p.depth - b.p.depth);
    const least = coarse ? 24 : 18;
    for (const mark of all) stem(scene, mark, trackInk(mark.lead, mark.hot, mark.mine));
    for (const mark of all) {
      const { lead, members, p, x, y, width, mine, hot } = mark;
      const color = trackInk(lead, hot, mine);
      const round = isRound(lead);
      const way = frame.way(lead.at, lead.nose);
      leash(ctx, mark, color);
      // One mark stands for a flight that is a little apart. Each of them has a dot where she is.
      if (members.length > 1) {
        ctx.fillStyle = shade(color, round ? 0.5 : 0.8);
        for (const t of members) {
          if (t === lead) continue;
          const q = frame.project(t.at);
          if (Math.abs(q.x - x) + Math.abs(q.y - y) > width * 0.6) ctx.fillRect(q.x - 1.2, q.y - 1.2, 2.4, 2.4);
        }
      }

      const blur = Math.min(600, frame.sizeAt(lead.at, lead.error));
      if (!lead.friendly && (!round || hot) && blur > width * 0.7) {
        ctx.setLineDash([3, 4]);
        ctx.strokeStyle = shade(color, 0.5);
        ctx.fillStyle = shade(color, 0.05);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, blur, 0, turn);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (!round || hot) {
        const ahead = frame.project(lead.at.map((v, i) => v + 60 * lead.velocity[i]) as Vec3);
        const dx = ahead.x - p.x,
          dy = ahead.y - p.y;
        const size = Math.hypot(dx, dy);
        if (size > width * 0.6) {
          const cut = Math.min(1, 110 / size);
          if (lead.lost) ctx.setLineDash([2, 4]);
          ctx.strokeStyle = shade(color, 0.5);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + dx * cut, y + dy * cut);
          // A short bar across the end: there she is in a minute.
          if (cut === 1) {
            const [u, v] = [(-dy / size) * 3, (dx / size) * 3];
            ctx.moveTo(x + dx - u, y + dy - v);
            ctx.lineTo(x + dx + u, y + dy + v);
          }
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
      // The beam has just gone over her.
      const blip = lead.friendly || lead.lost ? 0 : swept(scene, p.x, p.y);
      if (blip > 0.06) {
        ctx.globalAlpha = blip * (round ? 0.35 : 0.6);
        stampGlow(ctx, color, x, y, width * 1.3);
        ctx.globalAlpha = 1;
      }
      if (mine || hot) {
        const beat = still ? 0 : 1.5 * Math.sin(now * 4);
        const radius = width * 0.66 + 6;
        const fuel = mine && scene.chosen ? scene.chosen.fuel : undefined;
        if (fuel !== undefined && members.some((t) => t.id === scene.chosen!.lead.id))
          gauge(ctx, x, y, radius, fuel, scene.chosen!.spare < shortOfFuel ? ink.round : color);
        else {
          // Four corners that close in on her.
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.75;
          ctx.beginPath();
          for (let i = 0; i < 4; i++) {
            const a = i * (turn / 4) + turn / 8;
            ctx.moveTo(x + (radius + beat) * Math.cos(a - 0.42), y + (radius + beat) * Math.sin(a - 0.42));
            ctx.arc(x, y, radius + beat, a - 0.42, a + 0.42);
          }
          ctx.stroke();
        }
      }
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(way);
      if (lead.burn > 0.06 && lead.kind !== 'Slug') {
        const flicker = still ? 1 : 0.86 + 0.14 * Math.sin(now * 31 + lead.id * 1.7);
        const long = width * (0.35 + 0.95 * lead.burn) * flicker;
        ctx.translate(-width * 0.42, 0);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.55 + 0.45 * lead.burn;
        stampFlame(ctx, lead.friendly ? '#9fe6ff' : ink.flame, long, width * 0.16);
        ctx.globalCompositeOperation = 'source-over';
        ctx.translate(width * 0.42, 0);
      }
      ctx.globalAlpha = lead.lost || lead.masked ? 0.6 : 1;
      if (lead.kind === 'Slug') {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-9, 0);
        ctx.lineTo(3, 0);
        ctx.stroke();
      } else stampMark(ctx, lead.model, color, width);
      ctx.restore();
      if (lead.kind === 'Ship' && lead.hull !== undefined && lead.hull < 100) {
        const w = width * 0.9;
        ctx.fillStyle = '#05080dcc';
        ctx.fillRect(x - w / 2 - 1, y + width * 0.5 + 1, w + 2, 5);
        ctx.fillStyle = color;
        ctx.fillRect(x - w / 2, y + width * 0.5 + 2, (w * lead.hull) / 100, 3);
      }
      if (members.length > 1) {
        const text = String(members.length);
        ctx.font = font(11, 650);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const bx = x + width * 0.52,
          by = y + width * 0.46;
        ctx.fillStyle = ink.plate;
        ctx.beginPath();
        ctx.roundRect(bx - 4 - 3.4 * text.length, by - 7, 8 + 6.8 * text.length, 14, 7);
        ctx.fill();
        ctx.fillStyle = color;
        ctx.fillText(text, bx, by + 0.5);
      }
      hits.push({
        x,
        y,
        radius: round && !coarse ? least - 4 : Math.max(least, width * 0.7),
        track: lead.id,
        flight: lead.flight,
      });
    }
    const home = frame.project([0, 0, 0]);
    const big = homeWidth(scene);
    const way = frame.way([0, 0, 0], air.carrier.nose);
    stampGlow(ctx, ink.ship, home.x, home.y, big * 0.9);
    ctx.save();
    ctx.translate(home.x, home.y);
    ctx.rotate(way);
    stampMark(ctx, air.carrier.model, ink.ship, big);
    ctx.restore();
    hits.push({ x: home.x, y: home.y, radius: 22, track: air.carrier.id });
  },
};
