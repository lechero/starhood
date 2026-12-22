import { expect, it } from 'vitest';
import { livingSol } from '../lib/world/system';
import { AU_KM, J2000 } from '../lib/astro/constants';
import { FlightSimulation } from '../lib/flight/simulation';
import { PD_RANGE } from '../lib/flight/defense';
import { Navigation } from './guidance';
import { orbitScale } from './ship-local';
import { OrbitalPorts } from './ship-ports';
import { orbitReach, SHIP_MAX, SOLAR_MIN } from './ship-zoom';
import { admiralPosition, admiralTick, admiralZoom, stepAdmiral } from './admiral-zoom';

const earth = { stations: 27121, system: 505000, limit: 12 * AU_KM };
const altitude = 13700;

it('keeps point defense and station orbits on the distance ruler', () => {
  const zoom = admiralZoom(earth, altitude, 450000);
  const scope = zoom.levels.findIndex((level) => level.name === 'Point defense');
  const ring = zoom.levels.findIndex((level) => level.name === 'Stations');
  expect(zoom.lens(scope, altitude)).toEqual({ mode: 'tactical', following: false, distance: PD_RANGE });
  expect(zoom.lens(ring, altitude)).toEqual({ mode: 'navigation', following: false, distance: 1 });
  expect(zoom.lens(ring + 1, altitude)).toEqual({ mode: 'navigation', following: false, distance: 2 });
  expect(zoom.nextFit(scope)).toMatchObject({ name: 'Stations', index: ring });
  expect(zoom.nextFit(zoom.levels.length - 1)).toEqual({ name: 'Flagship', index: 1 });
});

it('round trips every fractional level including the ship seam, stations and solar scale on every world', () => {
  const sim = new FlightSimulation(livingSol, 'earth', J2000);
  const nav = new Navigation(sim, () => {}, false, undefined, true);
  const status = new OrbitalPorts(J2000).snapshot(nav.snapshot());
  for (const { body } of status.bodies) {
    const orbit = orbitScale(status, body.id);
    const distance = status.orbitFor(body.id).radius;
    const zoom = admiralZoom(orbit, distance, 0);
    const index = zoom.levels.findIndex((level) => level.name === 'Stations');
    expect(zoom.levels[index].name).toBe('Stations');
    expect(zoom.lens(index, distance)).toMatchObject({ mode: 'navigation', distance: 1 });
    for (let i = 0; i <= (zoom.levels.length - 1) * 8; i++) {
      const n = i / 8;
      const pose = zoom.lens(n, distance);
      const reading = zoom.read(pose.following ? 'transfer' : pose.mode, pose.distance);
      expect(reading.position, body.id + ' at ' + n).toBeCloseTo(n, 6);
      expect(admiralPosition(zoom.levels, admiralTick(reading))).toBeCloseTo(n, 6);
    }
  }
});

it('moves one fine tick per notch or key, reverses pinches and still lands on the station chart', () => {
  const zoom = admiralZoom(earth, altitude, 0);
  const ring = zoom.levels.findIndex((level) => level.name === 'Stations');
  const read = (index: number) => {
    const pose = zoom.lens(index, altitude);
    return zoom.read(pose.following ? 'transfer' : pose.mode, pose.distance);
  };
  const partial = stepAdmiral(read(ring), 0.04, false);
  expect(admiralTick(read(partial))).toBeCloseTo(zoom.levels[ring].tick + 0.25);
  expect(stepAdmiral(read(partial), -0.04, false)).toBeCloseTo(ring);
  for (const sign of [-1, 1]) {
    const one = stepAdmiral(read(ring), sign * 0.16, false);
    expect(stepAdmiral(read(ring), sign, true)).toBe(one);
    expect(stepAdmiral(read(ring), sign * 2, false)).toBe(one);
    expect(Math.abs(one - ring)).toBeLessThan(0.5);
    expect(stepAdmiral(read(one), -sign, true)).toBe(ring);
    expect(stepAdmiral(read((one + ring) / 2), -sign * 2, false)).toBe(ring);
  }
  expect(stepAdmiral(read(0), -1, true)).toBe(0);
  const last = zoom.levels.length - 1;
  expect(stepAdmiral(read(last), 1, false)).toBe(last);
});

it('reserves more travel across wide gaps and limits each step at hull, tactical, orbital and solar distances', () => {
  for (const [distance, route, battle] of [
    [altitude, 0, 0],
    [altitude, AU_KM / 2, 17.5],
    [1e8, 0, 0],
  ]) {
    const zoom = admiralZoom(earth, distance, route, battle);
    const { levels } = zoom;
    const steps = (name: string) => {
      const i = levels.findIndex((l) => l.name === name);
      return levels[i].tick - levels[i - 1].tick;
    };
    expect(steps('Traffic')).toBeGreaterThan(steps('Ship'));
    let previous = 0;
    const end = levels.at(-1)!.tick;
    for (let tick = 0; tick <= end; tick++) {
      const level = admiralPosition(levels, tick);
      const pose = zoom.lens(level, distance);
      const reading = zoom.read(pose.following ? 'transfer' : pose.mode, pose.distance);
      expect(admiralTick(reading)).toBeCloseTo(tick, 6);
      const span =
        pose.mode === 'ship'
          ? pose.distance / SHIP_MAX
          : pose.mode === 'navigation' && !pose.following
            ? orbitReach(earth, pose.distance)
            : pose.distance;
      expect(span).toBeGreaterThan(previous);
      if (previous)
        expect(span / previous).toBeLessThanOrEqual(
          (previous < 1
            ? 1.22
            : previous >= SOLAR_MIN && reading.position > levels.findIndex((l) => l.name === 'Inner Sol')
              ? 1.25
              : 1.5) + 1e-6,
        );
      previous = span;
      for (const sign of [-1, 1]) {
        const next = stepAdmiral(reading, sign, true);
        expect(next).toBeCloseTo(admiralPosition(levels, tick + sign), 6);
      }
    }
  }
});

it('adapts the ruler to an engagement, the route and whether the flagship fits', () => {
  const docked = admiralZoom(earth, altitude, 0);
  expect(docked.levels.map((l) => l.name)).not.toContain('Engagement');
  expect(docked.levels.map((l) => l.name)).not.toContain('Transfer');
  expect(docked.needsUpdate(altitude, 8)).toBe(true);
  expect(docked.needsUpdate(earth.stations + 1, 0)).toBe(true);
  const fighting = admiralZoom(earth, altitude, AU_KM / 2, 8);
  expect(fighting.levels.map((l) => l.name)).toEqual(expect.arrayContaining(['Transfer', 'Engagement']));
  expect(fighting.read('tactical', 8).current.name).toBe('Engagement');
  expect(fighting.nextFit(1).name).toBe('Engagement');
  expect(fighting.needsUpdate(altitude, 8.5)).toBe(true);
  expect(fighting.read('tactical', 24000).current.name).toBe('Tactical');
  expect(fighting.read('navigation', 1).current.name).toBe('Stations');
  const close = admiralZoom(earth, altitude, 0, 4);
  expect(close.levels[2].name).toBe('Engagement');
  expect(close.levels[3].name).toBe('Traffic');
  const transfer = fighting.levels.findIndex((l) => l.name === 'Transfer');
  expect(fighting.levels[transfer].range).toBe('0.50 AU');
  const transit = admiralZoom(earth, 1e8, 0);
  expect(transit.levels.find((level) => level.zone === 'navigation' || level.zone === 'solar')?.name).toBe('Inner Sol');
  expect(transit.levels.map((l) => l.name)).not.toContain('Stations');
});

it('exposes metre distances for small craft without changing the hull and formation presets', () => {
  for (const near of [0.006, 0.018, 0.25]) {
    const zoom = admiralZoom(earth, altitude, 0, 18, near);
    expect(zoom.levels[1].range).toBe('1.00×');
    expect(zoom.lens(1, altitude)).toMatchObject({ mode: 'ship', distance: 1 });
    expect(zoom.lens(2, altitude)).toMatchObject({ mode: 'tactical', distance: 4 });
    const metres = zoom.read('tactical', 0.5);
    expect(metres.current.range).toBe('500 m');
    expect(zoom.lens(metres.position, altitude).distance).toBeCloseTo(0.5);
    const nearEdge = zoom.read('ship', SHIP_MAX);
    const tacticalEdge = zoom.read('tactical', near);
    expect(nearEdge.position).toBeCloseTo(tacticalEdge.position, 9);
    const first = zoom.lens(stepAdmiral(nearEdge, 0.16, false), altitude);
    expect(first.mode).toBe('tactical');
    expect(first.distance / near).toBeLessThanOrEqual(1.22);
  }
});
