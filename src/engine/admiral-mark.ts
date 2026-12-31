import { AU_KM, TAU } from '../lib/astro/constants';
import { formatDistance } from '../lib/astro/format';
import type { Vec3 } from '../lib/astro/kepler';
import { norm } from '../lib/flight/navigation';
import { subtract } from '../lib/flight/propagator';
import { admiralRange, type DistanceUnit } from '../lib/astro/admiral-distance';
import { labelSlots } from './label-slots';
import { bearing } from './scope';
import type { localFrame } from './ship-local';
import type { DeckStatus } from './ship-ports';
import { blocker, horizon } from '../lib/flight/orbit-sensors';
import { rings, tacticalContacts, type Projection } from './ship-tactical';
import type { MapHit } from './ship-rendezvous';

type Point = { x: number; y: number };
type Box = Omit<MapHit, 'id'>;
const fleetSlots = labelSlots<[number, number]>();
const flagSlots = labelSlots<number>();
const scaleSlots = labelSlots<number>();
const rangeSlots = labelSlots<number>();
// Where round a range ring its name may go, in turns: diagonals, axes, then
// between. One close about her passes berths and hulls, so it has many to try.
const RING_TURNS = [1, 3, 5, 7, 2, 6, 0, 4, 0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5].map((eighth) => eighth / 8);

// The width a ring fades in over once it clears the ship's marker, in pixels.
const SCALE_FADE = 30;
const overlaps = (a: Box, b: Box, gap = 2) =>
  Math.abs(a.x - b.x) < (a.w + b.w) / 2 + gap && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + gap;

// What a figure written on a ring keeps off, and the test for the part of the
// chart that is clear to read it in. Her own name is written after it, in the
// room kept beside her: give none where it is placed round what is drawn.
function figureRoom(frame: ReturnType<typeof localFrame>, blocked: Box[], plate = 240) {
  const { clear, project } = frame;
  const { centre } = frame.view;
  const marks: Box[] = [
    ...blocked,
    ...frame.fleet.map((p) => ({ x: p.x, y: p.y, w: p.size * 1.2, h: p.size * 1.2 })),
    ...frame.facilities.map((site) => ({ ...project(site.offset), w: 26, h: 26 })),
    ...frame.planets.filter((p) => p.visible).map((p) => ({ x: p.x, y: p.y, w: p.size * 2, h: p.size * 2 })),
    ...frame.edges.map((p) => ({ x: p.x, y: p.y, w: 26, h: 26 })),
    // Her name goes beside her.
    { ...frame.ship, w: frame.size * 1.4 + plate, h: frame.size * 1.4 },
  ];
  const inside = (p: Point, w: number, h: number) => {
    const [x, y] = [p.x - centre.x, p.y - centre.y];
    const [dx, dy] = [w / 2 + 4, h / 2 + 4];
    return x > clear.left + dx && x < clear.right - dx && y > clear.top + dy && y < clear.bottom - dy;
  };
  return { marks, inside };
}

// Round ranges from the ship the chart is about: 1, 2 and 5 of every decade,
// in the plane the fleet circles in. A ring grows with the zoom, fades in as
// it clears her marker and leaves by the edge of the chart, so open space
// reads as a distance at every notch. Returns the room its figures took.
export function rangeScale(ctx: CanvasRenderingContext2D, frame: ReturnType<typeof localFrame>, blocked: Box[], units?: DistanceUnit) {
  const taken: Box[] = [];
  if (frame.ship.outside || frame.wide) return taken;
  const { ring, offset, project, fix } = frame;
  const unit = (v: Vec3) => v.map((x) => x / norm(v)) as Vec3;
  const [u, v] = [unit(ring.slots[0]), unit(ring.slots[2])];
  const around = (km: number, a: number) =>
    project(offset.map((x, i) => x + km * (u[i] * Math.cos(a) + v[i] * Math.sin(a))) as Vec3);
  const perKm = frame.radius / frame.reach;
  const width = ctx.canvas.clientWidth,
    height = ctx.canvas.clientHeight;
  const { centre } = frame.view;
  // A ring starts clear of her own marker. Its figure keeps off every other,
  // and to the part of the chart that is clear to read.
  const near = frame.size * 0.66 + 12;
  const { marks, inside } = figureRoom(frame, blocked);
  // Past the farthest corner a ring cannot show.
  const far = (Math.hypot(width, height) / 2 + Math.hypot(fix.x - centre.x, fix.y - centre.y)) / perKm;
  const place = scaleSlots(ctx);
  const opacity = ctx.globalAlpha;
  ctx.save();
  ctx.font = '500 9px ui-monospace,monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 1;
  for (let decade = Math.floor(Math.log10(near / perKm)); 10 ** decade <= far; decade++)
    for (const step of [1, 2, 5]) {
      const km = step * 10 ** decade;
      const pixels = km * perKm;
      if (pixels <= near || km > far) continue;
      const fade = Math.min(1, (pixels - near) / SCALE_FADE);
      ctx.globalAlpha = opacity * fade;
      ctx.beginPath();
      for (let i = 0; i <= 96; i++) {
        const p = around(km, (i * TAU) / 96);
        ctx.lineTo(p.x, p.y);
      }
      ctx.setLineDash([1, 4]);
      ctx.strokeStyle = '#a4d6ffa6';
      ctx.stroke();
      ctx.setLineDash([]);
      if (fade < 0.5) continue;
      const text = admiralRange(km, units);
      const w = ctx.measureText(text).width + 8,
        h = 13;
      // The figure sits on the line, at whichever side of the ring is free.
      place(km, [0.25, 0, 0.5, 0.75, 0.125, 0.375, 0.625, 0.875], (turn) => {
        const p = around(km, turn * TAU);
        const box = { x: p.x, y: p.y, w, h };
        if (!inside(p, w, h) || [...marks, ...taken].some((other) => overlaps(box, other))) return false;
        taken.push(box);
        ctx.fillStyle = '#041120e0';
        ctx.beginPath();
        ctx.roundRect(p.x - w / 2, p.y - h / 2, w, h, 3);
        ctx.fill();
        ctx.fillStyle = '#b4d6f2';
        ctx.fillText(text, p.x, p.y + 0.5);
        return true;
      });
    }
  ctx.restore();
  return taken;
}

// What the pointer is on, read from the ship the chart is about: a line to
// it, its range and its bearing. Over a hull or a station the line ends on
// her and the range is hers. Over open space the point is taken in the
// plane the fleet circles in. Returns the reading it drew.
export function rangeProbe(ctx: CanvasRenderingContext2D, frame: ReturnType<typeof localFrame>, pointer: Point, units?: DistanceUnit) {
  const { offset, fix } = frame;
  const from = (p: Point) => Math.hypot(p.x - pointer.x, p.y - pointer.y);
  const near = (p: Point, reach: number) => from(p) < reach;
  // Where hulls cross, the one the pointer is most squarely on.
  const [hull] = frame.fleet.filter((p) => near(p, p.size * 0.6)).sort((a, b) => from(a) - from(b));
  const port = hull
    ? undefined
    : frame.facilities.map((site) => ({ ...frame.project(site.offset), site })).find((p) => near(p, 12));
  const place = hull?.offset ?? port?.site.offset ?? frame.planeAt(pointer);
  if (!place || frame.ship.outside) return;
  const to: Point = hull ?? port ?? pointer;
  // On her own marker there is nothing to measure.
  if (Math.hypot(to.x - frame.ship.x, to.y - frame.ship.y) < frame.size * 0.7) return;
  const km = norm(subtract(place, offset));
  const target = hull?.ship.name ?? port?.site.port.name;
  // A crowded chart cannot name every hull. The one pointed at is.
  const text = (target ? target + '  ' : '') + admiralRange(km, units) + '  ' + bearing(offset, place);
  const width = ctx.canvas.clientWidth,
    height = ctx.canvas.clientHeight;
  const { centre } = frame.view;
  ctx.save();
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#f3fbffb8';
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(fix.x, fix.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
  ctx.setLineDash([]);
  if (!hull && !port) {
    ctx.beginPath();
    ctx.arc(to.x, to.y, 3, 0, TAU);
    ctx.stroke();
  }
  ctx.font = '600 11px ui-monospace,monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = ctx.measureText(text).width + 14,
    h = 20;
  // Below and right of the pointer, and back inside the chart at its edges.
  const clamp = (n: number, mid: number, half: number) => Math.max(mid - half, Math.min(mid + half, n));
  const x = clamp(pointer.x + 16 + w / 2, centre.x, width / 2 - w / 2 - 4);
  const y = clamp(pointer.y + 22, centre.y, height / 2 - h / 2 - 4);
  ctx.fillStyle = '#041120f2';
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, 5);
  ctx.fill();
  ctx.strokeStyle = '#f3fbff66';
  ctx.stroke();
  ctx.fillStyle = '#f3fbff';
  ctx.fillText(text, x, y + 0.5);
  ctx.restore();
  return { km, text, target };
}

// How much of the ship's range rings an Admiral chart draws. They are part of
// the tactical ink. Until the layers are chosen by hand the navigation ink
// draws them as well: the flight scene ends at the theater, inside every one
// of them, so the chart is the only place a zoom out from the fleet shows them.
export const rangeInk = (tactical: number, navigation: number, chosen: boolean) =>
  Math.max(tactical, chosen ? 0 : navigation);

/** A range circle, and what else its name says. */
export type Ring = { short: string; km: number; color: string; dash: readonly number[]; note?: string };

// Sample the ship's actual range circles through the same projection as
// the orbital tracks, about her true fix. One that has cleared her marker is
// named on its own line, at whichever side is free, so it reads as the weapon
// or the sensor it is. Returns the room the names took.
export function orbitalRanges(
  ctx: CanvasRenderingContext2D,
  frame: ReturnType<typeof localFrame>,
  status: DeckStatus,
  blocked: Box[] = [],
  set: readonly Ring[] = status.watch?.fit.bands ?? rings,
  units?: DistanceUnit,
  position = status.watch?.origin ?? status.state.position,
) {
  const taken: Box[] = [];
  const [x, y, z] = subtract(position, frame.ring.position);
  const origin = frame.project([x, y, z]);
  const around = (km: number, a: number) => frame.project([x + km * Math.cos(a), y + km * Math.sin(a), z]);
  const near = frame.size * 0.66 + 12;
  // A ring close about her passes her name. The name finds its own way round.
  const { marks, inside } = figureRoom(frame, blocked, 0);
  const place = rangeSlots(ctx);
  ctx.save();
  ctx.font = '600 9px ui-monospace,monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 1.3;
  const opacity = ctx.globalAlpha;
  // A ring is drawn wherever any of it is on the clear part of the view. Away
  // from her world the chart is fitted small, and the view reaches far past its rim.
  const { centre } = frame.view;
  const onView = (p: Point) =>
    p.x - centre.x > frame.clear.left &&
    p.x - centre.x < frame.clear.right &&
    p.y - centre.y > frame.clear.top &&
    p.y - centre.y < frame.clear.bottom;
  for (const ring of set) {
    const masks = status.watch?.masks;
    const samples = masks && horizon(masks, ring.km);
    const round = samples ? samples.map(({ distance, angle }) => around(distance, angle))
      : Array.from({ length: 97 }, (_, i) => around(ring.km, (i * TAU) / 96));
    const d = Math.max(...round.map((p) => Math.hypot(p.x - origin.x, p.y - origin.y)));
    if (d < 9 || !round.some((p, i) => !samples?.[i].masked && onView(p))) continue;
    ctx.strokeStyle = ring.color;
    ctx.globalAlpha = opacity * 0.73;
    ctx.setLineDash(ring.dash.length ? ring.dash : [5, 4]);
    ctx.beginPath();
    for (const p of round) ctx.lineTo(p.x, p.y);
    ctx.stroke();
    if (d <= near) continue;
    const text = ring.short + ' ' + admiralRange(ring.km, units) + (ring.note ? ' · ' + ring.note : '');
    const w = ctx.measureText(text).width + 10,
      h = 14;
    // The diagonals first: the round ranges write their figures on the axes.
    place(ring.km, RING_TURNS, (turn) => {
      const angle = turn * TAU;
      if (masks && blocker(masks, [0, 0, 0], [ring.km * Math.cos(angle), ring.km * Math.sin(angle), 0])) return false;
      const p = around(ring.km, angle);
      const box = { x: p.x, y: p.y, w, h };
      if (!inside(p, w, h) || [...marks, ...taken].some((other) => overlaps(box, other))) return false;
      taken.push(box);
      ctx.setLineDash([]);
      ctx.globalAlpha = opacity;
      ctx.fillStyle = '#041120e8';
      ctx.beginPath();
      ctx.roundRect(p.x - w / 2, p.y - h / 2, w, h, 3);
      ctx.fill();
      ctx.fillStyle = ring.color;
      ctx.fillText(text, p.x, p.y + 0.5);
      return true;
    });
  }
  ctx.restore();
  return taken;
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
  units: DistanceUnit = 'auto',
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
    const report = id && status.watch?.tracks.get(id);
    const caption = body.name + (report ? ' · ' + report.source : '') + ' · ' + (units === 'auto' ? formatDistance(p.km / AU_KM) : admiralRange(p.km, units));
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
export function flagshipBadge(ship: Point, radius: number) {
  return { x: ship.x + Math.min(radius * 0.65, 28) + 10, y: ship.y - Math.min(radius * 0.8, 41), w: 20, h: 26 };
}

export function flagshipMark(
  ctx: CanvasRenderingContext2D,
  ship: Point,
  radius: number,
  identify = false,
): MapHit | undefined {
  const halfW = ctx.canvas.clientWidth / 2;
  const halfH = ctx.canvas.clientHeight / 2;
  if (Math.abs(ship.x) > halfW || Math.abs(ship.y) > halfH) return;
  const compact = flagshipBadge({ x: 0, y: 0 }, radius);
  const dx = identify ? Math.min(115, halfW * 0.38) : compact.x - compact.w / 2;
  const dy = identify ? Math.min(126, halfH * 0.58) : -compact.y;
  const width = identify ? 108 : compact.w;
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
