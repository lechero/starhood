import { expect, it } from 'vitest';
import { sol } from '../data/sol';
import { AU_KM, J2000 } from '../lib/astro/constants';
import { PULSE_RANGE } from '../lib/flight/sensors';
import { FlightSimulation } from '../lib/flight/simulation';
import { Navigation } from './guidance';
import { orbit } from './orbit-path';
import { SHIP_MAX, SOLAR_FIT, SOLAR_MIN, solarFrame, solarProjection, zoomCamera } from './ship-solar';
import { HULL_RANGE, tacticalProjection } from './ship-tactical';

const snapshot = () => new Navigation(new FlightSimulation(sol, 'earth', J2000), () => {}, false).snapshot();

it('hands off between manual Ship and Tactical at the zoom limits without bouncing back', () => {
  expect(zoomCamera('tactical', HULL_RANGE + 1)).toBe('tactical');
  expect(zoomCamera('tactical', Math.exp(Math.log(HULL_RANGE)))).toBe('ship');
  expect(zoomCamera('tactical', 10)).toBe('ship');
  expect(zoomCamera('ship', 1)).toBe('ship');
  expect(zoomCamera('ship', Math.exp(Math.log(SHIP_MAX)))).toBe('ship');
  expect(zoomCamera('ship', SHIP_MAX * 1.25)).toBe('tactical');
  expect(zoomCamera('cinematic', SHIP_MAX * 1.25)).toBe('cinematic');
});

it('crosses between the two overhead scales only at the zoom limits', () => {
  expect(zoomCamera('tactical', PULSE_RANGE)).toBe('tactical');
  expect(zoomCamera('tactical', PULSE_RANGE * 1.25 ** 3)).toBe('solar');
  expect(zoomCamera('solar', SOLAR_FIT)).toBe('solar');
  expect(zoomCamera('solar', Math.exp(Math.log(SOLAR_MIN)))).toBe('solar');
  expect(zoomCamera('solar', SOLAR_MIN * 0.95)).toBe('tactical');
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
  const chart = solarFrame(s, 240, SOLAR_FIT, 0.3);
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
  const chart = solarFrame(s, 240, SOLAR_FIT, 0);
  const earth = chart.planets.find((p) => p.body.id === 'earth')!;
  expect(chart.fix).toEqual(chart.project(s.state.position));
  expect(Math.hypot(chart.ship.x - earth.x, chart.ship.y - earth.y)).toBeGreaterThan(chart.size / 2 + earth.size);
  const rotated = solarFrame(s, 240, SOLAR_FIT, Math.PI / 2);
  expect(rotated.ship.x).toBeCloseTo(-chart.ship.y);
  expect(rotated.ship.y).toBeCloseTo(chart.ship.x);
  expect(s.state.position).toEqual(original);
});

it('keeps distant flights on the solar rim at their actual bearing', () => {
  const s = snapshot();
  const away = solarFrame({ ...s, state: { ...s.state, position: [3 * AU_KM, 4 * AU_KM, 0] } }, 200, SOLAR_FIT, 0);
  expect(away.outside).toBe(true);
  expect(away.ship.x).toBeCloseTo(120);
  expect(away.ship.y).toBeCloseTo(-160);
  expect(Math.hypot(away.fix.x, away.fix.y)).toBeGreaterThan(away.radius);
});
