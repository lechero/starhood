import { duration } from '../lib/astro/format';
import { TAU } from '../lib/astro/constants';
import type { localFrame } from './ship-local';
import type { DeckStatus } from './ship-ports';
import type { MapHit } from './ship-rendezvous';
import { drawSolar, type solarFrame } from './ship-solar';
import type { OperationsLayer } from './space-operations';

type Point = { x: number; y: number };
type Local = ReturnType<typeof localFrame>;
type Solar = ReturnType<typeof solarFrame>;
type Context = CanvasRenderingContext2D;

// Leave the middle for Aurora and the planets. On a tall screen use the
// space above and below the orbit, on a wide one use the flanks.
export function operationSlots(width: number, height: number) {
  const w = Math.min(148, width / 2 - 20);
  const x = Math.min(width / 2 - w / 2 - 10, height / 2 + w / 2);
  const y = Math.min(height / 2 - 30, width * 0.57, height * (width > height * 2 ? 0.3 : 0.44));
  return [-y, y].flatMap((y) => [-x, x].map((x) => ({ x, y, w, h: 46 })));
}

// Pick the wider clear strip between the four labels. Fit each projected
// axis independently so a tilted system can fill even a short phone screen.
export function operationBounds(width: number, height: number) {
  const corner = operationSlots(width, height)[3];
  const x = corner.x - corner.w / 2;
  const y = corner.y - corner.h / 2;
  return {
    x: Math.max(30, (x > y ? x : width / 2) - 12),
    y: Math.max(30, (x > y ? height / 2 : y) - 12),
  };
}

// A resource site has a reach, not geographic coordinates. Keep its
// schematic marker on the spoke to its label. If Aurora crosses the spoke
// as she orbits, slide the marker towards the label to clear the hull.
export function siteMarker(centre: Point, distance: number, slot: ReturnType<typeof operationSlots>[number]) {
  const dx = slot.x - centre.x,
    dy = slot.y - centre.y;
  const length = Math.max(1, Math.hypot(dx, dy));
  const ux = dx / length,
    uy = dy / length;
  const limit = length - Math.min(slot.w / 2 / Math.abs(ux), slot.h / 2 / Math.abs(uy)) - 20;
  const normal = centre.x * uy - centre.y * ux;
  const along = -(centre.x * ux + centre.y * uy);
  const clearance = Math.sqrt(Math.max(0, 40 ** 2 - normal ** 2));
  if (Math.abs(distance - along) < clearance) distance = along + clearance;
  const reach = Math.max(0, Math.min(limit, distance));
  return { x: centre.x + ux * reach, y: centre.y + uy * reach };
}

function circle(ctx: Context, p: Point, radius: number) {
  ctx.beginPath();
  ctx.arc(p.x, p.y, radius, 0, TAU);
}

function line(ctx: Context, a: Point, b: Point) {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

function stationRing(ctx: Context, local: Local, radius: number) {
  const centre = local.view.screen({ x: 0, y: 0 });
  const [a, b] = [local.project(local.ring.slots[0]), local.project(local.ring.slots[2])];
  ctx.save();
  ctx.translate(centre.x, centre.y);
  for (const scale of [1, 1.6]) {
    ctx.strokeStyle = scale === 1 ? '#79cfee84' : '#79cfee55';
    ctx.setLineDash(scale === 1 ? [] : [2, 6]);
    ctx.beginPath();
    for (let i = 0; i <= 96; i++) {
      const t = (TAU * i) / 96;
      ctx.lineTo(scale * (a.x * Math.cos(t) + b.x * Math.sin(t)), scale * (a.y * Math.cos(t) + b.y * Math.sin(t)));
    }
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'destination-out';
  circle(ctx, { x: 0, y: 0 }, radius);
  ctx.fill();
  ctx.restore();
  return centre;
}

// Sol compresses the inner system. Bow the link away from Aurora so the
// moving fix remains visible even on short projected Earth–Jupiter legs.
function interceptLink(ctx: Context, a: Point, b: Point, progress: number[], selected: boolean) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const length = Math.max(1, Math.hypot(dx, dy));
  const bow = Math.min(115, Math.max(58, length * 0.56)) * (dy > 0 ? 1 : -1);
  const x = (-dy / length) * bow,
    y = (dx / length) * bow;
  const point = (t: number) => ({
    x: a.x + dx * t + 2 * t * (1 - t) * x,
    y: a.y + dy * t + 2 * t * (1 - t) * y,
  });
  const ink = '#75f3d9';
  ctx.save();
  ctx.globalAlpha = selected ? 1 : 0.64;
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = ink;
  ctx.shadowColor = ink;
  ctx.shadowBlur = 6;
  ctx.setLineDash(progress.length ? [5, 3] : [2, 4]);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.quadraticCurveTo(a.x + dx / 2 + x, a.y + dy / 2 + y, b.x, b.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = ink;
  for (const t of progress.length ? progress : [0.55]) {
    const p = point(t);
    if (!progress.length) {
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(dy + 2 * (1 - 2 * t) * y, dx + 2 * (1 - 2 * t) * x));
      ctx.beginPath();
      ctx.moveTo(-4, -5);
      ctx.lineTo(2, 0);
      ctx.lineTo(-4, 5);
      ctx.stroke();
    } else {
      circle(ctx, p, 6);
      ctx.stroke();
      ctx.fillStyle = '#edfffc';
      circle(ctx, p, 3);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawOperations(
  ctx: Context,
  layer: OperationsLayer,
  s: DeckStatus,
  local: Local | null,
  solar: Solar | null,
) {
  const { clientWidth: w, clientHeight: h } = ctx.canvas;
  const hits: MapHit[] = [];
  if (w < 100 || h < 120) return hits;
  ctx.save();
  const slots = operationSlots(w, h);
  const marks: { p: Point; radius: number; item: OperationsLayer['items'][number]; slot: (typeof slots)[number] }[] =
    [];
  if (layer.mode === 'threats' && solar) {
    solar.view.paint(ctx, [], (blocked) => drawSolar(ctx, solar, s, true, false, true, blocked, false));
    // Sort by projected position so a world keeps its leader on the near
    // side as the chart turns. The ship is the viewport origin.
    const worlds = layer.items
      .flatMap((item) => {
        const planet = solar.planets.find((p) => p.body.id === item.id);
        if (!planet) return [];
        return [{ item, p: solar.view.screen(planet), radius: planet.size + 6 }];
      })
      .sort((a, b) => a.p.y - b.p.y);
    const earth = solar.planets.find((p) => p.body.id === 'earth');
    if (earth) {
      const start = solar.view.screen(earth);
      for (const { item, p } of worlds) {
        const selected = item.id === layer.current.id;
        const moving = item.patrols.filter((v) => !v.station);
        if (moving.length || (selected && layer.choosing))
          interceptLink(
            ctx,
            start,
            p,
            moving.map((v) => v.progress),
            selected,
          );
      }
    }
    for (let row = 0; row < 2; row++) {
      worlds
        .slice(row * 2, row * 2 + 2)
        .sort((a, b) => a.p.x - b.p.x)
        .forEach((world, i) => {
          marks.push({ ...world, slot: slots[row * 2 + i] });
        });
    }
  } else if (layer.mode === 'resources' && local) {
    const radius = local.planets.find((p) => p.body.id === local.id)!.size;
    const centre = stationRing(ctx, local, radius);
    layer.items.forEach((item, i) => {
      const slot = slots[i];
      if (!slot) return;
      const reach = item.reach === 'surface' ? 0.85 : item.reach === 'orbit' ? 1.52 : 2.45;
      const p = siteMarker(centre, reach * radius, slot);
      marks.push({ item, p, slot, radius: 7 });
      if (item.id === layer.current.id || item.active) {
        ctx.strokeStyle = item.color + 'b0';
        ctx.setLineDash([4, 4]);
        line(ctx, { x: 0, y: 0 }, p);
        ctx.setLineDash([]);
        if (item.active) {
          const { u } = item.active;
          ctx.fillStyle = '#fff';
          circle(ctx, { x: p.x * u, y: p.y * u }, 4);
          ctx.fill();
        }
      }
    });
  }
  for (const { item, p, radius, slot } of marks) {
    const selected = item.id === layer.current.id;
    const { color } = item;
    const dx = slot.x - p.x,
      dy = slot.y - p.y;
    const t = radius / Math.max(1, Math.hypot(dx, dy));
    ctx.lineWidth = selected ? 1.6 : 1;
    ctx.strokeStyle = color + (selected ? 'ee' : '90');
    line(ctx, { x: p.x + dx * t, y: p.y + dy * t }, slot);
    const halo = ctx.createRadialGradient(p.x, p.y, radius, p.x, p.y, radius + 17);
    halo.addColorStop(0, color + (selected ? '55' : '26'));
    halo.addColorStop(1, color + '00');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius + 17, 0, TAU);
    ctx.arc(p.x, p.y, radius, 0, TAU, true);
    ctx.fill();
    ctx.strokeStyle = color;
    circle(ctx, p, radius);
    ctx.stroke();
    if (layer.mode === 'resources') {
      ctx.fillStyle = color;
      circle(ctx, p, 3);
      ctx.fill();
    }
    if (selected) {
      ctx.setLineDash([6, 4]);
      circle(ctx, p, radius + 6);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if ('patrols' in item && item.patrols.some((v) => v.station)) {
      // A mint orbital arc marks an interceptor that has made contact.
      ctx.strokeStyle = ctx.fillStyle = '#75f3d9';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius + 3, Math.PI, 1.5 * Math.PI);
      ctx.stroke();
      circle(ctx, { x: p.x, y: p.y - radius - 3 }, 3);
      ctx.fill();
    }
    hits.push({ id: 'ops/' + item.id, ...p, w: 36, h: 36 });
  }
  for (const { item, slot } of marks) {
    const { x, y, w, h } = slot;
    const selected = item.id === layer.current.id;
    const { color } = item;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2, w, h, 10);
    ctx.fillStyle = '#061322f5';
    ctx.fill();
    ctx.fillStyle = color + (selected ? '22' : '08');
    ctx.fill();
    ctx.lineWidth = selected ? 1.5 : 1;
    ctx.strokeStyle = color + (selected ? 'ff' : '6b');
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = '600 13px "Geist Variable",sans-serif';
    ctx.fillStyle = color;
    const left = x - Math.min(w - 32, ctx.measureText(item.title).width) / 2 - 5;
    ctx.beginPath();
    if (layer.mode === 'resources') {
      ctx.moveTo(left, y - 12);
      ctx.lineTo(left + 4, y - 8);
      ctx.lineTo(left, y - 4);
      ctx.lineTo(left - 4, y - 8);
    } else {
      ctx.moveTo(left, y - 13);
      ctx.lineTo(left + 5, y - 4);
      ctx.lineTo(left, y - 6);
      ctx.lineTo(left - 5, y - 4);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillText(item.title, x + 6, y - 3, w - 32);
    ctx.font = '11px "Geist Mono Variable",monospace';
    const patrols = 'patrols' in item ? item.patrols : [];
    const lead = patrols[0];
    const label =
      patrols.length > 1
        ? patrols.length + ' deployed'
        : lead
          ? lead.ship.name +
            ' · ' +
            (lead.station ? 'On site' : lead.phase === 'returning' ? 'RTB' : duration(lead.remaining))
          : item.detail;
    ctx.fillStyle = lead ? '#75f3d9' : '#e3f2ff';
    ctx.fillText(label, x, y + 13, w - 12);
    hits.unshift({ id: 'ops/' + item.id, ...slot });
  }
  ctx.restore();
  return hits;
}
