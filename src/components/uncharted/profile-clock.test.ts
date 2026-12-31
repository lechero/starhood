import { expect, it } from 'vitest';
import type { Course } from '~/lib/flight/navigation';
import { profileClock } from './profile-clock';

const course = {
  samples: [{ elapsed: 500 }], departure: 1700, cutoff: 3600, flip: 2600000, brake: 2600020, arrival: 2603600,
  burns: [{ start: 130000, end: 130040 }, { start: 660000, end: 660200 }],
  flyby: { body: 'earth', closest: 123000 },
} as Course;

it('maps the grip positions to the solved burn boundaries and the whole trip in both directions', () => {
  const clock = profileClock(course, .26, .32);
  expect(clock.elapsed(0)).toBe(500);
  expect(clock.elapsed(.26)).toBeCloseTo(course.cutoff);
  expect(clock.elapsed(.68)).toBeCloseTo(course.brake);
  expect(clock.elapsed(1)).toBeCloseTo(course.arrival);
  expect(clock.events.map(p => p.name)).toEqual([
    'Wait', 'Burn', 'Coast', 'Earth pass', 'Boost', 'Coast', 'Burn 1', 'Coast', 'Flip', 'Brake', 'Arrival',
  ]);
  let last = -1;
  for (const { time } of clock.events) {
    const fraction = clock.position(time);
    expect(fraction).toBeGreaterThan(last);
    expect(clock.elapsed(fraction)).toBeCloseTo(time, 4);
    last = fraction;
  }
});

it('skips an empty wait and keeps the entry of a slingshot as the last instant', () => {
  const clock = profileClock({ ...course, samples: [{ ...course.samples[0], elapsed: course.departure }],
    flyby: undefined, burns: undefined, approach: { kind: 'sling', altitude: 1000, speed: 1.65, retrograde: false } }, .38, .38);
  expect(clock.events[0].name).toBe('Burn');
  expect(clock.events.at(-1)?.name).toBe('Flyby entry');
  expect(clock.elapsed(0)).toBe(course.departure);
  expect(clock.elapsed(.5)).toBeGreaterThan(course.cutoff);
});
