import type { Circle, Leg } from './track';
import { ESCORT_TANK, escortReserve, type Waypoint } from './waypoint';
import type { Ending, Intercept, Order, Standing, Terms } from './orders';
import { postures, type Posture } from './signature';

// The order book as it is written to storage.
export type Saved = {
  epoch?: number;
  orders: Standing[];
  intercepts: Intercept[];
  waypoints: Waypoint[];
  stations: [string, Circle][];
  used: [string, number][];
  emits: [string, Posture][];
  past: (Standing & { state: Ending })[];
};

const posture = (value: unknown): value is Posture => postures.includes(value as Posture);
const endings: Ending[] = ['flown', 'replaced', 'withdrawn', 'released'];
const record = (value: unknown) =>
  typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const optional = (value: unknown) => value === undefined || value === null || finite(value);
const list = (value: unknown): unknown[] | undefined => (Array.isArray(value) ? value : undefined);

function circle(value: unknown): value is Circle {
  const leg = record(value);
  return leg.kind === 'circle' && finite(leg.from) && finite(leg.radius) && leg.radius > 0 && finite(leg.angle);
}

function legs(value: unknown): value is Leg[] {
  const [from, across, to, ...rest] = list(value) ?? [];
  const ellipse = record(across);
  return (
    !rest.length &&
    circle(from) &&
    circle(to) &&
    ellipse.kind === 'transfer' &&
    [ellipse.from, ellipse.until, ellipse.r1, ellipse.r2, ellipse.angle].every(finite) &&
    (ellipse.r1 as number) > 0 &&
    (ellipse.r2 as number) > 0
  );
}

function order(value: unknown): value is Order {
  const item = record(value);
  return item.kind === 'orbit' ? finite(item.radius) : item.kind === 'rendezvous' && typeof item.target === 'string';
}

function terms(value: unknown): value is Terms | undefined {
  if (value === undefined) return true;
  const ring = record(record(value).ring);
  return (
    [ring.period, ring.speed, ring.radius].every(finite) &&
    optional(record(value).budget) &&
    optional(record(value).trail)
  );
}

function intercept(value: unknown): value is Intercept {
  const item = record(value);
  if (
    (item.engagement !== undefined && typeof item.engagement !== 'string') ||
    typeof item.hull !== 'string' ||
    typeof item.world !== 'string' ||
    typeof item.target !== 'string' ||
    typeof item.name !== 'string' ||
    !finite(item.burn) ||
    item.burn <= 0 ||
    !finite(item.issued) ||
    !finite(item.arrive) ||
    item.issued < 0 ||
    item.arrive <= item.issued
  )
    return false;
  if (item.returnLeg === undefined) return true;
  const back = record(item.returnLeg);
  if (
    back.outcome !== undefined &&
    back.outcome !== 'cleared' &&
    back.outcome !== 'disabled' &&
    back.outcome !== 'escaped'
  )
    return false;
  return (
    finite(back.depart) &&
    finite(back.home) &&
    back.depart >= (back.outcome ? item.arrive : item.issued) &&
    back.home > back.depart
  );
}

export function validWaypoint(value: unknown): value is Waypoint {
  const w = record(value);
  const position = (v: unknown) => Array.isArray(v) && v.length === 3 && v.every(finite) && Math.hypot(...v) > 0;
  return typeof w.hull === 'string' && typeof w.host === 'string' && position(w.from) && position(w.to) &&
    (w.escortDeltaV === undefined || (w.hull === 'vigil' && finite(w.escortDeltaV) && w.escortDeltaV >= 0)) &&
    (w.escortTank === undefined || (finite(w.escortTank) && w.escortTank > 0)) &&
    typeof w.arc === 'boolean' && typeof w.returning === 'boolean' &&
    finite(w.start) && finite(w.end) && finite(w.ramp) && w.ramp > 0 && w.end - w.start + 1e-6 >= 2 * w.ramp &&
    finite(w.burn) && (w.returning ? w.burn === 0 : w.burn > 0) && finite(w.reserve) && w.reserve > 0;
}

function standing(value: unknown): value is Standing {
  const item = record(value);
  const deltaV = list(item.deltaV);
  return (
    typeof item.hull === 'string' &&
    [item.issued, item.depart, item.arrive].every(finite) &&
    deltaV?.length === 2 &&
    deltaV.every(finite) &&
    order(item.order) &&
    legs(item.legs) &&
    optional(item.revised) &&
    optional(item.supplied) &&
    terms(item.terms)
  );
}

const supplied = (w: Waypoint): Waypoint =>
  w.escortDeltaV === undefined
    ? w
    : { ...w, escortDeltaV: escortReserve(w.escortDeltaV, w.escortTank), escortTank: ESCORT_TANK };

const pair = <T>(value: unknown, second: (value: unknown) => value is T): value is [string, T] => {
  const [name, item, ...rest] = list(value) ?? [];
  return !rest.length && typeof name === 'string' && second(item);
};

// Storage can hold anything: an older build's save, a hand edit, half a
// write. One entry the book could not fly spoils the save, and the caller
// starts from an empty book.
export function parseBook(raw: string | null): Saved | undefined {
  try {
    const data = record(raw ? JSON.parse(raw) : undefined);
    const orders = list(data.orders);
    const intercepts = list(data.intercepts ?? []);
    const waypoints = list(data.waypoints ?? []);
    if (!waypoints?.every(validWaypoint)) return;
    const stations = list(data.stations);
    const used = list(data.used);
    const past = list(data.past ?? []);
    // A save from before ships had emissions orders has none.
    const emits = list(data.emits ?? []);
    if (data.v !== 1 || !orders || !stations || !used || !past || !emits || !optional(data.epoch)) return;
    if (!orders.every(standing) || !intercepts?.every(intercept)) return;
    if (!stations.every((item) => pair(item, circle))) return;
    if (!used.every((item) => pair(item, finite))) return;
    if (!emits.every((item) => pair(item, posture))) return;
    if (!past.every((item) => standing(item) && endings.includes(record(item).state as Ending))) return;
    return {
      epoch: finite(data.epoch) ? data.epoch : undefined,
      orders,
      intercepts,
      waypoints: waypoints.map(supplied),
      stations: stations as [string, Circle][],
      used: used as [string, number][],
      emits: emits as [string, Posture][],
      past: past as Saved['past'],
    };
  } catch {
    return;
  }
}
