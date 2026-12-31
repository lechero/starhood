import { convoyStop } from './convoys';
import { runsOf } from './shuttle-roster';
import { HOUR, type Game } from './types';

export interface PortStop { until: number; label: string }
export interface Skip { until: number; speed: number }

/** Present the nearest event, even when work and a shuttle run overlap. */
export function portStop(g: Game): PortStop | undefined {
  const stops: PortStop[] = [];
  const convoy = convoyStop(g);
  if (convoy) stops.push(convoy);
  if (g.busy) stops.push({ until: g.busy.until, label: g.busy.what });
  const run = runsOf(g)[0];
  if (run) stops.push({ until: run.until, label: 'Shuttle return' });
  for (const craft of g.craft) {
    if (craft.away) stops.push({ until: craft.away.until, label: craft.name + ' returns' });
  }
  for (const job of g.bench.queue) stops.push({ until: job.until, label: 'Workshop order' });
  return stops.sort((a, b) => a.until - b.until)[0];
}

export function skipSeconds(hours: number, minutes: number) {
  if (!Number.isInteger(hours) || hours < 0 || hours > 99 ||
      !Number.isInteger(minutes) || minutes < 0 || minutes > 59) return 0;
  return hours * HOUR + minutes * 60;
}

/** Bounded playback takes about three seconds. Never pass the promised stop. */
export function portSkip(now: number, seconds: number, stop?: PortStop): Skip | undefined {
  const until = Math.min(now + seconds, stop?.until ?? Infinity);
  if (!Number.isFinite(until) || !(until > now)) return;
  return { until, speed: (until - now) / 3 };
}

export function remaining(seconds: number) {
  const s = Math.max(0, Math.ceil(seconds));
  if (s < 60) return s + 's';
  const minutes = Math.ceil(s / 60);
  const hours = Math.floor(minutes / 60);
  return hours ? hours + 'h' + (minutes % 60 ? ' ' + minutes % 60 + 'm' : '') : minutes + 'm';
}
