import { planCourse } from '../lib/flight/navigation';
import { expect, it } from 'vitest';
import { livingSol } from '../lib/world/system';
import { beltSite } from '../lib/flight/ship-belt';
import { AU_KM, J2000 } from '../lib/astro/constants';
import { FlightSimulation } from '../lib/flight/simulation';
import { Navigation } from './guidance';
import { orbit } from './orbit-path';
import { solarFrame, solarProjection } from './ship-solar';
import { SOLAR_FIT, SOLAR_MIN, SOLAR_MAX, JUPITER_FIT } from './ship-zoom';
import { tacticalProjection } from './ship-tactical';

const snapshot = () =>
  new Navigation(new FlightSimulation(livingSol, 'earth', J2000), () => {}, false, 'moon', true).snapshot();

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

it('fits the orbit of Jupiter beyond the asteroid belt without requiring the dust overlay', () => {
  const s = snapshot();
  for (const belt of [false, true]) {
    const chart = solarFrame(s, 393, 600, JUPITER_FIT, 0.75, belt);
    const jupiter = chart.planets.find((p) => p.body.id === 'jupiter')!;
    expect(jupiter.visible).toBe(true);
    expect(jupiter.size).toBeLessThan(chart.radius * 0.1);
    expect(
      orbit(jupiter.body, s.jd)
        .map(chart.project)
        .every((p) => Math.hypot(p.x, p.y) < chart.radius),
    ).toBe(true);
  }
});

it('keeps the four giant planets in frame at the widest solar stop', () => {
  const s = snapshot();
  for (const angle of [0, 1, 2, 3]) {
    const chart = solarFrame(s, 390, 390, SOLAR_MAX, angle);
    for (const id of ['jupiter', 'saturn', 'uranus', 'neptune']) {
      const marker = chart.planets.find((p) => p.body.id === id)!;
      expect(marker.visible).toBe(true);
      expect(marker.au * AU_KM).toBeLessThan(chart.reach);
    }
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

it('enlarges the solar leg around the ship and frames the moving target before close inspection', () => {
  const sim = new FlightSimulation(livingSol, 'earth', J2000);
  const course = planCourse(sim.gravity.layout.system, { ...sim.order('mars', 1), constantDrive: true });
  const s = { ...snapshot(), course };
  const leg = 1.1 * AU_KM;
  for (const [w, h] of [[1366, 820], [390, 844], [844, 390]]) {
    const frame = (reach: number) => solarFrame(s, w, h, reach, 0.08, false, 0.75, { admiral: true }, leg);
    const wide = frame(SOLAR_FIT);
    const fitted = frame(leg);
    const near = frame(leg * 0.55);
    const trace = (chart: typeof wide) => chart.view.screen(chart.project(course.samples.at(-1)!.position));
    const distance = (chart: typeof wide) => Math.hypot(trace(chart).x, trace(chart).y);
    expect(distance(frame(SOLAR_FIT - 1))).toBeCloseTo(distance(wide), 3);
    expect(distance(fitted)).toBeGreaterThan(distance(wide));
    expect(distance(near)).toBeGreaterThan(distance(fitted) * 1.6);
    expect(near.view.screen(near.fix)).toMatchObject({ x: 0, y: 0 });
    for (const v of [...course.samples.map(sample => sample.position), ...course.targetPath]) {
      const p = fitted.view.screen(fitted.project(v));
      expect(Math.abs(p.x)).toBeLessThan(w / 2);
      expect(Math.abs(p.y)).toBeLessThan(h / 2);
    }
  }
});

it('keeps an outer transfer and the future orbit clear of the destinations drawer', () => {
  const sim = new FlightSimulation(livingSol, 'earth', J2000);
  const course = planCourse(sim.gravity.layout.system, { ...sim.order('jupiter', 1), constantDrive: true });
  const s = { ...snapshot(), course };
  const leg = 4 * AU_KM;
  const focus = { admiral: true, controls: [{ x: -450, y: 0, w: 420, h: 620 }] };
  for (const angle of [0, Math.PI / 2, Math.PI]) {
    const chart = solarFrame(s, 1366, 800, leg, angle, false, 0.5, focus, leg);
    expect(chart.clear.left).toBe(-240);
    const projected = course.samples.map(sample => chart.view.screen(chart.project(sample.position)));
    const orbit = course.targetPath.map(position => chart.view.screen(chart.project(position)));
    for (const p of [...projected, ...orbit]) {
      expect(p.x).toBeGreaterThan(chart.clear.left + 30);
      expect(p.x).toBeLessThan(chart.clear.right - 30);
      expect(Math.abs(p.y)).toBeLessThan(370);
    }
  }
});
