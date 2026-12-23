import type { Vec3 } from '../lib/astro/kepler';
import { TAU } from '../lib/astro/constants';
import { formatNumber } from '../lib/astro/format';
import { PD_RANGE } from '../lib/flight/defense';
import { add, battleProjection, origin, type Blip, type BattlePicture, type ViewAngle } from './battle-map';
import type { MapHit } from './ship-rendezvous';
import { labelSlots } from './label-slots';

export const ink = {
  flag: '#90f7ff',
  ship: '#55d8ff',
  station: '#87aaca',
  rescue: '#ff947d',
  freight: '#f9c574',
  enemy: '#ff787b',
  incoming: '#ffb063',
  outgoing: '#8ff2b9',
};
type Point = { x: number; y: number };
type Frame = ReturnType<typeof battleProjection>;
type Brush = CanvasRenderingContext2D;
export type ChartLayers = { grid: boolean; tracks: boolean; labels: boolean; defense: boolean };
export const signed = (n: number) => (Math.round(n) > 0 ? '+' : '') + formatNumber(Math.round(n) || 0);

function line(ctx: Brush, a: Point, b: Point) {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}
function circle(ctx: Brush, p: Point, r: number, fill = false) {
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, TAU);
  if (fill) ctx.fill();
  ctx.stroke();
}
function grid(ctx: Brush, f: Frame, w: number, h: number, view: ViewAngle) {
  const { step, center, project } = f;
  const extent = Math.hypot(w, h) / f.pixels;
  const cx = step * Math.round(center[0] / step),
    cy = step * Math.round(center[1] / step);
  const span = Math.ceil(extent / step);
  ctx.save();
  const side = Math.abs(Math.sin(view.pitch)) < 0.08;
  const zero = project(origin);
  const vertical = step * Math.round(center[2] / step);
  const across = step * Math.round((center[0] * Math.cos(view.yaw) - center[1] * Math.sin(view.yaw)) / step);
  for (let n = -span; n <= span; n++) {
    const off = n * step,
      x = cx + off,
      y = cy + off;
    ctx.lineWidth = 1;
    const stroke = (k: number) =>
      Math.abs(k) < 0.001 ? '#6ac9fe88' : Math.round(k / step) % 5 === 0 ? '#467e9c73' : '#4381a33b';
    ctx.strokeStyle = stroke(x);
    if (!side) line(ctx, project([x, cy - extent, 0]), project([x, cy + extent, 0]));
    ctx.strokeStyle = stroke(y);
    if (!side) line(ctx, project([cx - extent, y, 0]), project([cx + extent, y, 0]));
    if (side) {
      const x0 = zero.x + (across + off) * f.pixels,
        y0 = zero.y - (vertical + off) * f.pixels;
      ctx.strokeStyle = stroke(vertical + off);
      line(ctx, { x: 0, y: y0 }, { x: w, y: y0 });
      if (y0 > 40 && y0 < h - 58) {
        ctx.font = '10px monospace';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#87abc6';
        ctx.fillText('Z ' + signed(vertical + off), 10, y0 - 5);
      }
      ctx.strokeStyle = stroke(across + off);
      line(ctx, { x: x0, y: 0 }, { x: x0, y: h });
    }
  }
  ctx.setLineDash([4, 5]);
  ctx.strokeStyle = '#7ed6fa77';
  if (!side) line(ctx, project([0, 0, center[2] - extent]), project([0, 0, center[2] + extent]));
  ctx.restore();
}

// Translucent wireframe globe so a track behind the host stays visible.
function globe(ctx: Brush, f: Frame, picture: BattlePicture) {
  const { project, pixels } = f;
  const c = project(origin),
    r = picture.radius * pixels;
  if (r < 3 || Math.hypot(c.x, c.y) > r + Math.hypot(ctx.canvas.width, ctx.canvas.height)) return;
  ctx.save();
  const gradient = ctx.createRadialGradient(c.x - r * 0.3, c.y - r * 0.45, 0, c.x, c.y, r);
  gradient.addColorStop(0, '#246394a6');
  gradient.addColorStop(0.83, '#0e305885');
  gradient.addColorStop(1, '#3284b7aa');
  ctx.fillStyle = gradient;
  ctx.strokeStyle = '#86cfff98';
  ctx.shadowColor = '#138bff';
  ctx.shadowBlur = 18;
  circle(ctx, c, r, true);
  ctx.shadowBlur = 0;
  ctx.lineWidth = 0.85;
  ctx.strokeStyle = '#78c4e758';
  for (let i = -5; i <= 12; i++) {
    ctx.beginPath();
    for (let j = 0; j <= 96; j++) {
      const t = (j * TAU) / 96;
      const a = i <= 0 ? t : (i * Math.PI) / 12,
        b = i <= 0 ? ((i + 2.5) * TAU) / 16 : t;
      const d = picture.radius * Math.cos(b);
      const p = project([d * Math.cos(a), d * Math.sin(a), picture.radius * Math.sin(b)]);
      if (p.depth < c.depth) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }
  if (r > 22) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#b9e3ff';
    ctx.font = '600 11px monospace';
    ctx.fillText(picture.host.toUpperCase(), c.x, c.y);
  }
  ctx.restore();
}

function symbol(ctx: Brush, p: Point, kind: Blip['kind'], angle: number, color: string) {
  const shot = kind === 'incoming' || kind === 'outgoing';
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.strokeStyle = color;
  ctx.fillStyle = '#061322';
  ctx.lineWidth = 1.6;
  ctx.shadowColor = color;
  ctx.shadowBlur = 5;
  ctx.beginPath();
  if (kind === 'station') ctx.rect(-3.3, -3.3, 6.6, 6.6);
  else if (kind === 'rescue') {
    ctx.arc(0, 0, 8, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.lineTo(4, 0);
    ctx.moveTo(0, -4);
    ctx.lineTo(0, 4);
  } else if (kind === 'enemy') {
    ctx.moveTo(0, -9);
    ctx.lineTo(8, 0);
    ctx.lineTo(0, 9);
    ctx.lineTo(-8, 0);
  } else {
    ctx.rotate(angle);
    if (shot) {
      ctx.fillStyle = color;
      ctx.moveTo(-9, -1);
      ctx.lineTo(2, -1);
      ctx.lineTo(1, -3);
      ctx.lineTo(6, 0);
      ctx.lineTo(1, 3);
      ctx.lineTo(2, 1);
      ctx.lineTo(-9, 1);
    } else if (kind === 'freight') ctx.rect(-7, -4, 14, 8);
    else {
      if (kind === 'flag') {
        ctx.fillStyle = color;
        ctx.scale(1.3, 1.3);
      }
      ctx.moveTo(10, 0);
      ctx.lineTo(-7, -6);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-7, 6);
    }
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = color;
  if (kind === 'enemy' || kind === 'freight') ctx.fillRect(-2, -2, 4, 4);
  ctx.restore();
}

const battleSlots = labelSlots<[number, number]>();

export function paintBattle(
  ctx: Brush,
  picture: BattlePicture,
  view: ViewAngle,
  layers: ChartLayers,
  selected: string,
  follow: boolean,
  lock: number | null,
) {
  const { canvas } = ctx,
    w = canvas.clientWidth,
    h = canvas.clientHeight;
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  if (!w || !h) return { hits: [], step: 0 };
  if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
  }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const focus = picture.contacts.find((c) => c.id === selected);
  const frame = battleProjection(w, h, picture.extent, view, follow ? focus?.position : origin);
  const { project, pixels, step } = frame;
  const hits: MapHit[] = [];
  const compact = w < 620 || h < 400;
  if (layers.grid) grid(ctx, frame, w, h, view);
  globe(ctx, frame, picture);
  const marks = picture.contacts
    .map((c) => ({
      c,
      p: project(c.position),
      color: ink[c.kind],
      chosen: c.id === selected,
      locked: c.kind === 'enemy' && c.number === lock,
    }))
    .sort((a, b) => Number(a.chosen) - Number(b.chosen) || a.p.depth - b.p.depth);
  const trace = (path: Vec3[], color: string, width: number, dash: number[] = []) => {
    ctx.beginPath();
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.setLineDash(dash);
    for (const v of path) {
      const p = project(v);
      ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  };
  for (const { c, p, color, chosen, locked } of marks) {
    if (layers.defense && (c.kind === 'flag' || c.kind === 'ship') && c.hull !== 0) {
      ctx.save();
      ctx.strokeStyle = '#78ffcd88';
      ctx.fillStyle = '#53fbb70c';
      ctx.lineWidth = 1;
      circle(ctx, p, PD_RANGE * pixels, true);
      ctx.setLineDash([3, 5]);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, PD_RANGE * pixels, Math.abs(Math.sin(view.pitch)) * PD_RANGE * pixels, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    if (layers.tracks) {
      const shot = c.kind === 'incoming' || c.kind === 'outgoing';
      if (c.kind !== 'station' || chosen) trace(c.future, color + (chosen ? 'eb' : 'b5'), chosen ? 1.8 : 1.3, [5, 4]);
      if ((chosen || locked) && c.future.length > 1) {
        ctx.fillStyle = color;
        const tip = project(c.future.at(-1)!);
        ctx.fillRect(tip.x - 2, tip.y - 2, 4, 4);
      }
      trace(c.past, color + (shot || chosen ? 'fa' : 'b9'), shot || chosen ? 2.6 : 1.75);
    }
    if (layers.grid && (c.kind !== 'station' || chosen)) {
      const foot = project([c.position[0], c.position[1], 0]);
      if (Math.abs(p.y - foot.y) > 6) {
        ctx.strokeStyle = color + (chosen ? 'eb' : '88');
        ctx.lineWidth = chosen ? 1.6 : 1;
        ctx.setLineDash([2, 3]);
        line(ctx, foot, p);
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.ellipse(foot.x, foot.y, 5, 2.4, 0, 0, TAU);
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.fillRect(foot.x - 1, foot.y - 1, 2, 2);
      }
    }
  }
  for (const hit of picture.impacts ?? []) {
    ctx.save();
    ctx.globalAlpha = 1 - hit.age / 45;
    ctx.strokeStyle = '#ffdc96';
    ctx.lineWidth = 1.8;
    if (hit.beam) line(ctx, project(hit.beam), project(hit.position));
    circle(ctx, project(hit.position), 5 + hit.age * 0.65);
    ctx.restore();
  }
  for (const { c, p, color, chosen, locked } of marks) {
    if (p.x < 0 || p.y < 0 || p.x > w || p.y > h) continue;
    const v = c.velocity ? project(add(c.position, c.velocity)) : project(c.future[1] ?? c.position);
    if (chosen || locked) {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.translate(p.x, p.y);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(8, -16);
        ctx.lineTo(16, -16);
        ctx.lineTo(16, -8);
        ctx.stroke();
      }
      ctx.restore();
    }
    symbol(ctx, p, c.kind, Math.atan2(v.y - p.y, v.x - p.x), color);
    hits.push({ id: c.id, x: p.x, y: p.y, w: 18, h: 18 });
  }
  // Place the command and target labels first. Leave every icon pickable
  // when the camera flattens several tracks into one line of sight.
  const occupied: (Point & { w: number; h: number })[] = [
    ...hits,
    { x: 76, y: 14, w: 152, h: 28 },
    { x: w - 68, y: 14, w: 136, h: 28 },
    { x: w - 70, y: h - 26, w: 140, h: 52 },
    { x: 30, y: h - 28, w: 60, h: 56 },
  ];
  if (picture.radius * pixels > 22) occupied.push({ ...project(origin), w: 56, h: 14 });
  const rank = (m: (typeof marks)[number]) =>
    m.chosen ? 0 : m.locked ? 1 : m.c.kind === 'flag' ? 2 : m.c.kind === 'station' ? 5 : 3;
  const collides = (x: number, y: number, bw: number, bh: number) =>
    occupied.some((b) => Math.abs(x - b.x) < (bw + b.w) / 2 + 2 && Math.abs(y - b.y) < (bh + b.h) / 2 + 2);
  marks.sort((a, b) => rank(a) - rank(b));
  // Edge arrows preserve the bearing of important off-screen contacts.
  // Walk along that edge for a clear, selectable label at crowded angles.
  ctx.font = 'bold 11px monospace';
  ctx.textBaseline = 'middle';
  for (const { c, p, color, chosen, locked } of marks) {
    if (p.x >= 0 && p.y >= 0 && p.x <= w && p.y <= h) continue;
    if (!chosen && !locked && c.kind !== 'flag' && c.kind !== 'incoming' && c.kind !== 'freight') continue;
    const dx = p.x - w / 2,
      dy = p.y - h / 2,
      sign = dx < 0 ? -1 : 1;
    const bw = ctx.measureText(c.name).width + 26;
    const tx = (w - bw - 12) / 2 / Math.abs(dx),
      ty = (h / 2 - 44) / Math.abs(dy);
    const t = Math.max(0, Math.min(tx, ty));
    for (const n of [0, 1, -1, 2, -2, 3, -3, 4, -4]) {
      const x = w / 2 + dx * t + (tx < ty ? 0 : n * (bw + 6)),
        y = h / 2 + dy * t + (tx < ty ? n * 25 : 0);
      if (x < bw / 2 || x > w - bw / 2 || y < 12 || y > h - 12 || collides(x, y, bw, 20)) continue;
      ctx.save();
      ctx.translate(x + sign * (bw / 2 - 8), y);
      ctx.rotate(Math.atan2(dy, dx));
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4, -6);
      ctx.lineTo(3, 0);
      ctx.lineTo(-4, 6);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.fillText(c.name, x - sign * 8, y);
      const box = { id: c.id, x, y, w: bw, h: 20 };
      hits.push(box);
      occupied.push(box);
      break;
    }
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = compact ? 'bold 10px monospace' : 'bold 12px monospace';
  const place = battleSlots(ctx);
  const offsets: [number, number][] = [
    [1, -1],
    [-1, -1],
    [1, 1],
    [-1, 1],
    [0, -1],
    [0, 1],
    [1, -2],
    [-1, 2],
    [1, 2],
    [-1, -2],
  ];
  for (const m of marks) {
    const { c, p, color, chosen, locked } = m;
    if (!chosen && !locked && (!layers.labels || (c.kind === 'station' && (compact || view.zoom < 1.6)))) continue;
    if (p.x < 0 || p.y < 0 || p.x > w || p.y > h) continue;
    const text = (locked ? '◎ ' : '') + c.name + (chosen && !compact ? '   Z ' + signed(c.position[2]) : '');
    const bw = ctx.measureText(text).width + 14,
      bh = compact ? 18 : 22;
    place(c.id, offsets, ([dx, dy]) => {
      const x = p.x + dx * (17 + bw / 2),
        y = p.y + dy * (bh + 5);
      if (x < bw / 2 + 4 || x > w - bw / 2 - 4 || y < bh / 2 + 3 || y > h - bh / 2 - 3) return false;
      if (collides(x, y, bw, bh)) return false;
      ctx.strokeStyle = color + '85';
      ctx.lineWidth = 1;
      line(ctx, { x: p.x + dx * 8, y: p.y + Math.sign(dy) * 9 }, { x: x - (dx * bw) / 2, y });
      ctx.fillStyle = chosen ? '#112c40' : '#04101ef2';
      ctx.beginPath();
      ctx.roundRect(x - bw / 2, y - bh / 2, bw, bh, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.fillText(text, x, y + 0.5);
      const box = { x, y, w: bw, h: bh, id: c.id };
      hits.push(box);
      occupied.push(box);
      return true;
    });
  }
  // Orientation key stays tied to the same basis as the projected grid.
  const anchor = { x: 34, y: h - 30 };
  const zero = project(origin);
  ctx.font = '10px monospace';
  for (const [i, tone] of ['#ff9b94', '#7ceab7', '#70ceff'].entries()) {
    const v: Vec3 = [0, 0, 0];
    v[i] = 21 / pixels;
    const d = project(v);
    const x = d.x - zero.x,
      y = d.y - zero.y;
    if (Math.hypot(x, y) < 5) continue;
    ctx.strokeStyle = tone;
    ctx.fillStyle = tone;
    ctx.lineWidth = 1.5;
    line(ctx, anchor, { x: anchor.x + x, y: anchor.y + y });
    ctx.fillText('XYZ'[i], anchor.x + 1.37 * x, anchor.y + 1.37 * y);
  }
  return { hits, step };
}
