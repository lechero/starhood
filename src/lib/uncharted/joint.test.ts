import { describe, expect, it } from 'vitest';
import { cover } from './convoys';
import { castOffHold, tick } from './game';
import { cancel, handOver, payOf, podRate, settlement } from './jobs';
import { OWN_LEAST, asks, bestTeam, postings, rivalOf, signJoint, teamFor, type Posting } from './joint';
import { dockedAt, dueNext, grounded, guestsAt, relayOf } from './lounge';
import { SHORE_DAYS, sharesSay, visitorStanding } from './partners';
import { answers, drawMeeting } from './raiders';
import { readGame } from './save';
import { stations } from './stations';
import { balance, facts, lying, ok, refusal, sailTo } from './test-kit';
import { towns } from './towns';
import { nearTownIds } from './far-ports';
import { DAY, HOUR, cr, townIds, type Game } from './types';
import { whereIs } from './visitors';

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
    // At the far ports it takes a longer wait: far-ports.test.ts.
    const from = new Set(found.map((f) => f.p.from));
    expect(nearTownIds.filter((town) => !from.has(town))).toEqual([]);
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

  /** The crossing flown to one of the stations of the far port, the third on the list so it is no default. */
  function arrive(game: Game, f: Find) {
    const at = stations.filter((s) => s.town === f.p.to)[2].key;
    const out = tick(game, facts(game.at + 60, towns[f.p.from].world, 'burning'));
    const landing = { ...facts(game.at + Math.ceil(f.p.crossing + 1) * DAY, towns[f.p.to].world), station: at };
    return { at, out, landing, there: tick(out, landing) };
  }
  const where = (game: Game, id: string, at = game.at) => stations.filter((s) => guestsAt(game, s.key, at).some((g) => g.visitor.id === id)).map((s) => s.key);

  it('brings the partners to the berths beside ours, where they wait to be paid', () => {
    for (const f of found.slice(0, 10)) {
      const { at, there, landing } = arrive(signed(f), f);
      expect(there.log.filter((l) => l.text.endsWith('docked beside us.'))).toHaveLength(1);
      expect(tick(there, { ...landing, elapsed: landing.elapsed + 1 })).toBe(there);
      const guests = guestsAt(there, at);
      expect(guests.filter((g) => g.withUs === 'unpaid').map((g) => g.visitor.id).sort()).toEqual([...f.ids].sort());
      expect(new Set(guests.map((g) => g.berth)).size).toBe(guests.length);
      // However long we take, they do not leave without their money, and they are nowhere else.
      for (const id of f.ids) for (const days of [0, 2, 9, 80]) expect(where(there, id, there.at + days * DAY)).toEqual([at]);
      same(there);
    }
  });

  it('names their shares on the receipt, and lets them rest before they fly home', () => {
    for (const f of found.slice(0, 10)) {
      const { at, there } = arrive(signed(f), f);
      const job = there.jobs[0];
      const done = handOver(there, job.id);
      const paid = ok(done);
      if (!('say' in done)) throw new Error('no receipt');
      for (const p of job.joint!.partners) {
        expect(done.say).toContain(p.ship);
        expect(done.say).toContain(cr(p.share));
      }
      same(paid);
      for (const id of f.ids) {
        const guest = guestsAt(paid, at).find((g) => g.visitor.id === id)!;
        expect(guest).toMatchObject({ landed: true, until: paid.at + SHORE_DAYS * DAY });
        expect(guest.withUs).toBeUndefined();
        expect(relayOf(paid, guest)).toBeUndefined();
        expect(grounded(guest)).toBe(false);
        expect(where(paid, id, guest.until - 1)).toEqual([at]);
        // Nobody announces them at a port they cannot reach in time.
        for (const s of stations) for (const v of dueNext(paid, s.key)) if (v.visitor.id === id) expect(v.since).toBeGreaterThan(guest.docks - 2);
        // On the way home they are at no berth. Then the timetable has them where they said.
        expect(where(paid, id, guest.until + 1)).toEqual([]);
        expect(where(paid, id, guest.docks - 1)).toEqual([]);
        expect(where(paid, id, guest.docks + 1)).toEqual([guest.other]);
        expect(whereIs(id, guest.docks + 1)!.since).toBeCloseTo(guest.docks);
      }
      const later = tick(paid, { ...facts(Math.max(...paid.moored!.ships.map((s) => s.docks)) + DAY, towns[f.p.to].world), station: at });
      expect(later.moored).toBeUndefined();
    }
  });

  it('takes them along again when we leave with the load, or sign the next one there', () => {
    const f = found.find((x) => x.ids.length > 1)!;
    const { at, there } = arrive(signed(f), f);
    const away = tick(there, facts(there.at + DAY, towns[f.p.to].world, 'burning'));
    expect(away.log.filter((l) => l.text.endsWith('cast off with us.'))).toHaveLength(2);
    for (const id of f.ids) expect(where(away, id)).toEqual([]);
    const back = tick(away, { ...facts(away.at + DAY, towns[f.p.to].world), station: at });
    expect(guestsAt(back, at).filter((g) => g.withUs === 'unpaid')).toHaveLength(f.ids.length);

    // The first of them signs again. The other stays, and keeps the berth.
    const paid = ok(handOver(back, back.jobs[0].id));
    const [again, stays] = f.ids;
    const next: Game = { ...paid, jobs: [{ ...there.jobs[0], from: f.p.to, to: f.p.from, taken: paid.at + HOUR, joint: { ...there.jobs[0].joint!, station: at, partners: there.jobs[0].joint!.partners.filter((p) => p.id === again) } }], at: paid.at + HOUR };
    expect(guestsAt(next, at, next.at + 20 * DAY).filter((g) => g.withUs === 'sailing').map((g) => g.visitor.id)).toEqual([again]);
    const gone = tick(next, facts(next.at + HOUR, towns[f.p.to].world, 'burning'));
    expect(where(gone, again)).toEqual([]);
    expect(where(gone, stays)).toEqual([at]);
  });

  it('lists the shares of one, two and three', () => {
    const [a, b, c] = [{ ship: 'Tall Otter', share: 900 }, { ship: 'Iron Bell', share: 80 }, { ship: 'Last Tide', share: 1200 }];
    expect(sharesSay([a])).toBe('Tall Otter collects 900 cr');
    expect(sharesSay([a, b])).toBe('Tall Otter collects 900 cr and Iron Bell 80 cr');
    expect(sharesSay([a, b, c])).toBe('Tall Otter collects 900 cr, Iron Bell 80 cr and Last Tide 1,200 cr');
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
