import { describe, expect, it } from 'vitest';
import { DEAR_ROUND, ROUND, ROUNDS_A_CALL, fresh, holdsTrue, round, rumourKinds, rumoursAt } from './bar';
import { looking } from './crew';
import { tick } from './game';
import { payBerth } from './harbour';
import { accept, board } from './jobs';
import { abroad, drawMeeting } from './raiders';
import { DEC_2026, facts, lying, ok, refusal } from './test-kit';
import { DAY, townIds, type Game, type Rumour, type TownId } from './types';
import { towns } from './towns';

const call = (town: TownId, seed: number, day = 0): Game => ({ ...lying(town, seed, DEC_2026), at: day * DAY, call: { town, since: day * DAY, berthPaid: true, rounds: 0 } });
/** Every rumour that can be made: all ports, many saves, many days. */
function every(check: (game: Game, rumour: Rumour) => void) {
  let count = 0;
  for (let seed = 1; seed <= 12; seed++)
    for (const day of [0, 2, 7, 13, 31, 64, 150])
      for (const town of townIds) {
        const game = call(town, seed, day);
        for (const rumour of rumoursAt(game, town)) {
          check(game, rumour);
          count++;
        }
      }
  return count;
}

describe('T10: the bar tells only what is true', () => {
  it('makes rumours of all five kinds, and every one of them is a fact of the game on its day', () => {
    const kinds = new Set<string>();
    const count = every((game, rumour) => {
      kinds.add(rumour.kind);
      expect(holdsTrue({ ...game, rumours: [rumour] }, rumour), rumour.id + ' · ' + rumour.text).toBe(true);
    });
    expect(count).toBeGreaterThan(1_000);
    expect([...kinds].sort()).toEqual([...rumourKinds].sort());
  });
  it('gives every rumour a day it stops being true, and it is not true after it', () => {
    every((game, rumour) => {
      expect(rumour.until).toBeGreaterThan(game.at);
      expect(rumour.until - game.at).toBeLessThanOrEqual(60 * DAY);
      expect(holdsTrue({ ...game, at: rumour.until, rumours: [rumour] }, rumour)).toBe(false);
    });
  });
  it('checks each kind against the thing it speaks of', () => {
    const game = call('shackleton', 5);
    const list = rumoursAt(game, 'shackleton');
    // A posting somebody has taken is no longer true.
    const job = list.find((r) => r.kind === 'job')!;
    const offer = townIds.flatMap((t) => board(game, t)).find((o) => job.id.includes(':' + o.id + '@'))!;
    expect(job.text).toContain(towns[offer.from].name);
    expect(job.text).toContain(offer.title);
    expect(holdsTrue(ok(accept({ ...game, call: { ...game.call!, town: offer.from } }, offer)), job)).toBe(false);
    // The raider a bar names is the one who comes up astern in those days.
    const raider = list.find((r) => r.kind === 'raider')!;
    const out: Game = { ...tick(game, facts(60, 'moon', 'accelerating', 1)), at: 3 * DAY, story: null, hold: [{ goods: 'food', pods: 20, job: 'j' }] };
    expect(raider.text.startsWith(drawMeeting(out, 2.4, true).meeting!.raider)).toBe(true);
    expect(raider.text.startsWith(abroad(game, 3).name)).toBe(true);
    // Somebody a bar names is at their port until the rumour ends.
    for (let seed = 1; seed <= 40; seed++) {
      const g = call('highport', seed);
      for (const crew of rumoursAt(g, 'highport').filter((r) => r.kind === 'crew')) {
        const id = crew.id.split(':')[2].split('@')[0];
        const heard = { ...g, rumours: [crew] };
        const where = townIds.find((t) => crew.text.includes(towns[t].name))!;
        for (let at = g.at; at < crew.until; at += 4 * DAY) expect(looking({ ...heard, at }, where).map((p) => p.id), crew.text).toContain(id);
      }
    }
  });
  it('asks 20 cr for a round and 60 cr to pick the kind, three times a call', () => {
    expect([ROUND, DEAR_ROUND, ROUNDS_A_CALL]).toEqual([20, 60, 3]);
    let game = ok(payBerth(lying('highport', 3, DEC_2026)));
    const one = ok(round(game));
    expect(game.purse - one.purse).toBe(20);
    expect(one.ledger[0]).toMatchObject({ kind: 'Bar', amount: -20 });
    const dear = ok(round(one, 'price'));
    expect(one.purse - dear.purse).toBe(60);
    expect(dear.rumours[0].kind).toBe('price');
    for (const kind of rumourKinds) {
      const told = round(game, kind);
      if (!('no' in told)) expect(told.game.rumours[0].kind).toBe(kind);
    }
    game = ok(round(dear));
    expect(refusal(round(game))).toMatch(/three things today/);
    expect(refusal(round({ ...lying('highport'), call: undefined }))).toMatch(/not in port/);
    expect(refusal(round({ ...lying('highport'), purse: 5 }))).toMatch(/15 cr short/);
  });
  it('never tells the same thing twice', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      let game = call('highport', seed);
      const heard: string[] = [];
      for (let visit = 0; visit < 12; visit++) {
        game = { ...game, at: visit * 2 * DAY, call: { town: townIds[visit % townIds.length], since: visit * 2 * DAY, berthPaid: true, rounds: 0 }, purse: 5_000 };
        for (let n = 0; n < ROUNDS_A_CALL; n++) {
          const told = round(game);
          if ('no' in told) break;
          game = told.game;
          heard.push(game.rumours[0].id);
          expect(holdsTrue(game, game.rumours[0])).toBe(true);
        }
      }
      expect(heard.length).toBeGreaterThan(20);
      expect(new Set(heard).size, 'seed ' + seed).toBe(heard.length);
    }
  });
  it('takes no money when it has nothing to tell', () => {
    const game = call('highport', 3);
    const all = { ...game, rumours: rumoursAt(game, 'highport') };
    expect(fresh(all, 'highport')).toEqual([]);
    const told = round(all);
    expect(refusal(told)).toMatch(/nothing new to tell. No charge/);
    const none = round({ ...game, rumours: rumoursAt(game, 'highport').filter((r) => r.kind === 'claim') }, 'claim');
    expect(refusal(none)).toMatch(/Nothing of that kind to tell today. No charge/);
    expect(all.ledger).toHaveLength(game.ledger.length);
  });
});
