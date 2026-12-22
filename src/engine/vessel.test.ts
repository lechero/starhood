import { expect, it } from 'vitest';
import { sol } from '../data/sol';
import { J2000 } from '../lib/astro/constants';
import { FlightSimulation } from '../lib/flight/simulation';
import { planCourse } from '../lib/flight/navigation';
import { Navigation } from './guidance';
import { OrbitalPorts } from './ship-ports';
import { orbitReach, orbitZoom, SOLAR_MAX, SOLAR_MIN, TACTICAL_MAX } from './ship-zoom';
import { admiralLens, smartFit, vesselLens, vesselPosition, vesselStep, vesselStops } from './vessel-zoom';
import { vesselFlight } from './vessel-flight';

const orbit = { stations: 26000, system: 505000, limit: 2e9 };

it('round trips the global zoom ruler through all four camera ranges without duplicate stops', () => {
  let km = 0;
  for (let i = 0; i < vesselStops.count; i++) {
    const pose = vesselLens(i);
    const mode = pose.following ? 'transfer' : pose.mode;
    expect(vesselPosition(mode, pose.distance, orbit)).toBeCloseTo(i, 8);
    if (i >= vesselStops.tactical) {
      expect(pose.distance).toBeGreaterThan(km);
      km = pose.distance;
    }
  }
  expect(vesselLens(-1)).toMatchObject({ mode: 'ship', distance: 0.5 });
  expect(vesselLens(vesselStops.tactical)).toMatchObject({ mode: 'tactical', distance: 1 });
  expect(vesselLens(vesselStops.navigation)).toMatchObject({
    mode: 'navigation',
    distance: TACTICAL_MAX,
    following: true,
  });
  expect(vesselLens(vesselStops.solar)).toMatchObject({ mode: 'solar', distance: SOLAR_MIN });
  expect(vesselLens(1000).distance).toBe(SOLAR_MAX);
});

it('preserves physical range when fitting a body and crossing from its station ring back to Tactical', () => {
  for (const km of [orbit.stations * 1.01, 384400, 1.3e8]) {
    const position = vesselPosition('navigation', orbitZoom(orbit, km), orbit);
    const local = vesselLens(position, orbit);
    expect(local.mode).toBe('navigation');
    expect(local.following).toBe(false);
    expect(orbitReach(orbit, local.distance) / km).toBeCloseTo(1, 9);
    expect(vesselLens(position).distance / km).toBeCloseTo(1, 9);
  }
  const station = vesselPosition('navigation', 1, orbit);
  expect(vesselLens(vesselStep(station, -1, true), orbit).mode).toBe('tactical');
  expect(vesselLens(vesselStops.count - 1, orbit, SOLAR_MAX).mode).toBe('solar');
});

it('retains fractional wheel motion at the Tactical and Solar boundaries and reverses keyboard stops', () => {
  for (const edge of [vesselStops.navigation, vesselStops.solar]) {
    const pose = vesselLens(vesselStep(edge, -0.03, false));
    expect(vesselPosition(pose.following ? 'transfer' : pose.mode, pose.distance, orbit)).toBeCloseTo(edge - 0.25, 9);
    expect(vesselStep(vesselStep(edge, 1, true), -1, true)).toBe(edge);
  }
});

it('frames the formation, local orbits and solar system on one Admiral ruler and returns to the flagship', () => {
  const home = vesselPosition('ship', 1, orbit);
  let index = home;
  for (const [name, mode] of [
    ['Formation', 'tactical'],
    ['Sensors', 'tactical'],
    ['Stations', 'navigation'],
    ['System', 'navigation'],
    ['Inner planets', 'solar'],
    ['Outer planets', 'solar'],
    ['Flagship', 'ship'],
  ]) {
    const fit = smartFit(index, orbit, 15000);
    expect(fit.name).toBe(name);
    if (name !== 'Flagship') expect(fit.index).toBeGreaterThan(index);
    const pose = admiralLens(fit.index, orbit, 15000);
    expect(pose).toMatchObject({ mode, following: false });
    index = vesselPosition(pose.mode, pose.distance, orbit);
    expect(index).toBeCloseTo(fit.index, 8);
  }
  expect(index).toBe(home);
});

it('preserves physical range across the automatic orbital pivot in either direction', () => {
  const boundary = vesselPosition('navigation', 1, orbit);
  for (const index of [boundary - 0.1, boundary, boundary + 0.1, boundary, boundary - 0.1]) {
    const pose = admiralLens(index, orbit, 15000);
    expect(pose.mode).toBe(index < boundary ? 'tactical' : 'navigation');
    expect(vesselPosition(pose.mode, pose.distance, orbit)).toBeCloseTo(index, 9);
  }
  expect(admiralLens(vesselStops.solar, orbit, 15000).mode).toBe('solar');
  expect(smartFit(vesselPosition('tactical', 4, orbit), orbit, 15000).name).toBe('Sensors');
});

it('skips out-of-reach station fits and stays centred on Aurora until the host fits', () => {
  const index = vesselPosition('tactical', 4000, orbit);
  expect(smartFit(index, orbit, 30000).name).toBe('System');
  expect(smartFit(index, orbit, 2e7).name).toBe('Inner planets');
  expect(admiralLens(vesselStops.navigation, orbit, 2e7)).toEqual(vesselLens(vesselStops.navigation));
  const station = smartFit(index, orbit, 15000);
  expect(admiralLens(station.index, orbit, 30000).mode).toBe('tactical');
  const small = { ...orbit, stations: 900, system: 2800 };
  const fit = smartFit(vesselPosition('tactical', 4, small), small, 450);
  expect(fit.name).toBe('Stations');
  expect(admiralLens(fit.index, small, 450)).toMatchObject({ mode: 'navigation', distance: 1 });
  expect(smartFit(fit.index, small, 450).name).toBe('System');
  expect(smartFit(vesselPosition('navigation', 2, small), small, 450).name).toBe('Inner planets');
});

it('shows orbital track while moored, and counts the remaining burn through braking and capture', () => {
  const ship = new FlightSimulation(sol, 'earth', J2000);
  const nav = new Navigation(ship, () => {}, false);
  const ports = new OrbitalPorts(J2000);
  const start = ports.snapshot(nav.snapshot());
  const parked = vesselFlight(start);
  expect(parked.frame).toBe('Earth');
  expect(parked.speed).toBeCloseTo(start.orbit!.speed, 4);
  expect(parked.bearing).not.toBeNull();
  const c = planCourse(sol, { ...ship.order('moon', 1), constantDrive: true });
  expect(ship.execute(c)).toBe(true);
  let previous = c.deltaV;
  for (const elapsed of [c.departure, c.cutoff, c.brake, (c.brake + c.arrival) / 2, c.arrival]) {
    ship.clock.elapsed = elapsed;
    ship.sync();
    const flight = vesselFlight(ports.snapshot(nav.snapshot()));
    expect(flight.left).toBeLessThanOrEqual(previous);
    expect(flight.used + flight.left).toBeCloseTo(c.deltaV, 6);
    expect(flight.tank).toBeGreaterThan(flight.left);
    previous = flight.left;
  }
  expect(previous).toBeCloseTo(0, 6);
});
