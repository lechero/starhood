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
  ADMIRAL_THEATER,
  CHART_CLOSEUPS,
  admiralPosition,
  admiralTick,
  admiralZoom,
  stepAdmiral,
} from './admiral-zoom';

const earth = { stations: 27121, system: 505000, limit: 12 * AU_KM };
const altitude = 13700;

it('runs the ruler through the handoff around a ring: the chart picks up at the range the flight scene ends on', () => {
  for (const fit of [0, 4, 17.5, 32]) {
    const zoom = admiralZoom(earth, altitude, 0, fit);
    const first = zoom.levels.findIndex((level) => level.name === 'Vicinity');
    const edge = first - 1;
    expect(zoom.seamless).toBe(true);
    expect(zoom.edge).toBe(edge);
    expect(zoom.levels[edge].name).toBe('Theater');
    expect(zoom.lens(edge, altitude)).toEqual({ mode: 'tactical', distance: ADMIRAL_THEATER, following: false });
    expect(zoom.nextFit(edge)).toEqual({ name: 'Vicinity', index: first });
    // Open space, crossed at the pace of the theater: seven even notches.
    const notches = zoom.levels[first].tick - zoom.levels[edge].tick;
    expect(notches).toBe(7);
    expect(zoom.chartNear).toBeCloseTo(chartZoom(earth, ADMIRAL_THEATER), 9);
    expect(zoom.chartNear).toBeGreaterThan(0);
    let previous = ADMIRAL_THEATER;
    let reading = zoom.read('tactical', ADMIRAL_THEATER);
    for (let i = 0; i < notches; i++) {
      const pose = zoom.lens(stepAdmiral(reading, 0.16, false), altitude);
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
      const pose = zoom.lens(stepAdmiral(reading, -0.16, false), altitude);
      expect(pose.mode).toBe('navigation');
      reading = zoom.read(pose.mode, pose.distance);
    }
    expect(zoom.lens(stepAdmiral(reading, -0.16, false), altitude)).toEqual({
      mode: 'tactical',
      distance: ADMIRAL_THEATER,
      following: false,
    });
    // The lightest pinch changes the ink and hardly the scale.
    const nudge = zoom.lens(stepAdmiral(zoom.read('tactical', ADMIRAL_THEATER), 0.001, false), altitude);
    expect(nudge.mode).toBe('navigation');
    expect(orbitReach(earth, nudge.distance) / ADMIRAL_THEATER).toBeLessThan(1.01);
    // On the chart at the theater's own range the ruler still reads on inward.
    const seam = zoom.read('navigation', zoom.chartNear);
    expect(seam.position).toBeCloseTo(edge, 9);
    expect(zoom.lens(stepAdmiral(seam, -1, true), altitude).mode).toBe('tactical');
  }
});

it('moves directly between the edge of the flight scene and the first chart where no ring chart closes the gap', () => {
  for (const [distance, chart] of [
    [earth.stations + 1, 'Local system'],
    [1e8, 'Inner Sol'],
  ] as const) {
    for (const fit of [0, 4, 17.5, 32]) {
      const zoom = admiralZoom(earth, distance, 0, fit);
      expect(zoom.seamless).toBe(false);
      const i = zoom.levels.findIndex((level) => level.name === chart);
      const sector = i - 1;
      expect(zoom.levels[sector].name).toBe('Theater');
      expect(zoom.levels[sector - 1].name).toBe('Approach');
      expect(zoom.levels[sector - 2].name).toBe(fit === 32 ? 'Battle' : 'Sector');
      expect(zoom.lens(sector, distance)).toEqual({ mode: 'tactical', distance: ADMIRAL_THEATER, following: false });
      expect(zoom.levels[i].tick).toBe(zoom.levels[sector].tick + 1);
      expect(zoom.nextFit(sector)).toEqual({ name: chart, index: i });
      expect(zoom.nextFit(zoom.levels.length - 1)).toEqual({ name: 'Flagship', index: 1 });
      const pose = zoom.lens(i, distance);
      for (const delta of [0.001, 0.16, 1]) {
        expect(stepAdmiral(zoom.read('tactical', ADMIRAL_THEATER), delta, false)).toBe(i);
        expect(stepAdmiral(zoom.read(pose.mode, pose.distance), -delta, false)).toBe(sector);
      }
      for (const fraction of [0.2, 0.49, 0.5, 0.8]) {
        const index = Math.round(sector + fraction);
        expect(zoom.lens(sector + fraction, distance)).toEqual(zoom.lens(index, distance));
        expect(admiralPosition(zoom.levels, zoom.levels[sector].tick + fraction)).toBe(index);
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
    expect(zoom.lens(index, distance)).toMatchObject({ mode: 'navigation', distance: 1 });
    // Around its ring every world's ruler runs through the handoff.
    expect(zoom.seamless, body.id).toBe(true);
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
    const start = sign < 0 ? ring - 1 : ring;
    const one = stepAdmiral(read(start), sign * 0.16, false);
    expect(stepAdmiral(read(start), sign, true)).toBe(one);
    expect(stepAdmiral(read(start), sign * 2, false)).toBe(one);
    expect(Math.abs(one - start)).toBeLessThan(0.5);
    expect(stepAdmiral(read(one), -sign, true)).toBe(start);
    expect(stepAdmiral(read((one + start) / 2), -sign * 2, false)).toBe(start);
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
    expect(steps('Formation')).toBeGreaterThan(steps('Ship'));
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
      if (previous && !(Math.abs(previous - ADMIRAL_THEATER) < 1e-6 && pose.mode !== 'tactical'))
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
    expect(wide.lens(reading.position, altitude)).toMatchObject({ mode: 'tactical', following: false });
    expect(wide.lens(reading.position, altitude).distance).toBeCloseTo(km, 6);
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
    const pose = psyche.lens(i, 180);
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

it('closes on the followed ship through Quadrant and Vicinity before the chart gives way to the flight scene', () => {
  const zoom = admiralZoom(earth, altitude, 0);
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
    const pose = zoom.lens(stepAdmiral(reading, -0.16, false), altitude);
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
  const closer = zoom.lens(stepAdmiral(zoom.read('navigation', chartZoom(earth, earth.stations / 9)), -0.16, false), altitude);
  expect(closer.mode).toBe('navigation');
  expect(orbitReach(earth, closer.distance)).toBeLessThan(earth.stations / 9);
  expect(stepAdmiral(zoom.read('tactical', ADMIRAL_THEATER), 0.16, false)).toBeCloseTo(ring - 3 + 1 / 7, 9);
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
  const zoom = admiralZoom(earth, altitude, 0);
  const name = (mode: Parameters<typeof zoom.read>[0], distance: number) => zoom.read(mode, distance).current.name;
  expect(name('ship', 0.575)).toBe('Hull');
  expect(name('ship', 0.85)).toBe('Ship');
  expect(name('ship', 2.6)).toBe('Ship');
  expect(name('tactical', 3)).toBe('Formation');
  expect(name('tactical', 42)).toBe('Sector');
  expect(name('tactical', 97)).toBe('Approach');
  expect(name('tactical', 388)).toBe('Theater');
  expect(name('navigation', chartZoom(earth, 660))).toBe('Vicinity');
  expect(zoom.read('navigation', chartZoom(earth, 5000)).current).toMatchObject({ name: 'Vicinity', range: '5,000 km' });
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
  const outside = admiralZoom(earth, earth.stations + 1, 0);
  expect(outside.levels.map((l) => l.name)).not.toEqual(expect.arrayContaining(['Vicinity', 'Quadrant', 'Stations']));
  expect(outside.chartNear).toBe(1);
  // Luna's ring is tight: a third of it clears the theater, a ninth would not.
  const luna = { stations: 4800, system: 505000, limit: 12 * AU_KM };
  const moon = admiralZoom(luna, 2400, 0).levels.map((l) => l.name);
  expect(moon.slice(moon.indexOf('Theater'), moon.indexOf('Stations') + 1)).toEqual(['Theater', 'Quadrant', 'Stations']);
  const rock = { stations: 410, system: 4100, limit: AU_KM };
  const psyche = admiralZoom(rock, 180, 0);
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
      const pose = fit.lens(i, stations / 2);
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
