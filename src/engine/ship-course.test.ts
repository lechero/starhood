import { expect, it } from 'vitest';
import { Vector3, Quaternion } from 'three';
import { sol } from '../data/sol';
import { J2000 } from '../lib/astro/constants';
import { formatJd } from '../lib/astro/format';
import { jdFromIso } from '../lib/astro/time';
import { norm, planCourse, stationAt } from '../lib/flight/navigation';
import { Propagator, subtract } from '../lib/flight/propagator';
import { FlightSimulation } from '../lib/flight/simulation';
import { livingSol } from '../lib/world/system';
import { previewSky } from './route-preview';
import { Navigation } from './guidance';
import { courseBearing, courseFrame, courseTracks, flightZoom, parkingOrbit, routeViewport, transitBearing, transitEye } from './ship-course';
import { morphCourse, routeBlend } from './chart-glide';
import { localFrame } from './ship-local';
import { solarFrame } from './ship-solar';
import { SOLAR_MAX } from './ship-zoom';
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

it('rotates every solar fix with Earth without changing the flown trajectory or the capture point', () => {
  const { c, path, at } = transfer('mars');
  const rotating = courseTracks(c, true);
  const i = Math.floor(c.samples.length / 2);
  const state = at(i);
  const frame = courseFrame(state, rotating, 860, 680, { azimuth: 0.6, polar: 0.45, distance: 1 }, 'Route');
  expect(rotating.rotating).toBe(true);
  const sweep = (points: typeof path.target) => {
    const [x, y] = points[0], [u, v] = points.at(-1)!;
    return Math.atan2(x * v - y * u, x * u + y * v);
  };
  expect(sweep(path.target)).toBeGreaterThan(0);
  expect(sweep(rotating.target)).toBeCloseTo(sweep(path.target) - sweep(c.earthPath), 10);
  expect(sweep(rotating.target)).toBeLessThan(0);
  expect(rotating.route[0]).toEqual(path.route[0]);
  expect(rotating.end).not.toEqual(path.end);
  expect(Math.hypot(...rotating.route[i])).toBeCloseTo(Math.hypot(...path.route[i]), 5);
  expect(frame.fix.x).toBeCloseTo(frame.place(rotating.route[i]).x, 5);
  expect(frame.fix.y).toBeCloseTo(frame.place(rotating.route[i]).y, 5);
  const arrival = courseFrame(at(c.samples.length - 1), rotating, 860, 680, { azimuth: 0.6, polar: 0.45, distance: 1 }, 'Route');
  expect(arrival.fix.x).toBeCloseTo(arrival.end.x, 5);
  expect(arrival.fix.y).toBeCloseTo(arrival.end.y, 5);
  expect(courseTracks(transfer('moon').c, true).rotating).toBe(false);
});

it('keeps Mars on its live orbit and moves the Phobos intercept when the drive changes', () => {
  const epoch = jdFromIso('2027-02-13T04:48:29Z');
  const gravity = new Propagator(livingSol, epoch);
  const state = stationAt(gravity, 'moon', 0, [0, 0, 0], 0).state;
  const dates = [];
  for (const drive of [1, 3]) {
    const course = planCourse(livingSol, {
      epoch, state, origin: 'moon', target: 'mars', stationSlot: 0, destinationSlot: 0,
      drive, constantDrive: true, longCoast: false, fuel: 12000,
      mass: { dryKg: 8000, cargoKg: 1450, tankKg: 12000, trim: 1.07 },
    });
    const sky = previewSky(course, epoch, 'Windfall');
    const path = courseTracks(course, sky.rotatingChart);
    const frame = courseFrame(sky, path, 895, 824, { azimuth: 0, polar: 0, distance: 1 }, 'Route', true);
    dates.push(formatJd(frame.arrivalJd));
    const berth = stationAt(gravity, 'mars', course.arrival, [0, 0, 0], 0).state;
    expect(frame.end).toEqual(frame.place(berth.position));
    const current = frame.sites.find(p => p.body.id === 'mars')!.position;
    expect(current[0] * berth.position[1] - current[1] * berth.position[0]).toBeGreaterThan(0);
    expect(norm(subtract(course.samples.at(-1)!.velocity, berth.velocity))).toBeLessThan(1e-8);
  }
  expect(dates).toEqual(['2027-03-03 19:28 UTC', '2027-02-24 15:07 UTC']);
});

it('draws Earth at her true size once the berth orbit can be read, so nothing covers the climb', () => {
  const { c, path, at } = transfer('moon');
  const status = { ...at(0), merchantFleet: true, planning: true };
  const [w, h] = [888, 816];
  const viewport = { left: 320, top: 60, width: w - 370, height: h - 148 };
  const eye = { azimuth: transitBearing(path, viewport.width, viewport.height), polar: .58, distance: 1 };
  const f = courseFrame(status, path, w, h, eye, 'Route', true, viewport);
  const earth = f.planets.find(p => p.site.body.id === 'earth')!;
  const orbit = parkingOrbit(f, c.departure)!;
  expect(f.resolved('earth')).toBe(true);
  expect(earth.r).toBeCloseTo(earth.site.body.radiusKm * f.pixels, 5);
  expect(orbit.enlarged).toBe(false);
  expect(orbit.link).toBeUndefined();
  // The burn starts on the ring that is drawn.
  const start = f.trackPoint(c.samples.findIndex(p => p.elapsed >= c.departure));
  expect(orbit.exit.x).toBeCloseTo(start.x, 1);
  expect(orbit.exit.y).toBeCloseTo(start.y, 1);
  // The Moon is not reached yet. She keeps a globe that can be seen and picked.
  expect(f.resolved('moon')).toBe(false);
  expect(f.planets.find(p => p.site.body.id === 'moon')!.r).toBeGreaterThan(8);
});

it('shows the parking ring above the Earth icon without moving the burn or the navigation fix', () => {
  const { c, path, at } = transfer('moon');
  const status = { ...at(0), merchantFleet: true, planning: true };
  const release = c.ports!.release!;
  for (const [w, h] of [[888, 816], [390, 844], [844, 390]]) {
    const viewport = w > h ? { left: 320, top: 60, width: w - 370, height: h - 148 }
      : { left: 0, top: 76, width: w, height: 245 };
    // Zoomed out until the berth is lost inside the globe.
    const eye = { azimuth: transitBearing(path, viewport.width, viewport.height), polar: .58, distance: 5 };
    const f = courseFrame(status, path, w, h, eye, 'Route', true, viewport);
    const earth = f.planets.find(p => p.site.body.id === 'earth')!;
    const orbit = parkingOrbit(f, c.departure - Math.PI / (2 * release.rate))!;
    expect(orbit.enlarged).toBe(true);
    expect(orbit.wait.at(-1)).toEqual(orbit.exit);
    expect(orbit.wait[0]).toEqual(orbit.ring[72]);
    expect(orbit.current).toEqual(orbit.wait[0]);
    expect(parkingOrbit(f, c.departure - 2.5 * Math.PI / release.rate)!.current.x)
      .toBeCloseTo(orbit.current.x);
    const link = orbit.link!;
    expect(link.points[0]).toEqual(orbit.exit);
    expect(link.points.at(-1)).toEqual(link.join);
    expect(link.points.every(p => Math.hypot(p.x - earth.x, p.y - earth.y) > earth.r)).toBe(true);
    const i = c.samples.findIndex(sample => sample.elapsed >= link.time);
    const a = f.trackPoint(i - 1), b = f.trackPoint(i);
    const fraction = (link.time - c.samples[i - 1].elapsed) / (c.samples[i].elapsed - c.samples[i - 1].elapsed);
    expect(link.join.x).toBeCloseTo(a.x + fraction * (b.x - a.x), 5);
    expect(link.join.y).toBeCloseTo(a.y + fraction * (b.y - a.y), 5);
    expect(parkingOrbit(f, c.departure)!.current).toEqual(orbit.exit);
    expect(Math.max(...orbit.ring.map(p => Math.hypot(p.x - earth.x, p.y - earth.y)))).toBeGreaterThan(earth.r + 9);
    expect(Math.hypot(f.ship.x - earth.x, f.ship.y - earth.y)).toBeGreaterThan(f.ship.r + earth.r);
    expect(f.fix).toEqual(f.trackPoint(0));
    expect(parkingOrbit(f, c.cutoff)).toBeUndefined();
    expect(parkingOrbit({ ...f, projected: false }, c.departure)).toBeUndefined();
  }
});

for (const id of ['moon', 'mars']) {
  it('keeps Windfall clear of the globes and the correct fix in view through the ' + id + ' flight', () => {
    const { c, path, at } = transfer(id);
    expect(flightZoom(c, c.departure)).toBeGreaterThan(1);
    expect(flightZoom(c, (c.cutoff + c.flip) / 2)).toBe(1);
    expect(flightZoom(c, c.arrival)).toBeGreaterThan(1);
    for (const [w, h] of [[350, 240], [780, 330], [1000, 720]]) {
      const eye = { azimuth: transitBearing(path, w, h), polar: 0.58, distance: 1 };
      for (const i of [0, c.samples.length - 1]) {
        const status = { ...at(i), merchantFleet: true };
        for (const power of [1, flightZoom(c, status.state.elapsed)]) {
          const f = courseFrame(status, path, w, h, eye, 'Route', true, undefined, power);
          const world = f.planets.find(p => p.site.body.id === (i ? c.target : c.origin))!;
          expect(Math.hypot(f.ship.x - world.x, f.ship.y - world.y)).toBeGreaterThan(f.ship.r + world.r);
          expect(f.fix.x).toBeCloseTo(f.place(path.route[i]).x, 5);
          expect(f.fix.y).toBeCloseTo(f.place(path.route[i]).y, 5);
          expect(Math.abs(f.ship.x) + f.ship.r).toBeLessThan(w / 2);
          expect(Math.abs(f.ship.y) + f.ship.r).toBeLessThan(h / 2);
          expect(f.bow).toBeDefined();
        }
      }
    }
  });

  it('plots the ' + id + ' berth and globe at capture regardless of label space', () => {
    const { c, at } = transfer(id);
    const start = { ...at(0), merchantFleet: true };
    const finish = { ...at(c.samples.length - 1), merchantFleet: true };
    const berth = stationAt(new Propagator(sol, J2000), id, c.arrival, [0, 0, 0], c.slot);
    expect(c.samples.at(-1)!.position).toEqual(berth.state.position);
    for (const locked of [false, true]) {
      const path = courseTracks(c, locked);
      for (const [w, h] of [[390, 310], [1050, 750]]) {
        const eye = { azimuth: courseBearing(path, w, h), polar: 0.6, distance: 1 };
        const plan = courseFrame(start, path, w, h, eye, 'Route', true);
        const arrived = courseFrame(finish, path, w, h, eye, 'Route', true);
        const world = plan.planets.find(p => p.site.body.id === id)!;
        const actual = arrived.sites.find(p => p.body.id === id)!.point;
        expect(world).toMatchObject(plan.sites.find(p => p.body.id === id)!.point);
        expect(plan.future.x).toBeCloseTo(actual.x, 5);
        expect(plan.future.y).toBeCloseTo(actual.y, 5);
        expect(plan.arrivalJd).toBeCloseTo(finish.jd, 7);
        expect(plan.combined).toBe(true);
        expect(plan.station).toMatchObject({ ...plan.end, r: 0 });
        expect(plan.end.x).toBeCloseTo(arrived.fix.x, 5);
        expect(plan.end.y).toBeCloseTo(arrived.fix.y, 5);
        expect(plan.future).not.toEqual(plan.sites.find(p => p.body.id === id)!.point);
        const close = courseFrame(start, path, w, h, { ...eye, distance: 0.000001 }, 'Arrival', true);
        expect(close.combined).toBe(false);
        expect(close.station).toMatchObject({ x: 0, y: 0 });
      }
    }
  });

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

it('holds the same frame through reversals and respects reduced motion', () => {
  const opening = routeBlend(0, true, 0.39, false);
  expect(opening.models).toBeGreaterThan(0);
  expect(opening.models).toBeLessThan(1);
  expect(opening.chartInk + opening.courseInk).toBe(0);
  expect(routeBlend(opening.phase, false, 0, false)).toEqual(opening);
  const leaving = routeBlend(opening.phase, false, 0.08, false);
  expect(leaving.models).toBeLessThan(opening.models);
  expect(routeBlend(leaving.phase, true, 0.08, false).models).toBeCloseTo(opening.models);
  expect(routeBlend(opening.phase, true, 0, true)).toMatchObject({
    models: 1,
    courseInk: 1,
    chartInk: 0,
    moving: false,
  });
  expect(routeBlend(opening.phase, false, 0, true)).toMatchObject({
    models: 0,
    courseInk: 0,
    chartInk: 1,
    moving: false,
  });
});

it('carries Aurora, the station and Earth between both charts and the fitted flight', () => {
  const { path, at } = transfer('moon');
  const status = at(0);
  const viewport = routeViewport(390, 604, []);
  const eye = { azimuth: transitBearing(path, 390, 604), polar: 0.58, distance: 1 };
  const frame = () => courseFrame(status, path, 390, 604, eye, 'Route', true, viewport);
  const end = frame();
  const earth = end.planets.find((p) => p.site.body.id === 'earth')!;
  const origin = { azimuth: eye.azimuth + 2 * Math.PI - 0.6, polar: 0.1 };
  const focus = { admiral: true, hullSize: 42 };
  const local = localFrame(status, 390, 604, 1, origin.azimuth, 'earth', origin.polar, undefined, focus);
  const sol = solarFrame(status, 390, 604, SOLAR_MAX, origin.azimuth, true, origin.polar, focus);
  for (const chart of [local, sol]) {
    const start = chart.planets.find((p) => p.body.id === 'earth' && p.visible)!;
    for (const t of [0, 0.2, 0.5, 0.85, 1]) {
      const current = frame();
      morphCourse(current, chart, t, origin, chart === sol ? { ...sol.sun, r: sol.sunSize } : undefined);
      const globe = current.planets.find((p) => p.site.body.id === 'earth')!;
      expect(current.azimuth - origin.azimuth).toBeCloseTo(0.6 * t);
      expect(current.ship.x).toBeCloseTo(end.ship.x * t);
      expect(current.ship.y).toBeCloseTo(end.ship.y * t);
      expect(current.ship.r).toBeCloseTo((chart.size / 2) * (1 - t) + end.ship.r * t);
      expect(current.station.r).toBeCloseTo(end.station.r * t);
      expect(globe.x).toBeCloseTo((start.x - chart.ship.x) * (1 - t) + earth.x * t);
      expect(globe.y).toBeCloseTo((start.y - chart.ship.y) * (1 - t) + earth.y * t);
      expect(globe.r).toBeCloseTo(start.size * (1 - t) + earth.r * t);
    }
  }
});

it('keeps the fitted flight clear of a short phone rail and uses the sky above a low one', () => {
  const dims = routeViewport(320, 398, [
    { x: 131, y: 0, w: 44, h: 335 },
    { x: 70, y: 0, w: 62, h: 165 },
    { x: 28, y: 175, w: 144, h: 44 },
  ]);
  expect(dims).toEqual({ left: 0, top: 0, width: 208, height: 352 });
  const tall = routeViewport(390, 604, [{ x: 160, y: 150, w: 44, h: 348 }]);
  expect(tall.width).toBe(390);
  for (const id of ['moon', 'mars']) {
    const { path, at } = transfer(id);
    const eye = { azimuth: transitBearing(path, dims.width, dims.height), polar: 0.58, distance: 1 };
    const map = courseFrame(at(0), path, 320, 398, eye, 'Route', true, dims);
    for (const p of [map.ship, map.station, ...map.planets.filter((p) => p.primary)]) {
      expect(p.x + p.r).toBeLessThan(39);
      expect(p.y + p.r).toBeLessThan(153);
      expect(map.visible(p)).toBe(true);
    }
    expect(map.ship).toMatchObject(map.place(path.route[0]));
  }
});

it('draws the Moon orbit past the panel edge while fitting the transfer in clear sky', () => {
  const { path, at } = transfer('moon');
  const s = at(0);
  const moon = s.bodies.find((site) => site.body.id === 'moon')!;
  const orbit = orbitArc(moon, s, true);
  for (const [width, height, left, top, bottom] of [
    [911, 827, 394, 120, 120],
    [1440, 900, 445, 106, 106],
    [390, 844, 0, 118, 419],
    [320, 568, 0, 118, 260],
    [812, 375, 377, 56, 66],
  ]) {
    const frame = { left, top, width: width - left, height: height - top - bottom };
    const view = routeViewport(width, height, [
      { x: width / 2 - 34, y: (top - bottom) / 2, w: 44, h: frame.height },
      { x: 0, y: height / 2 - 40, w: 130, h: 80 },
    ], frame);
    expect(view.width).toBe(frame.width - 56);
    const eye = { azimuth: transitBearing(path, view.width, view.height), polar: 0.58, distance: 1 };
    const map = courseFrame(s, path, width, height, eye, 'Route', true, view);
    for (const p of [map.ship, map.station, ...map.planets.filter((p) => p.primary)]) {
      expect(p.x + width / 2 - p.r).toBeGreaterThanOrEqual(left);
      expect(p.x + width / 2 + p.r).toBeLessThanOrEqual(width - 56);
      expect(p.y + height / 2 - p.r).toBeGreaterThanOrEqual(top);
      expect(p.y + height / 2 + p.r).toBeLessThanOrEqual(height - bottom);
    }
    expect(path.route.every((point) => {
      const { x, y } = map.place(point);
      return x + width / 2 > left && x + width / 2 < width - 56 &&
        y + height / 2 > top && y + height / 2 < height - bottom;
    })).toBe(true);
    if (width === 911) {
      const ring = orbit.map(([x, y, z]) => map.place([x + map.position[0], y + map.position[1], z + map.position[2]]));
      expect(ring.some((p) => p.x + width / 2 < left && p.y < -40 && map.visible(p))).toBe(true);
    }
  }
});

it('fits the slingshot in the visible sky above or beside the editor without resizing for menus', () => {
  const sheet = { x: 0, y: 107, w: 366, h: 410 };
  const full = { left: 0, top: 100, width: 390, height: 644 };
  const phone = routeViewport(390, 844, [{ ...sheet, editor: true }], full);
  expect(phone.top + phone.height).toBe(318);
  expect(routeViewport(390, 844, [sheet], full)).toEqual(full);
  const side = routeViewport(844, 390, [{ x: -254, y: 0, w: 312, h: 258, editor: true }]);
  expect(side.left).toBe(330);
  expect(side.width).toBe(514);
});

it('allows for zoom presets along a landscape phone route with the panel folded', () => {
  const view = routeViewport(812, 375, [
    { x: 0, y: 96, w: 580, h: 36 },
    { x: 372, y: -20, w: 44, h: 220 },
    { x: 272, y: 68, w: 44, h: 44 },
  ], { left: 0, top: 56, width: 812, height: 253 });
  expect(view.width).toBe(656);
  expect(view.top + view.height).toBe(375 / 2 + 96 - 18);
  const editor = routeViewport(812, 375, [
    { x: 372, y: -20, w: 44, h: 220 },
    { x: 272, y: 68, w: 44, h: 44 },
  ], { left: 324, top: 56, width: 488, height: 253 });
  expect(editor.left + editor.width).toBe(656);
  const desktop = routeViewport(1280, 720, [
    { x: 591, y: -11, w: 44, h: 330 },
    { x: 435, y: 132, w: 252, h: 44 },
  ], { left: 339, top: 89, width: 941, height: 516 });
  const { c, at } = transfer('mars');
  const path = courseTracks(c, true);
  const eye = { azimuth: transitBearing(path, desktop.width, desktop.height), polar: 0.58, distance: 1 };
  const map = courseFrame({ ...at(0), merchantFleet: true }, path, 1280, 720, eye, 'Route', true, desktop);
  const mars = map.planets.find(p => p.site.body.id === 'mars')!;
  expect(mars.x + 640 + mars.r).toBeLessThan(949);
  expect(map.end.x + 640 + 16).toBeLessThan(949);
});
