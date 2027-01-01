import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AU_KM, J2000, SECONDS_PER_DAY } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { standing, zoneAt, zones, type Force } from '../lib/vessel/security';
import { lagrangePoints, voyageSol } from '../lib/flight/lagrange';
import { fix } from '../lib/vessel/track';
import { callStages, type Sighting, type Stage } from '../lib/vessel/traffic';
import { fleetKey, fleetPositions, fleetRuns } from './capitals';
import { facilityKey, facilityPositions } from './facilities';
import { pointNames, pointShipIds } from '../lib/world/point-ships';
import { Harbour, musterAt } from './harbour';
import { chartHarbour } from './harbour-chart';
import { ShipSession } from './ship-session';

// The session starts a course solver. Nothing here asks it for a course.
class Idle {
  postMessage() {}
  terminate() {}
}
beforeEach(() => {
  vi.stubGlobal('navigator', { hardwareConcurrency: 2 });
  vi.stubGlobal('Worker', Idle);
});
afterEach(() => vi.unstubAllGlobals());

const gap = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
function deck(epoch = J2000, system?: typeof voyageSol) {
  const session = new ShipSession(() => {}, epoch, undefined, { system });
  // Parked at the yard with the clock held. Let it run.
  session.toggleOrbit();
  const open = (s = session.snapshot()) => new Harbour(s.jd - s.state.elapsed / SECONDS_PER_DAY, s).update(s);
  return { session, open };
}

describe('the harbour of the deck', () => {
  it('berths ships where the charts draw each station and hull', () => {
    const { session, open } = deck();
    session.advance(5_000);
    const s = session.snapshot();
    const harbour = open(s);
    const ring = s.orbitFor('earth');
    const earth = harbour.world.hosts.find((host) => host.id === 'earth')!;
    const at = (id: string) => {
      const place = earth.places.find((p) => p.id === id)!;
      const now = fix(place.circle, s.state.elapsed, earth.period);
      const point = harbour.world.ringPoint('earth', now.angle, now.radius);
      const lift = place.lifted ? harbour.world.lift('earth', id, s.state.elapsed) : [0, 0, 0];
      return point.map((x, i) => x + lift[i]) as Vec3;
    };
    const stations = facilityPositions(s, ring);
    // The yard, the ring's eight and the support orbit beyond it.
    expect(stations.length).toBeGreaterThan(12);
    for (const { port, offset } of stations) expect(gap(at(facilityKey(port)), offset), port.name).toBeLessThan(0.5);
    const rock = fleetPositions(s, ring).find((p) => p.ship.hull === 'karuzara')!;
    expect(gap(at(fleetKey(rock.ship)), rock.offset)).toBeLessThan(0.5);
  });

  it('shows a working port: ships alongside, on a call and between worlds at once', () => {
    const { session, open } = deck();
    const harbour = open();
    const seen = new Set<Stage>();
    for (let step = 0; step < 48; step++) {
      session.advance(600);
      const now = harbour.update(session.snapshot()).sightings;
      const stages = new Set(now.map((ship) => ship.stage));
      for (const stage of stages) seen.add(stage);
      // Never a port asleep: some alongside, some under way round the world, some between worlds.
      expect(stages.has('berthed'), 'berthed at ' + step).toBe(true);
      expect(stages.has('en-route'), 'en route at ' + step).toBe(true);
      expect(now.some((ship) => ship.between)).toBe(true);
      expect(stages.size).toBeGreaterThanOrEqual(4);
    }
    for (const stage of callStages) expect(seen).toContain(stage);
    expect(seen).toContain('patrol');
    expect(seen).toContain('escorting');
  });

  it('keeps a ship alongside the yard at the yard, off the ring’s plane', () => {
    const { session, open } = deck();
    const harbour = open();
    let alongside = 0;
    for (let step = 0; step < 72 && alongside < 6; step++) {
      session.advance(900);
      const s = session.snapshot();
      const yard = facilityPositions(s, s.orbitFor('earth')).find(({ port }) => port.slot === null)!;
      for (const ship of harbour.update(s).sightings) {
        if (ship.place !== facilityKey(yard.port) || ship.stage !== 'berthed') continue;
        alongside++;
        expect(gap(ship.offset, yard.offset)).toBeLessThan(1.5);
      }
    }
    expect(alongside).toBeGreaterThan(0);
  });

  it('names every ship on the orbital chart at her own position, on a call too', () => {
    const { open } = deck();
    const harbour = open();
    const project = ([x, y]: Vec3) => ({ x: x / 40, y: -y / 40 });
    const named = new Map<string, { x: number; y: number }>();
    chartHarbour({} as CanvasRenderingContext2D, harbour, {
      host: 'earth',
      project,
      onChart: () => true,
      path() {},
      label(p, _text, _color, _gap, key) {
        named.set(key, p);
        return true;
      },
      resolved: true,
      close: true,
      ringKm: 7327,
    }).names();
    const calls = harbour.sightings.filter((seen) => seen.host === 'earth');
    expect(calls.some((seen) => seen.place)).toBe(true);
    for (const seen of calls) expect(named.get('traffic/' + seen.id)).toEqual(project(harbour.from(seen, 'earth')));
  });

  it('has the ships of the balance points on their runs, in the hulls that are on their pages', () => {
    const { runners } = deck(J2000, voyageSol).open().schedule;
    for (const id of pointShipIds)
      for (const name of pointNames[id] ?? [])
        expect(runners.find((runner) => runner.name === name)?.craft, name).toBe(id);
    // A name is one ship's, so that nobody gets a hull by accident.
    const named = runners.map((runner) => runner.name);
    expect(named.filter((name, i) => named.indexOf(name) !== i)).toEqual([]);
  });

  it('has the Still Watch at every balance point', () => {
    const { runners } = deck(J2000, voyageSol).open().schedule;
    for (const { id } of lagrangePoints) expect(musterAt(id, runners).police, id).toBeGreaterThan(0);
  });

  it('plans the same traffic whenever the deck is opened', () => {
    const { session, open } = deck();
    const early = open();
    session.advance(7_200);
    const s = session.snapshot();
    const late = open(s);
    const a = early.update(s).sightings,
      b = late.sightings;
    expect(b.map((ship) => ship.id + ':' + ship.label)).toEqual(a.map((ship) => ship.id + ':' + ship.label));
    for (const [i, ship] of a.entries()) expect(gap(ship.offset, b[i].offset), ship.id).toBeLessThan(1e-3);
  });

  it('draws a run from where the ship is to where it ends', () => {
    const { session, open } = deck();
    session.advance(3_600);
    const harbour = open();
    const moving = harbour.sightings.filter((ship) => !ship.place && ship.kind !== 'escort');
    expect(moving.length).toBeGreaterThan(5);
    for (const ship of moving) {
      const legs = harbour.legs(ship, ship.host)!;
      expect(legs.ahead.length).toBeGreaterThan(1);
      expect(gap(legs.ahead[0], ship.offset)).toBe(0);
      expect(gap(legs.astern.at(-1)!, ship.offset)).toBe(0);
      // The sampled track passes through her: the next point is no further than one step of it.
      const track = harbour.track(ship, ship.host)!;
      const step = Math.max(...track.points.slice(1).map((p, i) => gap(p, track.points[i])));
      expect(gap(legs.ahead[1], ship.offset)).toBeLessThanOrEqual(step * 1.001);
    }
    const run = harbour.sightings.find((ship) => ship.between && ship.kind !== 'escort')!;
    expect(harbour.solarTrack(run)!.points).toHaveLength(73);
  });
});

describe('the ships of the fleet on the Earth–Moon run', () => {
  const keys = fleetRuns.map(fleetKey);
  const named = (seen: Sighting) => fleetRuns.find((ship) => fleetKey(ship) === seen.id);

  it('sails each of them on the timetable, from a station at one world to a station at the other', () => {
    const harbour = deck().open();
    const ringKm = (host: string) => Math.hypot(...harbour.world.ringPoint(host, 0, 1));
    const met = new Map(keys.map((key) => [key, new Set<string>()]));
    let under = 0,
      steps = 0;
    // A step that shares no rhythm with an hour, so every stage of a call comes up.
    for (let time = 0; time < 8 * SECONDS_PER_DAY; time += 1_700, steps++) {
      const now = harbour.schedule.sightings(time).filter((seen) => keys.includes(seen.id));
      // Every one of them is somewhere at every moment, and in one place only.
      expect(now.map((seen) => seen.id).sort()).toEqual([...keys].sort());
      for (const seen of now) {
        const ship = named(seen)!;
        expect(seen).toMatchObject({ kind: 'capital', hull: ship.hull, name: ship.name });
        // She comes alongside nothing, so no word of hers is a berth's.
        expect(['Berthed', 'Docking', 'Undocking', 'Lining up']).not.toContain(seen.label.split(' · ')[0]);
        if (seen.between) {
          under++;
          met.get(seen.id)!.add('run');
          expect([...seen.between].sort()).toEqual(['earth', 'moon']);
        }
        if (seen.stage !== 'berthed') continue;
        met.get(seen.id)!.add('station/' + seen.host);
        expect(seen.label).toBe('On station · ' + (seen.host === 'earth' ? 'Earth' : 'Moon') + ' orbit');
        // The orbit her table gives her at that world, and no station of the port.
        const orbit = seen.host === ship.id ? ship.orbit : ship.run.orbit;
        expect(Math.hypot(...seen.offset) / ringKm(seen.host), ship.name).toBeCloseTo(orbit, 2);
        expect(seen.place).toMatch(new RegExp('^roads/' + seen.host + '/' + ship.unit + '/[01]$'));
      }
    }
    for (const [key, saw] of met) expect([...saw].sort(), key).toEqual(['run', 'station/earth', 'station/moon']);
    // There is nearly always one of them under way to look at: more than one, on the average.
    expect(under / steps).toBeGreaterThan(1.5);
  });

  it('shows a chart of either world the ships on station there or under way, and the way each is making', () => {
    const { session, open } = deck();
    const harbour = open();
    let under = 0,
      held = 0;
    for (let step = 0; step < 120; step++) {
      session.advance(1_500);
      const s = session.snapshot();
      harbour.update(s);
      const runs = harbour.sightings.filter((seen) => keys.includes(seen.id));
      for (const host of ['earth', 'moon']) {
        const seenFrom = harbour.fleet(host);
        // On station at the other world she is on that world's chart alone. Under way she is on both.
        expect(seenFrom.map((contact) => contact.seen.id).sort()).toEqual(
          runs
            .filter((seen) => seen.between || seen.host === host)
            .map((seen) => seen.id)
            .sort(),
        );
        const ring = s.orbitFor(host);
        for (const { ship, seen, offset, ahead } of seenFrom) {
          expect(fleetKey(ship)).toBe(seen.id);
          expect(gap(offset, harbour.from(seen, host))).toBe(0);
          const speed = Math.hypot(...ahead) / 20;
          if (seen.stage === 'berthed') {
            held++;
            // On station she circles the world at her orbit's own speed, and heads along it.
            const orbit = seen.host === ship.id ? ship.orbit : ship.run.orbit;
            const round = (2 * Math.PI * ring.radius) / ring.period / Math.sqrt(orbit);
            expect(speed / round, ship.name).toBeCloseTo(1, 1);
            const along = offset[0] * ahead[0] + offset[1] * ahead[1] + offset[2] * ahead[2];
            expect(Math.abs(along) / (Math.hypot(...offset) * Math.hypot(...ahead))).toBeLessThan(0.05);
          } else if (seen.between) {
            under++;
            expect(speed).toBeGreaterThan(0);
          }
        }
      }
      // No ship of the fleet is charted twice at a world, once from the ring and once from her run.
      for (const host of ['earth', 'moon']) {
        const ringed = fleetPositions(s, s.orbitFor(host)).map((p) => fleetKey(p.ship));
        for (const contact of harbour.fleet(host)) expect(ringed).not.toContain(contact.seen.id);
      }
    }
    expect(under).toBeGreaterThan(20);
    expect(held).toBeGreaterThan(20);
  });

  it('leaves a ship of the fleet to her hull’s model: a track and a name in her colour, clear of it, and no glyph', () => {
    const { session, open } = deck();
    const harbour = open();
    let run: Sighting | undefined;
    for (let step = 0; step < 200 && !run; step++) {
      session.advance(900);
      run = harbour.update(session.snapshot()).sightings.find((seen) => seen.hull && seen.between);
    }
    expect(run).toBeDefined();
    const project = ([x, y]: Vec3) => ({ x: x / 400, y: -y / 400 });
    const at = project(harbour.from(run!, 'earth'));
    const drawn = (hulls?: Map<string, { size: number; color: string }>, near = false) => {
      const names = new Map<string, { gap: number; color: string }>();
      const paths: string[] = [];
      const glyphs: { x: number; y: number }[] = [];
      const noop = () => {};
      // The glyph of a ship is drawn about her own position.
      const ctx = new Proxy({ translate: (x: number, y: number) => glyphs.push({ x, y }) } as Record<string, unknown>, {
        get: (target, key: string) => target[key] ?? noop,
      }) as unknown as CanvasRenderingContext2D;
      const chart = chartHarbour(ctx, harbour, {
        host: 'earth',
        project,
        onChart: () => true,
        path(_points, color) {
          paths.push(color);
        },
        label(_p, _text, color, gap, key) {
          names.set(key, { gap, color });
          return true;
        },
        // Too wide a chart to show the ring, unless it is a near one: only what is clear of it is drawn.
        resolved: near,
        close: near,
        ringKm: 13_700,
        hulls,
      });
      chart.marks();
      chart.names();
      return { names, paths, glyphs };
    };
    const key = 'traffic/' + run!.id;
    const marked = drawn(new Map([[run!.id, { size: 40, color: '#abcdef' }]]));
    expect(marked.names.get(key)).toEqual({ gap: 40 * 0.61 + 6, color: '#abcdef' });
    expect(marked.paths).toContain('#abcdef5c');
    expect(marked.glyphs).not.toContainEqual(at);
    // The chart has a marker for her alone. The rest of the fleet's runs are left off it.
    for (const seen of harbour.sightings)
      if (seen.hull && seen.id !== run!.id) expect(marked.names.has('traffic/' + seen.id), seen.name).toBe(false);
    expect([...drawn(new Map()).names.keys()].filter((name) => name.startsWith('traffic/fleet/'))).toEqual([]);
    // A chart that draws no models gives her the glyph of a ship of the fleet.
    const flat = drawn(undefined, true);
    expect(flat.names.get(key)?.gap).toBe(9);
    expect(flat.glyphs).toContainEqual(at);
  });
});

describe('who keeps the peace, and where', () => {
  const forces: Record<string, Force> = { police: 'police', pirate: 'pirate' };

  // In 2000 Jupiter and Saturn lay on one side of the Sun. By 2027 they lie
  // far apart, and a straight run between them would cut through the belt.
  it.each([J2000, J2000 + 9860])(
    'keeps every cutter and raider inside the zones that allow her, from JD %d',
    (epoch) => {
      const { open } = deck(epoch);
      const harbour = open();
      const met = new Set<string>();
      // A step that shares no rhythm with a day, so every stage of a call comes up.
      for (let time = 0; time < 730 * SECONDS_PER_DAY; time += 5.37 * SECONDS_PER_DAY) {
        for (const seen of harbour.schedule.sightings(time)) {
          const force = forces[seen.kind];
          if (!force) continue;
          const centre = harbour.world.centre(seen.host, time);
          const au = Math.hypot(...seen.offset.map((x, i) => x + centre[i])) / AU_KM;
          expect(Number.isFinite(au), seen.name).toBe(true);
          const zone = zoneAt(au);
          expect(zones[zone].forces, seen.name + ' in ' + zone + ' at ' + au.toFixed(2) + ' AU').toContain(force);
          // No raider ever comes inside the belt, or leaves the world she prowls.
          if (force === 'pirate') {
            expect(au, seen.name).toBeGreaterThan(zones.frontier.reach);
            expect(seen.between, seen.name).toBeUndefined();
          }
          met.add(seen.kind + '/' + zone);
        }
      }
      expect([...met].sort()).toEqual(['pirate/reaches', 'police/core', 'police/reaches']);
    },
  );

  it('musters police at the inner worlds, raiders at the giants and the Jung in the deep', () => {
    const harbour = deck().open();
    const state = (id: string) => standing(harbour.muster(id));
    for (const id of ['earth', 'moon', 'mars', 'venus']) {
      expect(harbour.muster(id).pirate, id).toBeUndefined();
      expect(harbour.muster(id).hostile, id).toBeUndefined();
      expect(state(id), id).toBe('secure');
    }
    expect(harbour.muster('earth')).toEqual({ police: 5 });
    expect(harbour.muster('jupiter')).toEqual({ police: 1, pirate: 2 });
    expect(state('jupiter')).toBe('contested');
    expect(harbour.muster('saturn')).toEqual({ pirate: 3 });
    expect(state('saturn')).toBe('lawless');
    expect(state('mercury')).toBe('unwatched');
    // The battle line and its platform off Neptune, the pickets at Uranus.
    expect(harbour.muster('neptune')).toEqual({ hostile: 13 });
    expect(harbour.muster('uranus')).toEqual({ hostile: 4 });
    expect(state('neptune')).toBe('hostile');
  });

  it('says a raider prowls and lies up, where a cutter patrols and berths', () => {
    const harbour = deck().open();
    const said = { police: new Set<string>(), pirate: new Set<string>() };
    for (let time = 0; time < 12 * SECONDS_PER_DAY; time += 1700)
      for (const seen of harbour.schedule.sightings(time))
        if (seen.kind === 'police' || seen.kind === 'pirate') said[seen.kind].add(seen.label.split(' · ')[0]);
    expect(said.pirate).toContain('Prowling');
    expect(said.pirate).toContain('Lying up');
    expect(said.pirate).not.toContain('Patrol');
    expect(said.pirate).not.toContain('Berthed');
    expect(said.police).toContain('Patrol');
    expect(said.police).toContain('Berthed');
    // A raider lies up only at a haven, never at a station of the port.
    for (const seen of harbour.schedule.sightings(3 * SECONDS_PER_DAY))
      if (seen.kind === 'pirate' && seen.place) expect(seen.place).toMatch(/^haven\//);
  });
});

describe('traffic at the balance points', () => {
  it('works every way station, and leaves the other ships as they were', () => {
    const plain = deck().open();
    const { session, open } = deck(J2000, voyageSol);
    const harbour = open();
    const before = plain.schedule.runners.map((runner) => runner.id);
    expect(harbour.schedule.runners.slice(0, before.length).map((runner) => runner.id)).toEqual(before);
    expect(plain.world.hosts.some((host) => host.id.includes('-l'))).toBe(false);
    for (const seen of plain.sightings) expect(harbour.sightings).toContainEqual(seen);
    const met = new Set<string>();
    for (let step = 0; step < 24; step++) {
      session.advance(1800);
      for (const seen of harbour.update(session.snapshot()).sightings) {
        const at = [seen.host, ...(seen.between ?? [])].filter((id) => lagrangePoints.some((p) => p.id === id));
        if (!at.length) continue;
        for (const id of at) met.add(id);
        expect(seen.offset.every(Number.isFinite), seen.id).toBe(true);
        // On a call she keeps near the ring of berths, 24 km across the middle.
        if (!seen.between) expect(Math.hypot(...seen.offset), seen.id).toBeLessThan(80);
      }
    }
    expect([...met].sort()).toEqual(lagrangePoints.map((p) => p.id).sort());
  });
});
