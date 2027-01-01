import { magpie } from './ship';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fares } from './fares';
import { stow } from './goods';
import { fareRows } from './guide';
import { payBerth } from './harbour';
import { FARE_FULL_DAYS, accept, board, handOver, headRate, jobHold, load, settlement, wishMet } from './jobs';
import { lying, ok, refusal } from './test-kit';
import { DAY, fareIds, townIds, type FareId, type Game, type Job } from './types';

const guide = readFileSync('docs/UNCHARTED.md', 'utf8');
/** A party aboard and arrived at Shackleton Port, on the day. */
function arrived(kind: FareId, change: (game: Game, job: Job) => Game = (g) => g) {
  const heads = fares[kind].heads[0];
  const job: Job = { id: 'fare-1', title: fares[kind].name, client: 'x', from: 'highport', to: 'shackleton', pay: 1_000, days: 5, pods: kind === 'engineers' ? 4 : 0, goods: kind === 'engineers' ? 'machinery' : undefined, party: kind, heads, taken: 0, loaded: true };
  const game: Game = { ...lying('shackleton'), at: 2 * DAY, jobs: [job], cabins: [{ job: job.id, kind, heads }], hold: kind === 'engineers' ? stow([], 'machinery', 4, 0, job.id) : [] };
  return { game: change(game, job), job };
}
const withJob = (game: Game, patch: Partial<Job>): Game => ({ ...game, jobs: game.jobs.map((j) => ({ ...j, ...patch })) });

describe('C6: six kinds of fare, and the engineers of the first assignment', () => {
  it('has seven kinds, each with heads, a price, one wish and the ports it is found at', () => {
    expect(Object.keys(fares)).toEqual([...fareIds]);
    for (const id of fareIds) {
      const fare = fares[id];
      expect(fare.heads[0]).toBeGreaterThan(0);
      expect(fare.heads[1]).toBeLessThanOrEqual(4);
      expect(fare.asks.length).toBeGreaterThan(5);
      for (const town of fare.found) expect(townIds).toContain(town);
      expect(fare.pleased.length).toBeGreaterThan(10);
      expect(fare.sour.length).toBeGreaterThan(10);
    }
    expect(fareIds.filter((id) => fares[id].found.length)).toHaveLength(6);
    expect(new Set(fareIds.map((id) => fares[id].asks)).size).toBe(7);
  });
  it('pays a head for boarding and by the day, in full for 30 days and a quarter after', () => {
    expect(headRate(fares.survey, 1)).toBe(40 + 28);
    expect(headRate(fares.survey, 26)).toBe(40 + 28 * 26);
    expect(FARE_FULL_DAYS).toBe(30);
    expect(headRate(fares.survey, 50)).toBe(40 + 28 * 30 + 7 * 20);
  });
  it('checks each wish without a judgement call: met, it tips. Missed, the fare is still paid', () => {
    const cases: [FareId, (g: Game) => Game, string][] = [
      ['survey', (g) => ({ ...g, hold: stow([], 'food', magpie.pods - 1, 0) }), 'fewer than 2 free pods'],
      ['clerk', (g) => ({ ...g, at: 7 * DAY }), 'a day late'],
      ['family', (g) => withJob(g, { fought: true }), 'a fight on the way'],
      ['officer', (g) => withJob(g, { called: true }), 'a stop on the way'],
      ['nameless', (g) => ok(payBerth(g)), 'the berth paid first'],
      ['engineers', (g) => ({ ...g, hold: [] }), 'their crates gone'],
    ];
    for (const [kind, spoil, why] of cases) {
      const met = arrived(kind);
      expect(wishMet(met.game, met.job), kind).toBe(true);
      const sum = settlement(met.game, met.job);
      expect(sum.base).toBe(1_060);
      expect(sum.tip).toBe(Math.round(1_060 * fares[kind].tip));
      expect(sum.tip).toBeGreaterThan(0);
      const missed = arrived(kind, spoil);
      const job = missed.game.jobs[0];
      expect(wishMet(missed.game, job), kind + ': ' + why).toBe(false);
      expect(settlement(missed.game, job).tip).toBe(0);
      expect(settlement(missed.game, job).base).toBeGreaterThan(0);
    }
    // Miners ask for nothing and tip nothing.
    const miners = arrived('miners');
    expect(settlement(miners.game, miners.job)).toMatchObject({ base: 1_060, tip: 0, total: 1_060 });
  });
  it('hands a party over once: paid, the cabins free, the words in the log', () => {
    const { game, job } = arrived('family');
    const paid = ok(handOver(game, job.id));
    expect(paid.purse - game.purse).toBe(1_060 + 212);
    expect(paid.cabins).toHaveLength(0);
    expect(paid.ledger[0]).toMatchObject({ kind: 'Fare', amount: 1_272 });
    expect(paid.log[0].text.length).toBeGreaterThan(10);
    expect(refusal(handOver(paid, job.id))).toMatch(/No such job/);
    // A party whose wish was missed says something else, and pays no tip.
    const sour = arrived('family', (g) => withJob(g, { fought: true }));
    const unhappy = ok(handOver(sour.game, job.id));
    expect(unhappy.log[0].text).not.toBe(paid.log[0].text);
    expect(unhappy.purse - sour.game.purse).toBe(1_060);
  });
  it('refuses a party when the cabins are full, and counts a party promised and not yet aboard', () => {
    const game = lying('highport');
    const party = { ...board(game, 'highport').find((o) => o.id === 'first-survey')! };
    expect(party.heads).toBe(4);
    expect(jobHold({ ...game, cabins: [{ job: 'x', kind: 'clerk', heads: 1 }] }, party)).toBe('No cabin free: it needs 4 and you have 3.');
    const taken = ok(accept(game, party));
    expect(jobHold(taken, { ...party, id: 'second', heads: 1 })).toBe('No cabin free: it needs 1 and you have 0.');
    const aboard = ok(load(taken, party.id));
    expect(aboard.cabins).toEqual([{ job: party.id, kind: 'survey', heads: 4 }]);
    expect(aboard.log[0].text.length).toBeGreaterThan(10);
    // Passengers come aboard by shuttle.
    expect(refusal(load({ ...taken, craft: [] }, party.id))).toMatch(/shuttle is away/);
  });
  it('is the table in the guide', () => {
    for (const row of fareRows()) expect(guide, row).toContain(row);
  });
});
