import { AU_KM, TAU } from '../lib/astro/constants';
import { formatDistance } from '../lib/astro/format';
import { subtract } from '../lib/flight/propagator';
import type { DeckStatus } from './ship-ports';
import type { MapHit } from './ship-rendezvous';
import { motionAt } from './ship-speed';
import { screenDirection } from './ship-transit';

export const bearing = (yaw: number) => String((Math.round(90 - (yaw * 360) / TAU) + 360) % 360).padStart(3, '0') + '°';

// The dial axes are the XY ecliptic as seen
// from the free orbit camera. Only the labels fan out when bearings coincide.
export function bearingDial(w: number, h: number, azimuth: number, polar: number) {
  const radius = Math.max(52, Math.min(w * 0.395, h * 0.43));
  const flatten = Math.cos(polar);
  function point(yaw: number, r = radius) {
    return { x: r * Math.cos(yaw - azimuth), y: -r * Math.sin(yaw - azimuth) * flatten };
  }
  return { point, radius };
}

export function navigationContacts(s: DeckStatus) {
  const open = s.planning && !s.preview;
  const moored = !s.planning && (s.phase === 'parked' || s.phase === 'arrived');
  const bodies = s.bodies.map(({ body, position }) => ({ id: body.id, name: body.name, color: body.color, position }));
  bodies.push({ id: 'sun', name: 'Sun', color: '#ffc76e', position: [0, 0, 0] });
  return bodies
    .map((b) => {
      const target = b.id === s.target && !!s.course && (open || (s.preview || s.phase) !== 'arrived');
      const lock = target ? s.destination : null;
      const [x, y, z] = subtract(lock?.position ?? b.position, s.state.position);
      const option = s.options[b.id];
      const selectable = b.id !== s.reference && b.id !== 'sun' && (moored || (open && !!option && 'course' in option));
      return {
        ...b,
        selectable,
        target,
        yaw: Math.atan2(y, x),
        elevation: Math.atan2(z, Math.hypot(x, y)),
        range: Math.hypot(x, y, z),
        priority: target ? 0 : b.id === (s.local?.port.id ?? s.reference) ? 1 : b.id === 'sun' ? 2 : 3,
      };
    })
    .sort((a, b) => a.priority - b.priority || a.range - b.range);
}

type Point = { x: number; y: number };
const ice = '#80eaff',
  gold = '#ffc584',
  mint = '#7affcc';

export function drawNavigation(
  ctx: CanvasRenderingContext2D,
  s: DeckStatus,
  azimuth: number,
  polar: number,
  overlays: Omit<MapHit, 'id'>[],
  labels: boolean,
) {
  const w = ctx.canvas.clientWidth,
    h = ctx.canvas.clientHeight;
  const { point, radius: r } = bearingDial(w, h, azimuth, polar);
  const compact = w < 620 || h < 400;
  const line = (from: Point, to: Point, color: string, width = 1) => {
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  };
  const dot = (at: Point, size: number, color: string) => {
    ctx.beginPath();
    ctx.arc(at.x, at.y, size, 0, TAU);
    ctx.fillStyle = color;
    ctx.fill();
  };
  const text = (value: string, p: Point, color: string, size = 11) => {
    ctx.font = '500 ' + size + 'px "Geist Mono Variable",monospace';
    ctx.fillStyle = color;
    ctx.fillText(value, p.x, p.y);
  };
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#030916';
  ctx.shadowBlur = 4;
  // Split front and rear arcs so depth remains legible even near edge-on.
  for (const [offset, color, weight] of [
    [-7, '#6adaff42', 1],
    [0, '#83deffad', 1.4],
    [6, '#a4e7ff36', 1],
  ] as const) {
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      for (let j = 0; j <= 96; j++) {
        const p = point(azimuth + Math.PI * (i + j / 96), r + offset);
        ctx.lineTo(p.x, p.y);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = weight;
      ctx.globalAlpha = i ? 0.98 : 0.56;
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
  for (let i = 0; i < 120; i++) {
    const angle = (i * TAU) / 120;
    const major = i % 15 === 0;
    line(
      point(angle, r - 6),
      point(angle, r + (major ? 10 : i % 5 === 0 ? 5 : 0)),
      major ? '#d8f6ff' : '#8adbff80',
      major ? 1.5 : 1,
    );
    if (major) line(point(angle, r * 0.68), point(angle, r - 10), '#80dfff44');
  }
  const nose = screenDirection(s.heading, s.motion.pitch, azimuth, polar);
  const bow = { x: r * nose.x, y: r * nose.y };
  const v = motionAt(s, s.motion.trackFrame).velocity;
  const track = screenDirection(Math.atan2(v[1], v[0]), Math.atan2(v[2], Math.hypot(v[0], v[1])), azimuth, polar);
  const along = (f: number) => ({ x: track.x * r * f, y: track.y * r * f });
  ctx.setLineDash([4, 4]);
  line(along(0.19), along(0.93), mint);
  ctx.setLineDash([]);
  dot(along(0.93), 4, mint);
  line({ x: bow.x * 0.28, y: bow.y * 0.28 }, bow, ice, 1.8);
  const a = Math.atan2(bow.y, bow.x);
  for (const sign of [-1, 1])
    line(bow, { x: bow.x - 10 * Math.cos(a + 0.48 * sign), y: bow.y - 10 * Math.sin(a + 0.48 * sign) }, ice, 2);

  const hits: MapHit[] = [];
  const contacts = navigationContacts(s);
  const busy: Omit<MapHit, 'id'>[] = [
    ...overlays,
    { x: 0, y: 0, w: r * 0.77, h: r * 0.59 },
    ...contacts.map((c) => ({ ...point(c.yaw), w: c.target ? 21 : 10, h: c.target ? 21 : 10 })),
  ];
  const legal = (b: MapHit) =>
    Math.abs(b.x) + b.w / 2 < w / 2 - 5 &&
    Math.abs(b.y) + b.h / 2 < h / 2 - 6 &&
    !busy.some((p) => Math.abs(p.x - b.x) < (p.w + b.w) / 2 + 5 && Math.abs(p.y - b.y) < (p.h + b.h) / 2 + 5);
  function place(id: string, yaw: number, width: number, height: number) {
    // At the horizon the ring collapses into a line. Keep the true
    // anchors on it and use leader lines to separate the text.
    const mark = point(yaw);
    for (const offset of [0, 1, -1, 2, -2, 3, -3]) {
      for (const scale of [1.19, 1.36, 1.52, 1.75, 2]) {
        const { x, y } = point(yaw, scale * r);
        const limit = w / 2 - 9 - width / 2;
        const b = {
          id,
          x: Math.max(-limit, Math.min(limit, x)),
          y: y + offset * (height + 8) * (mark.y < 0 ? -1 : 1),
          w: width,
          h: height,
        };
        if (legal(b)) {
          busy.push(b);
          return b;
        }
      }
    }
  }
  const captions: { label: MapHit; name: string; tint: string; details: boolean; target: boolean; range: number }[] =
    [];
  for (const contact of contacts) {
    const { id, name, color, target, selectable, yaw, range } = contact;
    const mark = point(yaw);
    const tint = target ? gold : selectable ? ice : '#b0bdcf';
    dot(mark, target ? 11 : 7, '#061222ec');
    dot(mark, target ? 7 : 4.5, color);
    if (target) {
      ctx.beginPath();
      ctx.arc(mark.x, mark.y, 10, 0, TAU);
      ctx.strokeStyle = gold;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      line(point(yaw, 0.38 * r), point(yaw, r - 12), gold);
    }
    if (selectable) hits.push({ id, ...mark, w: 18, h: 18 });
    if (!labels) continue;
    const full = (target && h > 290) || (!compact && r > 240) ? place(id, yaw, 94, 37) : undefined;
    const label = full ?? place(id, yaw, Math.max(46, name.length * 7 + 14), 23);
    if (!label) continue;
    line(mark, label, tint + '99');
    captions.push({ label, name, tint, details: !!full, target, range });
    if (selectable) hits.push(label);
  }
  // Draw all leader lines first, so crowded bearings cannot cross the text.
  for (const { label, name, tint, details, target, range } of captions) {
    ctx.beginPath();
    ctx.roundRect(label.x - label.w / 2, label.y - label.h / 2, label.w, label.h, 6);
    ctx.fillStyle = target ? '#271f16f5' : '#05111fe8';
    ctx.fill();
    ctx.strokeStyle = tint + (target ? 'cc' : '46');
    ctx.lineWidth = 1;
    ctx.stroke();
    text(name, { x: label.x, y: label.y - (details ? 7 : 0) }, tint, compact ? 11 : 12);
    if (details) text(formatDistance(range / AU_KM), { x: label.x, y: label.y + 8 }, '#ccdeea', 10);
  }
  ctx.shadowColor = '#030610';
  ctx.shadowBlur = 5;
  for (let i = 0; i < 8; i++) {
    const yaw = (i * TAU) / 8;
    const p = { id: 'tick', ...point(yaw, r + 22), w: 34, h: 12 };
    if (legal(p)) text(bearing(yaw), p, '#c4ddf2', 10);
  }
  ctx.restore();
  return hits;
}
