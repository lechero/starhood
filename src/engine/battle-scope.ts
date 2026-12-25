import { BATTLE_GRID_KM } from './admiral-zoom';
import { bearing, scopeRadius } from './battle-bearing';
import { isRound, km, type VesselBattle } from './vessel-battle';
import { weaponRings } from './vessel-battle-overlay';

export const degrees = (angle: number) => String(Math.round(angle) % 360).padStart(3, '0') + '°';
export type ScopeHit = { x: number; y: number; id: number };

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
      return {
        id: u.id,
        name: isRound(u) ? u.kind + ' ' + u.name : u.name,
        selected: game.commands?.selected.has(u.id),
        hull: isRound(u) || stage !== 'Solution' ? undefined : Math.ceil((u.hp * 100) / u.maxHp),
        kind: u.kind,
        friendly: u.friendly,
        lost: fix.lost,
        // Only the direction is known, and the range is a guess.
        rough: stage === 'Bearing',
        target: u.friendly || (isRound(u) && !fix.lost) ? game.get(u.target)?.name : undefined,
        source: u.friendly ? 'Link' : (game.tracks.of(u)?.source ?? 'Unseen'),
        ...seen,
      };
    });
  // An escort that is off on an errand does not set the scale.
  const local = tracks.filter((t) => !t.friendly || t.range <= BATTLE_GRID_KM * 1000);
  return { center: { id: center.id, name: center.name }, tracks, radius: scopeRadius(local.map((t) => t.range)) };
}

// The marks and the hit targets share the same projection. Keep every
// spoke at its bearing even when labels need to stack away from a cluster.
export function paintScope(
  canvas: HTMLCanvasElement,
  size: number[],
  scene: ReturnType<typeof battlePicture>,
  marked: number | undefined,
  zoom: number,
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
  const scale = (radius * zoom) / scene.radius;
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
  const labels = [{ x: cx - 48, y: cy - 13, w: 96, h: 48 }];
  for (let i = 1; i <= 4; i++) {
    const r = (radius * i) / 4;
    circle(r, i === 4 ? '#64cced99' : '#63abda52');
    ctx.fillStyle = '#87acc1';
    if (i !== 4 && !compact) {
      ctx.fillText(km(r / scale), cx + 34, cy + r - 10);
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
  for (const [metres, name, color] of weaponRings) {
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
    return { ...t, x: cx + Math.sin(t.angle) * distance, y: cy - Math.cos(t.angle) * distance, color, hot };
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
    if (p.friendly) continue;
    if (p.lost) ctx.setLineDash([4, 5]);
    ctx.lineWidth = p.hot ? 2 : 1;
    line(cx, cy, p.x, p.y, p.color + (p.hot ? 'ff' : '73'));
    ctx.setLineDash([]);
    ctx.lineWidth = 1;
  }
  const sorted = points.sort(
    (a, b) =>
      Number(b.hot) - Number(a.hot) ||
      Number(a.friendly) - Number(b.friendly) ||
      Number(b.kind === 'Ship') - Number(a.kind === 'Ship'),
  );
  for (const p of sorted) {
    if (p.friendly && !p.selected && p.kind !== 'Ship') continue;
    if (compact && !p.hot) continue;
    const beyond = p.range * scale > radius;
    const label =
      (p.lost || p.rough ? '~' : '') +
      p.name +
      (p.friendly ? '' : '  ' + degrees(p.azimuth)) +
      (beyond ? ' · ' + km(p.range) : '');
    const width = ctx.measureText(label).width + 14;
    const dir = p.x + width + 28 < w ? 1 : -1;
    const x = Math.max(2, Math.min(w - width - 2, p.x + (dir > 0 ? 14 : -width - 14)));
    for (let i = 0; i < 16; i++) {
      const y = p.y - 22 + Math.ceil(i / 2) * 23 * (i % 2 ? -1 : 1);
      if (y < 6 || y > h - 24 || labels.some((b) => x < b.x + b.w && x + width > b.x && y < b.y + b.h && y + 22 > b.y))
        continue;
      if (points.some((q) => q.x > x - 6 && q.x < x + width + 6 && q.y > y - 5 && q.y < y + 25)) continue;
      labels.push({ x, y, w: width, h: 21 });
      line(p.x, p.y, dir > 0 ? x : x + width, y + 10, p.color + '80');
      ctx.fillStyle = '#081829ed';
      ctx.fillRect(x, y, width, 20);
      ctx.fillStyle = p.color;
      ctx.fillText(label, x + width / 2, y + 10);
      for (let dx = 7; dx < width; dx += 12) hits.push({ id: p.id, x: x + dx, y: y + 10 });
      break;
    }
  }
  for (const p of sorted.reverse()) {
    const { x, y, color } = p;
    // Where she was up to ten minutes ago.
    const tail = Math.min(600, 35 / (Math.hypot(p.vx, p.vy) * scale || 1));
    line(x, y, x - p.vy * scale * tail, y + p.vx * scale * tail, color + 'b8');
    if (p.hot || p.selected) circle(11, color, x, y);
    ctx.fillStyle = color;
    ctx.beginPath();
    if (p.range * scale > radius) {
      for (const a of [0, -2.35, 2.35]) ctx.lineTo(x + 7 * Math.sin(p.angle + a), y - 7 * Math.cos(p.angle + a));
    } else if (isRound(p)) ctx.arc(x, y, 3, 0, Math.PI * 2);
    else if (p.kind === 'Ship') {
      ctx.moveTo(x, y - 7);
      ctx.lineTo(x + 6, y);
      ctx.lineTo(x, y + 7);
      ctx.lineTo(x - 6, y);
    } else {
      const k = p.friendly ? 1 : -1;
      ctx.moveTo(x, y - 5 * k);
      ctx.lineTo(x + 5, y + 4 * k);
      ctx.lineTo(x, y + 2 * k);
      ctx.lineTo(x - 5, y + 4 * k);
    }
    ctx.closePath();
    ctx.fill();
    hits.push({ x, y, id: p.id });
  }
  circle(12, '#8effd7');
  ctx.fillStyle = '#8effd7';
  ctx.fillRect(cx - 4, cy - 4, 8, 8);
  ctx.fillText(scene.center.name, cx, cy + 24);
  hits.push({ x: cx, y: cy, id: scene.center.id });
  return hits;
}
