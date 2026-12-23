import { Vector3, type PerspectiveCamera, type Group } from 'three';
import { labelSlots } from './label-slots';
import type { MapHit } from './ship-rendezvous';
import type { Vec3 } from '../lib/astro/kepler';
import { isRound, type Unit } from './vessel-battle';
import type { FleetPlot } from './fleet-plot';
import type { BattleLayer } from './vessel-battle-view';

type BattleHit = { id: number; x: number; y: number; w: number; h: number };
const cyan = '#74eaff',
  red = '#ff897c',
  gold = '#ffd282';
const battleSlots = labelSlots<number>();
const insetSlots = labelSlots<number>();

// Project the data from the same world camera as the meshes. Marker centres
// and their decluttered labels are both pickable, even for subpixel fighters.
export function battleOverlay(
  ctx: CanvasRenderingContext2D,
  camera: PerspectiveCamera,
  viewport: HTMLCanvasElement,
  scope: HTMLCanvasElement,
  root: Group,
  battle: BattleLayer,
  tracks: boolean,
  overview: number,
  orders?: FleetPlot,
): MapHit[] {
  const box = scope.getBoundingClientRect();
  const base = viewport.getBoundingClientRect();
  const w = scope.clientWidth,
    h = scope.clientHeight;
  const scale = root.getWorldScale(new Vector3()).x;
  const point = new Vector3();
  const project = (position: Vec3) => {
    point.fromArray(position).applyMatrix4(root.matrixWorld).project(camera);
    return {
      x: ((1 + point.x) * base.width) / 2 + base.left - box.left,
      y: ((1 - point.y) * base.height) / 2 + base.top - box.top,
      visible: point.z > -1 && point.z < 1,
    };
  };
  const focal = (base.height * camera.projectionMatrix.elements[5]) / 2;
  const size = (p: Vec3, m: number) =>
    (m * focal * scale) /
    Math.max(scale, camera.position.distanceTo(point.fromArray(p).applyMatrix4(root.matrixWorld)));
  const hits =
    ctx.globalAlpha > 0
      ? drawContacts(ctx, battle, { left: -w / 2, top: -h / 2, w, h, tracks, overview, project, size })
      : [];
  if (orders) {
    ctx.save();
    ctx.globalAlpha = 1;
    orders.draw(ctx, project, box, size);
    ctx.restore();
  }
  return hits;
}

// Markers, selection, trails, lead vectors and picking share the same
// projection, whether drawn over the hulls or magnified on an orbital chart.
export function drawContacts(
  ctx: CanvasRenderingContext2D,
  { game, focus }: BattleLayer,
  view: {
    left: number;
    top: number;
    w: number;
    h: number;
    tracks: boolean;
    overview: number;
    compact?: boolean;
    project: (position: Vec3) => { x: number; y: number; visible: boolean };
    size: (position: Vec3, length: number) => number;
  },
): MapHit[] {
  const { w, h, tracks, overview, project, size, compact } = view;
  const opacity = ctx.globalAlpha;
  const hits: BattleHit[] = [];
  const line = (from: Vec3, to: Vec3) => {
    const a = project(from),
      b = project(to);
    if (!a.visible || !b.visible) return;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  };
  ctx.save();
  ctx.translate(view.left, view.top);
  if (compact) {
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();
  }
  if (overview > 0) {
    ctx.globalAlpha = opacity * overview;
    ctx.strokeStyle = 'rgba(117,192,232,.16)';
    const radius = 40000;
    const step = size(game.flag.position, 2000) < 26 ? 5000 : 2000;
    for (let i = -radius; i <= radius; i += step) {
      line([i, -radius, 0], [i, radius, 0]);
      line([-radius, i, 0], [radius, i, 0]);
    }
    ctx.strokeStyle = 'rgba(125,215,255,.25)';
    const centre = project([0, 0, 0]);
    if (centre.visible) {
      ctx.beginPath();
      ctx.moveTo(centre.x - 5, centre.y);
      ctx.lineTo(centre.x + 5, centre.y);
      ctx.moveTo(centre.x, centre.y - 5);
      ctx.lineTo(centre.x, centre.y + 5);
      ctx.stroke();
    }
    ctx.globalAlpha = opacity;
  }
  ctx.lineJoin = 'round';
  for (const u of game.units) {
    const color = u.friendly ? cyan : red;
    const pixels = size(u.position, u.length);
    const shot = isRound(u);
    if (tracks && pixels < 90) {
      ctx.strokeStyle = color;
      ctx.lineWidth = shot ? 1.6 : 1.15;
      ctx.globalAlpha = opacity * (shot ? 0.86 : 0.54);
      let pen = false;
      ctx.beginPath();
      for (const location of [...u.trail, u.position]) {
        const p = project(location);
        if (p.visible) {
          if (pen) ctx.lineTo(p.x, p.y);
          else ctx.moveTo(p.x, p.y);
        }
        pen = p.visible;
      }
      ctx.stroke();
      ctx.globalAlpha = opacity * 0.46;
      ctx.setLineDash([3, 5]);
      const lead = shot ? 1.6 : 5;
      line(u.position, u.position.map((n, i) => n + lead * u.velocity[i]) as Vec3);
      ctx.setLineDash([]);
      ctx.globalAlpha = opacity;
      ctx.lineWidth = 1;
    }
  }
  for (const effect of game.effects) {
    const t = (game.time - effect.time) / 0.8;
    const p = project(effect.position);
    if (!p.visible) continue;
    ctx.globalAlpha = opacity * (1 - t);
    if (effect.from && t < 0.24) {
      ctx.strokeStyle = effect.friendly ? cyan : red;
      ctx.lineWidth = 1.6;
      line(effect.from, effect.position);
    }
    const r =
      Math.min(w * 0.36, Math.max(compact ? 5 : 12, size(effect.position, effect.size))) * (0.55 + Math.sqrt(t));
    const flare = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    flare.addColorStop(0, '#fffada');
    flare.addColorStop(0.18, '#ffb451');
    flare.addColorStop(0.54, '#ff6e2b78');
    flare.addColorStop(1, '#ff682000');
    ctx.fillStyle = flare;
    ctx.fillRect(p.x - r, p.y - r, 2 * r, 2 * r);
    ctx.strokeStyle = '#ffce8b';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = opacity;
  }
  const priority = (u: Unit) => (u === focus ? 0 : u.id === game.lock ? 1 : u.kind === 'Ship' ? 2 : isRound(u) ? 3 : 4);
  const ordered = [...game.units].sort((a, b) => priority(a) - priority(b));
  const labels: BattleHit[] = [];
  const place = (compact ? insetSlots : battleSlots)(ctx);
  const centers: BattleHit[] = [];
  const top = 6,
    bottom = h - 6;
  for (const unit of ordered) {
    const { x, y, visible } = project(unit.position);
    if (!visible || x < 6 || x > w - 6 || y < top - 12 || y > bottom + 14) continue;
    const pixels = size(unit.position, unit.length);
    const active = unit === focus,
      locked = unit.id === game.lock;
    if (active && pixels > 95 && overview < 0.52) continue;
    const color = locked ? gold : unit.friendly ? cyan : red;
    const id = unit.id;
    const shot = isRound(unit);
    const r = (shot ? 5 : unit.kind === 'Fighter' ? 6 : 10) * (compact ? 0.74 : 1);
    const hitRadius = compact ? r + 2 : Math.max(14, Math.min(pixels / 2, 45));
    hits.push({ id, x: x - hitRadius, y: y - hitRadius, w: 2 * hitRadius, h: 2 * hitRadius });
    centers.push({ id, x: x - r - 3, y: y - r - 3, w: 2 * r + 6, h: 2 * r + 6 });
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.shadowColor = '#030812';
    ctx.shadowBlur = 4;
    if (compact || pixels < 24) {
      const next = project(unit.position.map((n, i) => n + unit.velocity[i] * 0.1) as Vec3);
      ctx.rotate(Math.atan2(next.y - y, next.x - x));
      ctx.fillStyle = '#061322f0';
      ctx.beginPath();
      if (shot) {
        ctx.moveTo(r * 1.6, 0);
        ctx.lineTo(-r, r * 0.7);
        ctx.lineTo(-r, -r * 0.7);
      } else if (unit.friendly) {
        ctx.moveTo(r, 0);
        ctx.lineTo(-r, r * 0.82);
        ctx.lineTo(-r * 0.5, 0);
        ctx.lineTo(-r, -r * 0.82);
      } else {
        ctx.moveTo(r, 0);
        ctx.lineTo(0, r * 0.86);
        ctx.lineTo(-r, 0);
        ctx.lineTo(0, -r * 0.86);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
    if (locked || active) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      const radius = compact ? r + 4 : Math.max(r + 6, Math.min(overview >= 0.52 ? 86 : 42, pixels * 0.57));
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(x, y, radius, (i * Math.PI) / 2 + 0.24, (i * Math.PI) / 2 + 1.33);
        ctx.stroke();
      }
    }
  }
  function overlap(a: BattleHit, b: BattleHit) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }
  ctx.font = compact ? '600 10px ui-monospace, monospace' : '600 11px ui-monospace, monospace';
  ctx.textBaseline = 'middle';
  for (const box of centers) {
    const unit = game.get(box.id)!;
    const locked = game.lock === unit.id;
    const color = locked ? gold : unit.friendly ? cyan : red;
    const text = unit.name;
    const width = Math.ceil(ctx.measureText(text).width) + (compact ? 8 : 14);
    const gap = Math.max(box.w / 2 + 3, Math.min(size(unit.position, unit.length) / 2 + 4, overview >= 0.52 ? 90 : 56));
    const x = box.x + box.w / 2,
      y = box.y + box.h / 2;
    // Keep the side, but recalculate its clearance as the hull grows.
    const offsets = [
      [gap, -10],
      [-gap - width, -10],
      [-width / 2, -gap - 20],
      [-width / 2, gap],
      [gap, 10],
      [-gap - width, -30],
      ...(compact
        ? [
            [gap, -30],
            [-gap - width, 10],
            [-width / 2, gap + 20],
            [-width / 2, -gap - 40],
          ]
        : []),
    ];
    place(unit.id, offsets.keys(), (index) => {
      const [dx, dy] = offsets[index];
      const label = { id: box.id, x: Math.round(x + dx), y: Math.round(y + dy), w: width, h: 20 };
      if (
        label.x < 5 ||
        label.x + width > w - 5 ||
        label.y < top ||
        label.y + 20 > bottom ||
        centers.some((b) => overlap(label, b)) ||
        labels.some((b) => overlap(label, b))
      )
        return false;
      labels.push(label);
      if (compact) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(label.x + width / 2, label.y + 10);
        ctx.strokeStyle = color + '80';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
      ctx.fillStyle = '#031020de';
      ctx.beginPath();
      ctx.roundRect(label.x, label.y, width, 20, 4);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.fillText(text, label.x + (compact ? 4 : 7), label.y + 10);
      if (!compact && !isRound(unit)) {
        ctx.fillRect(label.x + 4, label.y + 19, ((width - 8) * unit.hp) / unit.maxHp, 2);
      }
      return true;
    });
  }
  ctx.restore();
  return [...labels, ...hits].map((hit) => ({
    ...hit,
    id: 'battle/' + hit.id,
    x: view.left + hit.x + hit.w / 2,
    y: view.top + hit.y + hit.h / 2,
  }));
}
