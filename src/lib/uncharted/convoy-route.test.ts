import { expect, it } from 'vitest';
import { AU_KM } from '../astro/constants';
import { sampleCourse } from '../flight/navigation';
import { tick } from './game';
import { payBerth } from './harbour';
import { passageQuote } from './convoy-route';
import { departures, escort, joinConvoy, musterLead } from './convoys';
import { wagesPerDay } from './crew';
import { departure, jobTrip } from './job-route';
import { accept, firstOffers, load } from './jobs';
import { DEC_2026, facts, lying, ok } from './test-kit';
import { DAY, HOUR } from './types';

const game = lying('shackleton', 7, DEC_2026);
const job = firstOffers.find(j => j.id === 'first-propellant')!;
const [first, second] = departures('shackleton', game.at, job.to);

it('compares the same job with U18, charging waiting wages and one passage fee in the estimate only', () => {
  const saved = structuredClone({ game, job });
  const trip = jobTrip(game, job);
  const direct = departure(trip, { at: trip.ready, drive: 1 });
  if ('error' in direct) throw new Error(direct.error);
  const solo = passageQuote({ game, job });
  const convoy = passageQuote({ game, job, sailing: first });
  const later = passageQuote({ game, job, sailing: second });
  expect(solo.job!.net).toBe(direct.quote.net);
  expect(solo.course.arrival).toBe(direct.quote.course.arrival);
  expect(solo.risk).toBe(0);
  expect(convoy.risk).toBe(0);
  expect(convoy.job!.usable).toBe(first.depart - musterLead - trip.ready);
  expect(later.job!.waiting).toBeGreaterThan(convoy.job!.waiting);
  const q = convoy.job!;
  expect(q.waiting).toBe(Math.round(q.wait * wagesPerDay(game) / DAY));
  expect(q.net).toBe(q.pay - q.waiting - q.fuel - q.wages - q.provisions - escort(first).fee);
  expect(q.margin).toBe(trip.deadline - convoy.course.arrival);
  expect({ game, job }).toEqual(saved);
});

it('keeps the original deadline and avoids loading a signed manifest twice', () => {
  const signed = ok(accept(game, { ...job, days: 2 }));
  const loaded = ok(load(signed, job.id));
  const aboard = { ...loaded, at: HOUR, fuel: 12000 };
  const q = passageQuote({ game: aboard, job: aboard.jobs[0], sailing: second });
  expect(q.job!.margin).toBe(2 * DAY - q.course.arrival);
  expect(q.job!.late).toBeGreaterThan(0);
  expect(q.job!.pay).toBeLessThan(job.pay);
  expect(q.course.mass?.cargoKg).toBe(jobTrip(game, job).mass.cargoKg);
  const busy = { ...aboard, busy: { until: second.depart + DAY, what: 'Refit' } };
  expect(passageQuote({ game: busy, job: busy.jobs[0], sailing: second }).job!.blocked).toMatch(/loading/);
});

it('projects exposure from the actual Ceres route and warns of a scripted encounter', () => {
  const game = lying('phobos-yard', 7, DEC_2026);
  const job = firstOffers.find(j => j.id === 'first-food')!;
  const sailing = departures('phobos-yard', game.at, job.to)[0];
  const solo = passageQuote({ game, job });
  const screened = passageQuote({ game, job, sailing });
  expect(screened.risk).toBeGreaterThan(0);
  expect(screened.risk).toBeLessThan(solo.risk);
  const story = { ...game.story!, chapter: 4 };
  const forced = passageQuote({ game: { ...game, story }, job, sailing });
  expect(forced).toMatchObject({ forced: true, risk: 1 });
});

it('intercepts a real Ceres raid on the same day and trajectory as the unguarded ship', () => {
  const berth = ok(payBerth(lying('phobos-yard', 1, DEC_2026)));
  const sailing = departures('phobos-yard', 0, 'occator')[0];
  const freight = firstOffers.find(j => j.id === 'first-food')!;
  const loaded = { ...ok(load(ok(accept(berth, freight)), freight.id)), provisions: 500 };
  const { course } = passageQuote({ game: loaded, sailing });
  const transfer = { origin: course.origin, target: course.target, drive: course.drive, start: sailing.depart, arrival: course.arrival };
  let solo = loaded;
  let protectedShip = ok(joinConvoy(loaded, sailing));
  for (let t = sailing.depart; t < course.arrival && !solo.meeting; t = (Math.floor(t / DAY) + 1) * DAY) {
    const au = Math.hypot(...sampleCourse(course, t).position) / AU_KM;
    const frame = { ...facts(t, 'mars', 'accelerating', au), transfer };
    solo = tick(solo, frame);
    protectedShip = tick(protectedShip, frame);
  }
  expect(solo.meeting?.raider).toBe('Cold Tithe');
  expect(protectedShip.meeting).toBeUndefined();
  expect(protectedShip.log[0].text).toContain(escort(sailing).lead + ' turned Cold Tithe away');
});
