import { describe, expect, it } from 'vitest';
import { sol } from '../../data/sol';
import { J2000 } from '../astro/constants';
import { TANK_CAPACITY, fuelAt } from './fuel';
import { planCourse, sampleCourse } from './navigation';
import { onwardOrder, reserve } from './route';
import { FlightSimulation } from './simulation';

function itinerary() {
  const sim = new FlightSimulation(sol, 'earth', J2000);
  const moon = planCourse(sol, sim.order('moon', 1));
  sim.execute(moon, true);
  const mars = planCourse(sol, onwardOrder(sim.epoch, sim.route[0], 'mars', 3, false));
  sim.append(mars, false, true);
  const earth = planCourse(sol, onwardOrder(sim.epoch, { ...sim.route[1], refuel: true }, 'earth', 3, false));
  return { sim, moon, mars, earth };
}

describe('multi-stop routes', () => {
  it('joins the exact station state and declines mismatched fuel or velocity', () => {
    const { sim, moon, mars, earth } = itinerary();
    expect(mars.samples[0]).toEqual(moon.samples.at(-1));
    expect(mars.startFuel).toBe(reserve(moon));
    expect(sim.append(earth, false, true)).toBe(false);
    const stale = structuredClone(earth);
    stale.samples[0].velocity[2] += 1;
    expect(sim.append(stale, true, true)).toBe(false);
    expect(sim.route).toHaveLength(2);
    expect(sim.append(earth, true, true)).toBe(true);
    expect(sim.setRefuel(1, false)).toBe(false);
    expect(sim.route[1].refuel).toBe(true);
    expect(sim.setRefuel(0, true)).toBe(true);
    expect(sim.route[1].course.startFuel).toBe(TANK_CAPACITY);
    expect(sim.route[1].course.samples).toBe(mars.samples);
    expect(sim.route[2].course).toBe(earth);
    expect(sim.setRefuel(0, false)).toBe(true);
    expect(sim.route[1].course.fuelUsed).toBe(mars.fuelUsed);
    expect(sim.removeLast()).toBe(true);
    expect(sim.route).toHaveLength(2);
    expect(sim.route[1].refuel).toBe(true);
    expect(sim.removeLast()).toBe(true);
    expect(sim.removeLast()).toBe(false);
  });

  it('keeps auto running at a shared boundary and applies a refill only at its stop', () => {
    const { sim, moon, mars, earth } = itinerary();
    sim.append(earth, true);
    for (let i = 0; i < 500 && sim.legIndex === 0; i++) sim.clock.advance(0.1);
    expect(sim.clock.elapsed).toBe(moon.arrival);
    expect(sim.clock.paused).toBe(false);
    expect(sim.reference.id).toBe('moon');
    expect(sim.state).toEqual(mars.samples[0]);
    expect(sim.fuel).toBe(reserve(moon));
    expect(sim.course).toBe(mars);
    for (let i = 0; i < 500 && sim.legIndex === 1; i++) sim.clock.advance(0.1);
    expect(sim.state).toEqual(earth.samples[0]);
    expect(sim.reference.id).toBe('mars');
    expect(sim.fuel).toBe(TANK_CAPACITY);
    sim.clock.paused = true;
    expect(sim.setRefuel(0, true)).toBe(false);
    expect(sim.removeLast()).toBe(false);
    expect(sim.setRefuel(2, true)).toBe(true);
    sim.clock.paused = false;
    for (let i = 0; i < 500 && !sim.clock.paused; i++) sim.clock.advance(0.1);
    expect(sim.clock.elapsed).toBe(earth.arrival);
    expect(sim.fuel).toBe(TANK_CAPACITY);
  });

  it('can jump past multiple stops in one tick without losing the last arrival or fuel', () => {
    const { sim, earth } = itinerary();
    sim.append(earth, true);
    const middle = (earth.brake + earth.arrival) / 2;
    sim.clock.rate = middle * 10;
    sim.clock.advance(0.1);
    expect(sim.legIndex).toBe(2);
    expect(sim.state).toEqual(sampleCourse(earth, sim.clock.elapsed));
    expect(sim.fuel).toBeCloseTo(fuelAt(earth, middle), 6);
    expect(sim.reference.id).toBe('mars');
    expect(sim.clock.paused).toBe(false);
    sim.clock.advance(0.1);
    expect(sim.clock.elapsed).toBe(earth.arrival);
    expect(sim.fuel).toBe(reserve(earth));
    expect(sim.clock.paused).toBe(true);
    expect(sim.reference.id).toBe('earth');
  });
});
