import { SECONDS_PER_DAY, TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { subtract } from '../lib/flight/propagator';
import { openFleetBook } from '../lib/vessel/fleet-book';
import { fix } from '../lib/vessel/track';
import { waypointAt, waypointPlan, type Waypoint } from '../lib/vessel/waypoint';
import { fleetKey, fleetPositions, shipOf } from './capitals';
import { charted, commandable, vesselFor } from './vessel-roster';
import type { DeckStatus } from './ship-ports';
import { LOCAL_LIMIT_KM } from './admiral-zoom';
import { formationGoals, type GridFormation } from './grid-formation';
import { gridPoint } from './admiral-local';

export type Point = { x: number; y: number };
export type GridPlane = {
  reach: number;
  radius: number;
  angle: number;
  polar: number;
  project: (v: Vec3) => Point;
  grid?: { origin: Vec3; reading: { block: number } };
};
export type Cell = {
  host: string;
  origin: Vec3;
  block: number;
  reach: number;
  x: number;
  y: number;
  z: number;
};
export function pickCell(plane: GridPlane, host: string, p: Point): Cell | string {
  const {
    origin,
    reading: { block },
  } = plane.grid!;
  const center = plane.project(origin);
  const v = gridPoint({ x: p.x - center.x, y: p.y - center.y }, plane.reach / plane.radius, plane.angle, plane.polar);
  if (!v) return 'Tilt the grid to pick a block';
  const x = Math.floor(v[0] / block),
    y = Math.floor(v[1] / block);
  // The range ring gives scale. Wide and tall screens expose usable blocks beyond it.
  const span = Math.hypot(x + 0.5, y + 0.5) * block;
  const limit = host === 'battle' ? 2000 : LOCAL_LIMIT_KM;
  if (span > limit) return 'Outside the maximum grid radius';
  const reach = Math.min(limit, Math.hypot(span, plane.reach));
  return { host, origin: [...origin], block, reach, x, y, z: 0 };
}

function horizontal(cell: Cell) {
  return Math.hypot(cell.x + 0.5, cell.y + 0.5) * cell.block;
}
export function heightLimit(cell: Cell) {
  const max = Math.sqrt(Math.max(0, cell.reach ** 2 - horizontal(cell) ** 2));
  return Math.floor(max * 1000 + 1e-6) / 1000;
}
export const destination = ({ x, y, z, block, origin }: Cell): Vec3 => [
  origin[0] + (x + 0.5) * block,
  origin[1] + (y + 0.5) * block,
  origin[2] + z,
];
export const metres = (km: Vec3) => km.map((x) => x * 1000) as Vec3;
export const kilometres = (m: Vec3) => m.map((x) => x / 1000) as Vec3;

export function localShip(key: string) {
  const ship = shipOf(key);
  if (!ship || ship.unit) return;
  const vessel = vesselFor(ship);
  return commandable(vessel) && vessel.drive ? { ship, drive: vessel.drive } : undefined;
}

export function assignment(s: DeckStatus, key: string, cell?: Cell, slot?: Vec3): Waypoint | string {
  const subject = localShip(key);
  if (!subject) return 'Select a ship under your command';
  const { ship, drive } = subject;
  const host = ship.id,
    hull = ship.hull,
    now = s.state.elapsed;
  if (cell && cell.host !== host) return 'Select a ship orbiting this world';
  if (hull === 'vigil' && s.escortFix) return 'Vigil is flying with Aurora';
  const book = openFleetBook();
  book.sight(s.jd - now / SECONDS_PER_DAY);
  const previous = book.waypoint(hull, now);
  if (previous?.returning) return 'Returning to orbit';
  if (!previous) {
    const hold = book.dispatchHold(hull, now);
    if (hold) return hold;
  }
  const ring = s.orbitFor(host);
  const from = fleetPositions(s, ring).find((p) => fleetKey(p.ship) === key)?.offset;
  if (!from) return 'Ship unavailable';
  const remaining = { ...drive, deltaV: drive.deltaV - book.spent(hull) };
  if (cell) {
    if (
      !(cell.block > 0) ||
      !Number.isInteger(cell.x) ||
      !Number.isInteger(cell.y) ||
      !Number.isFinite(cell.z) ||
      !(Math.hypot(horizontal(cell), cell.z) <= Math.min(LOCAL_LIMIT_KM, cell.reach) + 1e-6)
    )
      return 'Outside the local radius';
    const target = slot ?? destination(cell);
    if (Math.hypot(...subtract(target, cell.origin)) > LOCAL_LIMIT_KM + 1e-6) return 'Outside the local radius';
    for (const { body, position } of s.bodies) {
      if (Math.hypot(...subtract(subtract(position, ring.position), target)) <= body.radiusKm)
        return 'Inside ' + body.name + ' · Adjust Z or choose another block';
    }
    return waypointPlan(hull, host, now, from, target, ring.host.radiusKm, remaining, previous);
  }
  if (!previous) return 'No assignment to recall';
  // Bound the trip by a half turn, then meet the original orbit at
  // precisely the phase it will have reached on the voyage clock.
  const orbit = charted(host)(hull)!;
  const at = (t: number) => book.fix(hull, t, ring.period) ?? fix(orbit, t, ring.period);
  const radius = at(now).radius * ring.radius;
  const start = Math.hypot(...from);
  const distance = Math.hypot(radius - start, Math.PI * Math.max(radius, start));
  const peak = Math.min(3, previous.reserve / 2, Math.sqrt(distance * drive.g * 0.00980665));
  const duration = distance / peak + peak / (drive.g * 0.00980665);
  const target = at(now + duration);
  const angle = target.angle - (TAU * (now % ring.period)) / ring.period;
  const to = ring.slots[0].map(
    (x, i) => target.radius * (Math.cos(angle) * x + Math.sin(angle) * ring.slots[2][i]),
  ) as Vec3;
  const leg = waypointPlan(hull, host, now, from, to, ring.host.radiusKm, remaining, previous, true);
  return typeof leg === 'string' ? leg : { ...leg, end: now + duration };
}

export function planLocalGroup(
  s: DeckStatus,
  keys: string[],
  cell?: Cell,
  layout?: GridFormation,
): Waypoint[] | string {
  if (!keys.length) return 'Select a ship';
  let goals: Vec3[] | undefined;
  if (cell && keys.length > 1) {
    if (!layout) return 'Choose a formation';
    if (!s.bodies.some((p) => p.body.id === cell.host)) return 'Unknown world';
    const fleet = fleetPositions(s, s.orbitFor(cell.host));
    const positions: Vec3[] = [];
    for (const key of keys) {
      const member = fleet.find((p) => fleetKey(p.ship) === key);
      if (!member || !localShip(key)) return 'Select ships under your command around this world';
      if (layout.spacing * 1000 < member.ship.span) return 'Increase spacing to clear ' + member.ship.name;
      positions.push(member.offset);
    }
    const slots = formationGoals(positions, destination(cell), layout);
    if (typeof slots === 'string') return slots;
    goals = slots;
  }
  const legs: Waypoint[] = [];
  for (const [i, key] of keys.entries()) {
    const leg = assignment(s, key, cell, goals?.[i]);
    if (typeof leg === 'string') return keys.length > 1 ? (shipOf(key)?.name ?? key) + ' · ' + leg : leg;
    legs.push(leg);
  }
  // Slower ships determine the arrival. Stretch the other transfers without
  // changing their endpoints. Recalls must meet their individual orbit fixes.
  if (goals) {
    const end = Math.max(...legs.map((l) => l.end));
    for (const leg of legs) leg.end = end;
  }
  return legs;
}

export function dispatchLocal(s: DeckStatus, key: string | string[], cell?: Cell, layout?: GridFormation) {
  const keys = typeof key === 'string' ? [key] : key;
  const plans = planLocalGroup(s, keys, cell, layout);
  if (typeof plans === 'string') return plans;
  const orders = plans.map((leg, i) => ({ leg, budget: localShip(keys[i])!.drive.deltaV }));
  if (!openFleetBook().sendToBlocks(orders, s.jd - s.state.elapsed / SECONDS_PER_DAY))
    return 'Orders changed · Select the ships again';
}

// Re-project a frozen destination each frame. Changing the zoom, moving a
// pinned vessel or turning the chart must never move a proposed waypoint.
export function drawDestination(
  ctx: CanvasRenderingContext2D,
  plane: GridPlane,
  cell: Cell,
  from: Vec3[],
  invalid = false,
) {
  const target = destination(cell),
    { block } = cell;
  const floor: Vec3 = [target[0], target[1], cell.origin[2]];
  const project = plane.project;
  const at = (x: number, y: number, z: number) =>
    project([target[0] + x * block, target[1] + y * block, target[2] + z * block]);
  const face = (z: number) => [at(-0.5, -0.5, z), at(0.5, -0.5, z), at(0.5, 0.5, z), at(-0.5, 0.5, z)];
  const bottom = face(-0.5),
    top = face(0.5);
  const ink = invalid ? '#ff8b79' : '#68ffda';
  ctx.save();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.5;
  ctx.fillStyle = ink + '21';
  for (const vertices of [bottom, top]) {
    ctx.beginPath();
    for (const v of vertices) ctx.lineTo(v.x, v.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  bottom.forEach((v, i) => {
    ctx.moveTo(v.x, v.y);
    ctx.lineTo(top[i].x, top[i].y);
  });
  ctx.stroke();
  const base = project(floor),
    goal = project(target);
  ctx.strokeStyle = '#c9b3ff';
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  if (cell.z) {
    for (const p of face(-cell.z / block)) ctx.lineTo(p.x, p.y);
    ctx.closePath();
  }
  ctx.moveTo(base.x, base.y);
  ctx.lineTo(goal.x, goal.y);
  ctx.stroke();
  ctx.setLineDash([6, 4]);
  ctx.strokeStyle = ink;
  for (const p of from) {
    const a = project(p);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(goal.x, goal.y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(goal.x, goal.y, 5, 0, TAU);
  ctx.fillStyle = ink;
  ctx.fill();
  ctx.restore();
}

export function drawAssignment(ctx: CanvasRenderingContext2D, plane: GridPlane, leg: Waypoint, now: number) {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i <= 48; i++) {
    const p = plane.project(waypointAt(leg, now + (Math.max(0, leg.end - now) * i) / 48));
    ctx.lineTo(p.x, p.y);
  }
  ctx.lineWidth = 1.8;
  ctx.setLineDash([6, 5]);
  ctx.strokeStyle = '#78f5ca';
  ctx.stroke();
  ctx.setLineDash([]);
  const end = plane.project(leg.to);
  ctx.beginPath();
  ctx.arc(end.x, end.y, 7, 0, TAU);
  ctx.stroke();
  ctx.restore();
}
