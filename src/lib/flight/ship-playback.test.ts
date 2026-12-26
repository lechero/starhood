import { describe, expect, it } from 'vitest';
import { sol } from '../../data/sol';
import { J2000 } from '../astro/constants';
import { planCourse } from './navigation';
import { playback } from './playback';
import { autoRate, shipRates, stepRate } from './ship-playback';
import { FlightSimulation } from './simulation';

describe('stepping the flight clock', () => {
  it('walks the fixed rates one at a time and stops at either end', () => {
    expect(stepRate(shipRates, 60, 1)).toBe(600);
    expect(stepRate(shipRates, 60, -1)).toBe(10);
    expect(stepRate(shipRates, 1, -1)).toBeUndefined();
    expect(stepRate(shipRates, 4320000, 1)).toBeUndefined();
    // A step never lands on Auto, whose place is its own button.
    expect(stepRate(shipRates, 1, 1)).toBe(10);
  });

  it('leaves Auto for the fixed rate next to the one the clock is running at', () => {
    // Running at about two hours a second: slower is 1 h/s, faster 5 h/s.
    expect(stepRate(shipRates, 0, -1, 7500)).toBe(3600);
    expect(stepRate(shipRates, 0, 1, 7500)).toBe(18000);
    // In port Auto is the wall clock, and slower still means a rate of its own.
    expect(stepRate(shipRates, 0, -1, 1)).toBe(1);
    expect(stepRate(shipRates, 0, 1, 1)).toBe(10);
    // Faster than the fastest there is, it still comes off Auto.
    expect(stepRate(shipRates, 0, 1, 1e9)).toBe(4320000);
    // A held clock reports no rate at all.
    expect(stepRate(shipRates, 0, -1, 0)).toBe(1);
  });

  it('steps a list without Auto, such as the battle clock, the same way', () => {
    const rates = [0.25, 1, 10, 60, 600];
    expect(stepRate(rates, 1, -1)).toBe(0.25);
    expect(stepRate(rates, 0.25, -1)).toBeUndefined();
    expect(stepRate(rates, 600, 1)).toBeUndefined();
  });
});

describe('the rate Auto runs at', () => {
  it('shows a flight of any length in the same time, so a long one runs faster', () => {
    const simulation = new FlightSimulation(sol, 'earth', J2000);
    const moon = planCourse(sol, simulation.order('moon', 1));
    const mars = planCourse(sol, simulation.order('mars', 1));
    for (const course of [moon, mars]) {
      const span = course.arrival - course.samples[0].elapsed;
      expect(autoRate(course) * playback(course).total).toBeCloseTo(span, 6);
    }
    expect(autoRate(mars)).toBeGreaterThan(autoRate(moon));
    // Even the short hop to the Moon outruns a signal's one minute a second.
    expect(autoRate(moon)).toBeGreaterThan(60);
  });
});
