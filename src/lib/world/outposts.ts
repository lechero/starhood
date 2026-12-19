import { SECONDS_PER_DAY as DAY } from '../astro/constants';
import type { Broadcast } from '../economy/traffic';
import { registry } from '../flight/registry';
import {
  BASE,
  BUILD_PRICE,
  BUILD_TIME,
  DRILL_TIME,
  MAX_SITES,
  STORAGE,
  canHaul,
  deposit,
  keyOf,
  protectedAt,
  siteId,
  type Belt,
  type Outpost,
  type Shuttle,
} from './belt';
import { bindsShip } from './contracts';
import type { Career, OwnedShip } from './career';
import { terminalIndex } from './fleet';
import { packBurns, transfer } from './mining';
import type { Freight } from './trading';

export interface Freighter {
  owner: OwnedShip;
  state: Freight;
  vessel: Broadcast;
}

export function buildIssue(b: Belt, time: number, credits: number) {
  const run = b.run;
  if (run?.phase !== 'alongside') return 'Rendezvous with a claim first.';
  const claim = b.claims.find((c) => c.index === run.index);
  if (!claim || !protectedAt(claim, time)) return 'Build during the exclusive 48-hour stake.';
  if (!claim.left) return 'No ore left to extract.';
  if (run.cutAt !== null) return 'Stop the manual rig first.';
  if (credits < BUILD_PRICE) return 'Insufficient credits for construction.';
  if ((b.outposts?.length ?? 0) >= MAX_SITES) return 'Retire a depleted outpost first.';
  return '';
}

// Move the remaining reserve into a permanent record before the field
// rotates. A re-scan can never offer the same ore to a second Prospector.
export function install(b: Belt, time: number) {
  const claim = b.claims.find((c) => c.index === b.run!.index)!;
  const ready = time + BUILD_TIME;
  const site: Outpost = {
    batch: b.batch,
    index: claim.index,
    ready,
    initial: claim.left,
    remaining: claim.left,
    stock: 0,
    next: ready + DRILL_TIME,
    sold: 0,
    revenue: 0,
  };
  (b.outposts ??= []).push(site);
  claim.left = 0;
  return site;
}

export function haulIssue(career: Career, index: number, state: Freight) {
  const ship = career.ships[index];
  if (!ship || !canHaul(ship.class)) return 'Use a Courier, Hauler or Bulk freighter.';
  if (!ship.dockedAt || state.trip || state.shuttle || state.service || state.cargo.length)
    return 'Choose an empty, unassigned ship at a port.';
  if (!index && career.contracts?.jobs.some((j) => bindsShip(j.offer.kind)))
    return 'Finish the captain’s current duty first.';
  return '';
}

export function siteFor(b: Belt, route: Shuttle) {
  return b.outposts!.find((o) => keyOf(o) === route.site)!;
}

export function haulStatus(route: Shuttle) {
  if (route.reason) return route.reason;
  switch (route.phase) {
    case 'berth':
      return 'Turnaround';
    case 'pickup':
      return 'To outpost';
    case 'loading':
      return 'Loading ore';
    case 'delivery':
      return 'To refinery';
  }
}

// The chart uses the actual rock's orbit at the loading berth. Terminal
// indices still group these lanes with Vesta on the economy overview.
export function positionShuttle(id: string, epoch: number, site: Outpost, ship: Freighter) {
  const { vessel, state } = ship;
  const r = state.shuttle!;
  const outbound = r.phase === 'pickup' || r.phase === 'berth';
  vessel.from = terminalIndex(outbound ? r.from : BASE);
  vessel.to = r.phase === 'delivery' ? terminalIndex(r.buyer) : r.phase === 'berth' ? vessel.from : terminalIndex(BASE);
  vessel.anchorage = r.phase === 'loading' ? deposit(id, epoch, site.batch, site.index).body.orbit : undefined;
}

export function shuttleCourse(id: string, epoch: number, site: Outpost, ship: Freighter, now: number) {
  const { owner, state } = ship;
  if (!canHaul(owner.class)) throw Error('Invalid ore carrier.');
  const r = state.shuttle!;
  const loaded = r.phase === 'loading' || r.phase === 'delivery';
  return transfer(
    id,
    epoch,
    site.batch,
    {
      index: site.index,
      port: loaded ? r.buyer : null,
      flight: r.flight,
      fuel: registry[owner.class].tank * 1000,
      tonnes: loaded ? r.lot : 0,
    },
    now,
    owner.class,
    terminalIndex(r.from),
    owner.drive,
  );
}

export function releaseShuttle(ship: Freighter) {
  const { vessel: s, state } = ship;
  delete state.shuttle;
  s.course = null;
  s.anchorage = undefined;
  s.from = s.to;
}

export function planShuttle(
  id: string,
  epoch: number,
  site: Outpost,
  ship: Freighter,
  now: number,
  free: number,
  room: number,
) {
  const { vessel: s, state } = ship;
  const r = state.shuttle!;
  if (r.phase === 'berth') {
    if (!free) {
      releaseShuttle(ship);
      return;
    }
    r.lot = Math.min(r.limit, free);
  } else {
    if (site.stock < r.lot) {
      r.reason = 'Waiting for ore';
      r.next = site.next!;
      return;
    }
    if (room < r.lot) {
      r.reason = 'Buyer storage full';
      r.next = now + DAY / 4;
      return;
    }
  }
  const course = shuttleCourse(id, epoch, site, ship, now);
  if (!course) {
    if (r.phase === 'berth') r.lot = 0;
    r.reason = 'Waiting for a launch window';
    r.next = now + 3 * DAY;
    return;
  }
  if (r.phase === 'loading') {
    site.stock -= r.lot;
    if (site.next === null && site.remaining) site.next = now + DRILL_TIME;
    state.cargo = [{ good: 'Ore', tonnes: r.lot, cost: 0 }];
    s.tonnes = r.lot;
    s.cargo = 'Ore';
    r.phase = 'delivery';
  } else r.phase = 'pickup';
  r.reason = '';
  r.next = course.arrival;
  r.flight = packBurns(course);
  s.course = course;
  positionShuttle(id, epoch, site, ship);
}

export function loadLimit(ship: OwnedShip) {
  return Math.min(STORAGE, registry[ship.class].hold);
}

export function findSite(b: Belt) {
  if (!b.run) return;
  return b.outposts?.find((o) => keyOf(o) === siteId(b.batch, b.run!.index));
}

export function turnaround(r: Shuttle, now: number) {
  r.phase = 'berth';
  r.lot = 0;
  r.from = r.buyer;
  r.next = now + DAY / 4;
}
