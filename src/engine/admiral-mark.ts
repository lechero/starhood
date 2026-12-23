import { AU_KM, TAU } from '../lib/astro/constants';
import { formatDistance } from '../lib/astro/format';
import { subtract } from '../lib/flight/propagator';
import { labelSlots } from './label-slots';
import type { localFrame } from './ship-local';
import type { DeckStatus } from './ship-ports';
import { rings, tacticalContacts, type Projection } from './ship-tactical';
import type { MapHit } from './ship-rendezvous';

type Point = { x: number; y: number };
const fleetSlots = labelSlots<[number, number]>();
const flagSlots = labelSlots<number>();

// Sample the ship's actual range circles through the same projection as
// the orbital tracks. The screen marker can be displaced from this fix.
export function orbitalRanges(ctx: CanvasRenderingContext2D, frame: ReturnType<typeof localFrame>, status: DeckStatus) {
  if (frame.ship.outside) return;
  const [x, y, z] = subtract(status.state.position, frame.ring.position);
  ctx.save();
  ctx.lineWidth = 1.3;
  const opacity = ctx.globalAlpha;
  for (const ring of rings) {
    const d = (frame.radius * ring.km) / frame.reach;
    if (d < 9 || d > frame.radius * 1.6) continue;
    ctx.strokeStyle = ring.color;
    ctx.globalAlpha = opacity * 0.73;
    ctx.setLineDash(ring.dash.length ? ring.dash : [5, 4]);
    ctx.beginPath();
    for (let i = 0; i <= 96; i++) {
      const a = (i * TAU) / 96;
      const p = frame.project([x + ring.km * Math.cos(a), y + ring.km * Math.sin(a), z]);
      ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

// When local tracks collapse to one pixel, retain their bearings and true
// ranges on the compass rim. The chart underneath stays at its own scale.
export function fleetBearings(
  ctx: CanvasRenderingContext2D,
  dial: Projection,
  status: DeckStatus,
  blocked: Omit<MapHit, 'id'>[],
  followed?: string,
  origin: Point = { x: 0, y: 0 },
) {
  const contacts = tacticalContacts(dial, status);
  const local = contacts.filter(
    (c) => c.id && c.id !== followed && (c.kind === 'ship' || c.kind === 'station') && c.p.km > 0.001,
  );
  // A pair of close stations must not crowd every followable ship off
  // a narrow screen. Give the nearest ship the first label.
  const ship = local.find((c) => c.kind === 'ship');
  const nearest = ship
    ? [ship, ...local.filter((c) => c !== ship)]
    : local.length
      ? local
      : contacts.filter((c) => c.host || c.locked);
  const width = ctx.canvas.clientWidth,
    height = ctx.canvas.clientHeight;
  const hits: MapHit[] = [];
  const place = fleetSlots(ctx);
  const radius = dial.radius;
  ctx.save();
  ctx.font = '500 11px "Geist Mono Variable",monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#80efc559';
  ctx.setLineDash([2, 6]);
  ctx.beginPath();
  ctx.ellipse(origin.x, origin.y, radius, radius * Math.abs(dial.flatten), 0, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  for (const { id, p, body } of nearest.slice(0, width < 600 ? 2 : 4)) {
    const point = dial.point(p.bearing, radius);
    const x = origin.x + point.x,
      y = origin.y + point.y;
    if (Math.abs(x) > width / 2 - 6 || Math.abs(y) > height / 2 - 6) continue;
    const caption = body.name + ' · ' + formatDistance(p.km / AU_KM);
    const w = ctx.measureText(caption).width + 16;
    ctx.fillStyle = '#7ff5cc';
    ctx.fillRect(x - 3, y - 3, 6, 6);
    if (id) hits.push({ id, x, y, w: 16, h: 16 });
    const limit = (width - w) / 2 - 6;
    if (limit < 0) continue;
    const side = point.x < 0 ? -1 : 1;
    const slots = [side, -side].flatMap((direction) =>
      [0, -30, 30, -60, 60].map((dy): [number, number] => [direction, dy]),
    );
    const occupied = [...blocked, ...hits];
    place(id ?? body.id, slots, ([direction, offset]) => {
      const bx = Math.min(limit, Math.max(-limit, x + direction * (w / 2 + 19)));
      const by = y + offset;
      if (
        Math.abs(by) > height / 2 - 14 ||
        occupied.some((b) => Math.abs(b.x - bx) < (b.w + w) / 2 + 4 && Math.abs(b.y - by) < b.h / 2 + 14)
      )
        return false;
      ctx.strokeStyle = '#7ff5cc99';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(bx - w / 2, by - 11, w, 22, 5);
      ctx.fillStyle = '#051b1eed';
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#93fadb';
      ctx.fillText(caption, bx, by);
      if (id) hits.push({ id, x: bx, y: by, w, h: 22 });
      return true;
    });
  }
  ctx.restore();
  return hits;
}

// Attach the pennant to Aurora, independently of the current follow target.
// A short leader keeps the hull clear when the ship fills the screen.
export function flagshipMark(
  ctx: CanvasRenderingContext2D,
  ship: Point,
  radius: number,
  identify = false,
): MapHit | undefined {
  const halfW = ctx.canvas.clientWidth / 2;
  const halfH = ctx.canvas.clientHeight / 2;
  if (Math.abs(ship.x) > halfW || Math.abs(ship.y) > halfH) return;
  const dx = identify ? Math.min(115, halfW * 0.38) : Math.min(radius * 0.65, 28);
  const dy = identify ? Math.min(126, halfH * 0.58) : Math.min(radius * 0.8, 41);
  const width = identify ? 108 : 20;
  const place = flagSlots(ctx);
  // Keep the two axes independent so reaching a corner only moves the
  // pennant along the edge that ran out of space.
  const horizontal = place('x', [1, -1], (side) => {
    const x = ship.x + side * (dx + width / 2) - width / 2;
    if (x >= 5 - halfW && x + width <= halfW - 5) return x;
  });
  const vertical = place('y', [-1, 1], (side) => {
    const y = side < 0 ? ship.y - dy : ship.y + dy + 17;
    if (Math.abs(y) <= halfH - 17) return y;
  });
  const x = horizontal ?? Math.max(5 - halfW, Math.min(halfW - width - 5, ship.x - width / 2));
  const y = vertical ?? (ship.y < 0 ? 1 : -1) * Math.max(0, halfH - 17);
  const gold = '#ffdb91';
  ctx.save();
  ctx.shadowColor = '#020713';
  ctx.shadowBlur = 4;
  if (identify) {
    ctx.strokeStyle = '#ffdb91bf';
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(x + (x < ship.x ? width - 8 : 8), y);
    ctx.stroke();
    ctx.fillStyle = '#181a23ee';
    ctx.beginPath();
    ctx.roundRect(x, y - 13, width, 26, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = gold;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = '600 11px ui-monospace, monospace';
    ctx.fillText('UES AURORA', x + 31, y);
  }
  ctx.translate(x + 7, y);
  ctx.strokeStyle = gold;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, 7);
  ctx.lineTo(0, -7);
  ctx.stroke();
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.lineTo(13, -3);
  ctx.lineTo(0, 1);
  ctx.fill();
  ctx.restore();
  return { id: 'flagship', x: x + width / 2, y, w: width, h: 26 };
}
