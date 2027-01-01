import { describe, expect, it } from 'vitest';
import { J2000, TAU } from '../astro/constants';
import { livingSol } from '../world/system';
import { G } from './controls';
import { TANK_CAPACITY, availableDeltaV, fuelRefusal } from './fuel';
import { norm, stationAt } from './navigation';
import { circling, passageCourse, planPassage, sketch, type PassageOrder, type PassagePlan } from './passage';
import { Propagator, subtract, type State } from './propagator';
import { FlightSimulation } from './simulation';

// The yard orbit at the epoch, and the ring of stations it shares a radius with.
function yard() {
  const ship = new FlightSimulation(livingSol, 'earth', J2000);
  const g = new Propagator(livingSol, J2000);
  const body = g.layout.indexOf('earth');
  const order: PassageOrder = { to: 'station/earth/0', name: 'Meridian 01', body, start: ship.state, drive: 1, fuel: TANK_CAPACITY };
  const station = (slot: number) => stationAt(g, 'earth', 0, ship.state.position, slot).state;
  return { ship, g, body, order, station };
}
const earth = livingSol.bodies.find((b) => b.id === 'earth')!;
// How near a course passes the centre of the world it flies round.
const nearest = (legs: { samples: { position: number[] }[]; originPath: number[][] }[]) =>
  Math.min(...legs.flatMap((c) => c.samples.map((p, i) => Math.hypot(...p.position.map((x, j) => x - c.originPath[i][j])))));

describe('the sketch of a flight', () => {
  it('splits a hop between two points at rest into a burn and its mirror', () => {
    const seconds = 1000;
    const way = sketch([10_000, 0, 0], [0, 0, 0], [10_000, 500, 0], [0, 0, 0], seconds);
    const burn = (seconds - 180) / 2;
    expect(way.thrust).toBeCloseTo(500 / (burn * (seconds - burn)), 12);
    expect(way.nearest).toBeCloseTo(10_000, 6);
  });
  it('sees the world in the way of a run to the far side, and what a late start costs in thrust', () => {
    const through = sketch([10_000, 0, 0], [0, 0, 0], [-10_000, 0, 0], [0, 0, 0], 4000);
    expect(through.nearest).toBeLessThan(1);
    // Leaving at speed the wrong way takes more thrust than leaving at rest.
    const still = sketch([10_000, 0, 0], [0, 0, 0], [10_000, 5000, 0], [0, 0, 0], 2000);
    const away = sketch([10_000, 0, 0], [0, -5, 0], [10_000, 5000, 0], [0, 0, 0], 2000);
    expect(away.thrust).toBeGreaterThan(still.thrust * 2);
  });
});

describe('a circle about a world', () => {
  it('turns a state on at its own rate, the same about the world and among the planets', () => {
    const { g, body, order, ship } = yard();
    const circle = circling(g, body, order.start);
    expect(TAU / circle.rate).toBeCloseTo(ship.period, 6);
    const later = 1234;
    const there = circle.at(later);
    g.seek(later);
    const about = subtract(there.position, g.position(3 * body));
    expect(about.map((x, i) => x - circle.about(later)[i]).every((d) => Math.abs(d) < 1e-6)).toBe(true);
    // The simulation's own yard orbit is that circle.
    const flown = ship.stateAt(later, g);
    expect(norm(subtract(flown.position, there.position))).toBeLessThan(1e-3);
    expect(norm(subtract(flown.velocity, there.velocity))).toBeLessThan(1e-6);
    expect(circle.phaseOf(circle.about(later, 1), later)).toBeCloseTo(1, 9);
    expect(circle.phaseOf(circle.about(later, -1), later)).toBeCloseTo(TAU - 1, 9);
  });
});

describe('a passage round a world', () => {
  it('reaches every station of the ring from the yard, clear of the world and joined leg to leg', () => {
    const { g, order, station } = yard();
    let round = 0;
    for (let slot = 0; slot < 8; slot++) {
      const plan = planPassage(g, { ...order, slot }, station(slot));
      if ('error' in plan) throw new Error('Meridian 0' + (slot + 1) + ': ' + plan.error);
      const { legs } = plan;
      if (legs.length > 1) round++;
      expect(legs.length).toBeLessThanOrEqual(4);
      expect(nearest(legs)).toBeGreaterThan(earth.radiusKm * 1.06);
      let from: Omit<State, 'impact'> = order.start;
      let fuel = order.fuel;
      for (const [i, leg] of legs.entries()) {
        expect(leg.samples[0]).toMatchObject({ elapsed: from.elapsed, position: from.position, velocity: from.velocity });
        expect(leg.startFuel).toBe(fuel);
        expect(Math.max(norm(leg.outbound), norm(leg.inbound))).toBeLessThanOrEqual(G);
        // Every leg but the last ends on a hold, to turn for the next.
        expect(!!leg.intercept).toBe(i < legs.length - 1);
        expect(leg.passage).toEqual({ to: order.to, name: order.name });
        from = leg.samples.at(-1)!;
        fuel = leg.startFuel - leg.fuelUsed;
      }
      // She arrives where the station is, moving as it moves.
      const last = legs.at(-1)!;
      expect(last.slot).toBe(slot);
      const berth = stationAt(g, 'earth', last.arrival, from.position, slot).state;
      expect(norm(subtract(from.position, berth.position))).toBeLessThan(1e-3);
      expect(norm(subtract(from.velocity, berth.velocity))).toBeLessThan(1e-6);
      expect(last.arrival - order.start.elapsed).toBeLessThan(5 * 3600);
    }
    // The ring turns with her, so the stations ahead of her are never in
    // reach of one run. She goes round to them.
    expect(round).toBeGreaterThan(0);
  });

  it('solves the same course again from where it started, when it left and where it ended', () => {
    const { g, order, station } = yard();
    const plan = planPassage(g, { ...order, slot: 2 }, station(2));
    if ('error' in plan) throw new Error(plan.error);
    const [leg] = plan.legs;
    const again = passageCourse(new Propagator(livingSol, J2000), { ...order, slot: 2 }, leg.departure, {
      ...structuredClone(leg.samples.at(-1)!),
      impact: null,
    });
    expect(again).toEqual(leg);
  });

  it('waits on her orbit before a burn that leaves later, on waypoints of that orbit', () => {
    const { g, body, order, station } = yard();
    const wait = 1800;
    const end = circling(g, body, station(3)).at(wait + 2400);
    const course = passageCourse(g, { ...order, slot: 3 }, wait, end);
    if (typeof course === 'string') throw new Error(course);
    expect(course.departure).toBe(wait);
    expect(course.samples[0]).toMatchObject({ elapsed: 0, position: order.start.position });
    const waiting = course.samples.filter((p) => p.elapsed < wait);
    expect(waiting.length).toBeGreaterThan(10);
    const circle = circling(g, body, order.start);
    for (const point of waiting) expect(norm(subtract(point.position, circle.at(point.elapsed).position))).toBeLessThan(1e-6);
    expect(course.originPath).toHaveLength(course.samples.length);
  });

  it('says what the flight needs when the tank cannot pay for it', () => {
    const { g, order, station } = yard();
    const plan = planPassage(g, { ...order, slot: 3, fuel: 40 }, station(3));
    expect(plan).toHaveProperty('error');
    expect((plan as { error: string }).error).toMatch(/^Insufficient fuel\. Need \d+\.\d km\/s Δv, have /);
    expect(availableDeltaV(40)).toBeLessThan(2);
  });

  // The Uncharted ship as she first casts off: a light hull and 400 kg in the
  // tank, for 12.2 km/s. That pays for a first leg and not for the next.
  const light = { fuel: 400, mass: { dryKg: 8_000, tankKg: 12_000, cargoKg: 550, trim: 1.07 } };
  const refusal = (plan: PassagePlan) => {
    const [, more, need, have] =
      /^Insufficient fuel\. Need (more than )?(\d+\.\d) km\/s Δv, have (\d+\.\d)\.$/.exec('error' in plan ? plan.error : '') ?? [];
    return { more: !!more, need: Number(need), have: Number(have) };
  };

  it('counts the legs before the one she cannot pay for, and flies on the tank it asks for', () => {
    const { g, order, station } = yard();
    const ask = { ...order, ...light, slot: 1 };
    const { more, need, have } = refusal(planPassage(g, ask, station(1)));
    expect(have).toBe(12.2);
    expect(need).toBeGreaterThan(have);
    expect(more).toBe(false);
    // The Δv of a tank goes with the log of her mass, so this is the fuel for that much.
    const inert = light.mass.dryKg + light.mass.cargoKg;
    const fuel = inert * Math.expm1((need / availableDeltaV(light.fuel, light.mass)) * Math.log1p(light.fuel / inert));
    expect(availableDeltaV(fuel, light.mass)).toBeCloseTo(need, 9);
    const plan = planPassage(g, { ...ask, fuel }, station(1));
    if ('error' in plan) throw new Error(plan.error);
    expect(plan.legs.reduce((sum, leg) => sum + leg.deltaV, 0)).toBeLessThanOrEqual(need);
  });

  it('says she needs more than the first leg where no run to the end was priced', () => {
    const { g, order, station } = yard();
    const { more, need, have } = refusal(planPassage(g, { ...order, ...light, slot: 5 }, station(5)));
    expect(more).toBe(true);
    expect(need).toBeGreaterThan(have);
  });

  it('never writes the same figure for what she needs and what she has', () => {
    expect(fuelRefusal(12.24, 12.23)).toBe('Insufficient fuel. Need 12.3 km/s Δv, have 12.2.');
    expect(fuelRefusal(12.28, 12.27)).toBe('Insufficient fuel. Need 12.3 km/s Δv, have 12.2.');
    expect(fuelRefusal(1.234, 1.232, 2)).toBe('Insufficient fuel. Need 1.24 km/s Δv, have 1.23.');
  });

  it('refuses a departure it cannot read', () => {
    const { g, order, station } = yard();
    expect(planPassage(g, { ...order, drive: 7 }, station(0))).toEqual({ error: 'Check the departure.' });
    expect(planPassage(g, { ...order, slot: 9 }, station(0))).toEqual({ error: 'Check the departure.' });
    expect(planPassage(g, order, { ...station(0), elapsed: 5 })).toEqual({ error: 'Check the departure.' });
  });
});
