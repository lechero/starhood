import { burnLabel } from '../lib/flight/maneuvers';
import type { Course } from '../lib/flight/navigation';
import { terminalTime } from '../lib/flight/terminal';
import type { CoursePoint } from './ship-course';

// Match the burn editor. Engine-off turns have their own dashed stroke.
export const stageInk = {
  wait: '#779ec2', burn: '#ffc07a', coast: '#89e9ff', pass: '#89e9ff',
  flip: '#bca2ff', brake: '#bca2ff', dock: '#83efd1',
};
type Phase = keyof typeof stageInk;
type Stage = { phase: Phase; label: string; end: number; points: CoursePoint[] };

/** Split the exact projected track at simulation times. The course samples
 * cluster near ports, and the preview's deliberately stretched clock would
 * give a ten-second correction a fictitious stretch of a month-long flight. */
export function courseStages(c: Course, route: CoursePoint[], elapsed: number, fix: CoursePoint) {
  const stages: Stage[] = [];
  let i = c.samples.findIndex(sample => sample.elapsed > elapsed);
  if (i < 0) return stages;
  let from = fix;
  function until(end: number, phase: Phase, label: string) {
    if (end <= elapsed) return;
    const points = [from];
    while (i < route.length && c.samples[i].elapsed < end) points.push(route[i++]);
    const b = route[i];
    if (!b) from = route.at(-1)!;
    else if (c.samples[i].elapsed === end) from = route[i++];
    else if (!i) from = b;
    else {
      const t = c.samples[i - 1].elapsed;
      const u = (end - t) / (c.samples[i].elapsed - t);
      const a = route[i - 1];
      from = { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
    }
    points.push(from);
    stages.push({ phase, label, end, points });
    elapsed = end;
  }

  until(c.departure, 'wait', 'Wait');
  until(c.cutoff, 'burn', 'Depart');
  if (c.flyby) until(c.flyby.closest, 'coast', 'Coast');
  for (const [index, arc] of (c.burns ?? []).entries()) {
    if (!index && c.flyby) until(arc.start, 'pass', c.flyby.body === 'moon' ? 'Moon pass' : 'Earth pass');
    else until(arc.start, 'coast', 'Coast');
    until(arc.end, 'burn', burnLabel(c, index));
  }
  until(c.flip, 'coast', 'Coast');
  until(c.brake, 'flip', 'Flip');
  until(c.arrival - terminalTime(c.portArcs, false), 'brake', 'Brake');
  until(c.arrival, 'dock', 'Dock');
  return stages;
}

const gap = (p: CoursePoint, q: CoursePoint) => Math.hypot(p.x - q.x, p.y - q.y);

/** Group nearby labels only. The underlying strokes stay at their real fixes.
 * In particular, flip, braking and docking can occupy a single pixel. */
export function stagePins(stages: Stage[], visibleFix: (p: CoursePoint) => CoursePoint = p => p) {
  const pins: (CoursePoint & { color: string; labels: string[]; short: string })[] = [];
  for (const { phase, points, label } of stages) {
    if (phase === 'wait' || phase === 'coast') continue;
    const p = visibleFix(points[0]);
    const last = pins.at(-1);
    const color = stageInk[phase];
    if (last && gap(last, p) < 20) {
      last.labels.push(label);
      if (phase === 'brake' || phase === 'burn') {
        last.color = color;
        last.short = label;
      }
    } else pins.push({ ...p, color, labels: [label], short: label });
  }
  return pins;
}
