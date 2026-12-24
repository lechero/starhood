import { fleetFor } from './capitals';
import { Quaternion, Vector3 } from 'three';
import { shipOrbit } from './ship-transit';
import { chartDepth, solarFrame, solarProjection } from './ship-solar';
import { NAV_WIDE, LOCAL_SYSTEM, SOLAR_FIT, chartZoom } from './ship-zoom';
import { expect, it } from 'vitest';
import { livingSol } from '../lib/world/system';
import { sol } from '../data/sol';
import { J2000 } from '../lib/astro/constants';
import { norm, planCourse, stationAt } from '../lib/flight/navigation';
import { Propagator, subtract } from '../lib/flight/propagator';
import { FlightSimulation } from '../lib/flight/simulation';
import { Navigation } from './guidance';
import { supportRadius } from './facilities';
import { localFrame, orbitScale } from './ship-local';
import { OrbitalPorts } from './ship-ports';
import { berthTrail, bodyTrack } from './ship-tracks';
import { tacticalContacts, tacticalProjection, trafficTracks } from './ship-tactical';
import { openExchange, rollMarkets, shiftMs } from '../lib/flight/ship-economy';

function setup(belt = false) {
  const sim = new FlightSimulation(belt ? livingSol : sol, 'earth', J2000);
  const nav = new Navigation(sim, () => {}, false, undefined, belt);
  const ports = new OrbitalPorts(J2000);
  const at = (t: number) => {
    sim.clock.elapsed = t;
    sim.sync();
    return ports.snapshot(nav.snapshot());
  };
  return { sim, at };
}

it('ends each freight approach at the moving pier and preserves actionable contacts beyond the dial', () => {
  const { at } = setup();
  const live = { exchange: rollMarkets(openExchange(), 0), now: shiftMs / 2, assigned: false };
  for (const time of [0, 3500, 10000]) {
    const s = at(time);
    const lane = trafficTracks(s, live)!;
    expect(lane.approach!(1)).toEqual(lane.tracks.find((t) => t.body.name === 'Crown Pier')!.relative);
    const contacts = tacticalContacts(tacticalProjection(160, 400, 0.2, 0), s, false, lane.tracks);
    for (const id of ['distress', 'freighter', 'station/earth/13']) {
      const contact = contacts.find((c) => c.id === id)!;
      expect(contact.edge).toBeDefined();
      expect(contact.p.km).toBeCloseTo(norm(lane.tracks.find((t) => t.inspect === id)!.relative));
    }
    const quiet = trafficTracks(s, { ...live, exchange: { ...live.exchange, aided: { gateway: 0 } } })!;
    expect(quiet.tracks.map((t) => t.inspect)).toEqual(['station/earth/12', 'station/earth/13', 'freighter']);
  }
});

it('keeps projected orbits shrinking all the way from station scale to a wide transfer', () => {
  const s = setup().at(0);
  const scale = orbitScale(s, 'earth');
  let prev = Infinity;
  for (let i = 0; i <= 120; i++) {
    const view = localFrame(s, 840, 640, 1 + i / 40, 0.72, 'earth', 0.42, scale);
    const offset = view.project([384400, 0, 0]);
    const d = Math.hypot(offset.x, offset.y);
    expect(d).toBeLessThan(prev);
    prev = d;
    const rim = view.project([view.reach * Math.cos(view.angle), view.reach * Math.sin(view.angle), 0]);
    expect(rim.x).toBeCloseTo(view.radius, 7);
    expect(rim.y).toBeCloseTo(0, 7);
    expect(view.planets.filter((p) => p.visible && view.wide).every((p) => p.km <= view.reach)).toBe(true);
  }
});

it('plots the launch yard in the ecliptic and the eight lunar stations in the lunar equator', () => {
  const { at } = setup();
  const s = at(0);
  const flight = localFrame(s, 390, 540, 1, 1, '');
  expect(flight.id).toBe('earth');
  const trail = berthTrail(s);
  expect(trail).toHaveLength(97);
  expect(trail.every((v) => Math.abs(v[2]) < 1e-6)).toBe(true);
  const later = at(flight.ring.period / 4);
  expect(norm(subtract(berthTrail(later)[32], trail[0]))).toBeLessThan(1e-5);
  const moon = localFrame(later, 390, 540, 1, 1, 'moon');
  const gravity = new Propagator(sol, J2000);
  for (const [slot, v] of moon.ring.slots.entries()) {
    const port = stationAt(gravity, 'moon', later.state.elapsed, [0, 0, 0], slot);
    expect(norm(subtract(subtract(port.state.position, moon.ring.position), v))).toBeLessThan(1e-5);
  }
  expect(moon.ship.outside).toBe(true);
  expect(localFrame(later, 390, 540, 2, 1, 'moon').ship.outside).toBe(false);
});

it('joins the executed and future tracks at the live fix and docks at the predicted position', () => {
  const { sim, at } = setup();
  const c = planCourse(sol, { ...sim.order('moon', 1), constantDrive: true });
  sim.execute(c);
  const mid = at((c.cutoff + c.flip) / 2);
  const frame = localFrame(mid, 800, 540, 1, 0.3, 'moon');
  const track = bodyTrack(mid, 'moon');
  expect(track.past.at(-1)).toEqual(track.future[0]);
  expect(frame.stops).toHaveLength(1);
  expect(frame.stops[0]).toMatchObject({ ...frame.project(track.future.at(-1)!), name: 'Dock fix' });
  const docked = at(c.arrival);
  const dock = localFrame(docked, 800, 540, 1, 0.3, '');
  expect(dock.id).toBe('moon');
  expect(dock.stops).toEqual([]);
  expect(dock.fix.x).toBeCloseTo(frame.stops[0].x);
  expect(dock.fix.y).toBeCloseTo(frame.stops[0].y);
  const next = at(c.arrival + dock.ring.period / 4);
  expect(norm(subtract(berthTrail(next).at(-1)!, berthTrail(docked)[0]))).toBeLessThan(1e-4);
  expect(bodyTrack(next, 'moon').future).toHaveLength(0);
  expect(bodyTrack(next, 'moon').past.at(-1)).toEqual(berthTrail(docked)[0]);
  expect(next.destination?.speed).toBeCloseTo(0, 8);
});

it('fits the actual satellite systems around Mars and Jupiter without promoting moons to destinations', () => {
  const { at } = setup();
  const status = at(1234);
  const mars = localFrame(status, 800, 540, 2, 0, 'mars');
  expect(mars.moons.map((m) => m.body.id)).toEqual(['phobos', 'deimos']);
  const jupiter = localFrame(status, 800, 540, 2, 0, 'jupiter');
  expect(jupiter.moons).toHaveLength(4);
  for (const m of jupiter.moons) {
    expect(norm(m.relative)).toBeLessThan(jupiter.reach);
    expect(status.bodies.some((site) => site.body.id === m.body.id)).toBe(false);
  }
});

it('keeps the ship camera axes for inclined station tracks and solar orbits', () => {
  const s = setup().at(933);
  for (const polar of [0, 0.82, Math.PI / 2, 2.1]) {
    const angle = -2.72;
    const q = shipOrbit(angle, polar, new Quaternion()).invert();
    const local = localFrame(s, 390, 600, 1, angle, 'moon', polar);
    const solar = solarFrame(s, 390, 600, SOLAR_FIT, angle, true, polar);
    for (const frame of [local, solar]) {
      for (const v of [...local.ring.slots, ...s.bodies.map((b) => b.position)]) {
        const point = new Vector3(...v).applyQuaternion(q).multiplyScalar(frame.radius / frame.reach);
        expect(frame.project(v).x).toBeCloseTo(point.x, 6);
        expect(frame.project(v).y).toBeCloseTo(-point.y, 6);
      }
    }
  }
});

it.each(['earth', 'moon', 'jupiter'])('zooms beyond the whole %s system at the same bearing', (id) => {
  const s = setup().at(0);
  const frame = (distance: number) => localFrame(s, 393, 540, distance, 0.76, id, 0.82);
  const system = frame(LOCAL_SYSTEM);
  const wide = frame(NAV_WIDE);
  expect(wide.reach).toBeCloseTo(system.reach * 2);
  expect(wide.fix.x).toBeCloseTo(system.fix.x / 2);
  expect(wide.fix.y).toBeCloseTo(system.fix.y / 2);
});

it('keeps the hull on its orbital bearing as the station ring shrinks', () => {
  const s = setup().at(0);
  let length = Infinity;
  for (let i = 0; i <= 20; i++) {
    const view = localFrame(s, 393, 540, 1 + i / 20, -1.5, 'earth', 0.89);
    const { ship, fix } = view;
    expect(Math.atan2(ship.y, ship.x)).toBeCloseTo(Math.atan2(fix.y, fix.x), 8);
    expect(view.size).toBeLessThanOrEqual(length);
    length = view.size;
  }
});

it.each([
  'earth',
  'moon',
  'mercury',
  'venus',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
  'ceres',
  'pallas',
  'vesta',
  'psyche',
])('keeps %s support facilities on a slower ring outside the eight transfer slots', (id) => {
  const { at } = setup(true);
  const frame = (t: number) => localFrame(at(t), 600, 400, 1, 0, id);
  const first = frame(0);
  for (const [i, slot] of first.ring.slots.entries()) {
    expect(first.facilities.find(({ port }) => port.slot === i)!.offset).toBe(slot);
  }
  const outer = first.facilities.filter(({ port }) => (port.slot ?? 0) >= 8);
  expect(outer).toHaveLength(id === 'earth' ? 6 : id === 'moon' ? 4 : first.ring.host.kind === 'planet' ? 2 : 3);
  for (const p of outer) expect(norm(p.offset)).toBeCloseTo(first.ring.radius * supportRadius, 4);
  const later = frame(first.ring.period * supportRadius ** 1.5);
  const next = later.facilities.find(({ port }) => port.slot === 8)!;
  expect(norm(subtract(outer[0].offset, next.offset))).toBeLessThan(0.0001);
  expect(norm(subtract(first.ring.slots[0], later.ring.slots[0]))).toBeGreaterThan(100);
});

// Earth keeps her own fleet and her allies. The Jung line circles Neptune and
// its pickets Uranus, and each is tracked round the world it lies at.
it.each(['earth', 'neptune', 'uranus'])(
  'tracks the fleet contacts independently around %s without taking a berth or following Aurora',
  (host) => {
    const { at } = setup();
    const around = (t: number, id = host) => localFrame(at(t), 390, 540, 1, 1, id);
    const start = around(0);
    expect(start.fleet.length).toBeGreaterThan(0);
    expect(start.fleet.map((c) => c.ship.name)).toEqual(fleetFor(host).map((c) => c.name));
    expect(start.fleet.some((c) => c.ship.faction === 'Jung')).toBe(host !== 'earth');
    expect(start.facilities).toHaveLength(host === 'earth' ? 15 : 10);
    expect(around(100, 'moon').fleet).toEqual([]);
    expect(around(100, 'mars').fleet).toEqual([]);
    for (const [index, c] of start.fleet.entries()) {
      expect(norm(c.offset)).toBeCloseTo(c.ship.orbit * start.ring.radius, 3);
      expect(Math.hypot(c.x, c.y) + c.size / 2).toBeLessThan(start.radius);
      expect(c.period).toBeGreaterThan(start.ring.period);
      const quarter = around(c.period / 4).fleet[index];
      expect(norm(subtract(quarter.offset, c.tangent))).toBeLessThan(0.001);
      const next = around(c.period).fleet[index];
      expect(norm(subtract(next.offset, c.offset))).toBeLessThan(0.001);
      const neighbor = (index + 1) % start.fleet.length;
      expect(norm(subtract(around(c.period).fleet[neighbor].offset, start.fleet[neighbor].offset))).toBeGreaterThan(
        100,
      );
    }
  },
);

it('magnifies the fitted ring about the followed ship in a close-up and lets the hulls grow into the room', () => {
  const s = setup().at(0);
  const scale = orbitScale(s, 'earth');
  const follow = { name: 'Aurora' };
  for (const [angle, polar] of [
    [0, 0],
    [0.9, 0.5],
    [2.4, 0.2],
  ]) {
    const frame = (km: number) => localFrame(s, 700, 700, chartZoom(scale, km), angle, 'earth', polar, scale, follow);
    const fit = frame(scale.stations);
    const quadrant = frame(scale.stations / 3);
    const vicinity = frame(scale.stations / 9);
    expect(fit.closeup).toBe(1);
    for (const [close, times] of [
      [quadrant, 3],
      [vicinity, 9],
    ] as const) {
      // The rim stays put and now reads the range from the ship at its centre.
      expect(close.radius).toBeCloseTo(fit.radius, 9);
      expect(close.reach).toBeCloseTo(scale.stations / times, 6);
      expect(close.closeup).toBeCloseTo(times, 9);
      expect(close.view.centre.x).toBeCloseTo(close.ship.x, 9);
      expect(close.view.centre.y).toBeCloseTo(close.ship.y, 9);
      // Every fix keeps its bearing from the host and moves out in step.
      expect(close.fix.x).toBeCloseTo(fit.fix.x * times, 6);
      expect(close.fix.y).toBeCloseTo(fit.fix.y * times, 6);
      expect(close.size).toBeGreaterThan(fit.size * times ** 0.3);
      // The whole ring fits, so every hull of the fit is drawn at full size.
      const whole = Math.max(...fit.fleet.map((contact) => contact.size));
      for (const contact of fit.fleet) expect(contact.shown).toBe(1);
      expect(close.fleet.some((contact) => contact.shown === 1)).toBe(true);
      for (const [i, contact] of close.fleet.entries()) {
        expect(contact.x).toBeCloseTo(fit.fleet[i].x * times, 6);
        expect(fit.fleet[i].size).toBe(whole);
        // A hull on the chart grows into the room. One the close-up has left
        // behind shrinks away at its edge.
        expect(contact.size).toBeCloseTo(whole * times ** 0.4 * contact.shown, 9);
        // Hulls grow slower than the gaps between them.
        expect(contact.size / fit.fleet[i].size).toBeLessThan(times);
        expect(contact.km).toBeCloseTo(norm(subtract(contact.offset, subtract(s.state.position, close.ring.position))));
      }
    }
    // A third of the fit leaves Earth's centre off this chart and her limb on it.
    const earth = quadrant.planets.find((p) => p.body.id === 'earth')!;
    const from = Math.hypot(earth.x - quadrant.view.centre.x, earth.y - quadrant.view.centre.y);
    expect(from - earth.size).toBeLessThan(350);
    expect(from + earth.size).toBeGreaterThan(Math.hypot(350, 350));
    expect(earth.size).toBeCloseTo((quadrant.radius * earth.body.radiusKm) / quadrant.reach, 9);
    expect(earth.visible).toBe(true);
    expect(fit.planets.find((p) => p.body.id === 'earth')!.visible).toBe(true);
  }
  // The station fit itself is the chart every deck already draws.
  const plain = localFrame(s, 700, 700, 1, 0.9, 'earth', 0.5, scale);
  expect(plain.closeup).toBe(1);
  expect(plain.view.centre).toEqual({ x: 0, y: 0 });
});

it('reads the orbit through a chart point back out of the tilted ring plane', () => {
  const s = setup().at(0);
  const scale = orbitScale(s, 'earth');
  const follow = { name: 'Aurora' };
  for (const [angle, polar] of [
    [0, 0],
    [0.9, 0.5],
    [2.4, 0.2],
    [-1.5, 0.89],
  ]) {
    for (const km of [scale.stations, scale.stations / 3]) {
      const frame = localFrame(s, 700, 700, chartZoom(scale, km), angle, 'earth', polar, scale, follow);
      const [along, across] = [frame.ring.slots[0], frame.ring.slots[2]];
      // Any point of the ring's plane, at any height the fleet flies.
      for (const [turn, radii] of [
        [0, 1],
        [0.7, 1.08],
        [2.9, 1.5],
        [4.4, 1.92],
      ]) {
        const point = along.map((x, i) => radii * (x * Math.cos(turn) + across[i] * Math.sin(turn))) as typeof along;
        expect(frame.orbitAt(frame.project(point))).toBeCloseTo(radii, 9);
      }
      // The host itself is the centre of every orbit.
      expect(frame.orbitAt(frame.project([0, 0, 0]))).toBeCloseTo(0, 9);
    }
  }
});

it('measures depth on a chart along the line of sight of the camera that draws under it', () => {
  for (const [angle, polar] of [
    [0, 0],
    [0.4, 0.6],
    [2.4, 1.1],
    [-1.9, 0.25],
  ]) {
    const camera = shipOrbit(angle, polar, new Quaternion());
    const seen = camera.clone().invert();
    const project = solarProjection(1, 1, angle, polar);
    const away = chartDepth(angle, polar);
    for (const v of [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
      [0.3, -0.8, 0.5],
      [-0.6, 0.2, -0.7],
    ] as [number, number, number][]) {
      // In the camera's own axes x is right, y is up and it looks along -z.
      const eye = new Vector3(...v).applyQuaternion(seen);
      expect(project(v).x).toBeCloseTo(eye.x, 9);
      expect(project(v).y).toBeCloseTo(-eye.y, 9);
      expect(away(v)).toBeCloseTo(-eye.z, 9);
    }
  }
});

it('marks a hull as behind the world only while the world is in front of her', () => {
  const sim = new FlightSimulation(livingSol, 'earth', J2000);
  const nav = new Navigation(sim, () => {}, false, undefined, true);
  const s = new OrbitalPorts(J2000).snapshot(nav.snapshot());
  const scale = orbitScale(s, 'earth');
  let hidden = 0;
  let crossing = 0;
  for (const [angle, polar] of [
    [0, 0],
    [0.4, 0.6],
    [0.4, 1.2],
    [2.4, 1.45],
    [-1.2, 1.35],
  ]) {
    const frame = localFrame(s, 1200, 800, 1, angle, 'earth', polar, scale);
    const disc = (frame.radius * frame.ring.host.radiusKm) / frame.reach;
    const away = chartDepth(angle, polar);
    // From straight above, nothing in the ring's plane is behind the world.
    if (polar === 0) expect(frame.fleet.every((p) => p.behind === 0)).toBe(true);
    for (const p of frame.fleet) {
      const lateral = Math.hypot(p.x, p.y);
      const whole = Math.max(...frame.fleet.map((other) => other.size));
      expect(p.behind).toBeGreaterThanOrEqual(0);
      expect(p.behind).toBeLessThanOrEqual(1);
      // On the near side she is in front of it, wherever she is drawn.
      if (away(p.offset) <= 0) expect(p.behind).toBe(0);
      // Clear of the limb she is in the open.
      else if (lateral >= disc + whole / 2) expect(p.behind).toBe(0);
      // Wholly over the disc she is wholly behind it.
      else if (lateral <= disc - whole / 2) {
        expect(p.behind).toBe(1);
        hidden++;
      } else {
        expect(p.behind).toBeCloseTo(0.5 + (disc - lateral) / whole, 9);
        crossing++;
      }
      // The line of sight to a hidden hull does pass through the world.
      if (p.behind === 1) {
        const depth = away(p.offset);
        const across = Math.sqrt(Math.max(0, norm(p.offset) ** 2 - depth ** 2));
        expect(across).toBeLessThan(frame.ring.host.radiusKm);
        expect(depth).toBeGreaterThan(0);
      }
    }
  }
  expect(hidden).toBeGreaterThan(0);
  expect(crossing).toBeGreaterThanOrEqual(0);
});
