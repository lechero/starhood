import { describe, expect, it } from 'vitest';
import { TAU } from '../astro/constants';
import type { Vec3 } from '../astro/kepler';
import { flightSeconds } from '../world/forces';
import type { Circle } from './track';
import {
  callStages,
  ops,
  runShare,
  stationBoats,
  TrafficSchedule,
  type Host,
  type Place,
  type Runner,
  type Sighting,
  type TrafficWorld,
} from './traffic';

// A world with a ring like Earth's and a moon that circles it once in 27 days.
const circle = (radius: number, angle: number): Circle => ({ kind: 'circle', from: 0, radius, angle });
const place = (id: string, radius: number, angle: number, extra: Partial<Place> = {}): Place => ({
  id,
  name: id.toUpperCase(),
  circle: circle(radius, angle),
  berth: 600,
  ...extra,
});
const home: Host = {
  id: 'home',
  name: 'Home',
  period: 15_950,
  places: [
    ...Array.from({ length: 8 }, (_, slot) => place('ring-' + slot, 1, (TAU * slot) / 8)),
    ...Array.from({ length: 4 }, (_, i) => place('pier-' + i, 1.41, 0.4 + (TAU * i) / 4)),
    place('rock', 1.55, 0.68),
    place('yard', 1, 2.2, { lifted: true }),
  ],
};
const moon: Host = {
  id: 'moon',
  name: 'Moon',
  period: 9_400,
  places: Array.from({ length: 8 }, (_, slot) => place('port-' + slot, 1, (TAU * slot) / 8)),
};
const ringKm = { home: 13_700, moon: 3_740 };
const month = 27.3 * 86_400;
const world: TrafficWorld = {
  hosts: [home, moon],
  centre: (host, time) =>
    host === 'home'
      ? [150e6, 0, 0]
      : [150e6 + 384_000 * Math.cos((TAU * time) / month), 384_000 * Math.sin((TAU * time) / month), 0],
  // The moon's ring is tipped, so nothing here relies on one shared plane.
  ringPoint: (host, angle, radius) => {
    const km = ringKm[host as 'home' | 'moon'] * radius;
    const x = km * Math.cos(angle),
      y = km * Math.sin(angle);
    return host === 'home' ? [x, y, 0] : [x, y * Math.cos(0.4), y * Math.sin(0.4)];
  },
  // The yard circles in a plane tipped 23 degrees from the ring's.
  lift: (_host, _place, time) => {
    const angle = 2.2 + (TAU * time) / 15_950;
    const y = 13_700 * Math.sin(angle);
    return [0, y * (Math.cos(0.41) - 1), y * Math.sin(0.41)];
  },
};
const rings = home.places.filter((p) => p.id.startsWith('ring')).map((p) => p.id);
const piers = home.places.filter((p) => p.id.startsWith('pier')).map((p) => p.id);
const ports = moon.places.map((p) => p.id);
const runners: Runner[] = [
  {
    id: 'wren',
    name: 'Wren',
    kind: 'shuttle',
    home: ['home', 'yard'],
    calls: { home: ['yard', ...rings, ...piers, 'rock'] },
    dwell: [600, 1500],
    age: 9_000,
  },
  {
    id: 'tern',
    name: 'Tern',
    kind: 'shuttle',
    home: ['home', 'ring-2'],
    calls: { home: rings },
    dwell: [300, 900],
    age: 2_000,
  },
  {
    id: 'ore',
    name: 'Calder Vale',
    kind: 'freighter',
    home: ['home', 'pier-1'],
    calls: { home: [...piers, 'rock', 'ring-4'] },
    dwell: [900, 3600],
    age: 30_000,
  },
  {
    id: 'guard',
    name: 'Picket',
    kind: 'patrol',
    count: 2,
    home: ['home', 'ring-6'],
    calls: { home: ['ring-6'] },
    dwell: [600, 900],
    sweep: 3,
    age: 5_000,
  },
  {
    id: 'ferry',
    name: 'Brightwater',
    kind: 'freighter',
    home: ['home', 'pier-2'],
    calls: { home: piers, moon: ports },
    dwell: [1800, 5400],
    drive: 1,
    age: 60_000,
  },
  {
    id: 'cover',
    name: 'Escort',
    kind: 'escort',
    count: 2,
    home: ['home', 'pier-2'],
    calls: {},
    dwell: [0, 0],
    lead: 'ferry',
    age: 0,
  },
];
const fresh = () => new TrafficSchedule(world, runners);
const sun = (schedule: TrafficSchedule, seen: Sighting, time: number): Vec3 => {
  const centre = schedule.world.centre(seen.host, time);
  return [centre[0] + seen.offset[0], centre[1] + seen.offset[1], centre[2] + seen.offset[2]];
};
const gap = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const day = 86_400;

describe('the traffic schedule', () => {
  it('gives the same picture for the same clock time, whatever was asked before', () => {
    const steady = fresh();
    const times = [0, 37, 3_600, 40_000, 2.5 * day, 9 * day];
    const walked = times.map((time) => steady.sightings(time));
    // Far ahead first, then back: the long watch drops old calls and plans them again.
    const jumpy = fresh();
    jumpy.sightings(400 * day);
    for (const [i, time] of [...times.entries()].reverse()) expect(jumpy.sightings(time)).toEqual(walked[i]);
    expect(steady.sightings(3_600)).toEqual(walked[2]);
  });

  it('plans ahead in slices, and nobody can tell', () => {
    const time = 300 * day,
      whole = fresh(),
      sliced = fresh();
    expect(sliced.ahead(time, 0)).toBe(false);
    // She is asked for before the slices are through, and after.
    expect(sliced.sighting('wren', time)).toEqual(whole.sighting('wren', time));
    let slices = 1;
    while (!sliced.ahead(time, 0)) expect(++slices).toBeLessThan(20_000);
    expect(slices).toBeGreaterThan(20);
    expect(sliced.sightings(time)).toEqual(whole.sightings(time));
    // An hour on there is nothing to do. After a long skip there is.
    expect(sliced.ahead(time + 3_600, 0)).toBe(true);
    expect(sliced.ahead(time + 60 * day, 0)).toBe(false);
    expect(sliced.sightings(time + 60 * day)).toEqual(fresh().sightings(time + 60 * day));
  });

  it('holds every ship still while the clock is held', () => {
    const schedule = fresh();
    expect(schedule.sightings(5_000)).toEqual(schedule.sightings(5_000));
  });

  it('opens on a working port: ships alongside, on a call and under way at once', () => {
    const schedule = fresh();
    // Over a day the port is never all in one state.
    const busy = new Set<string>();
    for (let time = 0; time < day; time += 600) {
      const seen = schedule.sightings(time).filter((s) => s.kind !== 'escort');
      const alongside = seen.filter((s) => s.stage === 'berthed').length;
      const underWay = seen.filter((s) => !s.place).length;
      if (alongside && underWay) busy.add('mixed');
      for (const s of seen) busy.add(s.stage);
    }
    expect(busy).toContain('mixed');
    for (const stage of callStages) expect(busy).toContain(stage);
    expect(busy).toContain('en-route');
    expect(busy).toContain('patrol');
  });

  it('takes a call through its stages in order', () => {
    const schedule = fresh();
    for (const id of ['wren', 'tern', 'ore', 'ferry']) {
      const stages: string[] = [];
      for (let time = 0; time < 4 * day; time += 20) {
        const { stage } = schedule.sighting(id, time);
        if (stages.at(-1) !== stage) stages.push(stage);
      }
      const cycle = ['en-route', ...callStages];
      // Start at the first whole run, then every stage follows the one before it.
      const start = stages.indexOf('en-route');
      expect(start).toBeGreaterThanOrEqual(0);
      const run = stages.slice(start);
      expect(run.length).toBeGreaterThan(cycle.length);
      run.forEach((stage, i) => expect(stage).toBe(cycle[i % cycle.length]));
    }
  });

  it('brings a ship in to her berth and holds her there', () => {
    const schedule = fresh();
    let time = 0;
    while (schedule.sighting('wren', time).stage !== 'lining-up') time += 10;
    const start = schedule.sighting('wren', time);
    // Find where the stage began, to the second.
    while (schedule.sighting('wren', time - 1).stage === 'lining-up') time -= 1;
    const from = time;
    const rho = (at: number) => schedule.sighting('wren', at).berth!.rho;
    for (let at = from; at < from + ops.lineUp + ops.closeIn; at += 5) expect(rho(at + 5)).toBeLessThanOrEqual(rho(at));
    const berthed = schedule.sighting('wren', from + ops.lineUp + ops.closeIn + 1);
    expect(berthed.stage).toBe('berthed');
    expect(berthed.place).toBe(start.place);
    expect(berthed.berth!.rho).toBeLessThan(1000);
    expect(berthed.noseIn).toBe(true);
    // She closes slowly at the end: under two metres a second over the last ten seconds.
    const last = from + ops.lineUp + ops.closeIn;
    expect(rho(last - 10) - rho(last)).toBeLessThan(20);
  });

  it('never puts a ship in two places at once', () => {
    const schedule = fresh();
    for (const runner of runners) {
      let before = sun(schedule, schedule.sighting(runner.id, 0), 0);
      let worst = 0;
      for (let time = 2; time < 3 * day; time += 2) {
        const now = sun(schedule, schedule.sighting(runner.id, time), time);
        worst = Math.max(worst, gap(before, now));
        before = now;
      }
      // No leg ends anywhere but where the next begins: at most orbital speed over two seconds.
      expect(worst, runner.id).toBeLessThan(runner.calls.moon ? 60 : 40);
    }
  });

  it('plans one leg after another with no gap and no overlap', () => {
    const schedule = fresh();
    for (const runner of runners.filter((r) => !r.lead)) {
      let leg = schedule.segment(runner.id, 0);
      for (let i = 0; i < 12; i++) {
        const next = schedule.segment(runner.id, leg.until);
        expect(next.from).toBe(leg.until);
        expect(next.until).toBeGreaterThan(next.from);
        expect(next.kind === 'visit').not.toBe(leg.kind === 'visit');
        leg = next;
      }
    }
  });

  it('gives every ship a berth of her own, so two never lie in one', () => {
    const schedule = fresh();
    const taken = runners.filter((r) => !r.lead && r.calls.home).map((r) => schedule.berthOf(r.id, 'home'));
    expect(new Set(taken.map((b) => b.lane + ':' + b.rank)).size).toBe(taken.length);
    let together = 0;
    for (let time = 0; time < 6 * day; time += 300) {
      const alongside = schedule.sightings(time).filter((s) => s.stage === 'berthed');
      for (const a of alongside)
        for (const b of alongside) {
          if (a.id >= b.id || a.place !== b.place) continue;
          together++;
          expect(gap(a.offset, b.offset)).toBeGreaterThan(0.1);
        }
    }
    expect(together).toBeGreaterThan(0);
  });

  it('meets the berth it transfers to', () => {
    const schedule = fresh();
    for (const id of ['wren', 'ore', 'tern']) {
      let leg = schedule.segment(id, 0);
      for (let i = 0; i < 8; i++, leg = schedule.segment(id, leg.until)) {
        if (leg.kind !== 'hop') continue;
        // A second before the end she is at the inbound gate: 12 km out, and closing.
        const seen = schedule.sighting(id, leg.until - 1);
        const call = schedule.sighting(id, leg.until + ops.lineUp + ops.closeIn);
        expect(call.place).toBe(leg.target);
        expect(
          gap(sun(schedule, seen, leg.until - 1), sun(schedule, call, leg.until + ops.lineUp + ops.closeIn)),
        ).toBeLessThan(8 * (ops.lineUp + ops.closeIn) + 14);
      }
    }
  });

  it('flies a patrol out and back to its own berth', () => {
    const schedule = fresh();
    let leg = schedule.segment('guard', 0);
    while (leg.kind !== 'hop') leg = schedule.segment('guard', leg.until);
    expect(leg.origin).toBe(leg.target);
    // Three laps, each a third longer than the ring's turn.
    expect(leg.until - leg.from).toBeCloseTo(4 * home.period, 3);
    const middle = schedule.sighting('guard', (leg.from + leg.until) / 2);
    expect(middle.stage).toBe('patrol');
    expect(middle.label).toBe('Patrol · Home orbit');
  });

  it('runs between worlds in the planner’s own flight time', () => {
    const schedule = fresh();
    let leg = schedule.segment('ferry', 0);
    while (leg.kind !== 'transit') leg = schedule.segment('ferry', leg.until);
    const a = world.centre('home', leg.from),
      b = world.centre('moon', leg.from);
    const flight = flightSeconds(gap(a, b), 1);
    // She may ease the run by less than one turn of the far ring to meet her berth.
    expect(leg.until - leg.from).toBeGreaterThanOrEqual(flight);
    expect(leg.until - leg.from).toBeLessThan(flight + moon.period);
    const half = schedule.sighting('ferry', (leg.from + leg.until) / 2);
    expect(half.stage).toBe('en-route');
    expect(half.label).toBe(leg.target[0] === 'moon' ? 'En route · Moon' : 'En route · Home');
    // Halfway there she is between the two worlds, not at either.
    const from = gap(
      sun(schedule, half, (leg.from + leg.until) / 2),
      world.centre(leg.origin[0], (leg.from + leg.until) / 2),
    );
    expect(from).toBeGreaterThan(150_000);
    expect(from).toBeLessThan(250_000);
  });

  it('keeps a run between worlds clear of both of them', () => {
    const schedule = fresh();
    let leg = schedule.segment('ferry', 0);
    for (let n = 0; n < 4; leg = schedule.segment('ferry', leg.until)) {
      if (leg.kind !== 'transit') continue;
      n++;
      for (let i = 0; i <= 400; i++) {
        const time = leg.from + ((leg.until - leg.from) * i) / 400;
        const at = sun(schedule, schedule.sighting('ferry', Math.min(time, leg.until - 1e-3)), time);
        // Inside neither world's ring: the path never cuts through a planet.
        expect(gap(at, world.centre('home', time))).toBeGreaterThan(0.97 * ringKm.home);
        expect(gap(at, world.centre('moon', time))).toBeGreaterThan(0.97 * ringKm.moon);
      }
    }
  });

  it('draws the rest of a run from where the ship is to where it ends', () => {
    const schedule = fresh();
    let leg = schedule.segment('ferry', 0);
    while (leg.kind !== 'transit') leg = schedule.segment('ferry', leg.until);
    const time = leg.from + 0.3 * (leg.until - leg.from);
    const seen = schedule.sighting('ferry', time);
    const course = schedule.course('ferry', time, seen.host);
    expect(course).toHaveLength(33);
    expect(gap(course[0], seen.offset)).toBeLessThan(1e-6);
    // Drawn from the far world it ends at its ring.
    const far = schedule.course('ferry', time, leg.target[0]);
    expect(Math.hypot(...far.at(-1)!)).toBeLessThan(ringKm[leg.target[0] as 'home' | 'moon'] + 20);
    expect(schedule.course('ferry', schedule.segment('ferry', leg.until).from + 5, 'home')).toEqual([]);
  });

  it('flies an escort with her leader and stands her off while the leader is alongside', () => {
    const schedule = fresh();
    const stages = new Set<string>();
    for (let time = 0; time < 5 * day; time += 300) {
      const lead = schedule.sighting('ferry', time),
        escort = schedule.sighting('cover', time);
      stages.add(escort.stage);
      expect(escort.count).toBe(2);
      if (lead.place) {
        expect(escort.stage).toBe('holding');
        expect(escort.label).toBe('Holding · ' + lead.label.split(' · ')[1]);
        expect(gap(sun(schedule, escort, time), sun(schedule, lead, time))).toBeLessThan(16);
      } else {
        expect(escort.label).toBe('Escorting · Brightwater');
        expect(escort.offset).toEqual(lead.offset);
      }
    }
    expect([...stages].sort()).toEqual(['escorting', 'holding']);
  });

  it('says what each ship is doing', () => {
    const schedule = fresh();
    const labels = new Set<string>();
    for (let time = 0; time < 2 * day; time += 60)
      for (const s of schedule.sightings(time)) labels.add(s.label.split(' · ')[0]);
    expect([...labels].sort()).toEqual(
      [
        'Approaching',
        'Berthed',
        'Departing',
        'Docking',
        'En route',
        'Escorting',
        'Holding',
        'Lining up',
        'Patrol',
        'Undocking',
      ].sort(),
    );
    let time = 0;
    while (!schedule.sightings(time).some((s) => s.place)) time += 60;
    const call = schedule.sightings(time).find((s) => s.place)!;
    expect(call.label).toMatch(/^[A-Z][a-z ]+ · [A-Z0-9-]+$/);
  });
});

describe('a ship of the fleet on the timetable', () => {
  // She keeps a station in orbit at each world: one of two points half a turn apart, with no berth to come alongside.
  const roads = (id: string, radius: number, angle: number) =>
    [0, 1].map((half) => place(id + '-' + half, radius, angle + half * Math.PI, { berth: 0 }));
  const fleetWorld: TrafficWorld = {
    ...world,
    hosts: [
      { ...home, places: [...home.places, ...roads('roads', 1.71, 0.4)] },
      { ...moon, places: [...moon.places, ...roads('hold', 1.28, 2.2)] },
    ],
  };
  const tender: Runner = {
    id: 'fleet/tender',
    name: 'Tender',
    kind: 'capital',
    hull: 'wayfarer',
    home: ['home', 'roads-0'],
    calls: { home: ['roads-0', 'roads-1'], moon: ['hold-0', 'hold-1'] },
    dwell: [3 * 3600, 7 * 3600],
    drive: 1,
    age: 12 * 3600,
  };

  it('takes and keeps a station where a workboat docks and berths, and carries her class with her', () => {
    const schedule = new TrafficSchedule(fleetWorld, [...runners, tender]);
    const words = new Set<string>();
    const hosts = new Set<string>();
    let under = 0,
      steps = 0;
    for (let time = 0; time < 6 * day; time += 240, steps++) {
      const seen = schedule.sighting('fleet/tender', time);
      expect(seen.hull).toBe('wayfarer');
      words.add(seen.label.split(' · ')[0]);
      if (seen.stage === 'berthed') {
        hosts.add(seen.host);
        expect(seen.label).toMatch(/^On station · (ROADS|HOLD)-[01]$/);
        // On station she is on her orbit, and nowhere near a pier.
        const out = seen.host === 'home' ? 1.71 : 1.28;
        expect(Math.hypot(...seen.offset) / ringKm[seen.host as 'home' | 'moon']).toBeCloseTo(out, 3);
      }
      if (seen.between) under++;
    }
    expect([...hosts].sort()).toEqual(['home', 'moon']);
    expect([...words].sort()).toEqual(
      ['Approaching', 'Departing', 'En route', 'Leaving station', 'On station', 'Taking station'].sort(),
    );
    // She spends most of her time under way between the two.
    expect(under / steps).toBeGreaterThan(0.5);
    // A workboat's words are her own still, and she has no class to carry.
    const ferry = schedule.sightings(0).find((s) => s.id === 'ferry')!;
    expect(ferry.hull).toBeUndefined();
    expect(ferry.label.split(' · ')[0]).not.toMatch(/station/);
  });
});

describe('the share of a run made good', () => {
  it('builds, holds and sheds speed between the ends', () => {
    expect(runShare(0, 0.1)).toBe(0);
    expect(runShare(1, 0.1)).toBeCloseTo(1, 12);
    expect(runShare(0.5, 0.1)).toBeCloseTo(0.5, 12);
    let before = 0;
    for (let u = 0.01; u <= 1; u += 0.01) {
      const now = runShare(u, 0.1);
      expect(now).toBeGreaterThan(before);
      before = now;
    }
    // Slow off the berth: a tenth of the burn makes a hundredth of its distance.
    expect(runShare(0.01, 0.1)).toBeLessThan(runShare(0.1, 0.1) / 50);
  });
});

describe('a station’s own boats', () => {
  const yard = home.places.find((p) => p.id === 'yard')!;

  it('are the same at the same clock time and never leave the station', () => {
    expect(stationBoats(yard, 1234.5)).toEqual(stationBoats(yard, 1234.5));
    const kinds = new Set<string>();
    for (let time = 0; time < 3_000; time += 7)
      for (const boat of stationBoats(yard, time)) {
        kinds.add(boat.kind);
        expect(Math.hypot(boat.berth.rho, boat.berth.up)).toBeLessThan(3_000);
        expect(boat.berth.rho).toBeGreaterThan(yard.berth);
        expect(boat.label.endsWith(' · YARD')).toBe(true);
      }
    expect([...kinds].sort()).toEqual(['courier', 'patrol', 'tug']);
  });

  it('move a little every second and never jump', () => {
    for (const p of [yard, home.places[0], home.places[9]]) {
      const cyl = (time: number) =>
        stationBoats(p, time).map(({ berth }) => [
          berth.rho * Math.cos(berth.phi),
          berth.rho * Math.sin(berth.phi),
          berth.up,
        ]);
      let before = cyl(0);
      let moved = 0;
      for (let time = 1; time < 2_000; time += 1) {
        const now = cyl(time);
        now.forEach((at, i) => {
          const step = Math.hypot(at[0] - before[i][0], at[1] - before[i][1], at[2] - before[i][2]);
          expect(step).toBeLessThan(80);
          moved += step;
        });
        before = now;
      }
      expect(moved).toBeGreaterThan(1_000);
    }
  });

  it('keep a guard flight for a yard only', () => {
    expect(stationBoats(home.places[0], 0).some((boat) => boat.kind === 'patrol')).toBe(false);
    expect(stationBoats(yard, 0).filter((boat) => boat.kind === 'patrol')).toHaveLength(1);
  });
});
