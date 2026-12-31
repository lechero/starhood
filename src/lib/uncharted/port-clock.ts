import { convoyStop } from './convoys';
import { runsOf } from './shuttle-roster';
import { lastTrip, siteOf } from './claims';
import { isRock } from './rocks';
import { cutting, rooms } from './rooms';
import { DAY, HOUR, type Game } from './types';

export interface PortStop { until: number; label: string }
export interface Skip { from: number; until: number; speed: number }

// The port dial tracks the same UTC day as the voyage, wherever she berths.
// A full turn takes 24 hours, with the moon uppermost at midnight.
export function portTime(unixSeconds: number, precision: 'minutes' | 'seconds' = 'seconds') {
  const date = new Date(unixSeconds * 1000);
  const iso = date.toISOString();
  const hour = date.getUTCHours();
  const label = (hour % 12 || 12) + iso.slice(13, precision === 'minutes' ? 16 : 19) + (hour < 12 ? ' AM' : ' PM');
  const turn = (hour * HOUR + date.getUTCMinutes() * 60 + date.getUTCSeconds()) * 360 / DAY;
  return { iso, label, turn };
}

/** Present the nearest event, even when work and a shuttle run overlap. */
export function portStop(g: Game): PortStop | undefined {
  const stops: PortStop[] = [];
  const convoy = convoyStop(g);
  if (convoy) stops.push(convoy);
  if (g.busy) stops.push({ until: g.busy.until, label: g.busy.what });
  const run = runsOf(g)[0];
  if (run) stops.push({ until: run.until, label: 'Shuttle return' });
  for (const craft of g.craft) {
    if (!craft.away) continue;
    // After the first load the trips run into each other: stop when the hold is full, not at every pod.
    const until = lastTrip(g, craft);
    stops.push({ until, label: craft.name + (until > craft.away.until ? ' fills the hold' : ' returns') });
  }
  for (const deed of g.deeds) {
    // A rig going up, or the room under the drill.
    if (deed.outpost && deed.outpost.ready > g.at) stops.push({ until: deed.outpost.ready, label: isRock(deed.site) ? 'Rig on ' + siteOf(deed.site)?.name + ' stands' : siteOf(deed.site)?.name + ' opens' });
    const room = cutting(deed);
    if (room && room.ready > g.at) stops.push({ until: room.ready, label: rooms[room.id].name + ' opens' });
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
  return { from: now, until, speed: (until - now) / 3 };
}

export function remaining(seconds: number) {
  const s = Math.max(0, Math.ceil(seconds));
  if (s < 60) return s + 's';
  const minutes = Math.ceil(s / 60);
  const hours = Math.floor(minutes / 60);
  return hours ? hours + 'h' + (minutes % 60 ? ' ' + minutes % 60 + 'm' : '') : minutes + 'm';
}
