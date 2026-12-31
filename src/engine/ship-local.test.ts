import { fleetFor, fleetKey, fleetRuns } from './capitals';
import type { Harbour } from './harbour';
import type { Vec3 } from '../lib/astro/kepler';
import { Quaternion, Vector3 } from 'three';
import { shipOrbit } from './ship-transit';
import { chartDepth, solarFrame, solarProjection } from './ship-solar';
import { NAV_WIDE, LOCAL_RING, LOCAL_SYSTEM, SOLAR_FIT, chartZoom } from './ship-zoom';
import { expect, it } from 'vitest';
import { livingSol } from '../lib/world/system';
import { sol } from '../data/sol';
import { J2000 } from '../lib/astro/constants';
import { norm, planCourse, stationAt } from '../lib/flight/navigation';
import { Propagator, subtract } from '../lib/flight/propagator';
import { FlightSimulation } from '../lib/flight/simulation';
import { Navigation } from './guidance';
import { supportRadius, designs, type Design } from './facilities';
import { orbitStationHull } from './orbit-stations';
import { surfaceFlights, starports } from './starport-traffic';
import { MARKED_RING, localFrame, orbitScale, pinLapsed } from './ship-local';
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

it.each([[390, 844], [1366, 850]])('keeps the berth world centred and traffic live during a skip at %i × %i', (w, h) => {
  const { at } = setup();
  const frame = (time: number, centerHost: boolean) => {
    const s = at(time);
    return localFrame(s, w, h, LOCAL_RING, 0, 'earth', 0.42, orbitScale(s, 'earth'), { admiral: true, centerHost });
  };
  const first = frame(0, true);
  const later = frame(first.ring.period / 4, true);
  for (const scene of [first, later]) {
    expect(scene.view.centre).toEqual({ x: 0, y: 0 });
    expect(scene.ship.outside).toBe(false);
    expect(scene.view.screen(scene.ship)).toMatchObject(scene.fix);
    expect(scene.fleet.some(p => p.shown > 0)).toBe(true);
    expect(scene.reach).toBeLessThan(scene.ring.radius * 1.2);
    expect(scene.planets.find(p => p.body.id === 'earth')!.size * 2).toBeGreaterThan(0.35 * Math.min(w, h));
    const yard = scene.piers!.find(p => p.alongside)!;
    expect(yard.port.name).toBe('Meridian Yard');
    expect(Math.hypot(yard.x - scene.ship.x, yard.y - scene.ship.y)).toBeGreaterThan(yard.span / 2);
    expect(scene.surface.length).toBeGreaterThan(0);
  }
  expect(later.ship.x).not.toBeCloseTo(first.ship.x);
  expect(later.fleet[0].x).not.toBeCloseTo(first.fleet[0].x);
  const restored = frame(first.ring.period / 4, false);
  expect(restored.view.screen(restored.ship)).toMatchObject({ x: 0, y: 0 });
  expect(restored.piers).toBeUndefined();
  expect(restored.surface).toHaveLength(0);
});

it('uses moving station fixes for visible models on the normal port chart and drops them at system range', () => {
  const s = setup().at(600);
  const chart = (zoom: number) => localFrame(s, 1366, 850, zoom, 0, 'earth', 0.3, orbitScale(s, 'earth'),
    { admiral: true, portTraffic: true });
  const close = chart(LOCAL_RING);
  expect(close.piers!.length).toBeGreaterThan(5);
  for (const p of close.piers!) {
    if (p.alongside) continue;
    const site = close.facilities.find(f => f.port.slot === p.slot)!;
    expect(p).toMatchObject(close.project(site.offset));
  }
  expect(chart(LOCAL_SYSTEM).piers).toBeUndefined();
});

it('keeps every station design small enough for a whole orbital ring', () => {
  for (const design of Object.keys(designs) as Design[]) {
    const hull = orbitStationHull(design);
    expect(hull.boundingSphere!.radius).toBeGreaterThan(0);
    expect(hull.getAttribute('position').count).toBeLessThan(4000);
    hull.dispose();
  }
});

it('anchors flights above each rotating surface and terminates them on registered berths', () => {
  const s = setup(true).at(0);
  for (const world of new Set(starports.map(site => site.world))) {
    const ring = s.orbitFor(world);
    const flights = surfaceFlights(ring, s.jd, s.state.elapsed);
    expect(flights.some(f => f.inbound)).toBe(true);
    expect(flights.some(f => !f.inbound)).toBe(true);
    for (const flight of flights) {
      expect(norm(flight.start)).toBeCloseTo(ring.host.radiusKm);
      expect(flight.point(1)).toEqual(ring.slots[flight.slot]);
      const heights = Array.from({ length: 33 }, (_, i) => norm(flight.point(i / 32)));
      expect(heights.every((h, i) => i === 0 || h > heights[i - 1])).toBe(true);
    }
  }
  expect(surfaceFlights(s.orbitFor('jupiter'), s.jd, 0)).toEqual([]);
});

it('keeps the assigned berth while both ends move and recovers the same flight on reload', () => {
  const { at } = setup();
  const flights = (t: number) => {
    const s = at(t);
    return surfaceFlights(s.orbitFor('earth'), s.jd, t);
  };
  const initial = flights(0);
  const later = flights(120);
  expect(later.map(f => f.slot)).toEqual(initial.map(f => f.slot));
  expect(later[0].start).not.toEqual(initial[0].start);
  expect(later[0].end).not.toEqual(initial[0].end);
  expect(later[0].progress).toBeGreaterThan(initial[0].progress);
  expect(later.at(-1)!.progress).toBeLessThan(initial.at(-1)!.progress);
  expect(flights(120)[0].point(later[0].progress)).toEqual(later[0].point(later[0].progress));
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
    // The Moon keeps a squadron of her own, and none of these hulls is in it.
    expect(around(100, 'moon').fleet.map((c) => c.ship.name)).toEqual(fleetFor('moon').map((c) => c.name));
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

it('charts the lunar squadron round the Moon, each ship on an orbit of her own', () => {
  const { at } = setup();
  const around = (t: number) => localFrame(at(t), 390, 540, 1, 1, 'moon');
  const start = around(0);
  expect(start.id).toBe('moon');
  expect(start.fleet.map((c) => c.ship.name)).toEqual(['Shackleton', 'Takaran picket', 'Tranquility', 'Clavius']);
  expect(start.resolved).toBe(true);
  for (const [index, c] of start.fleet.entries()) {
    expect(norm(c.offset)).toBeCloseTo(c.ship.orbit * start.ring.radius, 3);
    // Inside the station ring a ship laps it, and outside she falls behind.
    expect(c.period).toBeCloseTo(start.ring.period * c.ship.orbit ** 1.5, 6);
    expect(norm(subtract(around(c.period).fleet[index].offset, c.offset))).toBeLessThan(0.001);
    // Every one of them is on the chart the Orbit level opens with, at a marker's full size.
    expect(Math.hypot(c.x, c.y) + c.size / 2).toBeLessThan(start.radius);
    expect(c.shown).toBe(1);
    expect(c.size).toBeGreaterThan(10);
  }
  // That fit is the squadron's own: a little wider than the ring of a world with no ships.
  expect(orbitScale(at(0), 'moon').stations).toBeCloseTo(start.ring.radius * 1.98, 3);
  expect(start.reach).toBeLessThan(10_000);
});

it('draws a ship of the fleet on a run as a hull: ring-sized on station, and alone in open space on a chart too wide for the ring', () => {
  const s = setup().at(0);
  const ring = s.orbitFor('earth');
  const [ship] = fleetRuns;
  const out = (radii: number) => ring.slots[0].map((x) => x * radii) as Vec3;
  const contacts = [1.71, 12].map((radii) => ({
    ship,
    seen: { id: fleetKey(ship) },
    offset: out(radii),
    ahead: ring.slots[2],
  }));
  const traffic = { fleet: (host: string) => (host === 'earth' ? contacts : []) } as unknown as Harbour;
  const frame = (zoom: number, id = 'earth', working: Harbour | null = traffic) =>
    localFrame(s, 1200, 680, zoom, 0.4, id, 0.6, orbitScale(s, id), undefined, working ?? undefined);
  // A chart with no working traffic, and a chart of a world she is not at, draw none.
  expect(frame(1, 'earth', null).runs).toEqual([]);
  expect(frame(1, 'moon').runs).toEqual([]);

  // At the station fit she is drawn as the hulls of the ring beside her are.
  const near = frame(1);
  const station = near.runs[0];
  const beside = near.fleet.find((p) => p.shown === 1)!;
  const ringPixels = (view: typeof near) => (view.radius * view.ring.radius) / view.reach;
  expect(ringPixels(near)).toBeGreaterThan(MARKED_RING);
  expect(station).toMatchObject({ ...near.project(out(1.71)), ink: 1, shown: 1, ship });
  expect(station.size).toBeCloseTo(beside.size, 6);
  expect(station.km).toBeCloseTo(norm(subtract(out(1.71), subtract(s.state.position, ring.position))), 3);
  const along = near.project(ring.slots[2]);
  expect(station.bearing).toBeCloseTo(Math.atan2(-along.y, along.x), 9);

  // Wide enough for the Moon the ring is a few pixels across. The hulls on it are gone, and so is a ship
  // on station beside them. The one in open space is still drawn, and large enough for her own model.
  const wide = frame(LOCAL_SYSTEM);
  expect(ringPixels(wide)).toBeLessThan(MARKED_RING);
  const [held, lone] = wide.runs;
  expect(held.ink).toBe(0);
  expect(lone).toMatchObject({ ...wide.project(out(12)), ink: 1, shown: 1 });
  expect(lone.size).toBeGreaterThanOrEqual(30);
  expect(lone.size).toBeGreaterThanOrEqual(station.size);
  // Between the two she grows as she clears the ring, and never jumps.
  let before = frame(1.2).runs[0].size;
  for (let radii = 1.8; radii <= 2.6; radii += 0.05) {
    const one = { ...contacts[0], offset: out(radii) };
    const leaving = { fleet: () => [one] } as unknown as Harbour;
    const { size, ink } = frame(1.2, 'earth', leaving).runs[0];
    expect(size).toBeGreaterThanOrEqual(before - 1e-9);
    expect(size - before).toBeLessThan(4);
    expect(ink).toBe(1);
    before = size;
  }
});

it("marks a ship on a run at the edge of the Admiral's chart when she is off it, as it does a hull of the ring", () => {
  const s = setup().at(0);
  const ring = s.orbitFor('earth');
  const [ship] = fleetRuns;
  const out = (radii: number) => ring.slots[0].map((x) => x * radii) as Vec3;
  const contact = (radii: number) => ({ ship, seen: { id: fleetKey(ship) }, offset: out(radii), ahead: ring.slots[2] });
  const chart = (radii: number, follow?: Parameters<typeof localFrame>[8]) =>
    localFrame(s, 1200, 680, 1, 0.4, 'earth', 0.6, orbitScale(s, 'earth'), follow, {
      fleet: () => [contact(radii)],
    } as unknown as Harbour);
  const admiral = { admiral: true, hullSize: 84, controls: [] };
  // On the chart she is no mark at its edge.
  const near = chart(1.71, admiral);
  expect(near.runs[0]).toMatchObject({ off: false, shown: 1 });
  expect(near.edges.flatMap((mark) => mark.members).some((p) => p.ship === ship)).toBe(false);

  // Well out toward the Moon she is far off the station fit. Her mark is at the edge, on her bearing.
  const far = chart(40, admiral);
  const [run] = far.runs;
  expect(run).toMatchObject({ off: true, shown: 0, size: 0 });
  const mark = far.edges.find((edge) => edge.members.some((p) => p.ship === ship))!;
  expect(mark).toBeDefined();
  expect(mark.members.find((p) => p.ship === ship)!.km).toBeCloseTo(run.km, 6);
  // Its arrow points at her true place, well beyond it.
  expect(Math.hypot(run.x - mark.x, run.y - mark.y)).toBeGreaterThan(680);
  expect(Math.sin(mark.bearing - Math.atan2(run.y - mark.y, run.x - mark.x))).toBeCloseTo(0, 6);
  // The vessel's own chart keeps no such marks.
  expect(chart(40).edges).toEqual([]);

  // Followed, she is the chart's own ship: not one of its runs, and her run is still hers to draw.
  const own = chart(1.71, { ...admiral, name: ship.name, hull: ship.hull, unit: ship.unit });
  expect(own.runs).toEqual([]);
  expect(own.ownRun).toEqual({ id: fleetKey(ship), color: ship.color });
  expect(near.ownRun).toBeUndefined();
});

it('leaves out of a chart only the ship it follows, not a sister of her class', () => {
  const s = setup().at(0);
  const moon = fleetFor('moon');
  const names = (follow?: Parameters<typeof localFrame>[8]) =>
    localFrame(s, 1200, 680, 1, 0.4, 'moon', 0.6, orbitScale(s, 'moon'), follow).fleet.map((p) => p.ship.name);
  const all = moon.map((ship) => ship.name);
  expect(names()).toEqual(all);
  const sister = moon.find((ship) => ship.unit)!;
  expect(names({ hull: sister.hull, unit: sister.unit })).toEqual(all.filter((name) => name !== sister.name));
  // A ship on a run who shares that class lies beside her, and takes nobody's place.
  const visitor = fleetRuns.find((ship) => moon.some((held) => held.hull === ship.hull))!;
  expect(visitor).toBeDefined();
  expect(names({ hull: visitor.hull, unit: visitor.unit })).toEqual(all);
});

it('lets go of a pinned chart once the ship lies at a world the pin was not made for', () => {
  type Lying = Parameters<typeof pinLapsed>[0];
  const course = {} as NonNullable<Lying['course']>;
  const at = (reference: string, over: Partial<Lying> = {}): Lying => ({
    planning: false,
    course: null,
    phase: 'parked',
    reference,
    ...over,
  });
  // Nothing pinned: nothing to release.
  expect(pinLapsed(at('moon'), '', '')).toBe(false);
  // A course planned at Earth pins her chart to Earth, and holds it for the whole flight.
  expect(pinLapsed(at('earth', { planning: true }), 'earth', 'earth')).toBe(false);
  expect(pinLapsed(at('moon', { planning: true, course }), 'earth', 'earth')).toBe(false);
  for (const phase of ['waiting', 'accelerating', 'coasting', 'flipping', 'braking'] as const)
    for (const reference of ['earth', 'moon'])
      expect(pinLapsed(at(reference, { course, phase }), 'earth', 'earth'), phase + ' at ' + reference).toBe(false);
  // Arrived at the Moon, the Orbit level is the Moon's again.
  expect(pinLapsed(at('moon', { course, phase: 'arrived' }), 'earth', 'earth')).toBe(true);
  expect(pinLapsed(at('moon'), 'earth', 'earth')).toBe(true);
  // A chart she chose to look at from where she lies stays until she goes somewhere else.
  expect(pinLapsed(at('earth'), 'mars', 'earth')).toBe(false);
  expect(pinLapsed(at('moon'), 'mars', 'earth')).toBe(true);
  // And the chart of the world she has come to is no pin to drop.
  expect(pinLapsed(at('mars'), 'mars', 'earth')).toBe(false);
});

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
