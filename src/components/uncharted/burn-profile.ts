import { G } from '~/lib/flight/controls';
import { type BurnPlan, maxBurn, TURN } from '~/lib/flight/maneuvers';
import { norm, sampleCourse, transferTimes, type Course, type TransferTimes } from '~/lib/flight/navigation';
import { subtract } from '~/lib/flight/propagator';
import { terminalTime } from '~/lib/flight/terminal';

export type Powered = 'burn' | 'brake';
export type Phase = keyof TransferTimes;
export const phaseNames = { burn: 'Burn', coast: 'Coast', brake: 'Counter burn' };

/** Both views plot speed relative to the berth's arrival velocity. Sample the
 * actual drive boundaries even on a month-long crossing. */
export function speedProfile(c: Course) {
  const end = c.samples.at(-1)!.velocity;
  const knots = [c.departure, c.cutoff, c.brake, c.arrival];
  const events = [
    c.departure + terminalTime(c.portArcs, true), c.arrival - terminalTime(c.portArcs, false),
    ...(c.burns ?? []).flatMap(b => [b.start, b.end]),
  ];
  let peak = 0;
  function section(i: number) {
    const start = knots[i], span = knots[i + 1] - start;
    const steps = Array.from({ length: 41 }, (_, j) => j / 40);
    for (const t of events) if (t > start && t < start + span) steps.push((t - start) / span);
    return steps.sort((a, b) => a - b).map(fraction => {
      const speed = norm(subtract(sampleCourse(c, start + span * fraction).velocity, end));
      peak = Math.max(peak, speed);
      return { fraction, speed };
    });
  }
  const lines = { burn: section(0), coast: section(1), brake: section(2) };
  return { lines, peak: Math.max(peak, 0.001) };
}

/** The plan of a flight that keeps the engine on for a share of the way. */
export function sharePlan(window?: number, share?: number): BurnPlan {
  return { nodes: [], ...(window !== undefined && { window }), ...(share !== undefined && { share }) };
}

/** Whether the solver is free to choose all three times. */
export const automatic = (plan: BurnPlan, timing?: TransferTimes) =>
  !timing && [plan.share, plan.burn, plan.brake, plan.duration].every(v => v === undefined);

/** A boundary moved by hand ends the fixed share. Keep the time it had led to,
 * or the flight would jump back to the length Auto prefers. */
export function byHand(plan: BurnPlan, course: Course): BurnPlan {
  const { share, ...rest } = plan;
  return share === undefined ? rest : { ...rest, duration: Math.round(course.arrival - course.departure) };
}

export function profileTimes(course: Course, plan: BurnPlan, timing?: TransferTimes): TransferTimes {
  if (timing) return timing;
  const actual = transferTimes(course);
  const burn = plan.burn ?? actual.burn, brake = plan.brake ?? actual.brake;
  const total = plan.duration ?? (course.arrival - course.departure);
  return { burn, brake, coast: Math.max(0, total - burn - brake) };
}

// Reserve space for even the shortest phase. Only the time axis is compressed.
const travel = .16;
export function phaseShare(course: Course, key: Powered, seconds: number) {
  const actual = transferTimes(course)[key];
  const port = terminalTime(course.portArcs, key === 'burn');
  const g = norm(key === 'burn' ? course.outbound : course.inbound) / G;
  const reference = port + (actual - port) * g / course.drive;
  const actualShare = seconds / (course.arrival - course.departure);
  const sustained = course.drive < 1 ? Math.min(.065, .24 * Math.sqrt(actualShare)) : 0;
  const readable = Math.min(.38, Math.max(.22, .29 + sustained + travel * Math.log2(seconds / reference)));
  // Short burns are enlarged to be read. A long one takes the room it takes in
  // time, up to a burn that only stops for the turn.
  return Math.min(.47, Math.max(readable, actualShare * .94));
}

export function timeStep(seconds: number) {
  return seconds < 900 ? 15 : seconds < 3600 ? 60 : 300;
}

/** Track one pointer from its original grab, independent of how many
 * intermediate solutions the worker has delivered. */
export function profileDrag(select: (key: Powered) => void) {
  let grab: { id: number; key: Powered; y: number; initial: number; height: number } | undefined;
  function start(e: PointerEvent, key: Powered, initial: number, height: number) {
    if (e.button !== 0 || grab || !height) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    grab = { id: e.pointerId, key, initial, y: e.clientY, height };
    select(key);
  }
  function move(e: PointerEvent, resize: (key: Powered, seconds: number) => void) {
    if (!grab || grab.id !== e.pointerId) return;
    const { initial, height, key } = grab;
    const dy = (grab.y - e.clientY) * (key === 'burn' ? 1 : -1);
    const step = timeStep(initial) / 3;
    const scale = Math.max(-2, Math.min(2, dy / (height * travel)));
    resize(key, Math.round(initial * 2 ** scale / step) * step);
  }
  function release(e: PointerEvent) {
    if (grab?.id === e.pointerId) grab = undefined;
  }
  return { start, move, release };
}

/** A drag moves a single boundary. Honour exact times from Simple, or
 * leave the other end automatic so it can still match the station. */
export function boundaryLimit(times: TransferTimes, key: Powered, exact: boolean, drive = 1) {
  return Math.min(exact ? Infinity : maxBurn(drive), Math.floor(times.coast + times[key] - TURN));
}

export function moveBoundary(times: TransferTimes, key: Powered, seconds: number, exact: boolean, drive = 1) {
  const next = Math.min(boundaryLimit(times, key, exact, drive), seconds);
  return { ...times, [key]: next, coast: times.coast + times[key] - next };
}
