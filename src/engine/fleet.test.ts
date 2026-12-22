import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sol } from '../data/sol';
import { J2000 } from '../lib/astro/constants';
import { type Order, type Result, norm, planCourse, sampleCourse, stationAt } from '../lib/flight/navigation';
import { blueprint } from '../lib/flight/shipyard';
import { combatFrame } from './combat-chart';
import { bearing, autoRange, radarDial, zoomRange } from './scope';
import { Opposition } from './opposition';
import { FlightSimulation } from '../lib/flight/simulation';
import type { Propagator } from '../lib/flight/propagator';
import { Fleet } from './fleet';
import { placeMarker, type Obstacle } from './ship-markers';

class WorkerStub {
  static instances: WorkerStub[] = [];
  onmessage!: (event: { data: Result }) => void;
  order!: Order;
  terminate = vi.fn();
  constructor() {
    WorkerStub.instances.push(this);
  }
  postMessage(order: Order) {
    this.order = structuredClone(order);
  }
  finish() {
    this.onmessage({ data: { course: planCourse(sol, this.order) } });
  }
}

beforeEach(() => {
  vi.stubGlobal('Worker', WorkerStub);
  // Two cores leave one worker, so the newest one always holds the selected route.
  vi.stubGlobal('navigator', { hardwareConcurrency: 2 });
});
afterEach(() => {
  vi.unstubAllGlobals();
  WorkerStub.instances.length = 0;
});

function fleetAtEarth() {
  return new Fleet(sol, 'earth', J2000, () => {});
}
function finish() {
  WorkerStub.instances.at(-1)!.finish();
}
function launchPair() {
  const fleet = fleetAtEarth();
  finish();
  fleet.execute(true);
  fleet.select(2);
  fleet.selected.guidance.plan('mars', 3);
  finish();
  fleet.execute(false);
  return fleet;
}

describe('intercept orders', () => {
  it('waits for fixes, pauses to edit, and expires a solution when the selection changes', () => {
    const fleet = fleetAtEarth();
    fleet.targetHostile(1);
    fleet.prepareIntercept();
    expect(fleet.snapshot().interceptDraft?.error).toContain('Collect');
    expect(fleet.commitIntercept()).toBe(false);
    const fuel = fleet.selected.simulation.fuel;
    fleet.observeIntercept();
    const first = fleet.snapshot().interceptDraft?.course;
    expect(first?.departure).toBe(10);
    expect(fleet.clock.paused).toBe(true);
    fleet.prepareIntercept(3, 3000);
    expect(fleet.snapshot().interceptDraft?.course?.intercept?.separation).toBe(3000);
    fleet.cancelIntercept();
    expect(fleet.selected.simulation.fuel).toBe(fuel);
    expect(fleet.selected.simulation.route).toHaveLength(0);
    fleet.prepareIntercept();
    fleet.select(2);
    expect(fleet.commitIntercept()).toBe(false);
  });
  it('lets a patrol evade a fixed pass and measures the miss from a fresh report', () => {
    const fleet = fleetAtEarth();
    fleet.targetHostile(1);
    fleet.prepareIntercept(3);
    fleet.observeIntercept();
    const c = fleet.snapshot().interceptDraft!.course!;
    expect(fleet.commitIntercept()).toBe(true);
    expect(fleet.selected.simulation.setRefuel(0, true)).toBe(false);
    fleet.clock.rate = 43200000;
    fleet.clock.advance(0.1);
    const s = fleet.snapshot();
    expect(s.fleetTime).toBe(c.arrival);
    expect(s.pass?.range).toBeCloseTo(s.combat.range!);
    expect(s.pass!.range!).toBeGreaterThan(s.pass!.planned + 500);
    expect(s.liveFuel).toBeCloseTo(c.startFuel - c.fuelUsed);
    expect(s.phase).toBe('parked');
    expect(s.route).toHaveLength(0);
    expect(fleet.selected.simulation.refuel()).toBe(false);
  });
  it('replots mid-burn from current velocity and fuel without charging for the original capture', () => {
    const fleet = fleetAtEarth();
    fleet.targetHostile(1);
    fleet.prepareIntercept();
    fleet.observeIntercept();
    expect(fleet.commitIntercept()).toBe(true);
    fleet.clock.rate = 300;
    for (let i = 0; i < 20; i++) fleet.clock.advance(0.1);
    const sim = fleet.selected.simulation;
    const before = sim.course;
    fleet.prepareIntercept(3, 3000);
    const next = fleet.snapshot().interceptDraft!.course!;
    expect(sim.course).toBe(before);
    expect(next.samples[0]).toMatchObject({ position: sim.state.position, velocity: sim.state.velocity });
    expect(next.startFuel).toBe(sim.fuel);
    expect(fleet.commitIntercept()).toBe(true);
    expect(sim.course).toBe(next);
  });

  it('keeps existing planetary orders intact', () => {
    const fleet = fleetAtEarth();
    finish();
    fleet.execute(true);
    const before = fleet.selected.simulation.course;
    fleet.targetHostile(1);
    fleet.prepareIntercept();
    expect(fleet.snapshot().interceptDraft?.error).toContain('route');
    expect(fleet.commitIntercept()).toBe(false);
    expect(fleet.selected.simulation.course).toBe(before);
  });

  it('requires independently observed movement before a patrol lights its drives, even at high warp', () => {
    const sources = (hidden: (t: number) => boolean) => {
      const sim = new FlightSimulation(sol, 'earth', J2000);
      const patrol = new Opposition(
        sol,
        J2000,
        'earth',
        () => '',
        (_, t, g) => sim.stateAt(t, g).velocity,
      );
      const at = (t: number, g: Propagator) => [
        { id: 1, position: sim.positionAt(t, g), burn: 0, pulse: null, quiet: hidden(t) ? 1 : undefined },
      ];
      patrol.observe(0, at(0, sim.gravity));
      patrol.advance(575, [], at);
      patrol.advance(600, [], at);
      return patrol.tracks.map((t) => t.source);
    };
    expect(sources(() => false)).toEqual(['Engine', 'Engine', 'Engine']);
    for (const hidden of [() => true, (t: number) => t < 600, (t: number) => t === 575])
      expect(sources(hidden)).toEqual(['Passive', 'Passive', 'Passive']);
  });
});

describe('radar on the navigation chart', () => {
  it('keeps the command ship fixed and preserves bearings at different ranges', () => {
    const fleet = fleetAtEarth();
    fleet.targetHostile(1);
    const s = { ...fleet.snapshot(), camera: 'map' as const };
    const dial = radarDial(1440, 900, 676);
    expect(autoRange(null)).toBe(40000);
    expect(autoRange(13000)).toBe(20000);
    expect(zoomRange(20000, 2)).toBe(10000);
    expect(zoomRange(2500, 2)).toBe(2500);
    expect(zoomRange(6000000, 0.5)).toBe(6000000);
    const first = combatFrame(s, 1440, 900, 1, [0, 0], false, { ...dial, range: 20000 });
    const second = combatFrame(s, 1440, 900, 1, [0, 0], false, { ...dial, range: 10000 });
    expect(first.project(first.ship)).toEqual([dial.x, dial.y]);
    expect(second.project(second.ship)).toEqual([dial.x, dial.y]);
    expect(first.angle).toBe(0);
    expect(second.scale).toBe(first.scale * 2);
    expect(first.target?.number).toBe(1);
    const [x, y] = first.project(first.other);
    expect(bearing(first.ship, first.other)).toBe(bearing([0, 0, 0], [x - dial.x, dial.y - y, 0]));
  });

  it('returns to a paused orbit after a listening watch and keeps the selected contact', () => {
    const fleet = fleetAtEarth();
    fleet.targetHostile(2);
    fleet.watch(true);
    fleet.clock.advance(0.1);
    fleet.endWatch();
    expect(fleet.snapshot()).toMatchObject({ paused: true, fleetTime: 4.5, combat: { target: 2 } });
    fleet.clock.advance(0.1);
    expect(fleet.clock.elapsed).toBe(4.5);
  });

  it('resuming a course on radar preserves the flight clock and orders when leaving', () => {
    const radar = fleetAtEarth();
    finish();
    radar.execute(true);
    const normal = fleetAtEarth();
    finish();
    normal.execute(false);
    radar.watch(true);
    for (let i = 0; i < 50; i++) {
      if (i === 40) radar.endWatch();
      radar.clock.advance(0.1);
      normal.clock.advance(0.1);
    }
    expect(radar.clock.paused).toBe(false);
    expect(radar.clock.elapsed).toBe(normal.clock.elapsed);
    expect(radar.snapshot().phase).toBe('coasting');
  });

  it('disallows live watch and weapons while previewing a draft', () => {
    const fleet = fleetAtEarth();
    finish();
    fleet.targetHostile(1);
    fleet.selected.guidance.togglePreview();
    fleet.watch(true);
    expect(fleet.clock.paused).toBe(true);
    expect(fleet.launchMissile()).toBe(false);
    expect(fleet.fireBattery()).toBe(false);
    fleet.selected.guidance.advancePreview(3);
    expect(fleet.pulse()).toBe(false);
    expect(fleet.snapshot().fleetTime).toBe(0);
  });
});

describe('fleet orders', () => {
  it('can queue two independent departures at the same time and run them on one clock', () => {
    const fleet = fleetAtEarth();
    const [a, b] = fleet.ships;
    expect(a.simulation.state.position).not.toEqual(b.simulation.state.position);
    finish();
    expect(b.simulation.execute(a.guidance.course!)).toBe(false);
    fleet.execute(true);
    fleet.clock.advance(0.1);
    expect(fleet.clock.elapsed).toBe(0);
    expect(fleet.snapshot().ships[0]).toMatchObject({ queued: true, target: 'moon', drive: 1 });
    fleet.select(2);
    b.guidance.plan('mars', 2);
    finish();
    fleet.execute(true);
    expect(fleet.underway).toBe(2);
    fleet.togglePause();
    fleet.clock.rate = 3000;
    fleet.clock.advance(0.1);
    for (const { simulation: sim } of fleet.ships) {
      expect(sim.state).toEqual(sampleCourse(sim.course!, 300));
      expect(sim.jd).toBeCloseTo(J2000 + 300 / 86400, 8);
    }
    fleet.select(1);
    expect(fleet.clock.paused).toBe(false);
    expect(fleet.snapshot()).toMatchObject({ selected: 1, target: 'moon', drive: 1 });
    fleet.select(2);
    expect(fleet.snapshot()).toMatchObject({ selected: 2, target: 'mars', drive: 2 });
  });

  it('keeps forecasts and stale worker responses scoped to the issuing ship', () => {
    const fleet = fleetAtEarth();
    const [a, b] = fleet.ships;
    const pending = WorkerStub.instances[0];
    fleet.select(2);
    expect(pending.terminate).toHaveBeenCalledOnce();
    pending.finish();
    expect(a.guidance.course).toBeNull();
    expect(b.guidance.course).toBeNull();
    b.guidance.plan('venus', 2.5);
    finish();
    fleet.select(1);
    finish();
    expect(fleet.snapshot()).toMatchObject({ target: 'moon', drive: 1 });
    fleet.select(2);
    expect(fleet.snapshot()).toMatchObject({ target: 'venus', drive: 2.5, course: { target: 'venus' } });
    fleet.execute(false);
    expect(a.guidance.course).toBeNull();
    expect(a.guidance.planning).toBe(false);
    fleet.clock.advance(0.1);
    fleet.select(1);
    expect(fleet.clock.paused).toBe(false);
    expect(a.simulation.phase).toBe('parked');
    expect(norm(a.simulation.relativePosition())).toBeCloseTo(a.simulation.launchRadius, 4);
  });

  it('previews peers at the same future instant and cancels without changing live states', () => {
    const fleet = launchPair();
    fleet.clock.advance(0.1);
    const [a, b] = fleet.ships;
    const before = fleet.ships.map((ship) => structuredClone(ship.simulation.state));
    const previous = b.simulation.course;
    b.guidance.plan('venus', 2);
    finish();
    expect(fleet.clock.paused).toBe(true);
    b.guidance.scrub(0.02);
    const snapshot = fleet.snapshot();
    expect(snapshot.ships[0].position).toEqual(sampleCourse(a.simulation.course!, snapshot.state.elapsed).position);
    expect(snapshot.ships[0].position).not.toEqual(before[0].position);
    fleet.clock.advance(0.1);
    b.guidance.discard();
    expect(b.simulation.course).toBe(previous);
    expect(fleet.ships.map((ship) => ship.simulation.state)).toEqual(before);
  });

  it('keeps a docked ship moving with its station and pauses only after the last arrival', () => {
    const fleet = launchPair();
    const [a, b] = fleet.ships;
    const moon = a.simulation.course!;
    const mars = b.simulation.course!;
    fleet.select(1);
    fleet.clock.rate = 4320000;
    fleet.clock.advance(0.1);
    expect(fleet.underway).toBe(1);
    expect(fleet.clock.paused).toBe(false);
    expect(a.simulation.reference.id).toBe('moon');
    const station = stationAt(a.simulation.gravity, 'moon', fleet.clock.elapsed, [0, 0, 0], moon.slot);
    expect(a.simulation.state.position).toEqual(station.state.position);
    expect(a.simulation.state.velocity).toEqual(station.state.velocity);
    expect(a.simulation.state.position).not.toEqual(moon.samples.at(-1)!.position);
    expect(b.simulation.state.elapsed).toBe(a.simulation.state.elapsed);
    for (let i = 0; i < 50 && !fleet.clock.paused; i++) fleet.clock.advance(0.1);
    expect(fleet.clock.paused).toBe(true);
    expect(fleet.clock.elapsed).toBe(mars.arrival);
    expect(b.simulation.reference.id).toBe('mars');
    a.guidance.plan('earth', 1);
    finish();
    expect(a.guidance.course!.samples[0].position).toEqual(a.simulation.state.position);
  });

  it('adds and restarts only the selected ship at the current epoch', () => {
    const fleet = launchPair();
    fleet.clock.advance(0.1);
    const original = fleet.ships.map((ship) => ship.simulation.course);
    fleet.add('sun');
    expect(fleet.ships).toHaveLength(2);
    fleet.add('mars');
    expect(fleet.clock.paused).toBe(true);
    expect(fleet.selected.simulation.reference.id).toBe('mars');
    expect(fleet.selected.simulation.state.elapsed).toBe(fleet.clock.elapsed);
    finish();
    fleet.execute(false);
    fleet.clock.advance(0.1);
    fleet.restart();
    expect(fleet.selected.simulation.state.elapsed).toBe(fleet.clock.elapsed);
    expect(fleet.selected.simulation.course).toBeNull();
    expect(fleet.clock.ships.size).toBe(3);
    expect(fleet.ships.slice(0, 2).map((ship) => ship.simulation.course)).toEqual(original);
    fleet.dispose();
    expect(fleet.clock.ships.size).toBe(0);
    expect(WorkerStub.instances.at(-1)!.terminate).toHaveBeenCalled();
  });

  it('plays the same automatic trajectory independent of selection', () => {
    const fleet = launchPair();
    const [a, b] = fleet.ships;
    for (let i = 0; i < 800 && !fleet.clock.paused; i++) {
      fleet.select((i % 2) + 1);
      fleet.clock.advance(0.1);
      expect(a.simulation.state.elapsed).toBe(b.simulation.state.elapsed);
    }
    expect(fleet.underway).toBe(0);
    expect(fleet.clock.paused).toBe(true);
  });
});

it('separates co-located ship hit targets on a phone', () => {
  const occupied: Obstacle[] = [{ x: 160, y: 260, radius: 20 }];
  for (let i = 0; i < 8; i++) {
    const [x, y] = placeMarker([160, 260], occupied, 320, 568);
    for (const other of occupied)
      expect(Math.hypot(x - other.x, y - other.y)).toBeGreaterThanOrEqual(22 + other.radius);
    occupied.push({ x, y, radius: 25 });
  }
});

describe('fleet routes and sensors', () => {
  it('preserves future plans while switching ships and discards stale refill forecasts', () => {
    const fleet = fleetAtEarth();
    const nav = fleet.selected.guidance;
    finish();
    fleet.execute(true);
    const sim = fleet.selected.simulation;
    const departure = structuredClone(sim.state);
    const moon = sim.course!;
    nav.append();
    const stale = WorkerStub.instances.at(-1)!;
    expect(stale.order.state).toEqual(moon.samples.at(-1));
    expect(stale.order.origin).toBe('moon');
    expect(stale.order.stationSlot).toBe(moon.slot);
    expect(stale.order.fuel).toBeLessThan(sim.fuel);
    nav.toggleRefuel();
    expect(WorkerStub.instances.at(-1)!.order.fuel).toBe(sim.fuel);
    stale.finish();
    expect(nav.course).toBeNull();
    nav.discard();
    expect(sim.route[0].refuel).toBe(false);
    nav.append();
    nav.plan('mars', 3);
    finish();
    nav.scrub(0.5);
    expect(fleet.snapshot().state.elapsed).toBeGreaterThan(moon.arrival);
    expect(sim.state).toEqual(departure);
    expect(fleet.pulse()).toBe(false);
    fleet.select(2);
    fleet.select(1);
    expect(nav.appending).toBe(true);
    fleet.execute(true);
    const mars = sim.route[1].course;
    expect(nav.target).toBe('moon');
    fleet.select(2);
    fleet.selected.guidance.plan('jupiter', 1.5);
    finish();
    const t = (mars.brake + mars.arrival) / 2;
    fleet.selected.guidance.scrub(t / fleet.selected.guidance.course!.arrival);
    const preview = fleet.snapshot();
    expect(preview.ships[0].position).toEqual(sampleCourse(mars, preview.state.elapsed).position);
    expect(preview.ships[0].burn).toBeGreaterThan(0);
    fleet.execute(false);
    fleet.clock.rate = t * 10;
    fleet.clock.advance(0.1);
    fleet.select(1);
    expect(fleet.snapshot()).toMatchObject({ target: 'mars', legIndex: 1, reference: 'moon', drive: 3 });
    nav.plan('venus', 2);
    nav.discard();
    expect(sim.route).toHaveLength(2);
    expect(nav.target).toBe('mars');
  });

  it('keeps pulse cooldown per ship on the live clock, including while paused', () => {
    const fleet = fleetAtEarth();
    finish();
    fleet.execute(true);
    expect(fleet.pulse()).toBe(true);
    const first = fleet.snapshot().sensors;
    expect(first.echoCount).toBe(7); // Vega and both three-ship patrols.
    fleet.clock.advance(0.1);
    expect(fleet.pulse()).toBe(false);
    expect(fleet.snapshot().sensors.cooldown).toBe(first.cooldown);
    fleet.select(2);
    expect(fleet.snapshot().sensors.contacts[0].source).toBe('Pulse');
    expect(fleet.pulse()).toBe(true);
    fleet.select(1);
    fleet.togglePause();
    fleet.clock.rate = 300000;
    fleet.clock.advance(0.1);
    expect(fleet.pulse()).toBe(true);
  });
});

describe('opposing fleet', () => {
  it('shares confirmed sightings without adding enemies to commands, routes or forecasts', () => {
    const fleet = fleetAtEarth();
    const before = fleet.snapshot();
    expect(before.ships.map((s) => s.id)).toEqual([1, 2]);
    expect(before.hostiles).toHaveLength(3);
    expect(before.hostiles[0]).toMatchObject({ number: 1, live: true, source: 'Passive' });
    expect(fleet.pulse()).toBe(true);
    const reported = fleet.snapshot().hostiles;
    expect(reported).toHaveLength(6);
    const observed = fleet.snapshot().observations;
    expect(observed.map((o) => o.number)).toEqual(reported.map((t) => t.number));
    expect(observed.slice(3).every((o) => !o.hull && o.trail.samples.length === 0)).toBe(true);
    expect(reported[3]).toMatchObject({ number: 4, source: 'Echo', time: 0, live: false });
    expect(fleet.snapshot().sensors.contacts.map((c) => c.id)).toEqual([2]);
    expect(fleet.clock.ships.size).toBe(2);
    fleet.select(-1);
    expect(fleet.selected.id).toBe(1);
    finish();
    fleet.selected.guidance.scrub(1);
    expect(fleet.pulse()).toBe(false);
    expect(fleet.snapshot().hostiles).toEqual(reported);
    fleet.select(2);
    expect(fleet.snapshot().hostiles).toEqual(reported);
    fleet.clock.advance(0.1);
    expect(fleet.clock.elapsed).toBe(0);
    expect(fleet.snapshot().hostiles).toEqual(reported);
    expect(fleet.underway).toBe(0);
  });

  it('loses and reacquires a lunar patrol even across large clock jumps without prolonging the trip', () => {
    const fleet = new Fleet(sol, 'earth', 2461393, () => {});
    finish();
    const { arrival, departure, cutoff } = fleet.selected.guidance.course!;
    fleet.pulse();
    fleet.execute(false);
    const jump = (t: number) => {
      fleet.clock.rate = (t - fleet.clock.elapsed) * 10;
      fleet.clock.advance(0.1);
      return fleet.snapshot().hostiles;
    };
    const firing = (departure + cutoff) / 2;
    const burning = jump(firing + 1);
    expect(burning[3]).toMatchObject({ live: true, source: 'Engine' });
    const quiet = jump(firing + 60);
    expect(quiet[3]).toEqual({ ...burning[3], live: false });
    const lost = jump(12 * 3600);
    expect(lost.map((t) => t.live)).toEqual(Array(6).fill(false));
    const frozen = fleet.snapshot().observations[3];
    expect(frozen.hull).toBeUndefined();
    expect(frozen.trail.latest.time).toBe(lost[3].time);
    expect(lost[3].time).toBeLessThan(fleet.clock.elapsed);
    expect(lost[3].position).not.toEqual(burning[3].position);
    expect(jump(12 * 3600 + 600)).toEqual(lost);
    expect(fleet.snapshot().observations[3]).toEqual(frozen);
    const reacquired = jump(arrival + 3600);
    expect(reacquired[3]).toMatchObject({ live: true, source: 'Passive', time: arrival, number: 4 });
    expect(reacquired[3].position).not.toEqual(lost[3].position);
    expect(fleet.snapshot().observations[3].trail.latest.section).toBeGreaterThan(frozen.trail.latest.section);
    expect(fleet.clock.elapsed).toBe(arrival);
    expect(fleet.clock.paused).toBe(true);
    expect(fleet.underway).toBe(0);
  });
});

describe('naval combat', () => {
  it('refits one ship, preserves defense orders, and restores the fitted design', () => {
    const fleet = fleetAtEarth();
    expect(fleet.snapshot().ships.map((v) => v.shipClass)).toEqual(['Frigate', 'Destroyer']);
    fleet.toggleDefense('evade');
    expect(fleet.refit({ ...blueprint('Frigate'), battery: 'drone' })).toBe(false);
    expect(fleet.refit({ ...blueprint('Carrier'), module: 'Screen' })).toBe(true);
    expect(fleet.snapshot().combat).toMatchObject({
      rounds: 4,
      stock: 3,
      defense: { bursts: 5, packs: 1, evade: true },
    });
    fleet.select(2);
    expect(fleet.snapshot().combat).toMatchObject({
      rounds: 6,
      stock: 4,
      defense: { bursts: 2, packs: 3, evade: false },
    });
    fleet.select(1);
    fleet.restart();
    expect(fleet.snapshot().combat.fit.design).toEqual({ ...blueprint('Carrier'), module: 'Screen' });
  });

  it('keeps reconfiguration and fire out of trajectory previews, transit and active combat', () => {
    const fleet = fleetAtEarth();
    finish();
    fleet.targetHostile(1);
    fleet.selected.guidance.scrub(0.1);
    expect(fleet.fireBattery()).toBe(false);
    expect(fleet.silent()).toBe(false);
    expect(fleet.refit(blueprint('Cruiser'))).toBe(false);
    fleet.selected.guidance.scrub(0);
    fleet.execute(false);
    expect(fleet.refit(blueprint('Cruiser'))).toBe(false);
    expect(fleet.fireBattery()).toBe(true);
    fleet.select(2);
    expect(fleet.refit(blueprint('Cruiser'))).toBe(false);
  });

  it('listens in orbit, holds fire and active transmissions, and reduces exposure until a burn', () => {
    const fleet = fleetAtEarth();
    fleet.targetHostile(1);
    fleet.silent();
    expect(fleet.snapshot().sensors.signature).toBe(4500);
    expect(fleet.pulse()).toBe(false);
    expect(fleet.fireBattery()).toBe(false);
    expect(fleet.launchMissile()).toBe(false);
    fleet.editSalvo('toggle');
    expect(fleet.launchSalvo()).toBe(false);
    fleet.watch(true);
    fleet.clock.advance(0.1);
    expect(fleet.clock.elapsed).toBe(4.5);
    fleet.watch(false);
    fleet.clock.advance(0.1);
    expect(fleet.clock.elapsed).toBe(4.5);
    expect(fleet.snapshot().phase).toBe('parked');
    fleet.silent();
    expect(fleet.snapshot().sensors.signature).toBe(80000);
    expect(fleet.pulse()).toBe(true);
    fleet.targetHostile(4);
    expect(fleet.snapshot().solution).toBeNull();
    expect(fleet.snapshot().combat.targetClass).toBeUndefined();
    expect(fleet.snapshot().combat.batteryBlock).toBe('Live track required');
    expect(fleet.fireBattery()).toBe(false);
  });

  it('tracks a launch flash through silent running and loses the shooter when it fades', () => {
    const fleet = fleetAtEarth();
    fleet.targetHostile(1);
    expect(fleet.fireBattery()).toBe(true);
    expect(fleet.fireBattery()).toBe(false);
    expect(fleet.snapshot().combat).toMatchObject({
      stock: 3,
      rounds: 6,
      batteryReload: 100,
      blocked: '',
      batteryBlock: 'Reloading',
    });
    fleet.silent();
    expect(fleet.snapshot().sensors.signature).toBe(80000);
    fleet.clock.rate = 50;
    fleet.watch(true);
    for (let i = 0; i < 5; i++) fleet.clock.advance(0.1);
    expect(fleet.snapshot().combat.missiles.some((m) => m.incoming && m.kind === 'mac')).toBe(true);
    for (let i = 0; i < 5; i++) fleet.clock.advance(0.1);
    expect(fleet.snapshot().sensors.signature).toBe(4500);
    for (let i = 0; i < 12; i++) fleet.clock.advance(0.1);
    expect(fleet.snapshot().combat.events.some((e) => e.message.includes('Incoming missile'))).toBe(false);
  });

  it.each([
    [1, 'mac', 1],
    [2, 'torpedo', 1],
    [3, 'drone', 3],
  ] as const)('lets patrol H%i return fire with its own battery', (number, kind, count) => {
    const fleet = fleetAtEarth();
    fleet.refit(blueprint('Carrier'));
    fleet.targetHostile(number);
    expect(fleet.fireBattery()).toBe(true);
    expect(fleet.snapshot().combat.missiles.map((m) => m.kind)).toEqual(['drone', 'drone', 'drone']);
    fleet.clock.rate = 50;
    fleet.watch(true);
    for (let i = 0; i < 4; i++) fleet.clock.advance(0.1);
    const { missiles } = fleet.snapshot().combat;
    expect(missiles.filter((m) => m.incoming).map((m) => m.kind)).toEqual(Array(count).fill(kind));
    expect(missiles[0].position).not.toEqual(missiles[1].position);
    expect(missiles[0].fuel).toBeLessThan(240);
  });
});

describe('fleet combat', () => {
  it('keeps both ships on their courses while launching and switching command in flight', () => {
    const fleet = launchPair();
    fleet.clock.rate = 50;
    fleet.clock.advance(0.1);
    const courses = fleet.ships.map((ship) => ship.simulation.course!);
    expect(fleet.targetHostile(1)).toBe(true);
    expect(fleet.launchMissile()).toBe(true);
    fleet.select(1);
    expect(fleet.snapshot().combat.target).toBeNull();
    expect(fleet.targetHostile(1)).toBe(true);
    expect(fleet.launchMissile()).toBe(true);
    for (let i = 0; i < 6; i++) fleet.clock.advance(0.1);
    expect(fleet.clock.elapsed).toBe(35);
    expect(fleet.underway).toBe(2);
    for (const [i, ship] of fleet.ships.entries()) {
      expect(ship.simulation.course).toBe(courses[i]);
      expect(ship.simulation.state).toEqual(sampleCourse(courses[i], fleet.clock.elapsed));
    }
    const shots = fleet.snapshot().combat.missiles.filter((m) => !m.incoming);
    expect(shots.map((m) => m.ship)).toEqual([2, 1]);
    for (const m of shots) {
      expect(m.trail[0].position).toEqual(sampleCourse(courses[m.ship - 1], 5).position);
      expect(m.position).not.toEqual(fleet.ships[m.ship - 1].simulation.state.position);
    }
    expect(fleet.evade()).toBe(true);
    for (let i = 0; i < 30; i++) fleet.clock.advance(0.1);
    const during = fleet.snapshot();
    expect(during.state.position).not.toEqual(fleet.selected.simulation.state.position);
    expect(during.state.position).toEqual(during.ships[0].position);
    expect(during.state.velocity).not.toEqual(fleet.selected.simulation.state.velocity);
    expect(during.sensors.burn).toBeCloseTo(3);
    expect(fleet.launchMissile()).toBe(true);
    expect(fleet.snapshot().combat.missiles.at(-1)!.position).toEqual(during.state.position);
    for (let i = 0; i < 50; i++) fleet.clock.advance(0.1);
    expect(fleet.snapshot().state).toEqual(sampleCourse(courses[0], 435));
    expect(fleet.underway).toBe(2);
  });

  it('gates launches by contact, preview, range and reload, with separate magazines', () => {
    const fleet = fleetAtEarth();
    expect(fleet.launchMissile()).toBe(false);
    expect(fleet.targetHostile(99)).toBe(false);
    expect(fleet.targetHostile(1)).toBe(true);
    finish();
    fleet.selected.guidance.scrub(0.5);
    expect(fleet.launchMissile()).toBe(false);
    expect(fleet.toggleDefense('pd')).toBe(false);
    expect(fleet.toggleDefense('evade')).toBe(false);
    expect(fleet.evade()).toBe(false);
    expect(fleet.snapshot().combat.missiles).toEqual([]);
    fleet.selected.guidance.scrub(0);
    const before = fleet.selected.simulation.fuel;
    expect(fleet.launchMissile()).toBe(true);
    expect(fleet.launchMissile()).toBe(false);
    expect(fleet.selected.simulation.fuel).toBe(before);
    const held = fleet.snapshot().combat;
    expect(held.rounds).toBe(5);
    fleet.clock.advance(0.1);
    expect(fleet.snapshot().combat).toEqual(held);
    fleet.add('mars');
    expect(fleet.targetHostile(1)).toBe(true);
    expect(fleet.snapshot().combat.blocked).toBe('Out of range');
    expect(fleet.launchMissile()).toBe(false);
    fleet.select(2);
    expect(fleet.snapshot().combat).toMatchObject({ target: null, rounds: 6 });
    fleet.targetHostile(1);
    expect(fleet.launchMissile()).toBe(true);
    expect(fleet.snapshot().combat.missiles).toHaveLength(2);
  });

  it('accepts a current echo but rejects a stale fix and keeps hidden hull data private', () => {
    const fleet = fleetAtEarth();
    fleet.pulse();
    expect(fleet.targetHostile(4)).toBe(true);
    expect(fleet.snapshot().combat).toMatchObject({ blocked: '', targetHull: null });
    expect(fleet.launchMissile()).toBe(true);
    fleet.togglePause();
    fleet.clock.rate = 50;
    fleet.clock.advance(0.1);
    fleet.togglePause();
    fleet.select(2);
    fleet.targetHostile(4);
    expect(fleet.snapshot().combat.blocked).toContain('Contact lost');
    expect(fleet.launchMissile()).toBe(false);
    // The distant patrol cannot return fire on a quiet launcher outside its passive range.
    fleet.togglePause();
    for (let i = 0; i < 10; i++) fleet.clock.advance(0.1);
    expect(fleet.clock.elapsed).toBe(55);
    expect(fleet.snapshot().combat.missiles.some((m) => m.incoming)).toBe(false);
  });

  it('allows a parked engagement, pauses together and retires a disabled ship', () => {
    const fleet = fleetAtEarth();
    fleet.toggleDefense('pd');
    fleet.targetHostile(1);
    fleet.launchMissile();
    fleet.togglePause();
    fleet.clock.rate = 50;
    for (let i = 0; i < 6; i++) fleet.clock.advance(0.1);
    fleet.togglePause();
    const pause = fleet.snapshot().combat;
    expect(pause.missiles.map((m) => m.incoming)).toEqual([false, true]);
    expect(pause.missiles[0].fuel).toBeLessThan(pause.missiles[1].fuel);
    expect(pause.missiles[0].trail.length).toBeGreaterThan(1);
    expect(fleet.service()).toBe(false);
    fleet.clock.advance(0.1);
    expect(fleet.snapshot().combat).toEqual(pause);
    fleet.togglePause();
    for (let i = 0; i < 350 && !fleet.clock.paused; i++) fleet.clock.advance(0.1);
    expect(fleet.clock.paused).toBe(true);
    expect(fleet.selected.id).toBe(2);
    expect(fleet.snapshot().ships.map((s) => s.hull)).toEqual([0, 100]);
    expect(fleet.clock.ships.size).toBe(1);
    fleet.select(1);
    expect(fleet.selected.id).toBe(2);
    fleet.restart(1);
    expect(fleet.clock.ships.size).toBe(2);
    expect(fleet.snapshot().combat).toMatchObject({
      rounds: 6,
      hull: 100,
      target: null,
      defense: { pd: true, bursts: 2, packs: 2 },
    });
  });

  it('lets an exposed ship dodge manually while paused and rejoin its original orbit', () => {
    const fleet = fleetAtEarth();
    expect(fleet.evade()).toBe(false);
    fleet.toggleDefense('pd');
    fleet.targetHostile(1);
    fleet.launchMissile();
    fleet.clock.rate = 50;
    fleet.togglePause();
    for (let i = 0; i < 20; i++) fleet.clock.advance(0.1);
    fleet.togglePause();
    fleet.select(2);
    expect(fleet.evade()).toBe(false);
    expect(fleet.snapshot().combat.defense).toMatchObject({ pd: true, packs: 3 });
    fleet.select(1);
    expect(fleet.evade()).toBe(true);
    expect(fleet.evade()).toBe(false);
    const start = fleet.snapshot().combat.defense;
    expect(start).toMatchObject({ pd: false, packs: 1, remaining: 400, missile: 2 });
    fleet.clock.advance(0.1);
    expect(fleet.snapshot().combat.defense).toEqual(start);
    fleet.togglePause();
    for (let i = 0; i < 40; i++) fleet.clock.advance(0.1);
    const peak = fleet.snapshot();
    expect(peak.combat.defense.offset).toBeCloseTo(294.2, 1);
    expect(peak.state.position).not.toEqual(fleet.selected.simulation.state.position);
    for (let i = 0; i < 40; i++) fleet.clock.advance(0.1);
    const back = fleet.snapshot();
    expect(back.combat.events.some((e) => e.message === 'Aster evaded M2')).toBe(true);
    expect(back.state).toEqual(fleet.selected.simulation.state);
    expect(back.sensors.burn).toBe(0);
    expect(back.combat.defense).toMatchObject({ bursts: 2, packs: 1, remaining: 0 });
  });

  it('intercepts two shots but lets a missile through during recovery when evasion is off', () => {
    const fleet = fleetAtEarth();
    fleet.targetHostile(1);
    fleet.launchMissile();
    fleet.togglePause();
    fleet.clock.rate = 43200000;
    for (let i = 0; i < 20 && !fleet.clock.paused; i++) fleet.clock.advance(0.1);
    const { combat } = fleet.snapshot();
    expect(combat).toMatchObject({ hull: 65, targetHull: 100, defense: { bursts: 0, packs: 2 } });
    expect(combat.events.filter((e) => e.beam && !e.danger)).toHaveLength(2);
    expect(combat.events.filter((e) => e.beam && e.danger)).toHaveLength(1);
  });

  it.each([50, 43200000])('lets patrol escorts protect the flagship against a lone launcher at %d×', (rate) => {
    const fleet = fleetAtEarth();
    fleet.toggleDefense('evade');
    fleet.targetHostile(1);
    fleet.launchMissile();
    fleet.togglePause();
    fleet.clock.rate = 50;
    for (let shot = 0; shot < 3; shot++) {
      for (let i = 0; i < 16; i++) fleet.clock.advance(0.1);
      expect(fleet.launchMissile()).toBe(true);
    }
    expect(fleet.snapshot().combat.targetEvading).toBe(true);
    fleet.clock.rate = rate;
    for (let i = 0; i < 250 && !fleet.clock.paused; i++) {
      fleet.clock.advance(0.1);
    }
    expect(fleet.clock.paused).toBe(true);
    const { combat } = fleet.snapshot();
    expect(combat).toMatchObject({
      target: 1,
      targetHull: 100,
      rounds: 2,
      hull: 100,
      missiles: [],
      defense: { packs: 1, bursts: 0, remaining: 0 },
    });
    expect(combat.events.map((e) => e.message)).toEqual(
      expect.arrayContaining([
        'H1 PD intercepted M1',
        'Aster PD intercepted M2',
        'H1 evaded M3',
        'Aster evaded M6',
        'H2 PD intercepted M4 for H1',
        'H3 PD intercepted M5 for H1',
      ]),
    );
    fleet.selected.guidance.plan('moon', 1);
    finish();
    fleet.execute(false);
    fleet.clock.rate = 43200000;
    fleet.clock.advance(0.1);
    expect(fleet.selected.simulation.phase).toBe('arrived');
    expect(fleet.service()).toBe(true);
    expect(fleet.snapshot().combat).toMatchObject({
      hull: 100,
      rounds: 6,
      defense: { evade: true, bursts: 2, packs: 2, ready: true },
    });
  });
});

describe('coordinated fleet fire', () => {
  function groupAtEarth() {
    const fleet = fleetAtEarth();
    fleet.targetHostile(1);
    fleet.editSalvo('toggle');
    fleet.editSalvo('member', 2);
    return fleet;
  }

  it('keeps command and individual target locks separate from the firing group', () => {
    const fleet = fleetAtEarth();
    fleet.select(2);
    fleet.targetHostile(3);
    fleet.select(1);
    fleet.targetHostile(1);
    fleet.editSalvo('toggle');
    expect(fleet.launchSalvo()).toBe(false);
    fleet.editSalvo('member', -1);
    fleet.editSalvo('member', 13);
    fleet.editSalvo('member', 2);
    expect(fleet.snapshot().salvo?.count).toBe(2);
    expect(fleet.selected.id).toBe(1);
    fleet.editSalvo('waves', 1);
    fleet.editSalvo('sync');
    expect(fleet.launchSalvo()).toBe(true);
    const before = fleet.snapshot().combat;
    expect(before.orders).toHaveLength(0);
    expect(before.missiles.map((m) => m.ship)).toEqual([1, 2]);
    expect(before.missiles.every((m) => m.salvo === 1)).toBe(true);
    expect(fleet.launchSalvo()).toBe(false);
    fleet.select(2);
    expect(fleet.snapshot().salvo).toBeNull();
    expect(fleet.snapshot().combat).toMatchObject({ target: 3, rounds: 5 });
    expect(fleet.clock.paused).toBe(true);
  });

  it('prevents partial orders, excludes distant ships from All ready and blocks previews', () => {
    const fleet = groupAtEarth();
    fleet.add('mars');
    fleet.select(1);
    fleet.editSalvo('member', 2);
    fleet.editSalvo('member', 3);
    expect(fleet.snapshot().salvo?.blocked).toBe('Out of range');
    expect(fleet.launchSalvo()).toBe(false);
    expect(fleet.snapshot().combat.missiles).toHaveLength(0);
    fleet.editSalvo('all');
    expect(fleet.snapshot().salvo?.members.map((m) => m.included)).toEqual([true, true, false]);
    finish();
    fleet.selected.guidance.scrub(0.5);
    expect(fleet.snapshot().salvo).toBeNull();
    expect(fleet.launchSalvo()).toBe(false);
    fleet.selected.guidance.scrub(0);
    expect(fleet.launchSalvo()).toBe(true);
  });

  it('holds delayed launchers while paused and frees them on cancel without recalling missiles', () => {
    const fleet = groupAtEarth();
    const plan = fleet.snapshot().salvo!;
    expect(plan.launches[0].delay).toBeGreaterThan(0);
    expect(plan.launches[1].delay).toBe(0);
    expect(Math.abs(plan.launches[0].eta - plan.launches[1].eta)).toBeLessThan(5);
    expect(fleet.launchSalvo()).toBe(true);
    const held = fleet.snapshot().combat;
    expect(held.rounds).toBe(6);
    expect(held.orders).toMatchObject([{ number: 1, remaining: 3, target: 1 }]);
    expect(held.missiles.map((m) => m.ship)).toEqual([2]);
    expect(fleet.launchMissile()).toBe(false);
    fleet.clock.advance(0.1);
    expect(fleet.snapshot().combat).toEqual(held);
    expect(fleet.cancelSalvo(-1)).toBe(false);
    expect(fleet.cancelSalvo(1)).toBe(true);
    expect(fleet.cancelSalvo(1)).toBe(false);
    expect(fleet.snapshot().combat.orders).toHaveLength(0);
    expect(fleet.snapshot().combat.missiles).toEqual(held.missiles);
    expect(fleet.launchMissile()).toBe(true);
    fleet.select(2);
    expect(fleet.snapshot().combat.rounds).toBe(5);
  });

  it('rechecks contact before each wave and preserves ammunition after a scan goes stale', () => {
    const fleet = groupAtEarth();
    fleet.pulse();
    fleet.targetHostile(4);
    fleet.editSalvo('sync');
    expect(fleet.launchSalvo()).toBe(true);
    fleet.togglePause();
    fleet.clock.rate = 43200000;
    fleet.clock.advance(0.1);
    const { combat } = fleet.snapshot();
    expect(combat.orders).toHaveLength(0);
    expect(combat.rounds).toBe(5);
    expect(combat.events.filter((e) => e.message.includes('Contact lost'))).toHaveLength(2);
    expect(combat.missiles.some((m) => m.incoming)).toBe(false);
    expect(fleet.launchSalvo()).toBe(false);
  });

  it('launches delayed shots from moving ships and preserves the order after switching command', () => {
    const fleet = launchPair();
    fleet.targetHostile(1);
    fleet.editSalvo('member', 1);
    const delay = fleet.snapshot().salvo!.launches.find((m) => m.id === 1)!.delay;
    const courses = fleet.ships.map((v) => v.simulation.course!);
    expect(fleet.launchSalvo()).toBe(true);
    fleet.select(1);
    fleet.targetHostile(2);
    fleet.clock.rate = 43200000;
    for (let i = 0; i < 3; i++) fleet.clock.advance(0.1);
    const { combat } = fleet.snapshot();
    const shots = combat.missiles.filter((m) => m.ship === 1 && !m.incoming);
    expect(shots).toHaveLength(2);
    expect(shots[0].trail[0].position).toEqual(sampleCourse(courses[0], delay).position);
    expect(shots[1].trail[0].position).toEqual(sampleCourse(courses[0], delay + 75).position);
    expect(combat.target).toBe(2);
    expect(combat.events.some((e) => e.message.includes('Wave 2 · Aster → H1'))).toBe(true);
    expect(fleet.ships.map((v) => v.simulation.course)).toEqual(courses);
    expect(fleet.underway).toBe(2);
  });

  it.each([50, 43200000])('coordinates both sides and saturates a real patrol at %d×', (rate) => {
    const fleet = groupAtEarth();
    fleet.editSalvo('waves', 3);
    expect(fleet.launchSalvo()).toBe(true);
    fleet.togglePause();
    fleet.clock.rate = rate;
    const actors = new Set<number>();
    let intercepted = false;
    let returned = false;
    let incomingAfterKill = false;
    for (let i = 0; i < 240 && !fleet.clock.paused; i++) {
      fleet.clock.advance(0.1);
      const { combat } = fleet.snapshot();
      if (combat.target === null && combat.missiles.some((m) => m.incoming)) incomingAfterKill = true;
      expect(combat.orders.every((order) => order.number > 0)).toBe(true);
      for (const m of combat.missiles) {
        if (m.incoming && m.salvo) {
          expect(m.salvo).toBe(true);
          actors.add(m.ship);
          if (combat.missiles.filter((shot) => shot.incoming && shot.salvo).length >= 2) returned = true;
        }
      }
      if (combat.events.some((e) => e.message.includes('H1 PD intercepted'))) intercepted = true;
    }
    expect(returned).toBe(true);
    expect(incomingAfterKill).toBe(true);
    expect([...actors]).toEqual([1]);
    expect(intercepted).toBe(true);
    expect(fleet.clock.paused).toBe(true);
    const { combat, hostiles } = fleet.snapshot();
    expect(combat.orders).toHaveLength(0);
    expect(combat.events.filter((e) => e.message.includes('Wave'))).toHaveLength(6);
    expect(combat.events.some((e) => e.message === 'H1 destroyed')).toBe(true);
    expect(hostiles.map((t) => t.number)).toEqual([2, 3]);
    expect(fleet.targetHostile(1)).toBe(false);
    fleet.pulse();
    expect(fleet.snapshot().hostiles.map((t) => t.number)).toEqual([2, 3, 4, 5, 6]);
    expect(combat.rounds).toBe(3);
    fleet.select(2);
    expect(fleet.snapshot().combat.rounds).toBe(3);
  });
});

describe('persistent formations', () => {
  function assembled() {
    const fleet = fleetAtEarth();
    fleet.add('earth');
    fleet.select(1);
    expect(fleet.form([1, 2, 3], 'Wedge', 'Pioneer')).toBe(true);
    fleet.clock.rate = 43200000;
    fleet.togglePause();
    fleet.clock.advance(0.1);
    expect(fleet.clock.paused).toBe(true);
    expect(fleet.snapshot().assembling).toBe(0);
    return fleet;
  }

  it('flies the whole formation to the estimated pass without merging its stations', () => {
    const fleet = assembled();
    fleet.targetHostile(1);
    fleet.prepareIntercept();
    fleet.observeIntercept();
    const draft = fleet.snapshot().interceptDraft!;
    expect(fleet.commitIntercept()).toBe(true);
    expect(fleet.snapshot().ships.every((s) => s.course === draft.course)).toBe(true);
    fleet.clock.advance(0.1);
    const s = fleet.snapshot();
    expect(s.pass!.range).toBeCloseTo(1000);
    expect(s.formation?.count).toBe(3);
    expect(new Set(s.ships.map((ship) => ship.position[0])).size).toBe(3);
    expect(s.ships.every((v) => v.phase === 'parked')).toBe(true);
  });

  it('phases around Earth without teleporting and freezes the rendezvous on pause', () => {
    const fleet = fleetAtEarth();
    const before = fleet.snapshot().ships.map((v) => v.position);
    expect(fleet.form([2], 'Line')).toBe(true);
    const start = fleet.snapshot();
    expect(start.assembling).toBeGreaterThan(0);
    for (const [i, v] of start.ships.entries()) {
      v.position.forEach((value, j) => expect(value).toBeCloseTo(before[i][j], 4));
    }
    expect(start.cover).toEqual([]);
    fleet.clock.rate = 5 * start.assembling;
    fleet.togglePause();
    fleet.clock.advance(0.1);
    fleet.togglePause();
    const mid = fleet.snapshot();
    expect(mid.assembling).toBeCloseTo(start.assembling / 2);
    expect(mid.ships[1].burn).toBeGreaterThan(0);
    fleet.clock.advance(0.1);
    expect(fleet.snapshot().ships).toEqual(mid.ships);
    fleet.togglePause();
    fleet.clock.advance(0.1);
    expect(fleet.snapshot().cover).toEqual([2]);
    expect(fleet.clock.paused).toBe(true);
  });

  it('keeps multiple fleets independent and rejects distant, busy or already assigned members', () => {
    const fleet = fleetAtEarth();
    fleet.add('mars');
    fleet.add('mars');
    expect(fleet.form([1], 'Line')).toBe(false);
    expect(fleet.form([3], 'Line', 'Red')).toBe(true);
    fleet.select(1);
    expect(fleet.form([3], 'Line')).toBe(false);
    expect(fleet.form([2], 'Wedge', 'Blue')).toBe(true);
    fleet.clock.rate = 43200000;
    fleet.togglePause();
    fleet.clock.advance(0.1);
    expect(fleet.snapshot().cover).toEqual([2]);
    fleet.select(3);
    expect(fleet.snapshot().formation?.name).toBe('Red');
    expect(fleet.snapshot().cover).toEqual([4]);
    expect(fleet.split(true)).toBe(true);
    expect(fleet.snapshot().cover).toEqual([]);
    fleet.select(1);
    expect(fleet.snapshot().formation?.name).toBe('Blue');
    const queued = fleetAtEarth();
    finish();
    queued.execute(true);
    expect(queued.form([2], 'Wedge')).toBe(false);
    expect(queued.underway).toBe(1);
  });

  it('flies the whole route from a wing ship with distinct positions and consistent fuel in preview and playback', () => {
    const fleet = assembled();
    fleet.select(2);
    fleet.selected.guidance.plan('moon', 1);
    finish();
    fleet.selected.guidance.scrub(0.5);
    const preview = fleet.snapshot();
    expect(preview.preview).toBeTruthy();
    expect(preview.ships[1].position).toEqual(preview.state.position);
    expect(preview.ships[1].position).not.toEqual(preview.ships[0].position);
    fleet.selected.guidance.scrub(0);
    fleet.execute(false);
    expect(fleet.underway).toBe(3);
    fleet.clock.rate = 10 * (preview.state.elapsed - fleet.clock.elapsed);
    fleet.clock.advance(0.1);
    const mid = fleet.snapshot();
    for (const [i, v] of mid.ships.entries()) {
      v.position.forEach((value, j) => expect(value).toBeCloseTo(preview.ships[i].position[j], 3));
      expect(v.fuel).toBeCloseTo(preview.fuel, 5);
    }
    expect(fleet.split()).toBe(true);
    expect(fleet.snapshot().formation).toBeNull();
    expect(fleet.snapshot().state.position).toEqual(mid.state.position);
    expect(fleet.clock.ships.size).toBe(2);
    fleet.togglePause();
    fleet.clock.rate = 43200000;
    fleet.clock.advance(0.1);
    expect(fleet.snapshot().ships.every((v) => v.phase === 'arrived' && v.reference === 'moon')).toBe(true);
    fleet.selected.guidance.refuel();
    const after = fleet.snapshot();
    expect(after.ships[1].fuel).toBeGreaterThan(after.ships[0].fuel);
    expect(after.ships[0].fuel).toBe(after.ships[2].fuel);
  });

  it('applies escort orders per battery and preserves fleet membership across formation changes', () => {
    const fleet = assembled();
    expect(fleet.snapshot().cover).toEqual([2, 3]);
    fleet.select(2);
    fleet.toggleDefense('cover');
    expect(fleet.snapshot().combat.defense.ready).toBe(true);
    fleet.select(1);
    expect(fleet.snapshot().cover).toEqual([3]);
    const before = fleet.snapshot().ships;
    expect(fleet.reshape('Column')).toBe(true);
    fleet.togglePause();
    fleet.clock.advance(0.1);
    expect(fleet.snapshot().formation).toMatchObject({ shape: 'Column', name: 'Pioneer', count: 3 });
    expect(fleet.snapshot().ships[1].position).not.toEqual(before[1].position);
    expect(fleet.split(true)).toBe(true);
    expect(fleet.clock.ships.size).toBe(3);
    expect(fleet.snapshot().ships.every((v) => !v.fleet)).toBe(true);
    expect(fleet.snapshot().cover).toEqual([]);
  });

  it('can recruit a new escort while commanding a wing ship without changing the flagship', () => {
    const fleet = assembled();
    fleet.add('earth');
    fleet.select(2);
    expect(fleet.form([4], 'Wedge')).toBe(true);
    expect(fleet.snapshot().formation).toMatchObject({ id: 1, name: 'Pioneer', count: 4, leader: 1 });
    expect(fleet.clock.ships.size).toBe(1);
    fleet.togglePause();
    fleet.clock.advance(0.1);
    expect(fleet.snapshot().cover).toEqual([1, 3, 4]);
    expect(fleet.form([4], 'Line')).toBe(false);
  });

  it('preselects the formation for a salvo and records which ships cover each other', () => {
    const fleet = assembled();
    fleet.targetHostile(1);
    fleet.editSalvo('toggle');
    expect(fleet.snapshot().salvo?.count).toBe(3);
    expect(fleet.launchSalvo()).toBe(true);
    fleet.togglePause();
    for (let i = 0; i < 20 && !fleet.clock.paused; i++) fleet.clock.advance(0.1);
    const { combat, ships } = fleet.snapshot();
    expect(combat.events.some((e) => e.message.includes(' for H1'))).toBe(true);
    // Which ship is exposed first depends on the patrol's approach.
    expect(combat.events.some((e) => /^Vega PD intercepted M\d+ for Aster$/.test(e.message))).toBe(true);
    expect(ships.map((s) => s.pd.maxBursts - s.pd.bursts)).toEqual([1, 1, 1]);
  });

  it('promotes a surviving escort and restores the disabled flagship independently', () => {
    const fleet = assembled();
    for (const id of [3, 2, 1]) {
      fleet.select(id);
      fleet.toggleDefense('pd');
    }
    fleet.selected.guidance.plan('moon', 1);
    finish();
    fleet.execute(true);
    fleet.targetHostile(1);
    fleet.launchMissile();
    fleet.togglePause();
    for (let i = 0; i < 20 && !fleet.clock.paused; i++) fleet.clock.advance(0.1);
    expect(fleet.snapshot().formation).toMatchObject({ name: 'Pioneer', leader: 2, count: 2 });
    expect(fleet.snapshot().ships[0].hull).toBe(0);
    expect(
      fleet
        .snapshot()
        .ships.slice(1)
        .every((s) => s.phase === 'arrived' && s.reference === 'moon'),
    ).toBe(true);
    fleet.restart(1);
    expect(fleet.snapshot().formation).toBeNull();
    fleet.select(2);
    expect(fleet.snapshot().formation?.count).toBe(2);
  });
});
