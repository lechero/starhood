import type { DistanceUnit } from '../lib/astro/admiral-distance';
import { BATTLE_GRID_KM } from './admiral-zoom';
import { bearing, scopeRadius } from './battle-bearing';
import { facing, isRound, plotDistance, type VesselBattle } from './vessel-battle';
import { markSize, paintMark } from './battle-art';
import { FIGHTER_RANGE, SORTIE_RANGE } from '../lib/flight/ranges';
import { fighterRings, fittedEnvelopes } from './vessel-battle-overlay';

export const degrees = (angle: number) => String(Math.round(angle) % 360).padStart(3, '0') + '°';
export type ScopeHit = { x: number; y: number; id: number; radius?: number };

// Pick the closest plotted centre where magnified hulls touch. Later
// marks win exact ties, in the same order as the paint.
export function scopeHit(hits: ScopeHit[], x: number, y: number) {
  let best: ScopeHit | undefined;
  let distance = Infinity;
  for (const hit of hits) {
    const d = Math.hypot(x - hit.x, y - hit.y);
    if (d <= (hit.radius ?? 14) && d <= distance) {
      best = hit;
      distance = d;
    }
  }
  return best;
}

/** Everything on the plot as one of our ships sees it. A contact nobody has
 * found is not on it, and one that is only a smudge of heat keeps its hull to
 * itself. */
export function battlePicture(game: VesselBattle, id: number) {
  const subject = game.get(id);
  const center = subject?.friendly && !isRound(subject) ? subject : game.flag;
  const tracks = game.contacts
    .filter((u) => u !== center && u.hp > 0 && !(u.friendly && isRound(u)))
    .map((u) => {
      const fix = game.tracks.estimate(u);
      const seen = bearing(center, fix);
      const stage = u.friendly ? 'Solution' : game.tracks.stage(u, seen.range);
      const direction = u.kind === 'Ship' && stage === 'Solution' ? facing(u) : fix.velocity;
      return {
        id: u.id,
        model: stage === 'Solution' ? u.model : ('unknown' as const),
        heading: Math.atan2(direction[1], direction[0]) - Math.PI / 2,
        name: isRound(u) ? u.kind + ' ' + u.name : u.name,
        selected: game.commands?.selected.has(u.id),
        hull: isRound(u) || stage !== 'Solution' ? undefined : Math.ceil((u.hp * 100) / u.maxHp),
        kind: u.kind,
        friendly: u.friendly,
        lost: fix.lost,
        // Only the direction is known, and the range is a guess.
        rough: stage === 'Bearing',
        masked:
          center.kind === 'Fighter' &&
          !u.friendly &&
          !fix.lost &&
          stage !== 'Bearing' &&
          seen.range < FIGHTER_RANGE * 1000 &&
          game.space.occluded(center.position, fix.position, game.origin),
        target: u.friendly || (isRound(u) && !fix.lost) ? game.get(u.target)?.name : undefined,
        source: u.friendly ? 'Link' : (game.tracks.of(u)?.source ?? 'Unseen'),
        ...seen,
      };
    });
  // An escort that is off on an errand does not set the scale.
  const local = tracks.filter((t) => !t.friendly || t.range <= BATTLE_GRID_KM * 1000);
  return {
    rings: fittedEnvelopes(game, center),
    center: { id: center.id, name: center.name, model: center.model, kind: center.kind, fighter: center.kind === 'Fighter' },
    tracks,
    radius: scopeRadius(local.map((t) => t.range)),
  };
}

type Contact = ReturnType<typeof battlePicture>['tracks'][number];

// Never use the true position of a lost track to show that it moved into range.
export function fighterReach(t: Contact) {
  if (t.kind === 'Slug') return 'Ballistic';
  if (t.lost || t.rough) return 'Estimate';
  if (t.masked) return 'Masked';
  if (t.range < FIGHTER_RANGE * 1000) return 'Gun range';
  if (isRound(t)) return 'Crossing';
  return t.range <= SORTIE_RANGE * 1000 ? 'In reach' : 'Distant';
}

// The marks and the hit targets share the same projection. Keep every
// spoke at its bearing even when labels need to stack away from a cluster.
export function paintScope(
  canvas: HTMLCanvasElement,
  size: number[],
  scene: ReturnType<typeof battlePicture>,
  marked: number | undefined,
  reach: number,
  fighters = false,
  units?: DistanceUnit,
) {
  const ctx = canvas.getContext('2d')!;
  const [w, h] = size;
  const hits: ScopeHit[] = [];
  if (!w || !h) return hits;
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
  }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const cx = w / 2,
    cy = h / 2;
  const radius = Math.max(20, Math.min(cx, cy) - 29);
  const scale = radius / reach;
  const flight = fighters || scene.center.fighter;
  const circle = (r: number, color: string, x = cx, y = cy) => {
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.stroke();
  };
  const line = (x: number, y: number, a: number, b: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(a, b);
    ctx.stroke();
  };
  ctx.font = '500 11px "Geist Mono Variable",monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const compact = radius < 145 || w < 500;
  const markWidth = (kind: typeof scene.center.kind, highlight: boolean) =>
    markSize(kind, reach / 1000, highlight) * (compact ? 0.82 : 1);
  const narrowest = Math.min(...scene.tracks.map((t) => t.range * scale).filter((d) => d >= 24));
  const leadSize = Math.min(markWidth(scene.center.kind, true) + 6, narrowest - 8);
  const leadRadius = leadSize / 2 + 4;
  const labels = [{ x: cx - 52, y: cy - leadRadius, w: 104, h: 2 * leadRadius + 24 }];
  if (flight) {
    ctx.fillStyle = '#42dcbc0c';
    ctx.beginPath();
    ctx.arc(cx, cy, Math.min(radius, FIGHTER_RANGE * 1000 * scale), 0, 2 * Math.PI);
    ctx.fill();
  }
  for (let i = 1; i <= 4; i++) {
    const r = (radius * i) / 4;
    circle(r, i === 4 ? '#64cced99' : '#63abda52');
    ctx.fillStyle = '#87acc1';
    if (i !== 4 && !compact) {
      ctx.fillText(plotDistance(r / scale, units), cx + 34, cy + r - 10);
      labels.push({ x: cx, y: cy + r - 18, w: 72, h: 16 });
    }
  }
  for (let i = 0; i < 120; i++) {
    const dx = Math.sin((i * Math.PI) / 60),
      dy = -Math.cos((i * Math.PI) / 60);
    const major = i % 10 === 0;
    const r = radius - (major ? 10 : i % 5 === 0 ? 6 : 3);
    line(cx + dx * r, cy + dy * r, cx + dx * radius, cy + dy * radius, major ? '#93ebff' : '#5789a490');
    if (!major) continue;
    labels.push({ x: cx + dx * (radius + 16) - 16, y: cy + dy * (radius + 16) - 9, w: 32, h: 18 });
    ctx.fillStyle = i % 30 === 0 ? '#abebff' : '#7397b1';
    ctx.fillText(degrees(i * 3), cx + dx * (radius + 16), cy + dy * (radius + 16));
    line(cx, cy, cx + dx * r, cy + dy * r, '#6dadcf29');
  }
  // The same ranges as on the chart, about the ship in the middle.
  for (const [metres, name, color] of flight ? fighterRings : scene.rings) {
    const r = metres * scale;
    if (r < 38 || r > radius - 14) continue;
    ctx.setLineDash([5, 3]);
    circle(r, color + '9e');
    ctx.setLineDash([]);
    ctx.fillStyle = color;
    ctx.fillText(name, cx, cy - r - 8);
    labels.push({ x: cx - 45, y: cy - r - 16, w: 90, h: 16 });
  }
  const points = scene.tracks.map((t) => {
    const distance = Math.min(radius, t.range * scale);
    const hot = t.id === marked;
    const color = t.lost
      ? '#92a7bb'
      : t.friendly
        ? t.selected
          ? '#8affd5'
          : '#63ceff'
        : isRound(t)
          ? '#ffcd72'
          : hot
            ? '#ffad94'
            : '#ff7169';
    const natural = markWidth(t.kind, hot || !!t.selected);
    const width = t.range > reach ? 12 : Math.min(natural, Math.max(16, 2 * (distance - leadRadius - 4)));
    // At gun range a wingman can be less than one pixel from the lead.
    // Put the miniature on the nameplate and keep the fix at true range.
    const grouped = distance < leadRadius + width / 2 + 3;
    return { ...t, x: cx + Math.sin(t.angle) * distance, y: cy - Math.cos(t.angle) * distance, color, hot, width, grouped };
  });
  const primary = points.find((p) => p.hot);
  if (primary) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius * 0.34, -Math.PI / 2, primary.angle - Math.PI / 2, primary.angle < 0);
    ctx.fillStyle = '#ff936115';
    ctx.fill();
    ctx.strokeStyle = '#ffad9488';
    ctx.stroke();
  }
  for (const p of points) {
    if (p.friendly || (flight && !p.hot && p.range > reach)) continue;
    if (p.lost) ctx.setLineDash([4, 5]);
    ctx.lineWidth = p.hot ? 2 : 1;
    line(cx, cy, p.x, p.y, p.color + (p.hot ? 'ff' : '73'));
    ctx.setLineDash([]);
    ctx.lineWidth = 1;
  }
  const sorted = points.sort(
    (a, b) =>
      Number(b.hot) - Number(a.hot) ||
      Number(!!b.selected) - Number(!!a.selected) ||
      Number(a.friendly) - Number(b.friendly) ||
      Number(b.kind === 'Ship') - Number(a.kind === 'Ship'),
  );
  for (const p of sorted) {
    if (p.friendly && !p.selected && p.kind !== 'Ship' && !(p.grouped && p.range < 1000)) continue;
    if (compact && !p.hot && !p.selected) continue;
    const beyond = p.range * scale > radius;
    if (flight && beyond && !p.hot) continue;
    const label =
      (p.lost || p.rough ? '~' : '') +
      p.name +
      (p.friendly ? '' : '  ' + degrees(p.azimuth)) +
      (beyond || (p.grouped && !compact) ? ' · ' + plotDistance(p.range, units) : '');
    const inset = p.grouped ? 24 : 0;
    const width = ctx.measureText(label).width + 14 + inset;
    const gap = p.grouped ? 58 : Math.max(14, p.width / 2 + 7);
    const anchor = p.grouped ? cx : p.x;
    const dir = p.grouped ? (p.x < cx ? -1 : 1) : p.x + width + gap < w ? 1 : -1;
    const x = Math.max(2, Math.min(w - width - 2, anchor + (dir > 0 ? gap : -width - gap)));
    for (let i = 0; i < 16; i++) {
      const y = p.y - 22 + Math.ceil(i / 2) * 23 * (i % 2 ? -1 : 1);
      if (y < 6 || y > h - 24 || labels.some((b) => x < b.x + b.w && x + width > b.x && y < b.y + b.h && y + 22 > b.y))
        continue;
      if (points.some((q) => Math.abs(q.x - x - width / 2) < (width + q.width) / 2 && Math.abs(q.y - y - 10) < 10 + q.width / 2)) continue;
      labels.push({ x, y, w: width, h: 21 });
      line(p.x, p.y, dir > 0 ? x : x + width, y + 10, p.color + '80');
      ctx.fillStyle = p.grouped ? '#143047' : '#081829ed';
      ctx.fillRect(x, y, width, 20);
      if (p.grouped) {
        ctx.save();
        ctx.translate(x + 15, y + 10);
        paintMark(ctx, p.model, p.color, 19);
        ctx.restore();
      }
      ctx.fillStyle = p.color;
      ctx.fillText(label, x + (width + inset) / 2, y + 10);
      for (let dx = 7; dx < width; dx += 12) hits.push({ id: p.id, x: x + dx, y: y + 10 });
      break;
    }
  }
  for (const p of sorted.reverse()) {
    const { x, y, color } = p;
    if (p.grouped) {
      if (p.range * scale > leadRadius) {
        circle(3, color, x, y);
        hits.push({ x, y, id: p.id });
      }
      continue;
    }
    // Where she was up to ten minutes ago.
    const tail = Math.min(600, 35 / (Math.hypot(p.vx, p.vy) * scale || 1));
    line(x, y, x - p.vy * scale * tail, y + p.vx * scale * tail, color + 'b8');
    if (p.hot || p.selected) circle(p.width / 2 + 4, color, x, y);
    if (p.range * scale > radius) {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (const a of [0, -2.35, 2.35]) ctx.lineTo(x + 7 * Math.sin(p.angle + a), y - 7 * Math.cos(p.angle + a));
      ctx.fill();
    } else {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p.heading);
      paintMark(ctx, p.model, color, p.width);
      ctx.restore();
    }
    hits.push({ x, y, id: p.id, radius: Math.max(14, p.width / 2 + 2) });
  }
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.arc(0, 0, leadRadius, 0, 2 * Math.PI);
  ctx.fillStyle = '#061422ed';
  ctx.fill();
  ctx.rotate(-Math.PI / 2);
  paintMark(ctx, scene.center.model, '#8effd7', leadSize);
  ctx.restore();
  circle(leadRadius, '#8effd7');
  ctx.fillStyle = '#8effd7';
  ctx.fillText(scene.center.name, cx, cy + leadRadius + 12);
  hits.push({ x: cx, y: cy, id: scene.center.id, radius: leadRadius });
  return hits;
}
