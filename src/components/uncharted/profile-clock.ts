import { burnLabel } from '~/lib/flight/maneuvers';
import type { Course } from '~/lib/flight/navigation';
import { elapsedAt, playback, secondsAt } from '~/lib/flight/playback';

/** Match the enlarged powered bands of the speed graph. Inside each band
 * the preview clock leaves room for a wait, short corrections and the flip. */
export function profileClock(course: Course, burnShare: number, brakeShare: number) {
  const start = course.samples[0].elapsed;
  const times = [0, secondsAt(course, course.cutoff), secondsAt(course, course.brake), playback(course).total];
  const positions = [0, burnShare, 1 - brakeShare, 1];
  function map(x: number, from: number[], to: number[]) {
    const i = x <= from[1] ? 0 : x <= from[2] ? 1 : 2;
    const u = (x - from[i]) / (from[i + 1] - from[i]);
    return to[i] + u * (to[i + 1] - to[i]);
  }
  const position = (t: number) => map(secondsAt(course, t), times, positions);
  const elapsed = (value: number) => elapsedAt(course, map(value, positions, times));
  const events = [
    ...(course.departure > start ? [{ time: start, name: 'Wait' }] : []),
    { time: course.departure, name: 'Burn' },
    { time: course.cutoff, name: 'Coast' },
    ...(course.flyby ? [{ time: course.flyby.closest, name: course.flyby.body === 'moon' ? 'Moon pass' : 'Earth pass' }] : []),
    ...(course.burns ?? []).flatMap((b, i) => [
      { time: b.start, name: burnLabel(course, i) }, { time: b.end, name: 'Coast' },
    ]),
    { time: course.flip, name: 'Flip' },
    { time: course.brake, name: 'Brake' },
    { time: course.arrival, name: course.approach?.kind === 'sling' ? 'Flyby entry' : 'Arrival' },
  ];
  return { start, position, elapsed, events };
}
