import { admiralRange, distanceUnit, lightRanges, lightYearKm } from '../lib/astro/admiral-distance';
import { expect, it } from 'vitest';
import { livingSol } from '../lib/world/system';
import { AU_KM, J2000 } from '../lib/astro/constants';
import { FlightSimulation } from '../lib/flight/simulation';
import { Navigation } from './guidance';
import { orbitScale } from './ship-local';
import { OrbitalPorts } from './ship-ports';
import { chartZoom, orbitReach, orbitZoom, SHIP_MAX, SOLAR_MIN } from './ship-zoom';
import {
  ADMIRAL_APPROACH,
  ADMIRAL_FORMATION,
  ADMIRAL_SECTOR,
  formationRange,
  ADMIRAL_THEATER,
  LOCAL_LIMIT_KM,
  CHART_CLOSEUPS,
  admiralPosition,
  admiralTick,
  admiralZoom,
  stepAdmiral,
  fitLabels,
  nextSmartFit,
  smartBand,
} from './admiral-zoom';
import { PLOT_LIMIT_KM } from './plot-ruler';
import { rings } from './ship-tactical';

const earth = { stations: 27121, system: 505000, limit: 12 * AU_KM };
const altitude = 13700;
// The ruler while the helm is in hand: the chart comes all the way in to the flight scene.
const charted = (orbit: typeof earth, distance: number, fit = 0) =>
  admiralZoom(orbit, distance, 0, fit, 1, 0, 0, ADMIRAL_FORMATION, 0, 'auto', false, true);

it('reopens the Local course beyond the ring at the size of the move and returns to ordinary fits on recall', () => {
  const zoom = admiralZoom(earth, 42000, 0, 0, 1, 0, 48000);
  const chart = zoom.read('navigation', chartZoom(earth, 42000), true);
  expect(zoom.range(chart.localFit.position)).toBeCloseTo(57600, 4);
  expect(zoom.needsUpdate(42000, 0, 48000)).toBe(false);
  expect(zoom.needsUpdate(42000, 0)).toBe(true);
});

it('keeps the flagship overview on the ruler beside a close battle and coalesces equal fits', () => {
  for (const battle of [32, 5000]) {
    const zoom = admiralZoom(earth, altitude, 0, battle, 1, 0, 0, ADMIRAL_FORMATION, 5000);
    const index = zoom.levels.findIndex(level => level.name === 'Overview');
    expect(index).toBeGreaterThan(zoom.edge);
    expect(zoom.lens(index)).toMatchObject({ mode: 'navigation', following: false });
    expect(zoom.range(index)).toBeCloseTo(5000, 4);
    expect(zoom.levels.some(level => level.name === 'Battle')).toBe(battle === 32);
    expect(zoom.needsUpdate(altitude, battle, 0, ADMIRAL_FORMATION, 5000)).toBe(false);
    expect(zoom.needsUpdate(altitude, battle, 0, ADMIRAL_FORMATION, 9000)).toBe(true);
  }
});

it('runs the ruler through the handoff around a ring: the chart picks up at the range the flight scene ends on', () => {
  for (const fit of [0, 4, 17.5, 32]) {
    const zoom = charted(earth, altitude, fit);
    const first = zoom.levels.findIndex((level) => level.name === 'Vicinity');
    const edge = first - 1;
    expect(zoom.edge).toBe(edge);
    expect(zoom.levels[edge].name).toBe('Theater');
    expect(zoom.lens(edge)).toEqual({ mode: 'tactical', distance: ADMIRAL_THEATER, following: false });
    expect(zoom.nextFit(edge)).toEqual({ name: 'Vicinity', index: first });
    // Open space, crossed at the pace of the theater: seven even notches.
    const notches = zoom.levels[first].tick - zoom.levels[edge].tick;
    expect(notches).toBe(7);
    expect(zoom.chartNear).toBeCloseTo(chartZoom(earth, ADMIRAL_THEATER), 9);
    expect(zoom.chartNear).toBeGreaterThan(0);
    let previous = ADMIRAL_THEATER;
    let reading = zoom.read('tactical', ADMIRAL_THEATER);
    for (let i = 0; i < notches; i++) {
      const pose = zoom.lens(stepAdmiral(reading, 1, true));
      expect(pose).toMatchObject({ mode: 'navigation', following: false });
      const reach = orbitReach(earth, pose.distance);
      expect(reach / previous).toBeGreaterThan(1.2);
      expect(reach / previous).toBeLessThanOrEqual(1.32 + 1e-9);
      previous = reach;
      reading = zoom.read(pose.mode, pose.distance);
      expect(reading.current).toMatchObject({ name: 'Vicinity', zone: 'navigation' });
    }
    expect(previous).toBeCloseTo(earth.stations / 9, 6);
    expect(reading.position).toBeCloseTo(first, 9);
    // The same notches lead back, and the last one is the flight scene again.
    for (let i = 1; i < notches; i++) {
      const pose = zoom.lens(stepAdmiral(reading, -1, true));
      expect(pose.mode).toBe('navigation');
      reading = zoom.read(pose.mode, pose.distance);
    }
    expect(zoom.lens(stepAdmiral(reading, -1, true))).toEqual({
      mode: 'tactical',
      distance: ADMIRAL_THEATER,
      following: false,
    });
    // The lightest pinch changes the ink and hardly the scale.
    const nudge = zoom.lens(stepAdmiral(zoom.read('tactical', ADMIRAL_THEATER), 0.001, false));
    expect(nudge.mode).toBe('navigation');
    expect(orbitReach(earth, nudge.distance) / ADMIRAL_THEATER).toBeLessThan(1.01);
    // On the chart at the theater's own range the ruler still reads on inward.
    const seam = zoom.read('navigation', zoom.chartNear);
    expect(seam.position).toBeCloseTo(edge, 9);
    expect(zoom.lens(stepAdmiral(seam, -1, true)).mode).toBe('tactical');
  }
});

it('keeps gestures and fine steps continuous when a distant ship loses its local stops', () => {
  for (const [distance, chart] of [
    [earth.stations + 1, 'Local system'],
    [1e8, 'Inner Sol'],
  ] as const) {
    for (const fit of [0, 4, 17.5, 32]) {
      const zoom = charted(earth, distance, fit);
      const i = zoom.levels.findIndex((level) => level.name === chart);
      const sector = i - 1;
      expect(zoom.levels[sector].name).toBe('Theater');
      expect(zoom.levels[sector - 1].name).toBe('Approach');
      expect(zoom.levels[sector - 2].name).toBe(fit === 32 ? 'Battle' : 'Sector');
      expect(zoom.lens(sector)).toEqual({ mode: 'tactical', distance: ADMIRAL_THEATER, following: false });
      expect(zoom.levels[i].tick - zoom.levels[sector].tick).toBeGreaterThan(1);
      expect(zoom.nextFit(sector)).toEqual({ name: chart, index: i });
      expect(zoom.nextFit(zoom.levels.length - 1)).toEqual({ name: 'Flagship', index: 1 });
      const pose = zoom.lens(i);
      expect(stepAdmiral(zoom.read('tactical', ADMIRAL_THEATER), 1, true)).toBeLessThan(i);
      expect(stepAdmiral(zoom.read(pose.mode, pose.distance), -1, true)).toBeGreaterThan(sector);
      for (const fraction of [0.2, 0.49, 0.5, 0.8]) {
        const between = zoom.lens(sector + fraction);
        expect(between.mode).toBe('navigation');
        expect(zoom.read(between.mode, between.distance).position).toBeCloseTo(sector + fraction, 8);
      }
    }
  }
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
    expect(zoom.lens(index)).toMatchObject({ mode: 'navigation', distance: 1 });
    // Around its ring every world's ruler runs through the handoff.
    for (let i = 0; i <= (zoom.levels.length - 1) * 8; i++) {
      const n = i / 8;
      const pose = zoom.lens(n);
      const reading = zoom.read(pose.following ? 'transfer' : pose.mode, pose.distance);
      expect(reading.position, body.id + ' at ' + n).toBeCloseTo(n, 6);
      expect(admiralPosition(zoom.levels, admiralTick(reading))).toBeCloseTo(n, 6);
      expect(admiralPosition(zoom.levels, admiralTick(reading, 'log'), 'log')).toBeCloseTo(n, 6);
    }
  }
});

it('uses the same travel per doubling across presets, handoffs and large gaps, even on reversal', () => {
  for (const host of [altitude, 1e8]) {
    const zoom = admiralZoom(earth, host, 0);
    const read = (index: number) => {
      const pose = zoom.lens(index);
      return zoom.read(pose.mode, pose.distance);
    };
    for (const km of [0.25, 0.8, 3.9, 8, 300, 19000, 480000, 1e6, AU_KM, 8 * AU_KM]) {
      const start = admiralPosition(zoom.levels, Math.log(km * SHIP_MAX * 2), 'log');
      for (const delta of [0.04, 0.16, Math.LN2]) {
        const end = stepAdmiral(read(start), delta, false);
        const pose = zoom.lens(end);
        const range =
          pose.mode === 'ship'
            ? pose.distance / SHIP_MAX
            : pose.mode === 'navigation'
              ? orbitReach(earth, pose.distance)
              : pose.distance;
        expect(range / km).toBeCloseTo(Math.exp(delta), 8);
        expect(admiralTick(read(end), 'log') - admiralTick(read(start), 'log')).toBeCloseTo(delta, 8);
        expect(stepAdmiral(read(end), -delta, false)).toBeCloseTo(start, 8);
      }
    }
    const last = zoom.levels.length - 1;
    expect(stepAdmiral(read(0), -1, false)).toBe(0);
    expect(stepAdmiral(read(last), 1, false)).toBe(last);
  }
});

it('frames the live formation, orbit and system without assuming preset indices', () => {
  for (const [body, distance, battle] of [
    [earth, altitude, 0],
    [earth, altitude, 4],
    [earth, 1e8, 17.5],
    [{ stations: 410, system: 4100, limit: AU_KM }, 180, 0],
  ] as const) {
    const zoom = admiralZoom(body, distance, 0, battle);
    const ship = zoom.read('ship', 1);
    expect(ship.fits.map((f) => f.name)).toEqual(['Ship', 'Fleet', 'Orbit', 'Sol']);
    const fits = Object.fromEntries(ship.fits.map((f) => [f.name, f.position]));
    expect(zoom.lens(fits.Ship)).toMatchObject({ mode: 'ship', distance: 1 });
    expect(zoom.lens(fits.Fleet)).toMatchObject({ mode: 'tactical', distance: battle || 4 });
    expect(zoom.lens(fits.Orbit).mode).toBe('navigation');
    expect(zoom.lens(fits.Orbit).distance).toBeCloseTo(distance > body.stations ? 2 : 1);
    expect(zoom.lens(fits.Sol)).toMatchObject({ mode: 'solar', distance: 34 * AU_KM });
    for (const { name, position } of ship.fits) {
      const pose = zoom.lens(position);
      expect(smartBand(zoom.read(pose.mode, pose.distance), false)).toBe(name);
    }
    expect(smartBand(zoom.read('navigation', 2), true)).toBe('Route');
  }
});

it('moves to the next physical fit after a manual zoom and never backs up for a shorter route', () => {
  const zoom = admiralZoom(earth, altitude, 451000);
  const { fits } = zoom.read('ship', 1);
  expect(fits.map((f) => f.name)).toEqual(['Ship', 'Fleet', 'Orbit', 'Route', 'Sol']);
  for (const [km, expected] of [
    [0.2, 'Ship'],
    [1.5, 'Fleet'],
    [4, 'Orbit'],
    [341, 'Orbit'],
    [10000, 'Orbit'],
    [earth.stations, 'Route'],
    [480000, 'Sol'],
    [10 * AU_KM, 'Sol'],
    [34 * AU_KM, 'Ship'],
  ] as const) {
    const position = admiralPosition(zoom.levels, Math.log(2 * SHIP_MAX * km), 'log');
    expect(nextSmartFit(fits, position, false).name, String(km)).toBe(expected);
  }
  expect(nextSmartFit(fits, fits[3].position - 0.1, true).name).toBe('Sol');
  expect(
    nextSmartFit(
      fits.filter((f) => f.name !== 'Route'),
      fits[2].position,
      false,
    ).name,
  ).toBe('Sol');
});

it('offers Local after Orbit without changing ordinary zoom and lets the grid close inside the ring before handing off', () => {
  const zoom = admiralZoom(earth, altitude, 451000);
  const ring = zoom.read('navigation', 1);
  const next = stepAdmiral(ring, 1, true);
  expect(ring.localFit.name).toBe('Local');
  expect(ring.localFit.position).toBeGreaterThan(ring.position);
  expect(zoom.nextFit(ring.position).name).toBe('Local system');
  expect(nextSmartFit(ring.fits, ring.position, false).name).toBe('Route');
  for (const stop of [next, ring.localFit.position, zoom.localFar]) {
    const distance = zoom.lens(stop).distance;
    expect(zoom.read('navigation', distance).current.zone).toBe('navigation');
    expect(zoom.read('navigation', distance, true).current.zone).toBe('local');
  }
  const radius = 6371;
  const near = zoom.localNear(radius);
  const far = zoom.localFar;
  expect(zoom.range(near)).toBeCloseTo(1.2 * radius, 6);
  expect(zoom.range(far)).toBeCloseTo(LOCAL_LIMIT_KM, 5);
  expect(zoom.localAt(near, radius)).toBe(true);
  expect(zoom.localAt(far, radius)).toBe(true);
  expect(zoom.localAt(far + 0.01, radius)).toBe(false);
  expect(zoom.read('navigation', zoom.lens(near).distance, true).current.zone).toBe('local');
  expect(zoom.read('navigation', zoom.lens(far).distance, true).current.range).toBe('2,000,000 km');
  for (const [edge, direction] of [
    [near, -1],
    [far, 1],
  ]) {
    const beyond = edge + direction;
    expect(zoom.localStep(next, beyond, true, radius)).toBe(edge);
    expect(zoom.localStep(edge, beyond, false, radius)).toBe(edge);
    expect(zoom.localStep(edge, beyond, true, radius)).toBe(beyond);
  }
});

it('aligns the ruler to each live range and keeps labels separate on short and tall screens', () => {
  for (const course of [0, 451000, 1.21 * AU_KM, 32 * AU_KM]) {
    const zoom = admiralZoom(earth, 100000, course);
    const { fits } = zoom.read('ship', 1);
    for (const height of [106, 170, 221, 370]) {
      const labels = fitLabels(fits, height, zoom.levels.at(-1)!.log);
      labels.forEach(({ center, mark, gap }, i) => {
        expect(center - gap / 2).toBeGreaterThanOrEqual(-42.01);
        expect(center + gap / 2).toBeLessThanOrEqual(height + 42.01);
        if (i) expect(center - labels[i - 1].center).toBeGreaterThanOrEqual(gap - 1e-8);
        const log = ((mark - 8) * zoom.levels.at(-1)!.log) / (height - 16);
        expect(admiralPosition(zoom.levels, log, 'log')).toBeCloseTo(fits[i].position, 6);
      });
    }
  }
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
    expect(steps('Formation')).toBeGreaterThan(steps('Ship'));
    let previous = 0;
    const end = levels.at(-1)!.tick;
    for (let tick = 0; tick <= end; tick++) {
      const level = admiralPosition(levels, tick);
      const pose = zoom.lens(level);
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
          (previous < 32
            ? 1.18
            : previous < ADMIRAL_THEATER
              ? 1.32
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
  expect(docked.levels.map((l) => l.name)).not.toContain('Battle');
  expect(docked.levels.map((l) => l.name)).not.toContain('Transfer');
  expect(docked.needsUpdate(altitude, 8)).toBe(true);
  expect(docked.needsUpdate(earth.stations + 1, 0)).toBe(true);
  const fighting = admiralZoom(earth, altitude, AU_KM / 2, 8);
  expect(fighting.levels.map((l) => l.name)).toEqual(expect.arrayContaining(['Transfer', 'Battle']));
  expect(fighting.read('tactical', 8).current.name).toBe('Battle');
  expect(fighting.nextFit(1).name).toBe('Battle');
  expect(fighting.needsUpdate(altitude, 8.5)).toBe(true);
  expect(fighting.read('tactical', 24000).current.name).toBe('Tactical');
  expect(fighting.read('navigation', 1).current.name).toBe('Stations');
  const close = admiralZoom(earth, altitude, 0, 4);
  expect(close.levels[2].name).toBe('Battle');
  expect(close.levels[3].name).toBe('Sector');
  expect(fighting.levels.slice(0, 11).map((l) => l.name)).toEqual([
    'Hull',
    'Ship',
    'Formation',
    'Battle',
    'Sector',
    'Approach',
    'Theater',
    'Vicinity',
    'Quadrant',
    'Stations',
    'Local system',
  ]);
  expect(fighting.nextFit(4).name).toBe('Theater');
  const transfer = fighting.levels.findIndex((l) => l.name === 'Transfer');
  expect(fighting.levels[transfer].range).toBe('0.50 AU');
  const transit = admiralZoom(earth, 1e8, 0);
  expect(transit.levels.find((level) => level.zone === 'navigation' || level.zone === 'solar')?.name).toBe('Inner Sol');
  expect(transit.levels.map((l) => l.name)).not.toContain('Stations');
});

it('keeps the flight scene to scale out to the theater and stops short where a small world is closer', () => {
  const wide = admiralZoom(earth, altitude, 0, 12);
  const theater = wide.levels.findIndex((l) => l.name === 'Theater');
  expect(wide.levels[theater].range).toBe('512 km');
  expect(wide.levels[theater - 1].range).toBe('128 km');
  for (const km of [48, ADMIRAL_APPROACH, 300, ADMIRAL_THEATER]) {
    const reading = wide.read('tactical', km);
    expect(reading.current.zone).toBe('tactical');
    expect(wide.lens(reading.position)).toMatchObject({ mode: 'tactical', following: false });
    expect(wide.lens(reading.position).distance).toBeCloseTo(km, 6);
  }
  expect(wide.read('tactical', 300).position).toBeGreaterThan(theater - 1);
  expect(wide.read('tactical', 300).position).toBeLessThan(theater);
  // Psyche keeps its stations 410 km out: the chart follows the approach.
  const psyche = admiralZoom({ stations: 410, system: 4100, limit: AU_KM }, 180, 0, 12);
  const names = psyche.levels.map((l) => l.name);
  expect(names).toContain('Approach');
  expect(names).not.toContain('Theater');
  expect(names[names.indexOf('Approach') + 1]).toBe('Stations');
  let previous = 0;
  for (let i = 0; i < psyche.levels.length; i++) {
    const pose = psyche.lens(i);
    const span =
      pose.mode === 'ship'
        ? pose.distance / SHIP_MAX
        : pose.mode === 'navigation'
          ? orbitReach({ stations: 410, system: 4100, limit: AU_KM }, pose.distance)
          : pose.distance;
    expect(span, names[i]).toBeGreaterThan(previous);
    previous = span;
  }
});

it('gives every weapon and sensor range to the chart: the flight scene ends inside the nearest of them', () => {
  const nearest = Math.min(...rings.map((ring) => ring.km));
  expect(ADMIRAL_THEATER).toBeLessThan(nearest);
  for (const hostDistance of [altitude, 180_000]) {
    const scale = charted(earth, hostDistance);
    // The last stop of the flight scene, at the ring and in free flight alike.
    expect(scale.levels[scale.edge]).toMatchObject({ name: 'Theater', zone: 'tactical' });
    expect(scale.range(scale.edge)).toBe(ADMIRAL_THEATER);
    for (const ring of rings)
      for (const km of [ring.km, 1.3 * ring.km]) {
        // A zoom reaches the range that shows the ring, and it is the chart that draws it there.
        const reading = scale.read('navigation', chartZoom(earth, km));
        expect(reading.position, ring.short).toBeGreaterThan(scale.edge);
        expect(reading.current.zone).toBe('navigation');
        const pose = scale.lens(reading.position);
        expect(pose.mode, ring.short).toBe('navigation');
        expect(orbitReach(earth, pose.distance)).toBeCloseTo(km, 3);
      }
    // The first notch out of the theater is already on the chart, and the same notch back returns.
    const out = stepAdmiral(scale.read('tactical', ADMIRAL_THEATER), 0.16, false);
    expect(scale.lens(out).mode).toBe('navigation');
    const back = stepAdmiral(scale.read('navigation', scale.lens(out).distance), -0.16, false);
    expect(back).toBeCloseTo(scale.edge, 6);
    expect(scale.lens(back).mode).toBe('tactical');
    expect(scale.lens(back).distance).toBeCloseTo(ADMIRAL_THEATER, 6);
  }
});

it('exposes metre distances for small craft without changing the hull and formation presets', () => {
  for (const near of [0.006, 0.018, 0.25]) {
    const zoom = admiralZoom(earth, altitude, 0, 18, near);
    expect(zoom.levels[1].range).toBe('1.00×');
    expect(zoom.lens(1)).toMatchObject({ mode: 'ship', distance: 1 });
    expect(zoom.lens(2)).toMatchObject({ mode: 'tactical', distance: 4 });
    const metres = zoom.read('tactical', 0.5);
    expect(metres.current.range).toBe('500 m');
    expect(zoom.lens(metres.position).distance).toBeCloseTo(0.5);
    const nearEdge = zoom.read('ship', SHIP_MAX);
    const tacticalEdge = zoom.read('tactical', near);
    expect(nearEdge.position).toBeCloseTo(tacticalEdge.position, 9);
    const first = zoom.lens(stepAdmiral(nearEdge, 0.16, false));
    expect(first.mode).toBe('tactical');
    expect(first.distance / near).toBeLessThanOrEqual(1.22);
  }
});

it('closes on the followed ship through Quadrant and Vicinity before the chart gives way to the flight scene', () => {
  const zoom = charted(earth, altitude);
  const names = zoom.levels.map((l) => l.name);
  const ring = names.indexOf('Stations');
  expect(names.slice(ring - 3, ring + 1)).toEqual(['Theater', 'Vicinity', 'Quadrant', 'Stations']);
  expect(zoom.levels[ring - 2].range).toBe('3,013 km');
  expect(zoom.levels[ring - 1].range).toBe('9,040 km');
  // The same chart all the way in: one camera, a continuous ruler and small notches.
  expect(zoom.chartNear).toBeLessThan(chartZoom(earth, earth.stations / 9));
  expect(chartZoom(earth, earth.stations / 9)).toBeLessThan(1);
  let previous = earth.stations;
  let notches = 0;
  for (let reading = zoom.read('navigation', 1); reading.position > ring - 2; notches++) {
    const pose = zoom.lens(stepAdmiral(reading, -1, true));
    expect(pose).toMatchObject({ mode: 'navigation', following: false });
    expect(pose.distance).toBeGreaterThanOrEqual(zoom.chartNear - 1e-9);
    const reach = orbitReach(earth, pose.distance);
    expect(previous / reach).toBeGreaterThan(1.1);
    expect(previous / reach).toBeLessThanOrEqual(1.2 + 1e-9);
    previous = reach;
    reading = zoom.read(pose.mode, pose.distance);
    expect(reading.current.zone).toBe('navigation');
  }
  expect(notches).toBe(14);
  expect(previous).toBeCloseTo(earth.stations / 9, 6);
  expect(zoom.read('navigation', zoom.chartNear).current.name).toBe('Vicinity');
  // One more notch stays on the chart, closer than any named stop.
  const closer = zoom.lens(stepAdmiral(zoom.read('navigation', chartZoom(earth, earth.stations / 9)), -0.16, false));
  expect(closer.mode).toBe('navigation');
  expect(orbitReach(earth, closer.distance)).toBeLessThan(earth.stations / 9);
  expect(stepAdmiral(zoom.read('tactical', ADMIRAL_THEATER), 1, true)).toBeCloseTo(ring - 3 + 1 / 7, 9);
  // The ruler above the station fit is the one every deck already uses.
  for (const km of [earth.stations, 60000, earth.system, 4e6]) expect(chartZoom(earth, km)).toBe(orbitZoom(earth, km));
  // Below it the ruler stays positive at any range, reads back exactly and
  // meets the fit with the slope it leaves it on.
  let last = 0;
  for (const km of [0.5, 32, 512, 3013, 9040, 20000]) {
    expect(chartZoom(earth, km)).toBeGreaterThan(last);
    expect(orbitReach(earth, chartZoom(earth, km))).toBeCloseTo(km, 6);
    last = chartZoom(earth, km);
  }
  const step = 1.0001;
  const below = 1 - chartZoom(earth, earth.stations / step);
  const above = orbitZoom(earth, earth.stations * step) - 1;
  expect(below / above).toBeCloseTo(1, 3);
});

it('names every notch after the nearest stop of its own instrument', () => {
  const zoom = charted(earth, altitude);
  const name = (mode: Parameters<typeof zoom.read>[0], distance: number) => zoom.read(mode, distance).current.name;
  expect(name('ship', 0.575)).toBe('Hull');
  expect(name('ship', 0.85)).toBe('Ship');
  expect(name('ship', 2.6)).toBe('Ship');
  expect(name('tactical', 3)).toBe('Formation');
  expect(name('tactical', 42)).toBe('Sector');
  expect(name('tactical', 97)).toBe('Approach');
  expect(name('tactical', 388)).toBe('Theater');
  expect(name('navigation', chartZoom(earth, 660))).toBe('Vicinity');
  expect(zoom.read('navigation', chartZoom(earth, 5000)).current).toMatchObject({
    name: 'Vicinity',
    range: '5,000 km',
  });
  expect(name('navigation', chartZoom(earth, 7000))).toBe('Quadrant');
  expect(name('navigation', orbitZoom(earth, 39089))).toBe('Stations');
  expect(name('navigation', orbitZoom(earth, 350384))).toBe('Local system');
  expect(name('solar', 1.17 * AU_KM)).toBe('Inner Sol');
  expect(name('solar', 16 * AU_KM)).toBe('Giants');
  // An equipment range keeps its own name, and one past the theater is no stop's.
  expect(name('tactical', 80_000)).toBe('Passive');
  expect(name('tactical', 24_000)).toBe('Tactical');
  expect(name('transfer', 5e7)).toBe('Transfer');
});

it('offers a close-up only inside the ring and only where it stays clear of the flight scene', () => {
  const outside = charted(earth, earth.stations + 1);
  expect(outside.levels.map((l) => l.name)).not.toEqual(expect.arrayContaining(['Vicinity', 'Quadrant', 'Stations']));
  expect(outside.chartNear).toBeCloseTo(chartZoom(earth, ADMIRAL_THEATER));
  // Luna's ring is tight: a third of it clears the theater, a ninth would not.
  const luna = { stations: 4800, system: 505000, limit: 12 * AU_KM };
  const moon = charted(luna, 2400).levels.map((l) => l.name);
  expect(moon.slice(moon.indexOf('Theater'), moon.indexOf('Stations') + 1)).toEqual([
    'Theater',
    'Quadrant',
    'Stations',
  ]);
  const rock = { stations: 410, system: 4100, limit: AU_KM };
  const psyche = charted(rock, 180);
  expect(psyche.levels.map((l) => l.name)).not.toEqual(expect.arrayContaining(['Vicinity', 'Quadrant']));
  // No named close-up fits, and the chart still closes to where the flight scene ends.
  expect(psyche.levels[psyche.edge].name).toBe('Approach');
  expect(psyche.chartNear).toBeCloseTo(chartZoom(rock, ADMIRAL_APPROACH), 9);
  for (const [, share] of CHART_CLOSEUPS) expect(share).toBeLessThan(1);
  // Every world keeps a strictly widening ruler with the close-ups in place.
  for (const stations of [410, 1500, 3100, 4800, 9300, 27121, 160000]) {
    const scale = { stations, system: stations * 12, limit: 12 * AU_KM };
    const fit = admiralZoom(scale, stations / 2, 0, 12);
    let last = 0;
    for (let i = 0; i < fit.levels.length; i++) {
      const pose = fit.lens(i);
      const span =
        pose.mode === 'ship'
          ? pose.distance / SHIP_MAX
          : pose.mode === 'navigation' && !pose.following
            ? orbitReach(scale, pose.distance)
            : pose.distance;
      expect(span, stations + ' ' + fit.levels[i].name).toBeGreaterThan(last);
      expect(fit.levels[i].tick, stations + ' ' + fit.levels[i].name).toBeGreaterThanOrEqual(i);
      last = span;
    }
  }
});

it('carries the Fleet view on to the first chart while there is no fight', () => {
  const zoom = admiralZoom(earth, altitude, 0);
  const names = zoom.levels.map((l) => l.name);
  const edge = names.indexOf('Perimeter');
  expect(zoom.edge).toBe(edge);
  expect(names.slice(edge - 3, edge + 2)).toEqual(['Theater', 'Vicinity', 'Quadrant', 'Perimeter', 'Stations']);
  expect(zoom.range(edge)).toBeCloseTo(PLOT_LIMIT_KM, 6);
  // Every notch on the way out is the Fleet view, and the last one is the chart at nearly the same range.
  let reading = zoom.read('tactical', ADMIRAL_THEATER);
  for (let notches = 0; reading.position < edge - 1e-6; notches++) {
    expect(notches).toBeLessThan(40);
    const pose = zoom.lens(stepAdmiral(reading, 1, true));
    expect(pose.mode).toBe('tactical');
    expect(pose.distance / zoom.range(reading.position)).toBeLessThan(1.5);
    reading = zoom.read(pose.mode, pose.distance);
    expect(smartBand(reading, false)).toBe('Fleet');
  }
  const over = zoom.lens(stepAdmiral(reading, 1, true));
  expect(over.mode).toBe('navigation');
  expect(orbitReach(earth, over.distance) / PLOT_LIMIT_KM).toBeLessThan(1.1);
  const back = stepAdmiral(zoom.read('navigation', over.distance), -1, true);
  expect(zoom.lens(back).mode).toBe('tactical');
  expect(zoom.lens(back).distance).toBeCloseTo(PLOT_LIMIT_KM, 6);
  // In a fight, or with the helm in hand, the flight scene ends where it always did.
  for (const other of [admiralZoom(earth, altitude, 0, 18), charted(earth, altitude)])
    expect(other.range(other.edge)).toBe(ADMIRAL_THEATER);
});

it('never lets the Fleet view reach past the first chart of a small world', () => {
  for (const stations of [410, 1500, 3100, 4800, 9300, 27121, 160000]) {
    const scale = { stations, system: stations * 12, limit: 12 * AU_KM };
    const zoom = admiralZoom(scale, stations / 2, 0);
    const reach = zoom.range(zoom.edge);
    expect(reach, String(stations)).toBeLessThan(stations);
    expect(reach, String(stations)).toBeLessThanOrEqual(PLOT_LIMIT_KM + 1e-6);
    if (stations > 1500 && stations <= 27121) expect(stations / reach, String(stations)).toBeLessThan(1.2);
    for (let i = 1; i < zoom.levels.length; i++) {
      expect(zoom.range(i), stations + ' ' + zoom.levels[i].name).toBeGreaterThan(zoom.range(i - 1));
      expect(zoom.levels[i].tick, stations + ' ' + zoom.levels[i].name).toBeGreaterThan(zoom.levels[i - 1].tick);
    }
  }
});

it('opens the Fleet view wider in open space, up to the next chart or a whole astronomical unit', () => {
  const between = admiralZoom(earth, 200_000, 0);
  expect(between.adrift).toBe(true);
  expect(between.range(between.edge)).toBeGreaterThan(400_000);
  expect(between.range(between.edge)).toBeLessThan(earth.system);
  const deep = admiralZoom({ ...earth, system: 3 * AU_KM }, 2 * AU_KM, 0);
  expect(deep.range(deep.edge)).toBeLessThanOrEqual(AU_KM);
  expect(deep.range(deep.edge)).toBeGreaterThan(10_000_000);
  // The same distance from a world she is at keeps the closer limit.
  const held = admiralZoom(earth, 200_000, 0, 0, 1, 0, 0, ADMIRAL_FORMATION, 0, 'auto', false, false, false);
  expect(held.range(held.edge)).toBeCloseTo(PLOT_LIMIT_KM, 6);
});

it('opens the chart for the Orbit button where the Fleet view has the same range', () => {
  const luna = { stations: 7396, system: 505000, limit: 12 * AU_KM };
  const zoom = admiralZoom(luna, 178_000, 0, 0, 1, 15_000);
  const orbit = zoom.read('tactical', 4).fits.find((fit) => fit.name === 'Orbit')!;
  if (orbit.position > zoom.edge) return expect(zoom.lens(orbit.position).mode).toBe('navigation');
  expect(zoom.framed(orbit.position)).toBe(true);
  expect(zoom.framed(orbit.position + 0.2)).toBe(false);
  expect(zoom.lens(orbit.position).mode).toBe('tactical');
  const pose = zoom.lens(orbit.position, true);
  expect(pose.mode).toBe('navigation');
  // Going back in the history of views finds the chart again, not the Fleet view.
  const reading = zoom.read(pose.mode, pose.distance);
  expect(reading.place.chart).toBe(true);
  expect(smartBand(reading, false)).toBe('Orbit');
  expect(zoom.read('tactical', zoom.range(orbit.position)).place.chart).toBeUndefined();
});

it('gives a fight wider than the flight scene a stop among the charts', () => {
  const wide = admiralZoom(earth, altitude, 0, 86_000);
  const names = wide.levels.map((l) => l.name);
  expect(names.slice(names.indexOf('Theater'))).toEqual(expect.arrayContaining(['Stations', 'Battle', 'Local system']));
  expect(names.indexOf('Battle')).toBeGreaterThan(names.indexOf('Stations'));
  expect(names.indexOf('Battle')).toBeLessThan(names.indexOf('Local system'));
  const battle = wide.levels.find((l) => l.name === 'Battle')!;
  expect(battle.zone).toBe('navigation');
  expect(battle.range).toBe('86,000 km');
  // There is one stop for one distance: the ring's own stands in for it.
  const ring = admiralZoom(earth, altitude, 0, earth.stations * 1.05).levels.map((l) => l.name);
  expect(ring).toContain('Stations');
  expect(ring).not.toContain('Battle');
  // Inside the theater the stop is in the flight scene, as it always was.
  expect(admiralZoom(earth, altitude, 0, 300).levels.find((l) => l.name === 'Battle')!.zone).toBe('tactical');
});

it('frames moving escorts on the regular log ruler without moving its formation tick', () => {
  const close = admiralZoom(earth, altitude, 400000);
  const ships = [
    { post: [3200, 0, 0], ship: { span: 300 } },
    { post: [0, -6000, 800], ship: { span: 2200 } },
  ];
  const km = formationRange(ships);
  expect(km).toBeGreaterThan(8.3);
  expect(formationRange([])).toBe(ADMIRAL_FORMATION);
  expect(formationRange([{ ...ships[0], post: [60000, 0, 0] }])).toBe(ADMIRAL_SECTOR);
  expect(close.needsUpdate(altitude, 0, 0, km)).toBe(true);
  const zoom = admiralZoom(earth, altitude, 400000, 0, 1, 400000, 0, km);
  expect(zoom.needsUpdate(altitude, 0, 0, km)).toBe(false);
  expect(zoom.levels).toEqual(close.levels);
  const fleet = zoom.read('ship', 1).fits.find((fit) => fit.name === 'Fleet')!;
  expect(zoom.lens(fleet.position).mode).toBe('tactical');
  expect(zoom.lens(fleet.position).distance).toBeCloseTo(km);
  expect(admiralPosition(zoom.levels, fleet.log, 'log')).toBeCloseTo(fleet.position);
  const battle = admiralZoom(earth, altitude, 400000, 16, 1, 400000, 0, km);
  const fight = battle.read('ship', 1).fits.find((fit) => fit.name === 'Fleet')!;
  expect(battle.lens(fight.position).distance).toBeCloseTo(16);
});

it('reaches each light travel range, keeping the Sol shortcut at the planets', () => {
  const zoom = admiralZoom(earth, altitude, 0, 0, 1, 0, 0, ADMIRAL_FORMATION, 0, 'light');
  for (const { unit, km } of lightRanges) {
    const lens = zoom.lens(zoom.at({ km }));
    const scale = zoom.read(lens.mode, lens.distance);
    expect(scale.place.km / km).toBeCloseTo(1, 8);
    expect(scale.current.range).toBe('1 ' + unit);
    expect(admiralRange(km, unit)).toBe('1 ' + unit);
  }
  expect(zoom.range(zoom.levels.length - 1)).toBe(lightYearKm);
  const sol = zoom.read('ship', 1).fits.at(-1)!;
  expect(zoom.range(sol.position)).toBe(34 * AU_KM);
  expect(admiralRange(0.85, 'light')).toBe('850 m');
  expect(admiralRange(0.85, 'km')).toBe('0.85 km');
  expect(admiralRange(1, 'ly')).toMatch(/e-.* ly$/);
  expect(admiralRange(lightYearKm / 12, 'lmo')).toBe('1 lmo');
  expect(admiralRange(299792.458 * 86400 * 7, 'lw')).toBe('1 lw');
  expect(distanceUnit('bad')).toBe('auto');
  expect(distanceUnit('lmo')).toBe('lmo');
});

it('zooms through the plotted leg before handing a new gesture to the orbital chart', () => {
  const mars = 1.14 * AU_KM;
  const zoom = admiralZoom(earth, altitude, mars, 0, 1, mars, 0, ADMIRAL_FORMATION, 0, 'auto', true);
  const sol = zoom.levels.findIndex(level => level.name === 'Inner Sol');
  const end = zoom.levels.findIndex(level => level.name === 'Leg detail');
  const leg = zoom.read('solar', zoom.legKm);
  expect(smartBand(leg, false)).toBe('Leg');
  const views = leg.fits.filter(fit => fit.name !== 'Route');
  expect(nextSmartFit(views, zoom.at({ km: mars }), true).name).toBe('Leg');
  expect(nextSmartFit(views, leg.position, false).name).toBe('Sol');
  expect(leg.fits.find(fit => fit.name === 'Leg')?.position).toBe(leg.position);
  expect(zoom.solarNear).toBeLessThan(SOLAR_MIN / 2);
  expect(zoom.levels[sol].tick - zoom.levels[end].tick).toBeGreaterThan(8);
  expect(zoom.lens(end)).toMatchObject({ mode: 'solar', distance: zoom.solarNear });
  expect(zoom.solarStep(sol, end - 1, true)).toBe(end);
  expect(zoom.solarStep(end, end - 1, false)).toBe(end);
  expect(zoom.solarStep(end, end - 1, true)).toBe(end - 1);
  expect(zoom.lens(end - 0.1).mode).toBe('navigation');
  expect(zoom.solarStep(end, sol, false)).toBe(sol);
});

it('keeps the existing solar seam for local trips and other captains', () => {
  for (const zoom of [
    admiralZoom(earth, altitude, 490000, 0, 1, 490000, 0, ADMIRAL_FORMATION, 0, 'auto', true),
    admiralZoom(earth, altitude, AU_KM),
  ]) {
    expect(zoom.solarNear).toBe(SOLAR_MIN);
    expect(zoom.read('solar', SOLAR_MIN).fits.some(f => f.name === 'Leg')).toBe(false);
  }
});

it('orders solar stops even when the plotted leg reaches a preset or the outer planets', () => {
  for (const au of [0.23, 1.72 / 0.75, 4.8, 8, 14.67, 31, 45]) {
    const km = au * AU_KM;
    const zoom = admiralZoom(earth, altitude, km, 0, 1, km, 0, ADMIRAL_FORMATION, 0, 'auto', true);
    const leg = zoom.read('solar', zoom.legKm);
    expect(smartBand(leg, false)).toBe('Leg');
    expect(zoom.lens(leg.position).mode).toBe('solar');
    expect(zoom.solarNear).toBeLessThan(SOLAR_MIN);
    for (const [i, level] of zoom.levels.entries()) {
      if (!i) continue;
      expect(level.tick).toBeGreaterThan(zoom.levels[i - 1].tick);
      expect(level.log).toBeGreaterThan(zoom.levels[i - 1].log);
    }
  }
});
