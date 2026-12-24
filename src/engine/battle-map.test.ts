import { fleetFor } from './capitals';
import { expect, it } from 'vitest';
import { sol } from '../data/sol';
import { J2000 } from '../lib/astro/constants';
import { norm, planCourse } from '../lib/flight/navigation';
import { FlightSimulation } from '../lib/flight/simulation';
import { subtract } from '../lib/flight/propagator';
import { openExchange, rollMarkets, shiftMs } from '../lib/flight/ship-economy';
import { COMBAT_STEP } from '../lib/flight/salvo';
import { Navigation } from './guidance';
import { OrbitalPorts } from './ship-ports';
import { battleProjection, initialView, localPicture, relativeFix, type Blip } from './battle-map';
import { BattleDrill, drillLimit } from './battle-drill';

function orbit() {
  const sim = new FlightSimulation(sol, 'earth', J2000);
  const nav = new Navigation(sim, () => {}, false);
  const ports = new OrbitalPorts(J2000);
  const traffic = { exchange: rollMarkets(openExchange(), 0), now: shiftMs / 2, assigned: false };
  const at = (time: number) => {
    sim.clock.elapsed = time;
    sim.sync();
    return localPicture(ports.snapshot(nav.snapshot()), traffic);
  };
  return { sim, at };
}

it('keeps X/Y linear at the pole, resolves signed Z from the side and centers any tracked fix', () => {
  const top = battleProjection(640, 640, 100, { yaw: 0, pitch: Math.PI / 2, zoom: 1 });
  const a = top.project([1, 2, -50]),
    b = top.project([1, 2, 50]);
  expect(a.y).toBeCloseTo(b.y);
  expect(b.depth - a.depth).toBeCloseTo(100);
  expect(b.x - 320).toBeCloseTo(top.pixels);
  expect(320 - b.y).toBeCloseTo(top.pixels * 2);
  const side = battleProjection(640, 640, 100, { yaw: 0, pitch: 0, zoom: 2 });
  expect(side.project([0, 5, -10]).y - side.project([0, 0, 10]).y).toBeCloseTo(top.pixels * 40);
  for (const zoom of [0.2, 1, 25]) {
    const f = battleProjection(600, 400, 25000, { ...initialView, zoom }, [100, -5300, 801]);
    expect(f.project(f.center)).toEqual({ x: 300, y: 200, depth: 0 });
    expect(f.step * f.pixels).toBeGreaterThanOrEqual(40);
    expect(f.step * f.pixels).toBeLessThanOrEqual(100);
  }
});

it('separates sideways speed from signed closing, including coincident and schematic fixes', () => {
  const flag: Blip = {
    kind: 'flag',
    id: 'a',
    name: 'A',
    role: 'Flagship',
    past: [],
    future: [],
    position: [1, 2, 3],
    velocity: [15, 0, -10],
  };
  const ship: Blip = { ...flag, position: [1, 2, 15], velocity: [18, 0, -14] };
  expect(relativeFix(ship, flag)).toMatchObject({ range: 12, closing: 4, speed: 5 });
  expect(relativeFix({ ...ship, position: [1, 2, -9] }, flag).closing).toBe(-4);
  expect(relativeFix(flag, flag).closing).toBeUndefined();
  expect(relativeFix({ ...ship, velocity: undefined }, flag).speed).toBeUndefined();
});

it('matches live orbital velocity and keeps ship, rescue and freight tracks linked to the right sites', () => {
  const { at } = orbit();
  const { contacts } = at(0);
  const later = at(1).contacts;
  expect(new Set(contacts.map((c) => c.id)).size).toBe(contacts.length);
  expect(contacts.filter((c) => c.kind === 'ship')).toHaveLength(fleetFor('earth').length);
  expect(contacts.find((c) => c.kind === 'rescue')?.inspect).toBe('distress');
  const dock = contacts.find((c) => c.name === 'Crown Pier')!.position;
  expect(norm(subtract(contacts.find((c) => c.id === 'freighter')!.future.at(-1)!, dock))).toBeLessThan(1e-6);
  for (const c of contacts.filter((c) => c.velocity)) {
    const moved = later.find((t) => t.id === c.id)!;
    expect(norm(subtract(subtract(moved.position, c.position), c.velocity!))).toBeLessThan(0.004);
    expect(c.future[0]).toEqual(c.position);
    if (c.past.length) expect(c.past.at(-1)).toEqual(c.position);
  }
});

it('joins the transfer and live ship in one host frame, then switches to the lunar ring', () => {
  const { sim, at } = orbit();
  const course = planCourse(sol, { ...sim.order('moon', 1), constantDrive: true });
  sim.execute(course);
  const mid = at((course.cutoff + course.flip) / 2);
  const ship = mid.contacts[0];
  expect(ship.past.at(-1)).toEqual(ship.position);
  expect(ship.future[0]).toEqual(ship.position);
  const dock = at(course.arrival + 10);
  expect(dock.host).toBe('Moon');
  expect(dock.contacts.some((c) => c.id.startsWith('station/moon/'))).toBe(true);
  expect(dock.contacts.some((c) => c.id.startsWith('station/earth/'))).toBe(false);
});

it('plots real sensor history with no future path on incoming fire and follows the current Earth fix', () => {
  const drill = new BattleDrill(J2000);
  const { picture, now } = drill.snapshot();
  const shots = picture.contacts.filter((c) => c.kind === 'incoming');
  expect(shots).toHaveLength(3);
  expect(shots.every((c) => c.future.length === 1)).toBe(true);
  expect(picture.contacts.some((c) => c.position[2] < -5000)).toBe(true);
  expect(picture.contacts.some((c) => c.position[2] > 5000)).toBe(true);
  for (const c of picture.contacts) {
    expect(c.past.length).toBeGreaterThan(1);
    expect(norm(subtract(c.past.at(-1)!, c.position))).toBeLessThan(0.0001);
  }
  drill.step();
  const next = drill.snapshot();
  expect(next.now - now).toBe(COMBAT_STEP);
  expect(norm(subtract(next.picture.contacts[0].position, picture.contacts[0].position)) / COMBAT_STEP).toBeCloseTo(
    norm(picture.contacts[0].velocity!),
    4,
  );
});

it('keeps committed orders on their original target and reconciles salvos, impacts and the end of the exercise', () => {
  const drill = new BattleDrill(J2000);
  expect(drill.order('salvo')).toBe(true);
  drill.target(2);
  drill.step();
  const q = drill.snapshot();
  expect(q.lock).toBe(2);
  expect(q.report.orders[0]).toMatchObject({ target: 1, remaining: 2 });
  expect(q.picture.contacts.some((c) => c.kind === 'outgoing' && c.future.length > 1)).toBe(true);
  let impact = false;
  for (let t = q.now; t < drillLimit; t += COMBAT_STEP) {
    drill.step();
    if (!impact) impact = !!drill.snapshot().picture.impacts?.length;
  }
  expect(impact).toBe(true);
  const end = drill.snapshot();
  expect(end.result).toBeTruthy();
  expect(drill.order('missile')).toBe(false);
  drill.step();
  expect(drill.snapshot().now).toBe(end.now);
});

it('accounts for missile and MAC reloads, point defense and evasion within a single exercise', () => {
  const drill = new BattleDrill(J2000);
  const before = drill.snapshot().report;
  expect(drill.order('defense')).toBe(true);
  expect(drill.order('evade')).toBe(true);
  expect(drill.order('evade')).toBe(false);
  for (const kind of ['missile', 'battery'] as const) {
    expect(drill.order(kind)).toBe(true);
    expect(drill.order(kind)).toBe(false);
  }
  const after = drill.snapshot().report;
  expect(after.rounds).toBe(before.rounds - 1);
  expect(after.stock).toBe(before.stock - 1);
  expect(after.defense.pd).toBe(false);
  expect(after.defense.packs).toBe(before.defense.packs - 1);
  expect(new BattleDrill(J2000).snapshot().report).toEqual(before);
});

it('ends the drill if incoming shots disable the flagship', () => {
  const drill = new BattleDrill(J2000);
  drill.order('defense');
  for (let time = 0; time < drillLimit; time += COMBAT_STEP) drill.step();
  const end = drill.snapshot();
  expect(end.result).toBe('Aurora disabled');
  expect(end.report.hull).toBe(0);
  expect(end.now).toBeLessThan(drillLimit);
  expect(drill.order('evade')).toBe(false);
});
