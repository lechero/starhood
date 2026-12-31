import type { Vec3 } from '../../lib/astro/kepler';
import { km } from '../../lib/uncharted/equipment';
import { CROSSING_KM, live, type Reading } from '../../lib/uncharted/hunt';
import { relative } from '../../lib/uncharted/skirmish';
import { HOUR, roll, type Game } from '../../lib/uncharted/types';
import type { OrbitalAction } from '../ship-local';

// The hunt on the flight chart. Our heat is a bloom that reaches as far as
// they can read it: open, it swallows them, and sealed, it closes to a cold
// ring about our own hull. Their plume burns where they are. When it goes
// dark a ghost stays where we last saw it, in a circle that widens by the
// hour. What they know of us is a box that closes on our ship.

type Point = { x: number; y: number };
const hot = '#ff927d', gold = '#ffcf83', ice = '#89eaff', mint = '#8bf1c1', violet = '#c9b4ff';
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const between = (a: Point, b: Point, t: number): Point => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
/** The box is mint while they are guessing, gold when they have an idea, red when they nearly have us. */
export const trailInk = (trail: number) => (trail < 35 ? mint : trail < 70 ? gold : hot);
/** How long a puff of gas and a pulse stay on the chart, in ms. */
const PUFF = 1100, SWEEP = 1300;

/** What the chart shows of the figures, eased from frame to frame. One is kept for a whole hunt. */
export interface HuntLook { at: number; reach: number; trail: number; jets: number; sweep?: number; puff: number; ring: number; scale: number }
export const huntLook = (): HuntLook => ({ at: 0, reach: 0, trail: -1, jets: -1, puff: -1e9, ring: -1e9, scale: 1 });
const bearing = (g: Game, h: Reading['h']) => 0.5 + 0.5 * roll(g.seed, h.meeting.id, 'astern') + ((h.at - h.since) / HOUR) * 0.004;

export function huntPlot(g: Game, r: Reading, now: number, look: HuntLook, opts: { running: boolean; still: boolean; zoom: number }): (time: number) => OrbitalAction {
  const h = r.h;
  const n = live(r, now);
  const angle = bearing(g, h);
  const name = r.named ? h.meeting.raider : 'Unknown drive';
  const bands = [{ label: 'Interception', short: 'They have us', km: CROSSING_KM, color: '#ff927d80', dash: [2, 6] }];
  return time => {
    const dt = look.at ? clamp((time - look.at) / 1000) : 1;
    look.at = time;
    const ease = (rate: number) => (opts.still ? 1 : 1 - Math.exp(-rate * dt));
    if (look.jets >= 0 && h.jets < look.jets) look.puff = time;
    if (look.trail >= 0 && g.lastSweep !== look.sweep) look.ring = time;
    look.jets = h.jets;
    look.sweep = g.lastSweep;
    look.reach = look.reach ? look.reach * (r.reach / look.reach) ** ease(5) : r.reach;
    look.trail = look.trail < 0 ? n.trail : lerp(look.trail, n.trail, ease(4));
    look.scale = lerp(look.scale, opts.zoom, ease(8));
    const puff = opts.still ? 1 : clamp((time - look.puff) / PUFF);
    const ring = opts.still ? 1 : clamp((time - look.ring) / SWEEP);
    const settled = Math.abs(Math.log(look.reach / r.reach)) < 0.01 && Math.abs(look.trail - n.trail) < 0.2 && Math.abs(look.scale - opts.zoom) < 0.005;
    const beat = opts.still || !opts.running ? 0.5 : (time / 1000) % 1;
    const at = relative(n.km, angle);
    return {
      km: Math.max(210_000, n.km * 1.3) * look.scale,
      bands,
      moving: opts.running || !settled || puff < 1 || ring < 1,
      reserve(frame) {
        const { ship, offset, project } = frame;
        const fix = project([at[0] + offset[0], at[1] + offset[1], offset[2]]);
        return [{ x: ship.x, y: ship.y, w: 150, h: 120 }, { x: fix.x, y: fix.y, w: 220, h: 116 }];
      },
      draw(ctx, frame) {
        const { offset, ship, project, view } = frame;
        const width = ctx.canvas.clientWidth, height = ctx.canvas.clientHeight;
        const place = (v: Vec3) => project([v[0] + offset[0], v[1] + offset[1], v[2] + offset[2]]);
        const fix = place(at);
        const heading = Math.atan2(fix.y - ship.y, fix.x - ship.x);
        const small = Math.min(width, height);
        const compact = width < 540 || height < 330;
        const round = (distance: number) => Array.from({ length: 64 }, (_, i) => place(relative(distance, (i * Math.PI) / 32)));
        function trace(points: Point[]) {
          ctx.beginPath();
          for (const p of points) ctx.lineTo(p.x, p.y);
          ctx.closePath();
        }
        function line(a: Point, b: Point, ink: string, dash: number[] = [], weight = 1) {
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.setLineDash(dash);
          ctx.strokeStyle = ink;
          ctx.lineWidth = weight;
          ctx.stroke();
          ctx.setLineDash([]);
        }
        function circle(p: Point, radius: number, ink: string, dash: number[] = [], weight = 1) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(0, radius), 0, Math.PI * 2);
          ctx.setLineDash(dash);
          ctx.strokeStyle = ink;
          ctx.lineWidth = weight;
          ctx.stroke();
          ctx.setLineDash([]);
        }
        function glow(p: Point, radius: number, ink: string, alpha: string) {
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, Math.max(1, radius));
          g.addColorStop(0, ink + alpha);
          g.addColorStop(1, ink + '00');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(1, radius), 0, Math.PI * 2);
          ctx.fill();
        }
        function label(p: Point, dy: number, text: string, ink: string, sub?: string) {
          ctx.font = '620 12px ui-sans-serif, system-ui, sans-serif';
          const head = ctx.measureText(text).width;
          ctx.font = '560 11px ui-monospace, monospace';
          const w = Math.max(head, sub ? ctx.measureText(sub).width : 0) + 18, tall = sub ? 36 : 21;
          const { centre } = view;
          const x = centre.x + Math.max((w - width) / 2 + 5, Math.min((width - w) / 2 - 5, p.x - centre.x));
          const y = centre.y + Math.max((tall - height) / 2 + 4, Math.min((height - tall) / 2 - 4, p.y + dy - centre.y));
          ctx.fillStyle = '#04101ce8';
          ctx.strokeStyle = ink + '59';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(x - w / 2, y - tall / 2, w, tall, 7);
          ctx.fill();
          ctx.stroke();
          if (sub) {
            ctx.fillStyle = '#b9cfe0';
            ctx.fillText(sub, x, y + 8);
          }
          ctx.font = '620 12px ui-sans-serif, system-ui, sans-serif';
          ctx.fillStyle = ink;
          ctx.fillText(text, x, sub ? y - 8 : y);
        }

        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // Our heat, out to where they can read it.
        const heat = r.dark ? ice : r.seen ? hot : gold;
        const rim = round(look.reach);
        const far = Math.max(...rim.map(p => Math.hypot(p.x - ship.x, p.y - ship.y)));
        const bloom = ctx.createRadialGradient(ship.x, ship.y, 0, ship.x, ship.y, Math.max(24, far));
        bloom.addColorStop(0, heat + (r.dark ? '2e' : '66'));
        bloom.addColorStop(0.35, heat + (r.dark ? '1c' : '2b'));
        bloom.addColorStop(1, heat + '05');
        trace(rim);
        ctx.fillStyle = bloom;
        ctx.fill();
        ctx.strokeStyle = heat + (r.dark ? 'b0' : '85');
        ctx.lineWidth = 1.3;
        ctx.stroke();
        if (!r.dark && opts.running) {
          // Warmth travels outward while the panels are open.
          for (let i = 0; i < 3; i++) {
            const t = (beat + i) / 3;
            trace(round(look.reach * t));
            ctx.strokeStyle = heat + Math.round(70 * (1 - t)).toString(16).padStart(2, '0');
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }

        // The raider: a plume, or the place where it went out.
        const from = r.lured ? between(ship, { x: ship.x - (fix.x - ship.x), y: ship.y - (fix.y - ship.y) }, Math.min(0.42, 60 / Math.max(1, Math.hypot(fix.x - ship.x, fix.y - ship.y)) + 0.05 * ((8 * HOUR - (h.decoy! - now)) / HOUR))) : ship;
        if (h.burning) {
          const flick = opts.still ? 1 : 0.86 + 0.14 * Math.sin(time / 43) * Math.sin(time / 17);
          const tail = { x: fix.x + 58 * flick * Math.cos(heading), y: fix.y + 58 * flick * Math.sin(heading) };
          line(ship, fix, gold + '52', [3, 6]);
          glow(fix, 54 * flick, gold, '8c');
          const jet = ctx.createLinearGradient(fix.x, fix.y, tail.x, tail.y);
          jet.addColorStop(0, '#fff6e0');
          jet.addColorStop(0.25, gold);
          jet.addColorStop(1, gold + '00');
          const [nx, ny] = [-Math.sin(heading), Math.cos(heading)];
          ctx.fillStyle = jet;
          ctx.beginPath();
          ctx.moveTo(fix.x + 5 * nx, fix.y + 5 * ny);
          ctx.quadraticCurveTo(fix.x + 22 * Math.cos(heading) + 9 * nx, fix.y + 22 * Math.sin(heading) + 9 * ny, tail.x, tail.y);
          ctx.quadraticCurveTo(fix.x + 22 * Math.cos(heading) - 9 * nx, fix.y + 22 * Math.sin(heading) - 9 * ny, fix.x - 5 * nx, fix.y - 5 * ny);
          ctx.fill();
          glow(fix, 13, '#ffffff', 'e6');
          if (!r.ranged) for (const spread of [-0.09, 0.09]) {
            const reach = Math.hypot(fix.x - ship.x, fix.y - ship.y) * 1.2;
            line(ship, { x: ship.x + reach * Math.cos(heading + spread), y: ship.y + reach * Math.sin(heading + spread) }, gold + '3d', [2, 7]);
          }
        } else {
          const dark = (now - h.began) / HOUR;
          // They coast on as they were, and every hour they could be anywhere in a wider circle.
          circle(fix, 13 + Math.min(small * 0.2, 6 * dark) * (r.scouted ? 0.3 : 1), violet + '73', [3, 5]);
          glow(fix, 24, violet, '40');
          circle(fix, 4, violet, [], 1.6);
          for (let i = 0; i < 3; i++) {
            const t = (beat + i) / 3;
            ctx.beginPath();
            ctx.arc(fix.x, fix.y, 16 + 26 * (1 - t), heading + Math.PI - 0.6, heading + Math.PI + 0.6);
            ctx.strokeStyle = violet + Math.round(170 * t).toString(16).padStart(2, '0');
            ctx.lineWidth = 1.7;
            ctx.stroke();
          }
          if (r.seen || r.lured) {
            // Heat on its way to them.
            const ink = r.lured ? gold : hot;
            line(from, fix, ink + '80', [2, 5], 1.2);
            for (let i = 0; i < 5; i++) {
              const p = between(from, fix, (beat + i) / 5);
              glow(p, 7, ink, 'e0');
            }
          }
        }

        if (h.decoy !== undefined && h.decoy > now) {
          const lure = r.lured ? from : between(ship, { x: ship.x - (fix.x - ship.x), y: ship.y - (fix.y - ship.y) }, 0.2);
          glow(lure, 30, gold, '99');
          circle(lure, 5, gold, [], 1.6);
          if (!compact) label(lure, 26, 'Decoy · ' + Math.max(1, Math.round((h.decoy - now) / HOUR)) + ' h', gold);
        }
        if (h.scout !== undefined) {
          const out = 0.82 * clamp((now - (h.scout - HOUR)) / HOUR);
          const p = between(ship, fix, out);
          line(ship, p, mint + '80', [2, 5]);
          if (r.scouted) line(p, fix, mint, [2, 3]);
          circle(p, 7, mint);
          circle(p, 2.5, mint, [], 2);
        }

        // What they know of us, closing in.
        const ink = trailInk(look.trail);
        const half = lerp(small * 0.4, 25, (look.trail / 100) ** 0.8);
        const arm = Math.min(18, half * 0.42);
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2;
        ctx.shadowColor = ink;
        ctx.shadowBlur = 6;
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(ship.x + sx * half, ship.y + sy * (half - arm));
          ctx.lineTo(ship.x + sx * half, ship.y + sy * half);
          ctx.lineTo(ship.x + sx * (half - arm), ship.y + sy * half);
          ctx.stroke();
        }
        ctx.shadowBlur = 0;

        if (puff < 1) for (const side of [-1, 1]) for (let i = 0; i < 5; i++) {
          const a = heading + Math.PI / 2 + (i - 2) * 0.12;
          const t = clamp(puff * 1.25 - i * 0.05), d = side > 0 ? 18 + 52 * t : 12 + 14 * t;
          glow({ x: ship.x + d * Math.cos(a) * side, y: ship.y + d * Math.sin(a) * side }, 3 + 12 * t, ice, Math.round(190 * (1 - t)).toString(16).padStart(2, '0'));
        }
        if (ring < 1) circle(ship, ring * small * 0.7, gold + Math.round(255 * (1 - ring)).toString(16).padStart(2, '0'), [], 2.5);

        const upward = fix.y <= ship.y ? -1 : 1;
        const range = r.ranged ? '~' + km(Math.round(n.km / 1000) * 1000) : 'No range yet';
        if (h.burning) label(fix, 44 * upward, name, gold, range + ' · burning');
        else {
          const since = Math.floor((now - h.began) / HOUR);
          label(fix, 44 * upward, name, violet, (since ? 'Dark ' + since + ' h' : 'Gone dark') + (r.ranged ? ' · last ' + range : ''));
        }
        label(ship, -upward * Math.max(38, half + 15), r.dark ? 'Radiators sealed' : r.hot ? 'Engines hot' : 'Radiators open', heat,
          r.seen ? 'They can read us' : r.lured ? 'They hear the decoy' : h.burning ? 'They can’t see us' : 'Nothing to read');
        ctx.restore();
      },
    };
  };
}
