import { describe, expect, it } from 'vitest';
import { board, cancel, handOver, jobSpace, payOf } from './jobs';
import { holdsTrue } from './bar';
import { captainOf } from './captains';
import { DRINK, drink, guestsAt, news, relayHold, relayOf, takeOver, troubleOf } from './lounge';
import { everyLine, flagSay, loungeSay, troubleSay, type Topic } from './lounge-words';
import { visitorStanding } from './partners';
import { readGame } from './save';
import { stations } from './stations';
import { lying, ok, refusal, sailTo, balance } from './test-kit';
import { towns } from './towns';
import { isFarTown } from './far-ports';
import { DAY, HOUR, townIds, type Game } from './types';
import { everyVisitor, townAt, type Visit } from './visitors';

/** Every captain at a berth of some ports, over a few weeks, with a game that lies there. */
function meetings(days = [0, 5, 11, 20]) {
  const out: { game: Game; station: string; guest: Visit }[] = [];
  for (const town of townIds) {
    const start = lying(town);
    for (const day of days) {
      const game = { ...start, at: start.at + day * DAY };
      for (const s of stations.filter((x) => x.town === town).slice(0, 4))
        for (const guest of guestsAt(game, s.key)) out.push({ game, station: s.key, guest });
    }
  }
  return out;
}
const met = meetings();
const same = (game: Game) => expect(readGame(JSON.parse(JSON.stringify(game)))).toEqual(game);

describe('a drink and the news', () => {
  it('buys a point of trust, once in a stay', () => {
    const { game, station, guest } = met[0];
    const { id } = guest.visitor;
    const after = ok(drink(game, station, id));
    expect(after.purse).toBe(game.purse - DRINK);
    expect(visitorStanding(after, id).points).toBe(1);
    expect(refusal(drink(after, station, id))).toMatch(/One is enough/);
    expect(refusal(drink({ ...game, purse: 5 }, station, id))).toMatch(/15 cr short/);
    expect(refusal(drink(game, station, 'visitor/nobody/1'))).toMatch(/cast off/);
    expect(refusal(drink({ ...game, call: undefined }, station, id))).toMatch(/cast off/);
    expect(balance(after)).toBe(after.purse);
    same(after);
  });

  it('tells one true thing a stay, and never one you have heard', () => {
    let told = 0;
    for (const { game, station, guest } of met) {
      const d = news(game, station, guest.visitor.id);
      if ('no' in d) continue;
      told++;
      const rumour = d.game.rumours[0];
      expect(rumour.source).toBe(guest.visitor.ship);
      expect(holdsTrue(d.game, rumour), rumour.text).toBe(true);
      expect(d.game.purse).toBe(game.purse);
      expect(refusal(news(d.game, station, guest.visitor.id))).toMatch(/all they know/);
    }
    expect(told / met.length).toBeGreaterThan(0.9);
  });

  it('gives each captain at a port something else to tell', () => {
    let game = lying('highport');
    for (const s of stations.filter((x) => x.town === 'highport').slice(0, 6))
      for (const guest of guestsAt(game, s.key)) {
        const d = news(game, s.key, guest.visitor.id);
        if ('game' in d) game = d.game;
      }
    const ids = game.rumours.map((r) => r.id);
    expect(ids.length).toBeGreaterThan(3);
    expect(new Set(ids).size).toBe(ids.length);
    same(game);
  });
});

describe('a run taken over', () => {
  const runs = met.flatMap((m) => {
    const relay = relayOf(m.game, m.guest);
    return relay ? [{ ...m, relay }] : [];
  });

  it('is on offer from about half the captains, and most fit a new ship', () => {
    // At a far port only who goes on to another port has one to give away.
    const near = (list: { station: string }[]) => list.filter((m) => !isFarTown(townAt(m.station))).length;
    expect(near(runs) / near(met)).toBeGreaterThan(0.4);
    expect(near(runs) / near(met)).toBeLessThan(0.75);
    expect(runs.length - near(runs)).toBeGreaterThan(10);
    expect(runs.filter((r) => !relayHold(r.game, r.relay)).length / runs.length).toBeGreaterThan(0.75);
  });

  it('is for the port that captain was bound for, with the cut taken off', () => {
    for (const { relay, guest } of runs) {
      expect(relay.offer.to).toBe(stations.find((s) => s.key === guest.other)!.town);
      expect(relay.offer.pay).toBeLessThan(relay.whole);
      expect(relay.offer.pods + relay.offer.heads).toBeGreaterThan(0);
      expect(relay.offer.id.length).toBeLessThanOrEqual(80);
      if (relay.offer.from === relay.offer.to) expect(captainOf(relay.offer.recipient)).toBeDefined();
      else expect(relay.offer.recipient).toBeUndefined();
    }
  });

  it('comes aboard at once, pays at the far job board, and is remembered', () => {
    let flown = 0;
    for (const { game, station, guest, relay } of runs) {
      if (relayHold(game, relay) || relay.offer.recipient || flown > 11) continue;
      flown++;
      const { id } = guest.visitor;
      const taken = ok(takeOver(game, station, id));
      expect(taken.jobs[0]).toMatchObject({ id: relay.offer.id, loaded: true, passedOn: id });
      expect(jobSpace(taken).pods).toBe(jobSpace(game).pods - relay.offer.pods);
      expect(relayOf(taken, guest)).toBeUndefined();
      expect(refusal(takeOver(taken, station, id))).toMatch(/nothing left/);
      same(taken);
      const there = sailTo(taken, relay.offer.to, relay.offer.days - 1);
      const paid = ok(handOver(there, relay.offer.id));
      expect(paid.purse - there.purse).toBeGreaterThanOrEqual(payOf(there, relay.offer));
      expect(visitorStanding(paid, id).points).toBe(3);
      expect(paid.visitors![id].runs).toBe(1);
      expect(paid.jobs).toEqual([]);
      const late = ok(handOver({ ...there, at: there.at + 9 * DAY }, relay.offer.id));
      expect(visitorStanding(late, id).points).toBe(1);
    }
    expect(flown).toBeGreaterThan(8);
  });

  it('pays more of itself to a captain they trust, and less trust when it is given up', () => {
    const { game, station, guest, relay } = runs.find((r) => !relayHold(r.game, r.relay))!;
    const { id } = guest.visitor;
    const friend = { ...game, visitors: { [id]: { trust: 8, at: 0, runs: 0, contracts: 0 } } };
    expect(relayOf(friend, guest)!.offer.pay).toBeGreaterThan(relay.offer.pay);
    const dropped = ok(cancel(ok(takeOver(friend, station, id)), relay.offer.id));
    expect(visitorStanding(dropped, id).points).toBe(6);
    expect(dropped.hold).toEqual(game.hold);
    expect(relayOf(dropped, guest)).toBeUndefined();
  });

  it('clears the way for the next stay', () => {
    const { game, guest } = runs[0];
    const after = { ...game, visitors: { [guest.visitor.id]: { trust: 0, at: 0, runs: 0, contracts: 0, relay: guest.call - 1, drink: guest.call - 1, news: guest.call - 1 } } };
    expect(relayOf(after, guest)).toBeDefined();
  });

  it('pays about what the job boards pay', () => {
    const { game } = runs.find((r) => r.guest.station.startsWith('station/earth'))!;
    const perDay = (o: { pay: number; pods: number; days: number }) => o.pay / Math.max(1, o.pods);
    const usual = board(game, 'highport').filter((o) => o.pods && !o.heads).map(perDay);
    const passed = runs.filter((r) => r.relay.offer.from === 'highport' && r.relay.offer.pods > 0 && !r.relay.offer.recipient).map((r) => perDay(r.relay.offer));
    const mean = (l: number[]) => l.reduce((n, x) => n + x, 0) / l.length;
    expect(mean(passed)).toBeLessThan(mean(usual) * 2.5);
  });
});

describe('what captains say', () => {
  const all = everyVisitor().slice(0, 400);
  const facts = { to: 'Phobos Yard', leaves: '3 days', docks: '40 days', share: '900 cr', ours: 'Windfall' };
  it('fills in every line, and never says he or she of a captain', () => {
    for (const v of all) {
      for (const topic of Object.keys(everyLine.lines) as Topic[]) for (const round of [0, 1, 2]) {
        const line = loungeSay(v, topic, round, facts);
        expect(line, topic).not.toMatch(/[{}]|undefined/);
        expect(line).not.toMatch(/\b(he|him|his)\b/i);
        expect(line).toMatch(/^[A-Z0-9]/);
      }
      expect(flagSay(v).length).toBeGreaterThan(10);
    }
  });
  it('has a reason for every run that is passed on', () => {
    for (const { guest } of met) {
      const trouble = troubleOf(guest);
      if (trouble) expect(troubleSay(guest.visitor, trouble, guest.call).length).toBeGreaterThan(20);
    }
  });
  it('knows every port by name', () => expect(townIds.every((t) => towns[t].name.length > 3)).toBe(true));
});

it('forgets the captains it knows least when the book is full', () => {
  let game = lying('highport');
  const guests = stations.flatMap((s) => (s.town === 'highport' ? guestsAt(game, s.key).map((g) => ({ g, s })) : []));
  const first = guests[0];
  game = ok(drink(game, first.s.key, first.g.visitor.id));
  const filler = Object.fromEntries(everyVisitor().slice(300, 360).map((v) => [v.id, { trust: 0, at: HOUR, runs: 0, contracts: 0 }]));
  game = ok(drink({ ...game, visitors: { ...filler, ...game.visitors } }, guests[1].s.key, guests[1].g.visitor.id));
  expect(Object.keys(game.visitors!).length).toBeLessThanOrEqual(61);
  expect(game.visitors![first.g.visitor.id].trust).toBe(1);
  expect(game.visitors![guests[1].g.visitor.id].trust).toBe(1);
});
