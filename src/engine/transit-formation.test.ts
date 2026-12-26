import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { sol } from '../data/sol';
import { J2000 } from '../lib/astro/constants';
import { planCourse, sampleCourse } from '../lib/flight/navigation';
import { FlightSimulation } from '../lib/flight/simulation';
import { coursePose, courseTurn } from '../lib/flight/steering';
import { formations, stations, type Station } from '../lib/story/formations';
import { squadrons } from './capital-table';
import { screenDirection, transitAngle } from './ship-transit';
import { forceFix, formationInSight, taskForce } from './task-force';
import { formationFlight } from './transit-formation';

describe.each(['moon', 'mars'])('Admiral formation to %s', (target) => {
  const ship = new FlightSimulation(sol, 'earth', J2000);
  const c = planCourse(sol, ship.order(target, 1));
  const mid = (c.flip + c.brake) / 2;
  const coast = (c.cutoff + c.flip) / 2;
  const at = (time: number, station: Station) => formationFlight(c, time)!(station, formations.screen.posts[station]);

  it('holds a physical station while the ships slew independently, all aligned by ignition', () => {
    const swept = stations.map((station) => {
      const first = at(c.flip, station);
      const during = at(mid, station);
      const last = at(c.brake, station);
      expect(during.offset).toEqual(first.offset);
      expect(last.offset).toEqual(first.offset);
      expect(last.pose.angleTo(coursePose(c, c.brake, new Quaternion()))).toBeLessThan(1e-6);
      return during.pose.angleTo(courseTurn(c).start);
    });
    for (let i = 1; i < swept.length; i++) expect(swept[i - 1]).toBeGreaterThan(swept[i]);
    expect(ship.state.elapsed).toBe(0);
  });

  it('can seek backwards without carrying over the last frame or changing the solved course', () => {
    const first = at(coast, 'van');
    const before = coursePose(c, mid, new Quaternion());
    at(c.arrival, 'port');
    at(mid, 'rear');
    expect(at(coast, 'van')).toEqual(first);
    expect(coursePose(c, mid, new Quaternion())).toEqual(before);
    expect(formationFlight(c, c.arrival + 1)).toBeUndefined();
    expect(formationFlight(c, c.departure - 1)).toBeUndefined();
  });

  it('keeps separation in every formation and eases back to the assigned posts', () => {
    for (const { posts } of Object.values(formations)) {
      for (const time of [c.departure, c.cutoff, coast, mid, c.brake, c.arrival]) {
        const flight = formationFlight(c, time)!;
        const positions = [new Vector3()];
        for (const station of stations) {
          const post = posts[station];
          const { offset, pose } = flight(station, post);
          const world = new Vector3(...offset);
          expect(pose.length()).toBeCloseTo(1);
          if (time === c.departure || time === c.arrival) expect(world.length()).toBeCloseTo(Math.hypot(...post));
          for (const other of positions) expect(world.distanceTo(other)).toBeGreaterThan(3800);
          positions.push(world);
        }
      }
    }
  });

  it('puts the orbital fix and the local model on the same side of Aurora during a flip', () => {
    const state = sampleCourse(c, mid);
    const force = taskForce({
      formation: 'screen',
      ships: [{ id: 'shackleton', station: 'van', duty: { kind: 'form' }, hull: 100, mended: 0 }],
    }, 'earth', state, c)!;
    const ring = { host: { id: 'earth' }, position: state.position, velocity: state.velocity, period: 7200, slots: [] };
    const contact = forceFix(force, squadrons.find((h) => h.unit === 'shackleton')!, ring, mid)!;
    const screen = formationInSight(force, mid)[0].flight!;
    expect(contact.attitude).toEqual(screen.pose);
    contact.offset.forEach((value, i) => expect(value * 1000).toBeCloseTo(screen.offset[i], 6));
  });

  it('keeps the tracking shot steady during a flip and reduced motion stationary on the coast', () => {
    for (const aspect of [0.55, 1.8]) {
      const angle = transitAngle(c, c.flip, aspect, false, false);
      expect(transitAngle(c, mid, aspect, false, false)).toEqual(angle);
      expect(transitAngle(c, c.brake, aspect, false, false)).toEqual(angle);
      expect(transitAngle(c, c.cutoff, aspect, false, true)).toEqual(angle);
      const v = courseTurn(c).entry;
      const p = screenDirection(Math.atan2(v.y, v.x), Math.asin(v.z), angle.azimuth, angle.polar);
      expect(p.x).toBeGreaterThan(0);
      expect(aspect > 1 ? p.x : -p.y).toBeGreaterThan(0.5);
    }
  });
});
