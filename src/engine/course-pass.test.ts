import { expect, it } from 'vitest';
import { sol } from '../data/sol';
import { jdFromIso } from '../lib/astro/time';
import { planCourse, stationAt } from '../lib/flight/navigation';
import { Propagator, subtract } from '../lib/flight/propagator';
import { FlightSimulation } from '../lib/flight/simulation';
import { passPlot } from './course-pass';
import { Navigation } from './guidance';
import { courseFrame, courseTracks, flightZoom, settleZoom, transitBearing } from './ship-course';
import { OrbitalPorts } from './ship-ports';

const epoch = jdFromIso('2026-12-31T04:08:00Z');

it('eases camera jumps without overshoot, independently of frame rate', () => {
  const first = settleZoom(1, 2000, 0.1, false);
  expect(first).toBeGreaterThan(1);
  expect(first).toBeLessThan(2000);
  expect(settleZoom(first, 2000, 0.1, false)).toBeCloseTo(settleZoom(1, 2000, 0.2, false), 8);
  expect(settleZoom(first, 1, 0.1, false)).toBeLessThan(first);
  expect(settleZoom(first, 1, 0.1, true)).toBe(1);
});

it.each(['earth', 'moon'])('plots a gravity assist from %s at the moving companion, to scale', origin => {
  const gravity = new Propagator(sol, epoch);
  const course = planCourse(sol, {
    epoch, origin, target: 'mars', stationSlot: 0, destinationSlot: 0,
    state: stationAt(gravity, origin, 0, [0, 0, 0], 0).state, constantDrive: true, longCoast: false,
    fuel: 12000, drive: 1, plan: { nodes: [], assist: true },
  });
  const pass = course.flyby!;
  const index = gravity.layout.indexOf(pass.body);
  const plot = passPlot(course, gravity.layout.nodes[index].body)!;
  expect(plot.forecast).toHaveLength(0);
  const i = pass.track.findIndex(p => p.elapsed === pass.closest);
  expect(plot.track[i].x).toBeCloseTo(0, 8);
  expect(Math.abs(plot.track[i].y)).toBeCloseTo(1, 8);
  for (const j of [0, i, pass.track.length - 1]) {
    const fix = course.samples.find(p => p.elapsed === pass.track[j].elapsed)!;
    gravity.seek(fix.elapsed);
    expect(pass.track[j].offset).toEqual(subtract(fix.position, gravity.position(3 * index)));
  }
  expect(plot.track[0].x).toBeLessThan(0);
  expect(plot.track.at(-1)!.x).toBeGreaterThan(0);
  const power = flightZoom(course, pass.closest);
  expect(power).toBeGreaterThan(10);
  const ship = new FlightSimulation(sol, origin, epoch);
  ship.route = [{ course, refuel: false }];
  ship.clock.elapsed = pass.closest;
  ship.sync();
  const nav = new Navigation(ship, () => {}, false);
  const status = { ...new OrbitalPorts(epoch).snapshot(nav.snapshot()), merchantFleet: true };
  const at = course.samples.findIndex(p => p.elapsed === pass.closest);
  for (const [w, h] of [[350, 600], [780, 240], [1050, 700]]) {
    const path = courseTracks(course);
    const eye = { azimuth: transitBearing(path, w, h), polar: 0.58, distance: 1 };
    const map = courseFrame(status, path, w, h, eye, 'Route', true, undefined, power);
    const world = map.planets.find(p => p.site.body.id === pass.body)!;
    expect(map.localMix).toBe(1);
    expect(map.trackPoint(at).x).toBeCloseTo(map.fix.x, 5);
    expect(map.trackPoint(at).y).toBeCloseTo(map.fix.y, 5);
    expect(Math.hypot(map.ship.x - world.x, map.ship.y - world.y)).toBeGreaterThan(world.r + map.ship.r);
    expect(map.visible(map.ship)).toBe(true);
    if (pass.body === 'earth') {
      const before = map.trackPoint(at - 2);
      const offset = subtract(course.samples[at - 2].position, course.earthPath[at - 2]);
      const projected = map.place(offset);
      const zero = map.place([0, 0, 0]);
      expect(before.x - world.x).toBeCloseTo(projected.x - zero.x, 5);
      expect(before.y - world.y).toBeCloseTo(projected.y - zero.y, 5);
    }
  }
});

it.each([true, false])('joins the dashed coast to the exact slingshot entry (retrograde %s)', retrograde => {
  const ship = new FlightSimulation(sol, 'earth', epoch);
  const course = planCourse(sol, {
    ...ship.order('moon', 1), constantDrive: true, destinationSlot: 0,
    approach: { kind: 'sling', altitude: 800, speed: 1.65, retrograde },
  });
  const plot = passPlot(course, sol.bodies.find(b => b.id === 'moon')!)!;
  const delta = subtract(course.samples.at(-1)!.position, course.targetPath.at(-1)!);
  expect(Math.hypot(...subtract(plot.coast[0], delta))).toBeLessThan(0.001);
  expect(plot.track.at(-1)!.x).toBeCloseTo(plot.forecast[0].x, 6);
  expect(plot.track.at(-1)!.y).toBeCloseTo(plot.forecast[0].y, 6);
  expect(Math.sign(plot.forecast[0].y)).toBe(retrograde ? -1 : 1);
  expect(plot.forecast.at(-1)!.x).toBeGreaterThan(0);
  expect(Math.min(...plot.forecast.map(p => Math.hypot(p.x, p.y)))).toBeCloseTo(1, 3);
});
