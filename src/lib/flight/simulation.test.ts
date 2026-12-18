import { describe, expect, it } from 'vitest';

import { sol } from '../../data/sol';
import { J2000 } from '../astro/constants';
import { FlightSimulation } from './simulation';
import { launchable } from './controls';
import { surfaceCrossing } from './propagator';

const earthFlight = () => new FlightSimulation(sol, 'earth', J2000);

function flyFor(flight: FlightSimulation, seconds: number) {
  flight.rate = 600;
  const target = flight.state.elapsed + seconds;
  while (!flight.state.impact && flight.state.elapsed + 1e-6 < target) {
    flight.advance(Math.min(0.1, (target - flight.state.elapsed) / flight.rate));
  }
}

describe('orbital flight', () => {
  it('starts in a moving Earth orbit and coasts for a period with little drift', () => {
    const f = earthFlight();
    const before = f.telemetry();
    expect(before.speed).toBeCloseTo(5.395, 2);
    expect(Math.hypot(...f.state.velocity)).toBeGreaterThan(20);
    const start = f.relativePosition();
    flyFor(f, f.period);
    expect(f.state.impact).toBeNull();
    expect(Math.abs(f.telemetry().altitude - before.altitude)).toBeLessThan(5);
    expect(Math.hypot(...f.relativePosition().map((x, i) => x - start[i]))).toBeLessThan(20);
    expect(f.trail.length).toBeLessThanOrEqual(240);
  });

  it('supports all launch sites with a finite, non-intersecting initial forecast', () => {
    for (const body of sol.bodies.filter(launchable)) {
      const f = new FlightSimulation(sol, body.id, J2000);
      const forecast = f.predict();
      expect(forecast.impact, body.name).toBeNull();
      expect(forecast.points.flat().every(Number.isFinite)).toBe(true);
      expect(f.launchRadius).toBeGreaterThan(body.rings?.outerKm ?? body.radiusKm);
    }
  });

  it('uses the moving Moon as a gravity source as well as Earth and the Sun', () => {
    const withMoon = earthFlight();
    const without = new FlightSimulation(
      {
        ...sol,
        bodies: sol.bodies.map((b) => (b.id === 'moon' ? { ...b, massKg: undefined } : b)),
      },
      'earth',
      J2000,
    );
    flyFor(withMoon, 3600);
    flyFor(without, 3600);
    expect(Math.hypot(...withMoon.relativePosition().map((x, i) => x - without.relativePosition()[i]))).toBeGreaterThan(
      0.01,
    );
  });

  it('changes the orbit with throttle, releases into a matching coast and leaves the live state intact', () => {
    const f = earthFlight();
    f.controls.add('thrust');
    f.throttle = 0.5;
    flyFor(f, 140);
    f.controls.clear();
    expect(f.telemetry().apoapsis!).toBeGreaterThan(10000);
    const before = structuredClone(f.state);
    const path = f.predict();
    expect(f.state).toEqual(before);
    expect(f.relativePosition()).toEqual(path.points[0]);
    flyFor(f, path.seconds / 4);
    expect(Math.hypot(...f.relativePosition().map((x, i) => x - path.points[90][i]))).toBeLessThan(3);
  });

  it('allows a manual turn, a full pause and a return to prograde', () => {
    const f = earthFlight();
    const start = f.heading;
    f.controls.add('left');
    f.advance(0.1);
    expect(f.heading).toBeGreaterThan(start);
    expect(f.prograde).toBe(false);
    f.controls.clear();
    f.prograde = true;
    f.paused = true;
    f.controls.add('thrust');
    const before = structuredClone(f.state);
    f.advance(0.05);
    expect(f.burn).toBe(0);
    expect(f.state).toEqual(before);
    f.paused = false;
    f.advance(0.05);
    expect(f.heading).toBeCloseTo(start, 1);
  });

  it('predicts a retrograde impact, stops at the surface and freezes until restart', () => {
    const f = earthFlight();
    f.controls.add('reverse');
    flyFor(f, 460);
    f.controls.clear();
    const path = f.predict();
    expect(path.impact).toBe('Earth');
    flyFor(f, f.period);
    expect(f.state.impact).toBe('Earth');
    expect(f.telemetry().altitude).toBeLessThan(0.1);
    expect(f.state.elapsed - 460).toBeCloseTo(path.seconds, -1);
    const before = structuredClone(f.state);
    f.advance(0.1);
    expect(f.state).toEqual(before);
  });

  it('detects even a complete pass through a moving sphere between samples', () => {
    expect(surfaceCrossing(-10, 0, 0, 20, 0, 0, 2)).toBeCloseTo(0.4);
    expect(surfaceCrossing(-10, 3, 0, 20, 0, 0, 2)).toBe(Infinity);
  });
});

describe('flight controls', () => {
  it('keeps prograde burns consistent across frame rates at maximum warp', () => {
    const slow = earthFlight();
    const fast = earthFlight();
    for (const f of [slow, fast]) {
      f.rate = 3000;
      f.controls.add('thrust');
    }
    slow.advance(0.1);
    for (let i = 0; i < 10; i++) fast.advance(0.01);
    expect(slow.state).toEqual(fast.state);
    expect(slow.heading).toBe(fast.heading);
  });

  it('coasts under opposing commands or zero throttle', () => {
    const f = earthFlight();
    const coast = earthFlight();
    f.controls.add('thrust');
    f.controls.add('reverse');
    f.advance(0.1);
    coast.advance(0.1);
    f.controls.delete('reverse');
    f.throttle = 0;
    f.advance(0.1);
    coast.advance(0.1);
    expect(f.state).toEqual(coast.state);
  });

  it('rejects launch sites outside the supported planets and Moon', () => {
    for (const id of ['sun', 'phobos', 'ceres', 'unknown']) {
      expect(() => new FlightSimulation(sol, id, J2000)).toThrow('Choose a planet or the Moon');
    }
  });
});
