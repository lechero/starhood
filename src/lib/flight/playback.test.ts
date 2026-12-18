import { describe, expect, it } from 'vitest';
import { sol } from '../../data/sol';
import { J2000 } from '../astro/constants';
import { planCourse } from './navigation';
import { advanceCourse, elapsedAt, playback, secondsAt } from './playback';
import { FlightSimulation } from './simulation';

describe('automatic course playback', () => {
  const simulation = new FlightSimulation(sol, 'earth', J2000);
  const course = planCourse(sol, simulation.order('moon', 1));
  const { stages, total } = playback(course);

  it('maps every stage to and from the scrubber with matching boundary rates', () => {
    for (const { start, end, offset, duration } of stages) {
      expect(elapsedAt(course, offset)).toBe(start);
      expect(elapsedAt(course, offset + duration)).toBe(end);
      for (const dt of [0.01, 0.3, duration / 2, duration - 0.1]) {
        expect(secondsAt(course, elapsedAt(course, offset + dt))).toBeCloseTo(offset + dt, 7);
      }
      if (offset) {
        const dt = 0.000001;
        const before = start - elapsedAt(course, offset - dt);
        const after = elapsedAt(course, offset + dt) - start;
        expect(Math.abs(after - before) / Math.max(after, before)).toBeLessThan(0.002);
      }
    }
  });

  it.each([30, 60, 120])('keeps elapsed time in sync at %i Hz, including the flip', (hz) => {
    let time = course.samples[0].elapsed;
    for (let i = 1; i <= total * hz; i++) {
      const next = advanceCourse(course, time, 1 / hz);
      expect(next).toBeGreaterThan(time);
      time = next;
      if (i % (hz / 2) === 0) expect(time).toBeCloseTo(elapsedAt(course, i / hz), 3);
    }
    expect(advanceCourse(course, time, 1 / hz)).toBe(course.arrival);
  });
});
