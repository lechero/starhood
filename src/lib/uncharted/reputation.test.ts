import { describe, expect, it } from 'vitest';
import { addRumour } from './bar';
import { callers, captainOf } from './captains';
import { newGame, tick } from './game';
import { goodsNames, stow } from './goods';
import { accept, cancel, firstOffers, handOver, load } from './jobs';
import { greeting, privatePremium, standing, tradeCap } from './reputation';
import { readGame } from './save';
import { askAround, captainOffer, duty, homePort, introduction, mission, nextSupply, signMission, tradePods, tradeQuote } from './shipboard';
import { launchShuttle, settleShuttle, shuttleOffers } from './shuttle';
import { balance, facts, lying, ok, refusal, sailTo } from './test-kit';
import { DAY, type Game } from './types';

const sender = captainOf('fleet/wayfarer')!;
const sister = captainOf('fleet/tranquility')!;
const reload = (game: Game) => readGame(JSON.parse(JSON.stringify(game)))!;
const loaded = (game: Game) => tick(game, { ...facts(game.busy!.until, sender.ship.id, 'parked'), withShip: true });

function delivered(game: Game, days = 1) {
  const job = captainOffer(game, sender, 'cargo', false);
  const ready = loaded(ok(signMission(game, sender, job.id)));
  const receiver = captainOf(job.recipient)!;
  const lock = { state: 'keeping' as const, to: receiver.to, name: receiver.ship.name, hardDock: true };
  const arrival = { ...ready, at: ready.at + DAY * days };
  return { job, receiver, lock, game: ok(handOver(arrival, job.id, lock)) };
}

describe('personal standing', () => {
  it('counts completed trades by volume, caps each posting and remembers a sale through reload', () => {
    const start = newGame(5);
    expect(greeting(start, sender)).toBe(sender.greeting);
    const price = (g: Game) => tradeQuote(g, sender, 'propellant')!.price;
    const bid = (g: Game) => tradeQuote(g, sender, 'food')!.price;
    const bulk = ok(tradePods(start, sender, 'propellant', 4));
    let split = start;
    for (let i = 0; i < 4; i++) split = ok(tradePods(split, sender, 'propellant', 1));
    expect(standing(split, sender).points).toBe(tradeCap);
    expect(standing(bulk, sender).points).toBe(tradeCap);
    expect(standing(bulk, sender).rank.name).toBe('Familiar');
    expect(price(bulk)).toBeLessThan(price(start));
    expect(bid(bulk)).toBeGreaterThan(bid(start));
    expect(standing(bulk, sister).points).toBe(0);
    expect(tradeQuote(bulk, sister, 'propellant')!.price).toBe(tradeQuote(start, sister, 'propellant')!.price);
    expect(refusal(tradePods(bulk, sender, 'propellant', 99))).toBeTruthy();
    const stocked = { ...bulk, at: nextSupply(bulk), hold: stow(bulk.hold, 'food', 2, 60) };
    const sold = reload(ok(tradePods(stocked, sender, 'food', 2)));
    expect(sold.purse).toBe(stocked.purse + 2 * bid(stocked));
    expect(sold.purse).toBe(balance(sold));
    expect(standing(sold, sender)).toMatchObject({ points: 5, tradePoints: 2, priority: true, memory: { pods: 6 } });
    expect(greeting(sold, sender)).toContain('2 pods of food');
    expect(greeting(sold, sender)).toContain(sender.welcomeBack);
    expect(greeting(sold, sister)).toBe(sister.greeting);
    expect(readGame({ ...sold, contacts: { [sender.to]: { ...sold.contacts![sender.to], tradePoints: -1 } } })).toBeUndefined();
  });

  it('shares one successful delivery with its two captains, even from a legacy contract', () => {
    const start = newGame(11);
    const { game, receiver, job, lock } = delivered(start);
    expect(standing(game, sender).points).toBe(3);
    expect(standing(game, receiver).points).toBe(3);
    expect(greeting(game, sender)).toContain(receiver.ship.name);
    expect(greeting(game, receiver)).toContain(sender.ship.name);
    expect(refusal(handOver(game, job.id, lock))).toBeTruthy();
    expect(Object.keys(game.contacts!)).toHaveLength(2);
    const late = delivered(start, 5);
    expect(standing(late.game, sender).points).toBe(1);
    expect(standing(late.game, receiver).points).toBe(1);
    const station = mission(start, sender);
    const signed = ok(signMission(start, sender, station.id));
    expect(signed.contacts).toBeUndefined();
    const old = reload({ ...signed, jobs: signed.jobs.map((j) => ({ ...j, issuer: undefined })) });
    const arrived = sailTo(loaded(old), station.to, 1);
    expect(ok(cancel(arrived, station.id)).contacts).toBeUndefined();
    const paid = ok(handOver(arrived, station.id));
    expect(standing(paid, sender).points).toBe(3);
    expect(Object.keys(paid.contacts!)).toHaveLength(1);
  });

  it('keeps ordinary station work separate from a captain’s book', () => {
    const offer = firstOffers[1];
    const accepted = ok(accept(lying(), offer));
    const arrived = sailTo(ok(load(accepted, offer.id)), offer.to, 1);
    expect(ok(handOver(arrived, offer.id)).contacts).toBeUndefined();
  });

  it('counts a shuttle exactly once on return, even after a save', () => {
    const start = lying();
    const run = shuttleOffers(start)[0];
    const out = reload(ok(launchShuttle(start, run.id, start.at)));
    expect(settleShuttle(out).contacts).toBeUndefined();
    const home = settleShuttle({ ...out, at: out.shuttle!.runs[0].until });
    expect(standing(home, run.captain).points).toBe(1);
    expect(greeting(home, run.captain)).toContain(run.load.toLowerCase());
    expect(settleShuttle(home)).toBe(home);
  });

  it('checks the priority unlock again when signing and respects its tighter deadline', () => {
    const start = newGame(73);
    const posted = captainOffer(start, sender, 'priority', false);
    expect(refusal(signMission(start, sender, posted.id))).toContain('Trusted');
    const known = delivered(ok(tradePods(start, sender, 'ice', 2))).game;
    const signed = reload(ok(signMission(known, sender, posted.id)));
    expect(signed.jobs[0]).toMatchObject({ issuer: sender.to, priority: true, loaded: true, days: 1, pods: 5 });
    expect(posted.heads).toBeGreaterThan(0);
    expect(posted.pay).toBeGreaterThan(captainOffer(start, sender, 'passengers', false).pay);
    expect(refusal(signMission(loaded(signed), sender, posted.id))).toBeTruthy();
    expect(refusal(signMission({ ...known, at: nextSupply(known) }, sender, posted.id))).toContain('expired');
    expect(refusal(askAround(known, sender, 'private'))).toContain('Confidant');
    const receiver = captainOf(posted.recipient)!;
    const lock = { state: 'keeping' as const, to: receiver.to, name: receiver.ship.name, hardDock: true };
    const paid = reload(ok(handOver(loaded(signed), posted.id, lock)));
    expect(standing(paid, sender)).toMatchObject({ points: 8, privateLead: true });
    expect(standing(paid, receiver).privateLead).toBe(false);
    expect(ok(askAround(paid, sender, 'private')).rumours[0].premium).toBeTruthy();
  });

  it('makes a real, expiring private bid in every fleet, without changing unrelated prices', () => {
    expect(new Set(callers.map((who) => who.welcomeBack)).size).toBe(callers.length);
    for (const captain of callers) {
      const fresh = newGame(18);
      const game = { ...fresh, contacts: { [captain.to]: { trust: 8, deliveries: 3, pods: 0, last: 'Good run.', at: 0, tradeUntil: 0, tradePoints: 0 } } };
      expect(refusal(askAround(fresh, captain, 'private'))).toBeTruthy();
      const heard = reload(ok(askAround(game, captain, 'private')));
      const lead = heard.rumours[0];
      const buyer = captainOf(lead.target)!;
      const item = lead.premium!;
      expect(homePort(buyer)).toBe(homePort(captain));
      expect(lead.text).toContain(goodsNames[item].toLowerCase());
      expect(ok(askAround(heard, captain, 'private'))).toBe(heard);
      const quote = (g: Game) => tradeQuote(g, buyer, item)!;
      const improved = quote(heard);
      expect(introduction(heard, buyer)).toContain(captain.name);
      expect(introduction({ ...heard, at: lead.until }, buyer)).toBeUndefined();
      expect(improved.price).toBe(Math.round(quote(game).price * (1 + privatePremium / 100)));
      const stock = duty(buyer).stock[0][0];
      expect(tradeQuote(heard, buyer, stock)!.premium).toBe(false);
      const sold = ok(tradePods({ ...heard, hold: stow([], item, 1) }, buyer, item, 1));
      expect(sold.purse - heard.purse).toBe(improved.price);
      expect(quote({ ...heard, at: lead.until }).premium).toBe(false);
      expect(quote({ ...heard, rumours: [lead, lead] }).price).toBe(improved.price);
      const full = { ...lead, premium: undefined };
      const crowded = { ...heard, rumours: [...Array(29).fill(full), lead] };
      const rumours = addRumour(crowded, full);
      expect(rumours).toHaveLength(30);
      expect(quote({ ...heard, rumours }).price).toBe(improved.price);
    }
  });
});
