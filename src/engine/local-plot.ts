import { ADMIRAL_THEATER } from './admiral-zoom';
import type { Waypoint } from '../lib/vessel/waypoint';
import type { BoxTarget } from './local-box';
import { canCommand, combatant, plannedPosition, type FleetOrders } from './fleet-orders';
import type { Vec3 } from '../lib/astro/kepler';
import { subtract } from '../lib/flight/propagator';
import { openFleetBook } from '../lib/vessel/fleet-book';
import { blockSize, drawBlockGrid } from './admiral-local';
import { fleetKey } from './capitals';
import {
  drawAssignment,
  drawDestination,
  kilometres,
  localShip,
  pickCell,
  type Cell,
  type GridPlane,
  type Point,
} from './local-command';
import type { MapHit } from './ship-rendezvous';
import type { localFrame } from './ship-local';
import type { BattleLayer } from './vessel-battle-view';
import type { TrackLayers } from './battle-tracks';
import type { FleetPlot } from './fleet-plot';
import { solarProjection } from './ship-solar';
import { drawContacts } from './vessel-battle-overlay';

type Frame = ReturnType<typeof localFrame>;
export type LocalTools = {
  key?: string;
  cell?: Cell;
  invalid?: boolean;
  courses?: Waypoint[];
  frameId: string;
  keys: string[];
  flagship?: Waypoint;
  boxing: boolean;
  canBox: boolean;
  selectBox: (ids: string[], additive: boolean) => void;
  movement?: ReturnType<FleetOrders['previewMove']>;
  detail?: number;
  center?: Vec3;
  place: (cell: Cell | string) => void;
  contact: (id: number, additive: boolean, context: boolean) => void;
  zoom: (factor: number) => void;
};

export function localPointer(tools: LocalTools, plane: GridPlane, host: string, center: Point) {
  return (event: MouseEvent, rect: DOMRect, id?: string, context = false) => {
    if (tools.canBox && (tools.boxing || event.shiftKey) && !context) {
      if (tools.detail && id?.startsWith('battle/')) {
        tools.contact(Number(id.slice(7)), event.shiftKey, false);
        return true;
      }
      if (!tools.detail && id && (localShip(id) || id === 'aurora' || id === 'flagship')) {
        tools.selectBox([id === 'flagship' ? 'aurora' : id], event.shiftKey);
        return true;
      }
      if (tools.boxing) return true;
    }
    if (tools.detail && id?.startsWith('battle/')) {
      tools.contact(Number(id.slice(7)), event.shiftKey, context);
      return true;
    }
    if (!tools.key || (!tools.detail && id?.startsWith('fleet/') && !context)) return !!tools.detail;
    const p = {
      x: event.clientX - rect.left - rect.width / 2 + center.x,
      y: event.clientY - rect.top - rect.height / 2 + center.y,
    };
    tools.place(pickCell(plane, host, p));
    return true;
  };
}

function preview(
  ctx: CanvasRenderingContext2D,
  tools: LocalTools,
  plane: GridPlane,
  host: string,
  from: Vec3[],
  probe?: Point,
) {
  if (!tools.key || tools.boxing) return;
  const cell = tools.cell ?? (probe && pickCell(plane, host, probe));
  if (!cell || typeof cell === 'string' || cell.host !== host) return;
  ctx.save();
  if (!tools.cell) ctx.globalAlpha *= 0.6;
  for (const leg of tools.courses ?? []) drawAssignment(ctx, plane, leg, leg.start);
  if (tools.movement) {
    // Match the exact slot and turn of every member of the proposed formation.
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = '#77fbd9';
    ctx.lineWidth = 1.5;
    for (const [i, plan] of tools.movement.plans.entries()) {
      ctx.beginPath();
      for (let step = 0; step <= 24; step++) {
        const p = plane.project(kilometres(plannedPosition(plan, plan.start + (plan.duration * step) / 24)));
        ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
      const p = plane.project(kilometres(tools.movement.goals[i]));
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  drawDestination(ctx, plane, cell, tools.courses || tools.movement ? [] : from, tools.invalid);
  ctx.restore();
}

export function drawLocalOrders(
  ctx: CanvasRenderingContext2D,
  tools: LocalTools,
  frame: Frame,
  now: number,
  probe?: Point,
) {
  const book = openFleetBook();
  const from: Vec3[] = [];
  const hits: MapHit[] = [];
  const targets: BoxTarget[] = [];
  const highlight = (p: Point, size: number) => {
    ctx.save();
    ctx.strokeStyle = '#78ffdc';
    ctx.lineWidth = 2;
    const r = Math.max(12, size * 0.68);
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, Math.PI * (i / 2 + 0.11), Math.PI * (i / 2 + 0.39));
      ctx.stroke();
    }
    ctx.restore();
  };
  if (!frame.view.follow?.hull) {
    if (tools.flagship?.host === frame.id) drawAssignment(ctx, frame, tools.flagship, now);
    if (!frame.ship.outside) {
      targets.push(frame.view.screen({ key: 'aurora', x: frame.ship.x, y: frame.ship.y }));
      if (tools.keys.includes('aurora')) {
        from.push(frame.offset);
        highlight(frame.ship, frame.size);
      }
    }
  }
  for (const p of frame.fleet) {
    const key = fleetKey(p.ship);
    const selected = tools.keys.includes(key);
    if (selected) from.push(p.offset);
    const leg = !p.ship.unit && book.waypoint(p.ship.hull, now);
    if (((frame.resolved && (p.shown > 0.2 || frame.company.includes(p))) || leg) && localShip(key)) {
      targets.push(frame.view.screen({ key, x: p.x, y: p.y }));
      if (selected && tools.keys.length > 1) highlight(p, p.size);
    }
    if (!leg || leg.host !== frame.id) continue;
    drawAssignment(ctx, frame, leg, now);
    if (!frame.resolved || !p.shown) {
      hits.push(frame.view.screen({ id: fleetKey(p.ship), x: p.x, y: p.y, w: 16, h: 16 }));
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#73f5ce';
      ctx.fill();
      ctx.fillStyle = '#cdfaf2';
      ctx.textAlign = 'left';
      ctx.font = '500 11px system-ui';
      ctx.fillText(p.ship.name, p.x + 10, p.y - 3);
    }
  }
  preview(ctx, tools, frame, frame.id, from, probe);
  return { hits, targets };
}

// The encounter coasts with the fleet. Use its non-rotating axes in km
// for the blocks, and keep orders, formation slots and tracks in metres.
export function battleGridFit(game: BattleLayer['game'], focus?: number) {
  // A detached escort can be thousands of km away after a previous
  // engagement. As in Fleet, fit the local action until she is pinned.
  const anchor = (focus && game.get(focus)) || game.flag;
  const positions = game.units
    .filter((u) => u.hp > 0 && combatant(u))
    .filter((u) => !game.fighting || !u.friendly || Math.hypot(...subtract(u.position, anchor.position)) <= ADMIRAL_THEATER * 1000)
    .map((u) => ({ id: u.id, p: game.tracks.estimate(u).position }));
  if (!positions.length) return { center: game.flag.position, radius: 18 };
  const center =
    positions.find((u) => u.id === focus)?.p ??
    ([0, 1, 2].map((i) => {
      const values = positions.map((u) => u.p[i]);
      return (Math.min(...values) + Math.max(...values)) / 2;
    }) as Vec3);
  const distance = Math.max(...positions.map((u) => Math.hypot(...subtract(u.p, center)))) / 1000;
  return { center, radius: Math.min(2000, Math.max(4, Math.ceil(distance * 1.35))) };
}

export function battlePlane(width: number, height: number, angle: number, polar: number, reach: number, center: Vec3) {
  const origin = kilometres(center);
  const radius = Math.min(width * 0.46, height * 0.48);
  const project = solarProjection(radius, reach, angle, polar);
  return {
    grid: { origin, reading: { block: blockSize(reach) } },
    radius,
    angle,
    polar,
    reach,
    project: (v: Vec3) => project(subtract(v, origin)),
  };
}

export function drawBattleGrid(
  ctx: CanvasRenderingContext2D,
  rect: DOMRect,
  layer: BattleLayer,
  tools: LocalTools,
  frame: Frame,
  orders: FleetPlot,
  tracks: TrackLayers,
  probe?: Point,
) {
  const { game } = layer;
  const { width: w, height: h } = rect;
  const plane = battlePlane(w, h, frame.angle, frame.polar, tools.detail!, tools.center ?? game.flag.position);
  const project = (m: Vec3) => {
    const p = plane.project(kilometres(m));
    return { x: p.x + w / 2, y: p.y + h / 2, visible: true };
  };
  const size = (_: Vec3, m: number) => (m * plane.radius) / (1000 * plane.reach);
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  const backdrop = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(w, h) * 0.6);
  backdrop.addColorStop(0, '#0a1e32');
  backdrop.addColorStop(1, '#030611');
  ctx.fillStyle = backdrop;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  drawBlockGrid(
    ctx,
    plane,
    game.units.filter((u) => u.friendly && u.hp > 0).map((u) => kilometres(u.position)),
  );
  const hits = drawContacts(ctx, layer, {
    left: -w / 2,
    top: -h / 2,
    w,
    h,
    project,
    size,
    tracks,
    overview: 0,
    symbols: true,
    safe: { left: 16, right: w - 16, top: Math.min(140, h * 0.2), bottom: h - Math.min(186, h * 0.27) },
  });
  orders.bind(layer);
  orders.draw(ctx, project, rect, size);
  preview(ctx, tools, plane, 'battle', game.commands?.members.map((u) => kilometres(u.position)) ?? [], probe);
  ctx.restore();
  const targets = game.units
    .filter(canCommand)
    .map((u) => ({ key: String(u.id), ...plane.project(kilometres(u.position)) }));
  return { hits, plane, targets };
}
