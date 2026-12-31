import type { Vec3 } from '../../lib/astro/kepler';
import { sourceInk } from '../../lib/flight/orbit-sensors';
import { instruments, km } from '../../lib/uncharted/equipment';
import { escortDamage, relative, type Order, type Picture } from '../../lib/uncharted/skirmish';
import type { Game } from '../../lib/uncharted/types';
import type { OrbitalAction } from '../ship-local';

type Point = { x: number; y: number };
const red = '#ff927d', blue = '#89eaff', green = '#8bf1c1', gold = '#ffcf83';
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const blend = (from: Point, to: Point, t: number) => ({ x: lerp(from.x, to.x, t), y: lerp(from.y, to.y, t) });
const clamp = (x: number) => Math.min(1, Math.max(0, x));

type Zoom = { from: number; to: number; start: number };
const smooth = (t: number) => t * t * (3 - 2 * t);

function scaleAt(zoom: Zoom, time: number) {
  const t = clamp((time - zoom.start) / 300);
  if (t === 1 || zoom.from === zoom.to) return zoom.to;
  return zoom.from * (zoom.to / zoom.from) ** smooth(t);
}

// A new tap starts from the scale currently on screen. Omit the previous
// move to set a scale immediately, including for reduced motion.
export function zoomTo(to: number, start = 0, previous?: Zoom): Zoom {
  return { from: previous ? scaleAt(previous, start) : to, to, start };
}

// Local projection and the live flight camera are shared with normal Orbit.
// Only the relative motion between orders runs on the tactical clock.
export function actionPlot(g: Game, p: Picture, now: number, previous: Picture | undefined, order: Order | undefined,
  start: number, duration: number, zoom: Zoom): (time: number) => OrbitalAction {
  const fit = instruments(g, now);
  const bands = fit.bands.filter(b => b.short !== 'Pulse' && b.short !== 'Radio').map(b => {
    if (b.short === 'Infrared' && p.early) return b;
    if (b.short === 'Infrared') return { ...b, short: 'IR · silent', km: p.ir };
    if (b.short === 'Radar') return { ...b, km: p.radar };
    return b;
  });
  const framing = (pic: Picture) => Math.max(850, pic.report ? pic.t.distance * 1.48 : pic.radar * 1.15);
  const old = previous ?? p;
  return time => {
    const t = duration ? clamp((time - start) / duration) : 1;
    const ease = smooth(t);
    const scale = scaleAt(zoom, time);
    const distance = lerp(old.t.distance, p.t.distance, ease);
    const target = relative(distance, lerp(old.angle, p.angle, ease));
    const phase = t < 0.6 ? old : p;
    const track = phase.report;
    const screenWidth = (width: number) => Math.min(98, width * 0.22);
    // Patrols close on the same display formation as a convoy. Reserve a
    // separate pair of slots when both are flying with us.
    const closing = lerp(old.patrol?.remaining ?? 1, p.patrol?.remaining ?? 1, ease);
    const patrolOffset = (width: number) => screenWidth(width) * ((p.screen ? 0.35 : 1) + 0.6 * closing);
    const patrolHeight = (p.screen ? 82 : 49) + 36 * closing;
    return {
      km: lerp(framing(old), framing(p), ease) * scale,
      bands,
      moving: t < 1 || scale !== zoom.to,
      // Give the chart's range labels room around the combatants and
      // the zoom controls, especially on a short phone screen.
      reserve(frame, width, height) {
        const { ship, offset, project } = frame;
        const fix = project([target[0] + offset[0], target[1] + offset[1], offset[2]]);
        const side = fix.x >= ship.x ? 1 : -1;
        const boxes = [
          { x: width / 2 - 80, y: height / 2 - 28, w: 160, h: 56 },
          { x: ship.x, y: ship.y + 55, w: 100, h: 22 },
        ];
        if (track) boxes.push({ x: fix.x - side * 24, y: fix.y, w: 208, h: 108 });
        if (p.screen) {
          for (const dir of [-1, 1]) boxes.push({ x: ship.x - side * screenWidth(width), y: ship.y + dir * 58, w: 92, h: 46 });
        }
        if (p.patrol) {
          for (const dir of [-1, 1]) boxes.push({ x: ship.x - side * patrolOffset(width), y: ship.y + dir * (patrolHeight + 9), w: 100, h: 46 });
        }
        return boxes;
      },
      draw(ctx, frame) {
        const { offset, ship, project, view } = frame;
        const width = ctx.canvas.clientWidth, height = ctx.canvas.clientHeight;
        const point = (r: Vec3) => project([r[0] + offset[0], r[1] + offset[1], r[2] + offset[2]]);
        const center = view.centre;
        const mark = (a: Point, radius: number, color: string, dash: number[] = []) => {
          ctx.setLineDash(dash);
          ctx.beginPath();
          ctx.arc(a.x, a.y, radius, 0, Math.PI * 2);
          ctx.strokeStyle = color;
          ctx.stroke();
          ctx.setLineDash([]);
        };
        function line(a: Point, b: Point, color: string, dash: number[] = [], weight = 1) {
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.setLineDash(dash);
          ctx.strokeStyle = color;
          ctx.lineWidth = weight;
          ctx.stroke();
          ctx.lineWidth = 1;
          ctx.setLineDash([]);
        }
        function label(at: Point, text: string, ink: string, dy: number) {
          const w = ctx.measureText(text).width + 16;
          const x = center.x + Math.max((w - width) / 2 + 5, Math.min((width - w) / 2 - 5, at.x - center.x));
          const y = center.y + Math.max(13 - height / 2, Math.min(height / 2 - 13, at.y + dy - center.y));
          ctx.fillStyle = '#04101cf2';
          ctx.strokeStyle = ink + '66';
          ctx.beginPath();
          ctx.roundRect(x - w / 2, y - 10, w, 20, 5);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = ink;
          ctx.fillText(text, x, y);
        }
        // A swept-wing courier with running lights, nose toward its target.
        function cutter(at: Point, heading: number, ink: string, size: number) {
          ctx.save();
          ctx.translate(at.x, at.y);
          ctx.rotate(heading);
          ctx.scale(size, size);
          ctx.fillStyle = ink;
          ctx.shadowColor = ink;
          ctx.shadowBlur = 7;
          for (const y of [-6, 6]) ctx.fillRect(-18, y - 1.5, 9, 3);
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#152333';
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(18, 0);
          for (const [x, y] of [[4,-5],[-5,-12],[-12,-11],[-9,-4],[-14,0],[-9,4],[-12,11],[-5,12],[4,5]]) ctx.lineTo(x, y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          line({ x:-7, y:0 }, { x:9, y:0 }, ink, [], 3);
          ctx.restore();
        }
        function salvo(a: Point, b: Point, progress: number, ink: string, power: number) {
          if (progress <= 0 || progress >= 1.2) return;
          ctx.save();
          ctx.shadowBlur = 8;
          ctx.shadowColor = ink;
          line(blend(a, b, clamp(progress - 0.21)), blend(a, b, clamp(progress)), ink, [], power);
          if (progress > 0.96) mark(b, 5 + 58 * (progress - 0.96), ink);
          ctx.restore();
        }
        ctx.save();
        ctx.lineWidth = 1;
        ctx.font = '600 11px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const fix = point(target);
        const angle = Math.atan2(fix.y - ship.y, fix.x - ship.x);
        const side = Math.cos(angle) > 0 ? 1 : -1;
        const compact = width < 540 || height < 400;
        mark(ship, Math.min(42, frame.radius * 0.23), blue + '9c', [8, 6]);
        if (width > 500) label(ship, g.name, blue, 55);
        // A radio demand gives only a bearing. Never draw the true position
        // or a range label until a sensor or the scout has a fix.
        const arrow = blend(ship, fix, Math.min(width, height) * 0.31 / Math.max(1, Math.hypot(fix.x - ship.x, fix.y - ship.y)));
        if (phase.t.escape) {
          line(arrow, ship, green + '99', [3, 5]);
          label(arrow, 'Contact clear', green, -15);
        } else if (!track) {
          for (const spread of [-0.13, 0, 0.13]) {
            const r = Math.min(width, height) * 0.37;
            line(ship, { x: ship.x + r * Math.cos(angle + spread), y: ship.y + r * Math.sin(angle + spread) }, spread ? red + '55' : red, [3, 5]);
          }
          label(arrow, p.blocked ? p.blocked + ' shadow' : 'Bearing only', red, -15);
        } else {
          const ink = phase.early ? gold : red;
          line(ship, fix, ink + '9c', [4, 5]);
          if (phase.early) {
            // Heat is a direction and an estimate, not a resolved hull.
            mark(fix, 5, gold);
            for (const fraction of [0.45, 0.62, 0.79]) {
              const tip = blend(ship, fix, fraction);
              for (const a of [angle - 0.65, angle + 0.65])
                line(tip, { x: tip.x + 7 * Math.cos(a), y: tip.y + 7 * Math.sin(a) }, gold, [], 2);
            }
          } else cutter(fix, angle + Math.PI, red, 1);
          mark(fix, 22, ink, [16, 18.56]);
          label(fix, (phase.early ? 'Intercept · ~' : p.raider.name + ' · ') + km(distance), ink, -39);
          if (!compact) label(fix, track.source, sourceInk[track.source], 38);
        }
        if (p.drone) {
          const at = blend(old.drone ? point(old.drone) : ship, point(p.drone), ease);
          const ink = p.droneLinked ? green : '#abbac7';
          line(ship, at, ink, [2, 4]);
          mark(at, 7, ink);
          mark(at, 3, ink);
          if (track && p.spotted) line(at, fix, ink, [2, 4]);
          // On a phone the scout runs immediately below the contact
          // label. Its source and link state also appear in the controls.
          if (!compact || !track) label({ x: at.x - side * 40, y: at.y }, p.droneLinked ? 'Scout' : 'Link lost', ink, -19);
        }
        const screenAt = (dir: number) => ({ x: ship.x - side * screenWidth(width), y: ship.y + dir * 49 });
        if (p.screen) {
          for (const [name, dir] of [[p.screen.lead, -1], [p.screen.wing, 1]] as const) {
            const at = screenAt(dir);
            cutter(at, angle, green, 0.68);
            label(at, name, green, 18 * dir);
            if (dir < 0 && old.close && old.t.turn !== p.t.turn && !p.won && t < 1) salvo(at, fix, 1.5 * t, green, 2);
          }
        }
        const patrolAt = (dir: number) => ({ x: ship.x - side * patrolOffset(width), y: ship.y + dir * patrolHeight });
        if (p.patrol) {
          for (const [name, dir] of [[p.patrol.ship, -1], [p.patrol.partner, 1]] as const) {
            const at = patrolAt(dir);
            if (closing) line(at, ship, blue + '66', [2, 5]);
            cutter(at, closing ? Math.atan2(ship.y - at.y, ship.x - at.x) : angle, blue, 0.68);
            label(at, name, blue, 18 * dir);
            if (dir < 0 && p.t.patrolHit && old.t.turn !== p.t.turn && t < 1) salvo(at, fix, 1.5 * t, blue, 2);
          }
        }
        if (p.t.drift && !p.done) {
          mark(ship, Math.min(46, frame.radius * 0.26), green, [2, 4]);
          if ((order === 'port' || order === 'starboard') && t < 0.8) {
            const direction = order === 'port' ? 1 : -1;
            for (const dy of [-6, 0, 6]) {
              const a = { x: ship.x + direction * 24, y: ship.y + dy };
              line(a, { x: a.x + direction * 38 * Math.sin(t * Math.PI), y: a.y + dy }, blue + 'bf', [], 2);
            }
          }
        }
        if ((order === 'guard' || order === 'navy') && t < 1)
          mark(ship, t * Math.min(width, height) * 0.55, green, [9, 3]);
        if (order === 'pulse' && t < 1) mark(ship, t * Math.min(width, height) * 0.6, gold);
        if (order === 'radar' && t < 1 && g.radar) mark(ship, t * frame.radius * p.radar / frame.reach, gold + 'bb');
        const past = (point: Point) => ({ x: point.x - 56 * Math.sin(angle), y: point.y + 56 * Math.cos(angle) });
        if (order === 'gun' || order === 'salvo') {
          const support = (old.close && old.screen ? escortDamage : 0) + (p.t.patrolHit ?? 0);
          const aim = p.t.hull < old.t.hull - support ? fix : past(fix);
          for (let i = 0; i < (order === 'gun' ? 3 : 4); i++)
            salvo({ x: ship.x, y: ship.y + (i - 1) * 5 }, aim, 2 * t - i * 0.16, order === 'gun' ? blue : gold, 2.7);
        }
        if (old.close && old.t.turn !== p.t.turn && !p.won)
          salvo(fix, p.ownHull < old.ownHull ? ship : past(ship), 2.3 * t - 0.92, red, 2);
        if (p.incoming || (old.incoming && t < 1)) {
          const from = track ? fix : arrow;
          const v = old.incoming && !p.incoming ? t : 0;
          for (const dy of [-4, 4]) {
            const wing = old.screen ? screenAt(1) : old.patrol?.cover ? patrolAt(1) : undefined;
            const defended = dy < 0 || !!old.cover;
            const evade = !defended && order === 'evade';
            const a = blend(from, evade ? past(ship) : ship, 0.3 + Math.min(v, defended ? 0.7 : 1) * 0.7);
            a.y += dy;
            if (defended && v > 0.7) {
              mark(a, 2 + 44 * (v - 0.7), blue);
              continue;
            }
            line(a, { x: a.x + side * 8, y: a.y - 3 }, gold, [], 2.5);
            if (defended && v > 0.54) line(dy > 0 && wing ? wing : ship, a, dy > 0 && old.screen ? green : blue, [], 1.4);
          }
          if (!v) label(blend(from, ship, 0.3), '×2', gold, 17);
        }
        ctx.restore();
      },
    };
  };
}
