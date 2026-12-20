import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { sol } from '../data/sol';
import { J2000 } from '../lib/astro/constants';
import { Attitude } from '../lib/flight/attitude';
import { planCourse } from '../lib/flight/navigation';
import { advanceCourse, elapsedAt, playback, secondsAt } from '../lib/flight/playback';
import { shipStep } from '../lib/flight/ship-playback';
import { FlightSimulation, orient } from '../lib/flight/simulation';
import { dockingCue, flipCue, flipProgress, flipShot, overheadPose, TransitCamera } from './ship-transit';

describe.each(['moon', 'mars'])('Vega in transit to %s', (target) => {
  const ship = new FlightSimulation(sol, 'earth', J2000);
  const c = planCourse(sol, ship.order(target, 1));
  const shot = flipShot(c);

  it('rehearses the final kilometre in twelve seconds without advancing the live clock', () => {
    const start = elapsedAt(c, dockingCue(c) * playback(c).total);
    expect(start).toBeGreaterThan(c.brake);
    expect(start).toBeLessThan(c.arrival);
    for (const hz of [24, 60, 120]) {
      let t = start;
      for (let i = 0; i < 12 * hz - 1; i++) t = advanceCourse(c, t, shipStep(c, t, 1 / hz, true));
      expect(t).toBeLessThan(c.arrival);
      t = advanceCourse(c, t, shipStep(c, t, 1 / hz, true));
      expect(t).toBeCloseTo(c.arrival, 3);
    }
    expect(ship.state.elapsed).toBe(0);
  });

  it('keeps the overhead hull level and on its bearing throughout the turn', () => {
    const attitude = new Attitude(0);
    const q = new Quaternion();
    for (let i = 0; i <= 40; i++) {
      const t = c.flip + ((c.brake - c.flip) * i) / 40;
      orient(attitude, c, t);
      const original = attitude.orientation.clone();
      overheadPose(attitude.heading, q);
      const nose = new Vector3(1, 0, 0).applyQuaternion(q);
      expect(nose.x).toBeCloseTo(Math.cos(attitude.heading));
      expect(nose.y).toBeCloseTo(Math.sin(attitude.heading));
      expect(nose.z).toBeCloseTo(0);
      expect(new Vector3(0, 0, 1).applyQuaternion(q).z).toBeCloseTo(1);
      expect(attitude.orientation.equals(original)).toBe(true);
    }
  });

  it('frames the physical flip broadside and holds the camera through ignition', () => {
    const camera = new TransitCamera();
    const attitude = new Attitude(0);
    for (let i = 0; i <= 40; i++) {
      const t = c.flip + ((c.brake - c.flip) * i) / 40;
      camera.frame(c, t, new Quaternion(), false);
      expect(camera.orientation.angleTo(shot.broadside)).toBeLessThan(1e-6);
      orient(attitude, c, t);
      const screen = attitude.forward.applyQuaternion(camera.orientation.clone().invert());
      expect(Math.hypot(screen.x, screen.y)).toBeGreaterThan(0.95);
      expect(flipProgress(c, t)).toBeCloseTo(i / 40);
    }
    expect(shot.angle).toBeGreaterThan(0);
    expect(shot.angle).toBeLessThanOrEqual(180);
  });

  it.each([24, 60, 120])('gives the preview a ten-second turn at %i Hz without moving the live clock', (hz) => {
    const original = ship.state.elapsed;
    const start = flipCue(c) * playback(c).total;
    expect(start).toBeCloseTo(shot.start - 1.6);
    let elapsed = elapsedAt(c, start);
    for (let i = 0; i < hz * 12; i++) elapsed = advanceCourse(c, elapsed, shipStep(c, elapsed, 1 / hz, true));
    expect(secondsAt(c, elapsed)).toBeCloseTo(shot.end + 0.4, 5);
    expect(ship.state.elapsed).toBe(original);
    expect(advanceCourse(c, c.flip, shot.end - shot.start)).toBeCloseTo(c.brake);
  });

  it('keeps a fixed framing in reduced motion and can seek back to any shot', () => {
    const camera = new TransitCamera();
    const end = new Quaternion();
    camera.frame(c, c.cutoff, end, false);
    const coast = camera.orientation.clone();
    for (const t of [c.departure, c.cutoff, c.flip, c.brake, c.arrival]) {
      camera.frame(c, t, end, true);
      expect(camera.orientation.angleTo(shot.broadside)).toBeLessThan(1e-6);
    }
    camera.frame(c, c.cutoff, end, false);
    expect(camera.orientation.angleTo(coast)).toBeLessThan(1e-6);
  });
});
