import { afterEach, expect, it } from 'vitest';
import { J2000 } from '../lib/astro/constants';
import { FlightSimulation } from '../lib/flight/simulation';
import { parseShipSave, saveShip } from '../lib/flight/ship-save';
import { availableDeltaV } from '../lib/flight/fuel';
import { ShipSession } from './ship-session';
import { AdmiralOrbit } from './admiral-orbit';
import { subtract } from '../lib/flight/propagator';
import { fleetBook } from '../lib/vessel/fleet-book';
import { parseBook } from '../lib/vessel/order-save';
import { waypointAt, waypointPlan } from '../lib/vessel/waypoint';
import { livingSol } from '../lib/world/system';
import { LOCAL_LIMIT_KM } from './admiral-zoom';
import { arena, patrol } from './battle-trials';
import { fleetKey, fleetPositions, shipOf } from './capitals';
import { fleetObserver } from './fleet-observer';
import { canCommand, type Task } from './fleet-orders';
import { Navigation } from './guidance';
import {
  assignment,
  destination,
  dispatchLocal,
  planLocalGroup,
  heightLimit,
  metres,
  pickCell,
  type Cell,
} from './local-command';
import { battleGridFit, battlePlane } from './local-plot';
import { OrbitalPorts } from './ship-ports';
import { ratedG, VesselBattle } from './vessel-battle';

afterEach(() => fleetBook.clear());

const key = 'fleet/intrepid';
const block: Cell = { host: 'earth', block: 8000, reach: 32546, x: 1, y: 2, z: 8000, origin: [0, 0, 0] };

function voyage() {
  const simulation = new FlightSimulation(livingSol, 'earth', J2000);
  const nav = new Navigation(simulation, () => {}, false, undefined, true);
  const ports = new OrbitalPorts(J2000);
  function state(t = 0) {
    simulation.clock.elapsed = t;
    simulation.sync();
    return ports.snapshot(nav.snapshot());
  }
  function position(t: number) {
    const s = state(t);
    return fleetPositions(s, s.orbitFor('earth')).find((p) => fleetKey(p.ship) === key)!.offset;
  }
  return { state, position };
}

it('picks the same column from either side of a tilted grid and freezes its frame when the focus moves', () => {
  for (const polar of [0, 0.65, 2.4]) {
    const plane = battlePlane(1500, 650, 0.7, polar, 20, [12000, -7000, 5000]);
    const cell = pickCell(plane, 'battle', plane.project([38, -13, 5]));
    if (typeof cell === 'string') throw Error(cell);
    expect(cell).toMatchObject({ x: 6, y: -2, block: 4 });
    expect(heightLimit(cell)).toBe(20);
    plane.grid.origin[0] = 555;
    expect(metres(destination({ ...cell, z: -8.125 }))).toEqual([38000, -13000, -3125]);
  }
});
it('prevents ambiguous edge-on commands and caps the entire 3D radius including Z', () => {
  const edge = battlePlane(800, 600, 0, Math.PI / 2, 20, [0, 0, 0]);
  expect(pickCell(edge, 'battle', { x: 20, y: 10 })).toMatch(/Tilt/);
  const plane = battlePlane(1600, 600, 0, 0, LOCAL_LIMIT_KM, [0, 0, 0]);
  const cell = pickCell(plane, 'earth', plane.project([1799999, 10000, 0]));
  if (typeof cell === 'string') throw Error(cell);
  expect(Math.hypot(...destination({ ...cell, z: heightLimit(cell) }))).toBeCloseTo(LOCAL_LIMIT_KM, 2);
  expect(pickCell(plane, 'earth', plane.project([2200000, 0, 0]))).toMatch(/maximum/);
  const { state } = voyage();
  expect(assignment(state(), key, { ...cell, z: -heightLimit(cell) - 0.01 })).toMatch(/radius/);
  expect(assignment(state(), key, { ...cell, x: 8 })).toMatch(/radius/);
});
it('flies, saves, holds and recalls to the original orbit at the correct future phase', () => {
  const { state, position } = voyage();
  const start = position(0);
  expect(dispatchLocal(state(), key, block)).toBeUndefined();
  const leg = fleetBook.waypoint('intrepid', 0)!;
  expect(leg.from).toEqual(start);
  expect(fleetBook.dispatchHold('intrepid', 0)).toMatch(/Recall/);
  const saved = fleetBook.save();
  fleetBook.clear();
  fleetBook.restore(saved);
  expect(position(leg.end / 2)).toEqual(waypointAt(leg, leg.end / 2));
  expect(position(leg.end + 600)).toEqual(destination(block));
  const now = leg.end + 600;
  const held = state(now);
  const observer = fleetObserver(held, shipOf(key)!)!;
  expect(observer.speed).toBe(0);
  expect(observer.altitude).toBeCloseTo(Math.hypot(...leg.to) - held.orbitFor('earth').host.radiusKm, 6);
  expect(dispatchLocal(held, key)).toBeUndefined();
  const home = fleetBook.waypoint('intrepid', now)!;
  expect(home.from).toEqual(leg.to);
  expect(home.returning).toBe(true);
  expect(fleetBook.spent('intrepid')).toBe(leg.burn);
  expect(dispatchLocal(state(now + 5), key, block)).toMatch(/Returning/);
  expect(fleetBook.waypoint('intrepid', home.end)).toBeUndefined();
  expect(Math.hypot(...subtract(home.to, position(home.end)))).toBeLessThan(0.001);
});
it('rejects invalid ships, worlds, surface blocks, corrupt saves and unaffordable legs', () => {
  const s = voyage().state();
  expect(assignment(s, 'fleet/takaran', block)).toMatch(/command/);
  expect(assignment(s, key, { ...block, host: 'moon' })).toMatch(/world/);
  expect(assignment(s, key, { ...block, x: 0, y: -1, z: 0 })).toMatch(/Inside Earth/);
  const leg = assignment(s, key, block);
  if (typeof leg === 'string') throw Error(leg);
  expect(fleetBook.sendToBlock(leg, J2000, leg.burn - 0.1)).toBe(false);
  expect(fleetBook.sendToBlock({ ...leg, end: NaN }, J2000, 100)).toBe(false);
  expect(fleetBook.spent('intrepid')).toBe(0);
  const old = JSON.parse(fleetBook.save());
  delete old.waypoints;
  expect(parseBook(JSON.stringify(old))?.waypoints).toEqual([]);
  expect(parseBook(JSON.stringify({ ...old, waypoints: [{ ...leg, to: [0, 0] }] }))).toBeUndefined();
});
it('reads what Vigil has left under a standing order against the tanks she had when it was saved', () => {
  const leg = assignment(voyage().state(), 'fleet/vigil', block);
  if (typeof leg === 'string') throw Error(leg);
  const read = (left: object) =>
    parseBook(JSON.stringify({ ...JSON.parse(fleetBook.save()), waypoints: [{ ...leg, ...left }] }))?.waypoints[0];
  expect(read({ escortDeltaV: 875 })).toMatchObject({ escortDeltaV: 12_000, escortTank: 24_000 });
  expect(read({ escortDeltaV: 875, escortTank: 24_000 })).toMatchObject({ escortDeltaV: 875, escortTank: 24_000 });
  expect(read({})).toEqual(leg);
  expect(read({ escortDeltaV: 875, escortTank: 0 })).toBeUndefined();
});
it('goes around the planet even for antipodal blocks and reserves a return burn', () => {
  const plan = waypointPlan('test', 'earth', 0, [7000, 0, 0], [-9000, 0, 0], 6371, { g: 0.4, deltaV: 2 });
  if (typeof plan === 'string') throw Error(plan);
  expect(plan.arc).toBe(true);
  expect(plan.reserve).toBe(1);
  for (let i = 0; i <= 100; i++) expect(Math.hypot(...waypointAt(plan, (plan.end * i) / 100))).toBeGreaterThan(6371);
  expect(waypointAt(plan, plan.end)).toEqual(plan.to);
});
it('fits live tracks, sends real formation orders in metres and uses the same plans as the preview', () => {
  const game = arena();
  const fleet = game.commands!;
  const fit = battleGridFit(game);
  for (const u of game.units.filter((u) => u.kind === 'Ship')) {
    expect(Math.hypot(...subtract(game.tracks.estimate(u).position, fit.center))).toBeLessThanOrEqual(
      fit.radius * 1000,
    );
  }
  expect(battleGridFit(game, game.flag.id).center).toEqual(game.flag.position);
  const units = game.units.filter(canCommand).slice(0, 2);
  fleet.select(units.map((u) => u.id));
  fleet.formation = 'Line';
  const plane = battlePlane(1000, 700, 1.3, 1, 18, [0, 0, 0]);
  const cell = pickCell(plane, 'battle', plane.project([5, 2, 0]));
  if (typeof cell === 'string') throw Error(cell);
  const point = metres(destination({ ...cell, z: -4 }));
  const preview = fleet.previewMove(point);
  expect(preview.error).toBeUndefined();
  expect(fleet.issue({ kind: 'Move', point, beside: true })).toBe(true);
  preview.goals[0].forEach((x, i) => expect(x).toBeCloseTo(point[i], 6));
  expect(preview.goals[1]).not.toEqual(point);
  fleet.members.forEach((unit, i) => {
    const { goal, frame } = fleet.tasks.get(unit.id) as Extract<Task, { kind: 'Move' }>;
    goal.forEach((x, k) => expect(x + frame.position[k]).toBeCloseTo(preview.goals[i][k], 6));
  });
  units[1].deltaV = 0;
  const rejected = fleet.previewMove(point);
  expect(rejected.error).toContain(units[1].name);
  expect(fleet.issue({ kind: 'Move', point, beside: true })).toBe(false);
  expect(fleet.warning).toBe(rejected.error);
});

it('takes a ship hundreds of kilometres over the battle grid to where it said, beside the flagship', () => {
  const { game } = patrol();
  game.assemble();
  const fleet = game.commands!;
  const escort = game.units.find((u) => u.model === 'vigil' && u.friendly)!;
  fleet.select([escort.id]);
  const spot = metres([620, -310, 45]);
  const point = spot.map((x, i) => x + game.flag.position[i]) as [number, number, number];
  const quote = fleet.previewMove(point);
  expect(quote.error).toBeUndefined();
  expect(Math.hypot(...subtract(quote.paths[0].at(-1)!, quote.goals[0]))).toBeLessThan(20_000);
  const before = escort.deltaV;
  expect(fleet.issue({ kind: 'Move', point, beside: true })).toBe(true);
  game.advance(quote.seconds);
  game.commit();
  const off = subtract(subtract(escort.position, game.flag.position), spot);
  expect(Math.hypot(...off)).toBeLessThan(20_000);
  expect(Math.hypot(...subtract(escort.velocity, game.flag.velocity))).toBeLessThan(25);
  expect(before - escort.deltaV).toBeCloseTo(quote.dv, -1);
});

it('retargets from the current position while keeping the original return reserve', () => {
  const { state, position } = voyage();
  expect(dispatchLocal(state(), key, block)).toBeUndefined();
  const first = fleetBook.waypoint('intrepid', 0)!;
  const now = first.end / 3;
  const here = position(now);
  const next = { ...block, x: -2, z: -3000 };
  expect(dispatchLocal(state(now), key, next)).toBeUndefined();
  const leg = fleetBook.waypoint('intrepid', now)!;
  expect(leg.from).toEqual(here);
  expect(leg.reserve).toBe(first.reserve);
  expect(position(leg.end)).toEqual(destination(next));
  expect(dispatchLocal(state(leg.end), key)).toBeUndefined();
});

it('carries fleet selection and maneuvers forward from patrol into Battle', () => {
  const { game } = patrol();
  game.assemble();
  const fleet = game.commands!;
  const escort = game.units.find((u) => u.model === 'vigil' && u.friendly)!;
  fleet.select([escort.id]);
  const goal = metres([2, -1, -0.75]);
  expect(fleet.issue({ kind: 'Move', point: goal, beside: true })).toBe(true);
  const ordered = fleet.tasks.get(escort.id) as Extract<Task, { kind: 'Move' }>;
  game.advance(1);
  game.engage();
  expect(fleet.members).toEqual([escort]);
  expect(fleet.tasks.get(escort.id)).toMatchObject({ kind: 'Move', goal: ordered.goal });
  // Nobody can be sent after a raider that has not been found.
  const [raider] = game.hostiles;
  expect(fleet.issue({ kind: 'Attack', target: raider.id })).toBe(false);
  game.tracks.acquire(raider, ratedG);
  expect(fleet.issue({ kind: 'Attack', target: raider.id })).toBe(true);
  expect(fleet.tasks.get(escort.id)).toMatchObject({ kind: 'Attack', target: raider.id });
});

it('dispatches and recalls a whole group in one update each, with different slots and a shared arrival', () => {
  const { state } = voyage();
  const s = state();
  const keys = ['fleet/intrepid', 'fleet/defender', 'fleet/wayfarer'];
  const layout = { shape: 'Wedge', spacing: 1600 } as const;
  const plans = planLocalGroup(s, keys, block, layout);
  if (typeof plans === 'string') throw Error(plans);
  expect(new Set(plans.map((l) => l.end)).size).toBe(1);
  expect(new Set(plans.map((l) => l.to.join(','))).size).toBe(3);
  const updates: string[] = [];
  const unsubscribe = fleetBook.subscribe(() => updates.push(fleetBook.save()));
  try {
    expect(dispatchLocal(s, keys, block, layout)).toBeUndefined();
    expect(updates.length).toBe(1);
    expect(parseBook(updates[0])?.waypoints).toEqual(plans);
    const t = plans[0].end + 1;
    const held = state(t);
    const positions = fleetPositions(held, held.orbitFor('earth'));
    for (const leg of plans) expect(positions.find((p) => p.ship.hull === leg.hull)?.offset).toEqual(leg.to);
    expect(dispatchLocal(held, keys)).toBeUndefined();
    expect(updates.length).toBe(2);
    expect(plans.every((leg) => fleetBook.waypoint(leg.hull, t)?.returning)).toBe(true);
  } finally {
    unsubscribe();
  }
});

it('keeps every order and reserve untouched if a slot is invalid or one member cannot afford the move', () => {
  const s = voyage().state();
  const keys = [key, 'fleet/defender'];
  const start = fleetBook.save();
  expect(dispatchLocal(s, keys, block, { shape: 'Stack', spacing: 5000000 })).toMatch(/radius/);
  expect(dispatchLocal(s, [key, 'fleet/cruiser'], block, { shape: 'Line', spacing: 2000 })).toMatch(/command/);
  const plans = planLocalGroup(s, keys, block, { shape: 'Line', spacing: 3000 });
  if (typeof plans === 'string') throw Error(plans);
  expect(
    fleetBook.sendToBlocks(
      plans.map((leg, i) => ({ leg, budget: i === 0 ? 100 : 0 })),
      J2000,
    ),
  ).toBe(false);
  expect(
    fleetBook.sendToBlocks(
      [0, 0].map((i) => ({ leg: plans[i], budget: 100 })),
      J2000,
    ),
  ).toBe(false);
  expect(fleetBook.save()).toBe(start);
});

const mixed = ['aurora', 'fleet/vigil', key, 'fleet/defender', 'fleet/wayfarer', 'fleet/scout', 'fleet/ev-01'];
const formation = { shape: 'Wedge', spacing: 1800 } as const;

it('takes the carrier and escort to the same block as the fleet, saves mid-flight and returns to the moving yard', () => {
  const session = new ShipSession(() => {}, J2000);
  session.nav.discard();
  const status = session.snapshot(true);
  const plans = planLocalGroup(status, mixed, block, formation);
  if (typeof plans === 'string') throw Error(plans);
  expect(plans).toHaveLength(7);
  const flag = plans[0];
  expect(plans.every((leg) => leg.end === flag.end)).toBe(true);
  const startFuel = availableDeltaV(session.ship.fuel);
  expect(dispatchLocal(status, mixed, block, formation, session.ship)).toBeUndefined();
  expect(availableDeltaV(session.ship.fuel)).toBeCloseTo(startFuel - flag.burn);
  expect(session.berth).toBeUndefined();
  expect(session.ship.freeFlight?.waypoint).toEqual(flag);
  const save = (s: ShipSession) => parseShipSave(saveShip(s.ship, s.nav, 1000));
  const fly = (s: ShipSession, t: number) => {
    s.ship.clock.elapsed = t;
    s.ship.sync();
    return s.snapshot(true);
  };
  fly(session, flag.end / 2);
  const fleet = fleetBook.save();
  const saved = save(session);
  fleetBook.clear();
  fleetBook.restore(fleet);
  const reload = new ShipSession(() => {}, saved, 1000);
  expect(reload.ship.fuel).toBe(session.ship.fuel);
  expect(reload.ship.state).toEqual(session.ship.state);
  expect(Math.hypot(...subtract(reload.ship.relativePosition(), waypointAt(flag, flag.end / 2)))).toBeLessThan(1e-6);
  const holding = fly(reload, flag.end + 4000);
  const ring = holding.orbitFor('earth');
  const ships = fleetPositions(holding, ring);
  expect(Math.hypot(...subtract(reload.ship.relativePosition(), flag.to))).toBeLessThan(1e-6);
  for (const leg of plans.slice(1)) expect(ships.find((p) => p.ship.hull === leg.hull)?.offset).toEqual(leg.to);
  expect(dispatchLocal(holding, mixed, undefined, undefined, reload.ship)).toBeUndefined();
  const back = reload.ship.freeFlight!.waypoint!;
  expect(back.returning).toBe(true);
  fly(reload, back.end);
  expect(reload.berth?.slot).toBeNull();
  expect(Math.hypot(...subtract(reload.ship.relativePosition(), back.to))).toBeLessThan(1e-6);
  expect(reload.ship.fuel).toBe(session.ship.fuel);
  const parked = new ShipSession(() => {}, save(reload), 1000);
  expect(parked.ship.fuel).toBe(session.ship.fuel);
  expect(parked.berth?.slot).toBeNull();
});

it('hands off the live escort at the current position and returns both ships to Battle without stale orders', () => {
  const session = new ShipSession(() => {}, J2000);
  session.nav.discard();
  const { ship } = session;
  const escort = structuredClone(ship.state);
  escort.position[1] += 4;
  ship.escort = { state: escort, deltaV: 1234 };
  const s = session.snapshot(true);
  const start = subtract(escort.position, s.orbitFor('earth').position);
  expect(dispatchLocal(s, mixed, block, formation, ship)).toBeUndefined();
  expect(ship.escort).toBeUndefined();
  const leg = fleetBook.waypoint('vigil', 0)!;
  expect(leg.from).toEqual(start);
  ship.clock.elapsed = leg.end + 1;
  ship.sync();
  const orbit = new AdmiralOrbit(session.snapshot(true), ship);
  const game = new VesselBattle('eagle', orbit, true);
  game.assemble();
  const vigil = game.units.find((u) => u.model === 'vigil')!;
  expect(vigil.deltaV).toBe(1234);
  const at = orbit.state(vigil, game.origin);
  expect(
    Math.hypot(...subtract(subtract(at.position, session.snapshot(true).orbitFor('earth').position), leg.to)),
  ).toBeLessThan(1e-6);
  expect(fleetBook.waypoint('vigil', ship.clock.elapsed)).toEqual(leg);
  game.advance(0.1);
  expect(ship.freeFlight?.waypoint).toBeUndefined();
  expect(ship.escort).toBeDefined();
  expect(fleetBook.waypoint('vigil', ship.clock.elapsed)).toBeUndefined();
  expect(fleetBook.waypoint('intrepid', ship.clock.elapsed)).toBeDefined();
});

it('takes Vigil off her Local order when a battle opened under it is resumed from a checkpoint and flown', () => {
  const session = new ShipSession(() => {}, J2000);
  session.nav.discard();
  const { ship } = session;
  expect(dispatchLocal(session.snapshot(true), mixed, block, formation, ship)).toBeUndefined();
  const open = () => new VesselBattle('eagle', new AdmiralOrbit(session.snapshot(true), ship), true);
  const looked = open();
  looked.engage();
  const saved = structuredClone(looked.checkpoint());
  const game = open();
  game.resume(saved);
  // Looking at the grid, before or after a reload, leaves her orders alone.
  expect(fleetBook.waypoint('vigil', ship.clock.elapsed)).toBeDefined();
  game.advance(0.1);
  expect(ship.escort).toBeDefined();
  expect(fleetBook.waypoint('vigil', ship.clock.elapsed)).toBeUndefined();
  expect(fleetBook.waypoint('intrepid', ship.clock.elapsed)).toBeDefined();
});

it('rejects a mixed order without spending fuel, moving the escort or sending a partial fleet', () => {
  const session = new ShipSession(() => {}, J2000);
  session.nav.discard();
  const { ship } = session;
  const s = session.snapshot(true);
  const fuel = ship.fuel,
    saved = fleetBook.save();
  expect(dispatchLocal(s, mixed, block, { ...formation, spacing: 0.01 }, ship)).toMatch(/spacing/);
  expect(dispatchLocal(s, mixed, block, formation)).toMatch(/Refresh/);
  expect(dispatchLocal(s, [...mixed, 'fleet/cruiser'], block, formation, ship)).toMatch(/command/);
  expect(ship.fuel).toBe(fuel);
  expect(ship.freeFlight).toBeUndefined();
  expect(fleetBook.save()).toBe(saved);
});
