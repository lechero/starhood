import { describe, expect, it } from 'vitest';
import { cover } from './convoys';
import { castOffHold, tick } from './game';
import { cancel, handOver, payOf, podRate, settlement } from './jobs';
import { OWN_LEAST, asks, bestTeam, postings, rivalOf, signJoint, teamFor, type Posting } from './joint';
import { dockedAt, grounded, guestsAt } from './lounge';
import { visitorStanding } from './partners';
import { answers, drawMeeting } from './raiders';
import { readGame } from './save';
import { stations } from './stations';
import { balance, facts, lying, ok, refusal, sailTo } from './test-kit';
import { towns } from './towns';
import { DAY, HOUR, townIds, type Game } from './types';

interface Find { game: Game; station: string; p: Posting; ids: string[] }
/** Contracts a new captain could sign, with the cheapest team for each. */
function signable(days: number[]) {
  const found: Find[] = [];
  let seen = 0;
  for (const town of townIds) {
    const start = lying(town);
    for (const day of days) {
      const game = { ...start, at: start.at + day * DAY };
      for (const { key } of stations.filter((s) => s.town === town).slice(0, 4)) for (const p of postings(game, key)) {
        seen++;
        const ids = bestTeam(game, key, p);
        if (ids) found.push({ game, station: key, p, ids });
      }
    }
  }
  return { found, seen };
}
const { found, seen } = signable([0, 4, 10, 25]);
const same = (game: Game) => expect(readGame(JSON.parse(JSON.stringify(game)))).toEqual(game);
const signed = ({ game, station, p, ids }: Find) => ok(signJoint(game, station, p.id, ids));

describe('the contracts on the table', () => {
  it('stay the same for a window of the boards, and then change', () => {
    const game = lying('highport');
    const list = postings(game, 'station/earth/yard');
    expect(list).toHaveLength(2);
    expect(postings({ ...game, at: 2 * DAY }, 'station/earth/yard')).toEqual(list);
    expect(postings({ ...game, at: 4 * DAY }, 'station/earth/yard').map((p) => p.id)).not.toEqual(list.map((p) => p.id));
  });

  it('are too much for one ship, and go where the goods are wanted', () => {
    for (const { p, game, station } of found) {
      expect(p.pods).toBeGreaterThan(24);
      expect(towns[p.from].sells).toContain(p.goods);
      expect(towns[p.to].wants).toContain(p.goods);
      expect(p.id.length).toBeLessThanOrEqual(80);
      expect(teamFor(game, station, p, []).hold).toMatch(/No one ship/);
    }
  });

  it('can be signed often enough by a new captain, but not always', () => {
    expect(found.length / seen).toBeGreaterThan(0.3);
    expect(found.length / seen).toBeLessThan(0.8);
    expect(new Set(found.map((f) => f.p.from)).size).toBe(townIds.length);
  });

  it('pay better than the same pods from the job board, and not beyond reason', () => {
    const worth = found.map((f) => {
      const team = teamFor(f.game, f.station, f.p, f.ids);
      return team.net / (team.own * podRate(f.p.crossing));
    }).sort((a, b) => a - b);
    expect(worth[Math.floor(worth.length / 2)]).toBeGreaterThan(1.5);
    expect(worth[Math.floor(worth.length / 2)]).toBeLessThan(4);
  });
});

describe('who comes along', () => {
  it('asks more of a rival and less of a friend', () => {
    expect(rivalOf('earth-accord', 'mars-commonwealth')).toBe(true);
    expect(rivalOf('independent', 'mars-commonwealth')).toBe(false);
    let cheaper = 0;
    for (const { game, station, p } of found.slice(0, 40)) for (const ask of asks(game, station, p)) {
      const { id } = ask.guest.visitor;
      const friend = { ...game, visitors: { [id]: { trust: 8, at: 0, runs: 0, contracts: 0 } } };
      const warm = asks(friend, station, p).find((a) => a.guest.visitor.id === id)!;
      if (ask.share > 100) {
        expect(warm.share).toBeLessThan(ask.share);
        cheaper++;
      }
      if (ask.hold?.includes('does not sign')) expect(warm.hold).toBeUndefined();
      if (grounded(ask.guest)) expect(ask.hold).toMatch(/Grounded/);
    }
    expect(cheaper).toBeGreaterThan(20);
  });

  it('says what a team still lacks', () => {
    const { game, station, p, ids } = found.find((f) => f.ids.length > 1) ?? found[0];
    if (ids.length > 1) expect(teamFor(game, station, p, ids.slice(1)).hold).toMatch(/missing|sign|Grounded/);
    expect(teamFor({ ...game, purse: 10 }, station, p, ids).hold).toMatch(/bond/);
    expect(teamFor({ ...game, hold: [{ goods: 'food', pods: 22, cost: 0 }] }, station, p, ids).hold).toMatch(new RegExp(OWN_LEAST + ' pods|missing'));
    expect(refusal(signJoint(game, station, 'joint-nothing', ids))).toMatch(/off the table/);
    expect(refusal(signJoint(game, station, p.id, [...ids, 'visitor/nobody/1']))).toMatch(/cast off/);
    expect(refusal(signJoint({ ...game, call: undefined }, station, p.id, ids))).toMatch(/Lounge/);
  });
});

describe('a signed contract', () => {
  it('takes the bond, loads our part, and keeps the partners at their berths until we go', () => {
    for (const f of found.slice(0, 12)) {
      const team = teamFor(f.game, f.station, f.p, f.ids);
      const game = signed(f);
      expect(game.purse).toBe(f.game.purse - f.p.bond);
      expect(balance(game)).toBe(game.purse);
      expect(game.jobs[0]).toMatchObject({ loaded: true, pods: team.own, bond: f.p.bond });
      expect(game.jobs[0].joint!.partners.map((p) => p.id)).toEqual(expect.arrayContaining(f.ids));
      expect(postings(game, f.station).some((p) => p.id === f.p.id)).toBe(false);
      same(game);
      expect(dockedAt(game, f.station)).toBe(dockedAt(f.game, f.station));
      expect(guestsAt(game, f.station).filter((g) => g.withUs).map((g) => g.visitor.id).sort()).toEqual([...f.ids].sort());
      // Long after their own time to leave, they are still there for us.
      const waiting = guestsAt(game, f.station, game.at + 20 * DAY);
      expect(waiting.filter((g) => g.withUs)).toHaveLength(f.ids.length);
      expect(new Set(waiting.map((g) => g.berth)).size).toBe(waiting.length);
      expect(cover(game)).toBeUndefined();
      const busy = { ...game, busy: undefined, call: { ...game.call!, berthPaid: true } };
      expect(castOffHold(busy)).toBeUndefined();
      const out = tick(busy, facts(game.at + HOUR, towns[f.p.from].world, 'burning'));
      expect(out.log.some((l) => l.text.includes('cast off with us'))).toBe(true);
      for (const s of stations) for (const g of guestsAt(out, s.key)) expect(f.ids).not.toContain(g.visitor.id);
      expect(teamFor(game, f.station, f.p, f.ids).hold).toMatch(/in hand/);
    }
  });

  it('pays once, with the bond, and every partner remembers it', () => {
    for (const f of found.slice(0, 12)) {
      const game = signed(f);
      const job = game.jobs[0];
      const there = sailTo(game, f.p.to, Math.ceil(f.p.crossing) + 1);
      expect(settlement(there, job).total).toBe(payOf(there, job) + f.p.bond);
      const paid = ok(handOver(there, job.id));
      expect(paid.purse).toBe(there.purse + payOf(there, job) + f.p.bond);
      expect(refusal(handOver(paid, job.id))).toMatch(/No such job/);
      for (const id of f.ids) {
        expect(visitorStanding(paid, id).points).toBe(3);
        expect(paid.visitors![id].contracts).toBe(1);
      }
      expect(paid.hold).toEqual(f.game.hold);
      expect(cover({ ...paid, inPort: false })).toBeUndefined();
      same(paid);
    }
  });

  it('costs the bond and their trust when it is given up', () => {
    const f = found[0];
    const start = { ...f.game, visitors: { [f.ids[0]]: { trust: 4, at: 0, runs: 0, contracts: 0 } } };
    const game = ok(signJoint(start, f.station, f.p.id, f.ids));
    const back = ok(cancel(game, f.p.id));
    expect(back.purse).toBe(game.purse);
    expect(visitorStanding(back, f.ids[0]).points).toBe(2);
    expect(guestsAt(back, f.station).some((g) => g.withUs)).toBe(false);
    expect(refusal(signJoint(back, f.station, f.p.id, f.ids))).toMatch(/off the table/);
  });

  it('puts a partner’s cutter between us and the raiders', () => {
    const f = found.find((x) => x.ids.some((id) => id.includes('/cutter/')))!;
    const game = signed(f);
    const out: Game = { ...game, inPort: false, call: undefined, raids: { day: -1, met: 0 } };
    const guard = cover(out)!;
    expect(game.jobs[0].joint!.partners.map((p) => p.ship)).toContain(guard.lead);
    const alone: Game = { ...out, jobs: out.jobs.map((j) => ({ ...j, joint: undefined })) };
    const met = (g: Game) => Array.from({ length: 300 }, (_, day) =>
      drawMeeting({ ...g, seed: day, raids: { day: -1, met: 0, au: 2.4 } }, 2.7)).filter((x) => x.meeting).length;
    expect(met(out)).toBeLessThan(met(alone));
    const meeting = { id: 'raid-1', raider: 'Cold Tithe', at: out.at, toll: 400, hull: 60 };
    const helped = answers({ ...out, meeting })!, lone = answers({ ...alone, meeting })!;
    expect(helped.fight).toBeGreaterThanOrEqual(lone.fight);
    expect(helped.fightParts.some(([why]) => why.includes(guard.lead))).toBe(true);
  });
});
