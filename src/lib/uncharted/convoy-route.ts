import { AU_KM } from '../astro/constants';
import { sampleCourse, type Course } from '../flight/navigation';
import { convoyDrive, escort, launchWindow, type Sailing } from './convoys';
import { massOf } from './game';
import { crossing, departure, jobTrip, shoreTime } from './job-route';
import { laneRisk, meetingChance, PATROLLED_AU, storyRaider, thermalDistance } from './raiders';
import { sheet } from './upgrades';
import { USUAL_JD } from './towns';
import { DAY, type Game, type Job, type Offer } from './types';

export interface PassageRequest {
  game: Game;
  job?: Job | Offer;
  slot?: number | null;
  sailing?: Sailing;
}

/** Follow the same daily radial legs and cargo valuation as U12. A scripted
 * encounter still happens, even though the cutters help with the response. */
function exposure(game: Game, course: Course, protectedLane: boolean, job?: Job) {
  const cargo = job && !job.loaded ? {
    ...game,
    hold: job.goods ? [...game.hold, { goods: job.goods, pods: job.pods, job: job.id, cost: 0 }] : game.hold,
    cabins: job.party ? [...game.cabins, { job: job.id, kind: job.party, heads: job.heads }] : game.cabins,
  } : game;
  const radius = (t: number) => Math.hypot(...sampleCourse(course, t).position) / AU_KM;
  let previous = Math.max(PATROLLED_AU, radius(course.departure));
  const rating = sheet(game).drives.at(-1)!;
  let distance = 0;
  let forced = false;
  for (let t = (Math.floor(course.departure / DAY) + 1) * DAY; t < course.arrival; t += DAY) {
    const au = radius(t);
    if (au >= PATROLLED_AU) distance += Math.abs(au - previous) + thermalDistance(course, rating, t);
    if (storyRaider(game, au)) forced = true;
    previous = Math.max(PATROLLED_AU, au);
  }
  return { risk: forced ? 1 : laneRisk(meetingChance(cargo), distance, protectedLane), forced };
}

/** A booking reserves cash in the estimate only. The live purse, hold and
 * orders are never passed to a mutating operation. */
export function passageQuote({ game, job, slot, sailing }: PassageRequest) {
  const fee = sailing ? escort(sailing).fee : 0;
  if (!job) {
    if (!sailing) throw new Error('Choose a departure.');
    const { from, to, depart } = sailing;
    const at = Math.max(game.at, depart);
    const course = crossing(game.epoch ?? USUAL_JD, from, to, slot, { at, drive: convoyDrive }, massOf(game), game.fuel ?? 0);
    return { course, fee, ...exposure(game, course, true), job: undefined };
  }
  const trip = jobTrip({ ...game, purse: game.purse - fee }, job, slot);
  const at = sailing ? Math.max(sailing.depart, trip.ready) : trip.ready;
  const result = departure(trip, { at, drive: convoyDrive });
  if ('error' in result) throw new Error(result.error);
  const { course, net, ...costs } = result.quote;
  const blocked = sailing && trip.ready >= sailing.depart + launchWindow ? 'Work or loading runs past departure.' : costs.blocked;
  const usable = shoreTime(trip, result, []).usable;
  return {
    course, fee, ...exposure(game, course, !!sailing, trip.job),
    job: { ...costs, blocked, net: net - fee, usable, margin: trip.deadline - course.arrival,
      rotates: trip.rotation !== undefined && trip.rotation <= at },
  };
}

export type PassageQuote = ReturnType<typeof passageQuote>;
export type PassageResult = { key: string } & ({ quote: PassageQuote } | { error: string });
