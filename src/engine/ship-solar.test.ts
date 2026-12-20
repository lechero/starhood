import { expect, it } from 'vitest';
import { livingSol } from '../lib/world/system';
import { beltSite } from '../lib/flight/ship-belt';
import { AU_KM, J2000 } from '../lib/astro/constants';
import { PULSE_RANGE } from '../lib/flight/sensors';
import { FlightSimulation } from '../lib/flight/simulation';
import { Navigation } from './guidance';
import { orbit } from './orbit-path';
import {
  SHIP_MAX,
  NAV_MAX,
  NAV_MIN,
  SOLAR_FIT,
  SOLAR_MIN,
  SOLAR_MAX,
  solarFrame,
  solarProjection,
  zoomCamera,
} from './ship-solar';
import { HULL_RANGE, tacticalProjection } from './ship-tactical';

const snapshot = () =>
  new Navigation(new FlightSimulation(livingSol, 'earth', J2000), () => {}, false, 'moon', true).snapshot();

it('hands off between adjacent camera levels at the zoom limits without bouncing back', () => {
  expect(zoomCamera('tactical', HULL_RANGE + 1)).toBe('tactical');
  expect(zoomCamera('tactical', Math.exp(Math.log(HULL_RANGE)))).toBe('navigation');
  expect(zoomCamera('tactical', 10)).toBe('navigation');
  expect(zoomCamera('navigation', NAV_MIN)).toBe('navigation');
  expect(zoomCamera('navigation', NAV_MAX)).toBe('navigation');
  expect(zoomCamera('navigation', NAV_MIN * 0.95)).toBe('ship');
  expect(zoomCamera('navigation', NAV_MAX * 1.1)).toBe('tactical');
  expect(zoomCamera('ship', 1)).toBe('ship');
  expect(zoomCamera('ship', Math.exp(Math.log(SHIP_MAX)))).toBe('ship');
  expect(zoomCamera('ship', SHIP_MAX * 1.25)).toBe('navigation');
  expect(zoomCamera('cinematic', SHIP_MAX * 1.25)).toBe('navigation');
});

it('crosses between tactical, local and solar scales only at the zoom limits', () => {
  expect(zoomCamera('tactical', PULSE_RANGE)).toBe('tactical');
  expect(zoomCamera('tactical', PULSE_RANGE * 1.25 ** 3)).toBe('local');
  expect(zoomCamera('local', 0.9)).toBe('tactical');
  expect(zoomCamera('local', 1)).toBe('local');
  expect(zoomCamera('local', 2)).toBe('local');
  expect(zoomCamera('local', 2.1)).toBe('solar');
  expect(zoomCamera('solar', SOLAR_FIT)).toBe('solar');
  expect(zoomCamera('solar', Math.exp(Math.log(SOLAR_MIN)))).toBe('solar');
  expect(zoomCamera('solar', SOLAR_MIN * 0.95)).toBe('local');
});

it('preserves the tactical rotation and projects the ecliptic in linear AU', () => {
  for (const angle of [0, Math.PI / 2, 1.3, -7]) {
    const solar = solarProjection(200, 2 * AU_KM, angle);
    const tactical = tacticalProjection(200, 2 * AU_KM, angle, 1);
    const p = solar([0.6 * AU_KM, 0.8 * AU_KM, 5]);
    const q = tactical.project([0.6 * AU_KM, 0.8 * AU_KM, 0]);
    expect(Math.hypot(p.x, p.y)).toBeCloseTo(100);
    expect(p.x).toBeCloseTo(q.x);
    expect(p.y).toBeCloseTo(q.y);
  }
});

it('fits the complete orbits of Mercury through Mars while grouping the Moon with Earth', () => {
  const s = snapshot();
  const chart = solarFrame(s, 504, 504, SOLAR_FIT, 0.3, false);
  expect(chart.planets.map((p) => p.body.id)).toEqual(['mercury', 'venus', 'earth', 'mars']);
  for (const planet of chart.planets) {
    expect(planet.visible).toBe(true);
    const points = orbit(planet.body, s.jd).map(chart.project);
    expect(points.every((p) => Math.hypot(p.x, p.y) < chart.radius)).toBe(true);
    expect(Math.min(...points.map((p) => Math.hypot(p.x - planet.x, p.y - planet.y)))).toBeLessThan(3);
  }
});

it('separates the hull from its host while leaving the true flight position intact', () => {
  const s = snapshot();
  const original = [...s.state.position];
  const chart = solarFrame(s, 504, 504, SOLAR_FIT, 0);
  const earth = chart.planets.find((p) => p.body.id === 'earth')!;
  expect(chart.fix).toEqual(chart.project(s.state.position));
  expect(Math.hypot(chart.ship.x - earth.x, chart.ship.y - earth.y)).toBeGreaterThan(chart.size / 2 + earth.size);
  const rotated = solarFrame(s, 504, 504, SOLAR_FIT, Math.PI / 2);
  expect(rotated.ship.x).toBeCloseTo(-chart.ship.y);
  expect(rotated.ship.y).toBeCloseTo(chart.ship.x);
  expect(s.state.position).toEqual(original);
});

it('keeps distant flights on the viewport edge at their actual bearing', () => {
  const s = snapshot();
  const away = solarFrame({ ...s, state: { ...s.state, position: [3 * AU_KM, 4 * AU_KM, 0] } }, 860, 424, SOLAR_FIT, 0);
  expect(away.outside).toBe(true);
  expect(away.boundary(away.ship)).toBeCloseTo(1);
  expect(away.ship.y).toBeLessThan(0);
  expect(away.ship.x / -away.ship.y).toBeCloseTo(3 / 4);
  expect(Math.hypot(away.fix.x, away.fix.y)).toBeGreaterThan(away.radius);
});

it('keeps worlds and the ship visible beyond the short radius on wide and tall displays', () => {
  const s = snapshot();
  const position: [number, number, number] = [1.6 * AU_KM, 0, 0];
  const status = {
    ...s,
    state: { ...s.state, position },
    bodies: s.bodies.map((p) => (p.body.id === 'mars' ? { ...p, position } : p)),
  };
  for (const [width, height, angle] of [
    [1000, 500, 0],
    [500, 1000, Math.PI / 2],
  ]) {
    const view = solarFrame(status, width, height, SOLAR_MIN, angle);
    expect(Math.hypot(view.fix.x, view.fix.y)).toBeGreaterThan(view.radius);
    expect(view.planets.find((p) => p.body.id === 'mars')!.visible).toBe(true);
    expect(view.outside).toBe(false);
    expect(view.boundary(view.ship)).toBeLessThan(1);
  }
});

const beltLandmarks = (view: ReturnType<typeof solarFrame>) =>
  view.planets.filter((p) => p.visible && beltSite(p.body.id)).map((p) => ({ ...p, name: p.body.name }));

it('projects the four belt landmarks at the same scale and bearing as the planets, clipping offscreen ones', () => {
  const s = snapshot();
  const seen = new Set<string>();
  for (let i = 0; i < 12; i++) {
    const angle = (i * Math.PI) / 6;
    const wide = solarFrame(s, 1440, 720, SOLAR_MAX, angle);
    const tall = solarFrame(s, 720, 1440, SOLAR_MAX, angle + Math.PI / 2);
    const rotated = beltLandmarks(tall);
    for (const landmark of beltLandmarks(wide)) {
      seen.add(landmark.name);
      const p = rotated.find(({ name }) => name === landmark.name)!;
      expect(p.x).toBeCloseTo(-landmark.y);
      expect(p.y).toBeCloseTo(landmark.x);
    }
  }
  expect([...seen].sort()).toEqual(['Ceres', 'Pallas', 'Psyche', 'Vesta']);
  expect(beltLandmarks(solarFrame(s, 500, 500, SOLAR_MIN, 0))).toHaveLength(0);
});
