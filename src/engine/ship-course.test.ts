import { expect, it } from 'vitest';
import { Vector3, Quaternion } from 'three';
import { sol } from '../data/sol';
import { J2000 } from '../lib/astro/constants';
import { planCourse } from '../lib/flight/navigation';
import { subtract } from '../lib/flight/propagator';
import { FlightSimulation } from '../lib/flight/simulation';
import { Navigation } from './guidance';
import { courseBearing, courseFrame, courseTracks, transitBearing, transitEye } from './ship-course';
import { OrbitalPorts } from './ship-ports';
import { orbitArc } from './ship-transfer';
import { shipOrbit } from './ship-transit';

function transfer(id: string) {
  const ship = new FlightSimulation(sol, 'earth', J2000);
  const c = planCourse(sol, { ...ship.order(id, 1), constantDrive: true });
  expect(ship.execute(c)).toBe(true);
  const nav = new Navigation(ship, () => {}, false);
  const ports = new OrbitalPorts(J2000);
  function at(i: number) {
    ship.clock.elapsed = c.samples[i].elapsed;
    ship.sync();
    return ports.snapshot(nav.snapshot());
  }
  return { c, path: courseTracks(c), at };
}

for (const id of ['moon', 'mars']) {
  it('fits the ' + id + ' transfer and both moving body tracks at a single scale', () => {
    const { path, at } = transfer(id);
    const start = at(0);
    expect(path.local).toBe(id === 'moon');
    for (const [w, h] of [
      [390, 560],
      [1240, 475],
      [629, 668],
    ]) {
      const eye = { azimuth: courseBearing(path, w, h), polar: 0.6, distance: 1 };
      const f = courseFrame(start, path, w, h, eye, 'Route');
      expect(path.bounds.every((p) => f.visible(f.place(p)))).toBe(true);
      expect(Math.hypot(f.end.x - f.fix.x, f.end.y - f.fix.y)).toBeGreaterThan(Math.min(w, h) * 0.43);
      for (const planet of f.planets) {
        expect(Math.hypot(planet.x - f.ship.x, planet.y - f.ship.y)).toBeGreaterThan(planet.r + f.ship.r);
        expect(Math.hypot(planet.x - f.station.x, planet.y - f.station.y)).toBeGreaterThan(planet.r + f.station.r);
      }
    }
  });

  it('frames both ends of a ' + id + ' transit during the opening, cruise and approach', () => {
    const { c, path, at } = transfer(id);
    for (const [w, h] of [[320, 410], [1250, 650], [700, 220]]) {
      const bearing = transitBearing(path, w, h);
      const opening = transitEye(bearing, 0, 0, false);
      const cruise = transitEye(bearing, 0.5, 1, false);
      const arrival = transitEye(bearing, 1, 1, false);
      const s = at(0);
      const fitted = courseFrame(s, path, w, h, cruise, 'Route');
      const diagonal = courseFrame(s, path, w, h, {
        ...cruise, azimuth: courseBearing(path, w, h, cruise.polar),
      }, 'Route');
      const span = (f: typeof fitted) => Math.hypot(f.fix.x - f.end.x, f.fix.y - f.end.y);
      expect(span(fitted)).toBeGreaterThanOrEqual(span(diagonal) - 0.01);
      expect(opening.distance).toBeGreaterThan(arrival.distance);
      expect(arrival.distance).toBeGreaterThan(cruise.distance);
      expect(transitEye(bearing, 0, 0, true)).toEqual(transitEye(bearing, 1, 1, true));
      for (const [i, eye] of [opening, cruise, arrival].entries()) {
        const sample = Math.floor(((c.samples.length - 1) * i) / 2);
        const frame = courseFrame(at(sample), path, w, h, eye, 'Route');
        expect(path.bounds.every((p) => frame.visible(frame.place(p)))).toBe(true);
        expect(frame.planets.filter((p) => p.primary)).toHaveLength(2);
        const ship = frame.place(path.route[sample]);
        expect(Math.hypot(ship.x - frame.fix.x, ship.y - frame.fix.y)).toBeLessThan(0.01);
      }
    }
  });

  it('keeps ' + id + ' preview markers on the sampled track in the ship camera axes', () => {
    const { path, c, at } = transfer(id);
    const eye = { azimuth: 1.75, polar: 1.1, distance: 1 };
    const axes = shipOrbit(eye.azimuth, eye.polar, new Quaternion()).invert();
    for (const i of [1, Math.floor(c.samples.length / 2), c.samples.length - 2]) {
      const s = at(i);
      const f = courseFrame(s, path, 650, 505, eye, 'Aurora');
      expect(f.fix).toEqual({ x: 0, y: 0 });
      const fix = f.place(path.route[i]);
      expect(Math.hypot(fix.x, fix.y)).toBeLessThan(0.01);
      const delta = new Vector3(...subtract(path.end, path.route[i])).applyQuaternion(axes);
      expect(Math.abs(f.end.x - delta.x * f.pixels)).toBeLessThan(0.01);
      expect(Math.abs(f.end.y + delta.y * f.pixels)).toBeLessThan(0.01);
      const close = courseFrame(s, path, 650, 505, { ...eye, distance: 0.25 }, 'Arrival');
      expect(close.end).toEqual({ x: 0, y: 0 });
      expect(close.station).toMatchObject(close.end);
      expect(f.ship).toMatchObject(f.fix);
      expect(Math.hypot(close.ship.x, close.ship.y)).toBeGreaterThan(close.station.r + close.ship.r);
      // The Admiral's chart holds the ship and the worlds on their fixes instead.
      for (const focus of ['Route', 'Aurora', 'Arrival'] as const)
        for (const distance of [1, 0.25]) {
          const exact = courseFrame(s, path, 650, 505, { ...eye, distance }, focus, true);
          expect(exact.ship).toMatchObject(exact.fix);
          for (const p of exact.planets) expect(p).toMatchObject(p.site.point);
        }
      expect(close.pixels).toBeCloseTo(f.pixels * 4, 10);
      expect(close.fix.x).toBeCloseTo(-4 * f.end.x, 6);
      expect(close.fix.y).toBeCloseTo(-4 * f.end.y, 6);
    }
  });

  it('closes the ' + id + ' orbit at its current ephemeris position and preserves the short arc', () => {
    const { at } = transfer(id);
    const s = at(0);
    const site = s.bodies.find((b) => b.body.id === id)!;
    expect(orbitArc(site, s)).toHaveLength(37);
    const full = orbitArc(site, s, true);
    expect(full[0]).toEqual(subtract(site.position, s.state.position));
    expect(Math.hypot(...subtract(full[0], full.at(-1)!))).toBeLessThan(0.00001);
  });
}
