import type { Vec3 } from '../../../lib/astro/kepler';
import { paintMark } from '../../battle-art';
import { isRound, ink, trackInk } from '../theme';
import type { AirTrack, PlotLayer, PlotScene } from '../types';

/** Pixels across for a mark. They are larger than life at every zoom. */
export function markWidth(t: Pick<AirTrack, 'kind' | 'model'>, reach: number, chosen = false) {
  const near = reach < 30_000 ? 1.7 : reach < 250_000 ? 1.35 : reach < 2_000_000 ? 1.12 : 1;
  const base = t.kind === 'Ship' ? 24 : t.kind === 'Slug' ? 7 : isRound(t) ? 10 : 16;
  return base * near * (chosen ? 1.2 : 1);
}
/** Which way a direction points on the screen. */
export function heading({ frame, view }: PlotScene, at: Vec3, nose: Vec3) {
  const a = frame.project(at);
  const step = view.reach * 0.05;
  const b = frame.project([at[0] + nose[0] * step, at[1] + nose[1] * step, at[2] + nose[2] * step]);
  return Math.atan2(b.y - a.y, b.x - a.x);
}

/** Those who fly together and would hide one another are drawn as one mark. */
export function bundles(scene: PlotScene) {
  const { air, frame, marked } = scene;
  const sets = new Map<string, AirTrack[]>();
  for (const t of air.tracks) {
    const key = t.flight ?? t.group ?? 'T' + t.id;
    const list = sets.get(key);
    if (list) list.push(t);
    else sets.set(key, [t]);
  }
  return [...sets].flatMap(([key, list]) => {
    const lead = list.find((t) => t.id === marked?.id) ?? list[0];
    const middle = frame.project(lead.at);
    const wide = Math.max(
      ...list.map((t) => {
        const p = frame.project(t.at);
        return Math.hypot(p.x - middle.x, p.y - middle.y);
      }),
    );
    return wide < 20 ? [{ key, lead, members: list }] : list.map((t) => ({ key, lead: t, members: [t] }));
  });
}

// Every contact stands on a stem over the floor, so that the eye can tell
// how high she is. Behind her is where she was, and ahead where she will be
// in a minute if nobody burns.
export const tracks: PlotLayer = {
  name: 'tracks',
  paint(scene) {
    const { ctx, frame, air, view, chosen, marked, now, still, hits } = scene;
    const all = bundles(scene).map((b) => ({ ...b, p: frame.project(b.lead.at) }));
    all.sort((a, b) => a.p.depth - b.p.depth);
    for (const { lead, members, p } of all) {
      if (p.x < -60 || p.y < -60 || p.x > scene.width + 60 || p.y > scene.height + 60) continue;
      const mine = !!chosen && lead.flight === chosen.id;
      const hot = members.some((t) => t.id === marked?.id);
      const color = trackInk(lead, hot, mine);
      const width = markWidth(lead, view.reach, mine || hot);
      const foot = frame.project([lead.at[0], lead.at[1], 0]);
      ctx.strokeStyle = color + (isRound(lead) ? '40' : '66');
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(foot.x, foot.y);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(foot.x, foot.y, 5, Math.max(1, 5 * Math.sin(view.pitch)), 0, 0, 2 * Math.PI);
      ctx.stroke();
      const trail = lead.trail(26);
      ctx.lineWidth = mine || hot ? 2 : 1.25;
      for (let i = 1; i < trail.length; i++) {
        const a = frame.project(trail[i - 1]),
          b = frame.project(trail[i]);
        ctx.globalAlpha = 0.65 * (i / trail.length);
        ctx.strokeStyle = color;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      const ahead = frame.project(lead.at.map((x, i) => x + 60 * lead.velocity[i]) as Vec3);
      const dx = ahead.x - p.x,
        dy = ahead.y - p.y;
      const size = Math.hypot(dx, dy);
      if (size > 3) {
        const cut = Math.min(1, 120 / size);
        ctx.setLineDash(lead.lost ? [2, 4] : []);
        ctx.strokeStyle = color + '90';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + dx * cut, p.y + dy * cut);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      const blur = Math.min(600, lead.error * frame.pixels);
      if (!lead.friendly && blur > width) {
        ctx.setLineDash([3, 4]);
        ctx.strokeStyle = color + '80';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, blur, blur, 0, 0, 2 * Math.PI);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (mine || hot) {
        const beat = still ? 0 : 2 * Math.sin(now * 4);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, width * 0.72 + 5 + beat, 0, 2 * Math.PI);
        ctx.stroke();
      }
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(heading(scene, lead.at, lead.nose));
      paintMark(ctx, lead.model, color, width);
      ctx.restore();
      if (members.length > 1) {
        ctx.fillStyle = ink.plate;
        ctx.beginPath();
        ctx.arc(p.x + width * 0.55, p.y - width * 0.5, 8, 0, 2 * Math.PI);
        ctx.fill();
        ctx.fillStyle = color;
        ctx.font = '600 11px "Geist Mono Variable",monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(members.length), p.x + width * 0.55, p.y - width * 0.5 + 0.5);
      }
      hits.push({ x: p.x, y: p.y, radius: Math.max(20, width * 0.7), track: lead.id, flight: lead.flight });
      scene.taken.push({ x: p.x - width * 0.6, y: p.y - width * 0.6, w: width * 1.2, h: width * 1.2 });
    }
    const home = frame.project([0, 0, 0]);
    const big = Math.max(30, air.carrier.length * frame.pixels);
    ctx.save();
    ctx.translate(home.x, home.y);
    ctx.rotate(heading(scene, [0, 0, 0], air.carrier.nose));
    paintMark(ctx, air.carrier.model, ink.ship, Math.min(150, big));
    ctx.restore();
    hits.push({ x: home.x, y: home.y, radius: 22, track: air.carrier.id });
    scene.taken.push({ x: home.x - 18, y: home.y - 14, w: 36, h: 28 });
  },
};
