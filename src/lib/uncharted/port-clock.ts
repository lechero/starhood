import { createSignal } from 'solid-js';
import { looking, looks } from './belt-scout';
import { convoyStop } from './convoys';
import { flightPlan, planFor } from './shuttle-plan';
import { jobName } from './engineering';
import { runsOf } from './shuttle-roster';
import { lastTrip, leftIn, siteOf } from './claims';
import { firstGone, firstLoad, paceOf, storeOf, tugName } from './outposts';
import { isRock } from './rocks';
import { cutting, rooms } from './rooms';
import { dronesOut } from './soundings';
import { DAY, HOUR, type Game } from './types';

export interface PortStop {
  until: number;
  label: string;
  /** Work that ends on the way there, and is no reason to stop. */
  past?: number;
}
/** Work that is filmed while the clock runs. */
export type SkipScene = 'cargo';
export interface Skip { from: number; until: number; speed: number; past?: number; scene?: SkipScene }

// The captain reads a clock by twelve hours or by twenty-four. Kept with the settings.
const [hours24, setHours24] = createSignal(false);
export { hours24, setHours24 };

// The port dial tracks the same UTC day as the voyage, wherever she berths.
// A full turn takes 24 hours, with the moon uppermost at midnight.
export function portTime(unixSeconds: number, precision: 'minutes' | 'seconds' = 'seconds') {
  const date = new Date(unixSeconds * 1000);
  const iso = date.toISOString();
  const hour = date.getUTCHours();
  const end = precision === 'minutes' ? 16 : 19;
  const label = hours24() ? iso.slice(11, end) : (hour % 12 || 12) + iso.slice(13, end) + (hour < 12 ? ' AM' : ' PM');
  const turn = (hour * HOUR + date.getUTCMinutes() * 60 + date.getUTCSeconds()) * 360 / DAY;
  return { iso, label, turn };
}

function portStops(g: Game, past?: number) {
  const stops: PortStop[] = [];
  const convoy = convoyStop(g);
  if (convoy) stops.push(convoy);
  if (g.busy && g.busy.until !== past) stops.push({ until: g.busy.until, label: g.busy.what });
  const run = runsOf(g)[0];
  // Booked runs follow each other by themselves: pass them all over, to the last boat home.
  const booked = g.plan?.length ? flightPlan(g, planFor(g, g.call?.town)).flights : [];
  if (run || booked.length) stops.push(booked.length
    ? { until: Math.max(...booked.map((f) => f.until), ...runsOf(g).map((r) => r.until)), label: 'All shuttles back' }
    : { until: run.until, label: 'Shuttle return' });
  for (const craft of g.craft) {
    if (!craft.away) continue;
    // After the first load the trips run into each other: stop when the hold is full, not at every pod.
    const until = lastTrip(g, craft);
    stops.push({ until, label: craft.name + (until > craft.away.until ? ' fills the hold' : ' returns') });
  }
  const drones = dronesOut(g);
  if (drones) stops.push({ until: drones.until, label: 'The drones report' });
  const look = looking(g);
  if (look) stops.push({ until: look.until, label: looks[look.kind].name + ' ends' });
  for (const deed of g.deeds) {
    // A rig going up, or the room under the drill.
    if (deed.outpost && deed.outpost.ready > g.at) stops.push({ until: deed.outpost.ready, label: isRock(deed.site) ? 'Rig on ' + siteOf(deed.site)?.name + ' stands' : siteOf(deed.site)?.name + ' opens' });
    const room = cutting(deed);
    if (room && room.ready > g.at) stops.push({ until: room.ready, label: rooms[room.id].name + ' opens' });
  }
  const tug = firstLoad(g);
  if (tug) stops.push({ until: firstGone(tug), label: tugName(tug.site) + ' takes the first load' });
  for (const job of g.bench.queue) stops.push({ until: job.until, label: 'Workshop order' });
  if (g.leaves !== undefined) stops.push({ until: g.leaves, label: 'Burn' });
  const own = g.engineering?.job;
  if (own) stops.push({ until: own.until, label: jobName(own) });
  return stops.sort((a, b) => a.until - b.until);
}

/** Present the nearest event, even when work and a shuttle run overlap. The work that ends at `past` is passed over. */
export const portStop = (g: Game, past?: number): PortStop | undefined => portStops(g, past)[0];

/** The crew is paid by the day, and the clock runs on while the page is closed. Left running at a berth,
 * it stops a day after the last thing under way. A bunker that still fills from the seam is under way too. Deep ore is too slow to wait for. */
export function restAt(g: Game, from: number) {
  const full = g.deeds.map((deed) => deed.outpost ? deed.outpost.at + Math.max(0, Math.min(siteOf(deed.site) ? leftIn(g, deed) : Infinity, storeOf(deed) - deed.outpost.pods)) / paceOf(deed) * DAY : 0);
  return Math.max(from, portStops(g).at(-1)?.until ?? 0, ...full) + DAY;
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
  return { from: now, until, speed: (until - now) / 3, past: stop?.past };
}

/** Loading is there to be seen: the seconds it gets on the screen, by the hours it takes. 0 when there is nothing for the arm to lift. */
export function loadingSeconds(g: Game, skip: Skip) {
  if (!g.busy?.what.startsWith('Loading ') || g.busy.until !== skip.until) return 0;
  if (!g.jobs.some((job) => job.loaded && job.pods && job.from === g.call?.town)) return 0;
  return Math.min(10, Math.max(5, 4 + ((skip.until - skip.from) / HOUR) * 1.6));
}

export function remaining(seconds: number) {
  const s = Math.max(0, Math.ceil(seconds));
  if (s < 60) return s + 's';
  const minutes = Math.ceil(s / 60);
  const hours = Math.floor(minutes / 60);
  return hours ? hours + 'h' + (minutes % 60 ? ' ' + minutes % 60 + 'm' : '') : minutes + 'm';
}
