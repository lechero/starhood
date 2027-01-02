import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { heads } from './crew';
import { deepPorts } from './deep-jobs';
import { farStationArt, isFarTown, nearTownIds, outward, talkedOf } from './far-ports';
import { board } from './jobs';
import { massOf, tick } from './game';
import { ownPods, prices, sellsHere, stow, wantsHere } from './goods';
import { fareRows, portRows, priceRows } from './guide';
import { keepFood, larderDays, openLarder, POD_DAYS, storesHold, storesReach } from './larder';
import { market } from './market';
import type { StationOwner } from './owners';
import { rumoursAt } from './bar';
import { postings } from './joint';
import { guestsAt, relayHold, relayOf, troubleOf } from './lounge';
import { liftsAt, liftsPosted, rushOn } from './orbit-work';
import { stations } from './stations';
import { wares } from './straight-run';
import { exchangeNotice } from './street';
import { lay } from './planner';
import { procurement } from './procurement';
import { readGame } from './save';
import { DEC_2026, facts, lying, sailTo } from './test-kit';
import { towns } from './towns';
import { DAY, farTownIds, goodsIds, townIds, type Game, type TownId } from './types';
import { sheet } from './upgrades';

const guide = readFileSync('docs/UNCHARTED.md', 'utf8');
/** A ship that a yard has done all it can for. */
const fitted = (town: TownId, more: Partial<Game> = {}): Game => ({ ...lying(town, 7, DEC_2026), purse: 60_000, upgrades: { tanks: 3, provisions: 3, hold: 3, drive: 2 }, ...more });
const food = (game: Game, pods: number): Game => ({ ...game, hold: stow(game.hold, 'food', pods, 10) });

describe('the five far ports', () => {
  it('have what the other nine have', () => {
    for (const id of farTownIds) {
      const town = towns[id];
      expect(town.places, id).toEqual(expect.arrayContaining(['harbour', 'exchange', 'bar', 'jobs']));
      for (const place of ['harbour', 'bar', 'exchange'] as const) expect(town.keepers[place], id + ' ' + place).toBeDefined();
      for (const number of [town.fuelPerTonne, town.berthFee, town.provisionsPerHeadDay]) expect(number, id).toBeGreaterThan(0);
      expect(town.sells.length, id).toBeGreaterThanOrEqual(3);
      expect(town.wants.length, id).toBeGreaterThanOrEqual(8);
      expect(prices[id].food, id).toBeDefined();
    }
    for (const row of [...portRows(), ...fareRows()]) expect(guide, row).toContain(row);
    for (const row of priceRows(farTownIds)) if (/\d/.test(row)) expect(guide, row).toContain(row);
  });
  it('give a reason to haul both ways', () => {
    for (const id of farTownIds) {
      const out = goodsIds.filter((g) => wantsHere(id, g) && nearTownIds.some((near) => sellsHere(near, g) && prices[id][g]![0] > 2 * prices[near][g]![0]));
      expect(out.length, 'out to ' + id).toBeGreaterThanOrEqual(3);
      const home = goodsIds.filter((g) => sellsHere(id, g) && nearTownIds.some((near) => wantsHere(near, g) && prices[near][g]![0] > 1.2 * prices[id][g]![0]));
      expect(home.length, 'home from ' + id).toBeGreaterThanOrEqual(1);
    }
  });
  it('are not spoken of before she could go there', () => {
    const fresh = lying('highport', 3, DEC_2026);
    expect(outward(fresh)).toBe(false);
    expect(talkedOf(fresh)).toEqual(nearTownIds);
    for (const from of nearTownIds) for (let day = 0; day < 60; day += 3) {
      const game = { ...lying(from, 3, DEC_2026), at: day * DAY, purse: 90_000 };
      for (const offer of board(game, from)) expect(isFarTown(offer.to), offer.id).toBe(false);
    }
    const later = { ...fresh, at: 400 * DAY };
    expect(market(later).some((news) => isFarTown(news.town))).toBe(false);
    expect([0, 60, 120, 180, 240].some((more) => market({ ...later, at: later.at + more * DAY, upgrades: { tanks: 1, provisions: 1 } }).some((news) => isFarTown(news.town)))).toBe(true);
    expect(outward({ ...fresh, upgrades: { tanks: 1, provisions: 1 } })).toBe(true);
    expect(outward({ ...fresh, tally: { ...fresh.tally, visited: ['titan'] } })).toBe(true);
  });
  it('are posted for on this side of the belt when her stores reach them', () => {
    expect(deepPorts(lying('occator', 7, DEC_2026), 'occator')).toEqual([]);
    expect(deepPorts(fitted('shackleton'), 'shackleton')).toEqual([]);
    expect(deepPorts(fitted('occator'), 'occator')).toContain('callisto');
    expect(deepPorts(fitted('highport'), 'highport')).not.toContain('pluto');
    expect(deepPorts(food(fitted('highport'), 64), 'highport')).toEqual([...farTownIds]);
    let seen = 0;
    for (let day = 0; day < 60; day += 3) {
      const offers = board({ ...fitted('occator'), at: day * DAY }, 'occator').filter((o) => isFarTown(o.to));
      expect(offers.length).toBeLessThanOrEqual(1);
      seen += offers.length;
    }
    expect(seen).toBeGreaterThan(3);
  });
});

describe('the rooms of a far port', () => {
  it('have a small picture of every station, and none too many', () => {
    const wanted = stations.filter((s) => isFarTown(s.town)).map((s) => farStationArt(s.key));
    expect(wanted).toHaveLength(40);
    expect(wanted.filter((file) => !existsSync('public' + file))).toEqual([]);
    expect(readdirSync('public/uncharted/ports/stations')).toHaveLength(wanted.length);
  });

  it('have captains, work and talk in them at every station on every day, and nobody who needs somebody that is not there', () => {
    for (const id of farTownIds) {
      let met = 0, runs = 0, lifts = 0, tables = 0, talk = 0;
      const scenes = stations.filter((scene) => scene.town === id);
      expect(scenes.length, id).toBeGreaterThan(0);
      for (let day = 0; day < 120; day += 2) {
        const game: Game = { ...fitted(id), at: day * DAY + 5_000, tally: { ...fitted(id).tally, visited: [id] } };
        lifts += liftsAt(game, id).length;
        talk += rumoursAt(game, id).length;
        expect(liftsPosted(id)).toBeGreaterThan(0);
        for (let hour = 0; hour < 24; hour += 8) rushOn(game, id, day + hour / 24);
        for (const scene of scenes) {
          tables += postings(game, scene.key).length;
          for (const guest of guestsAt(game, scene.key)) {
            met++;
            expect(troubleOf(guest) === undefined || relayOf(game, guest) !== undefined).toBe(true);
            const relay = relayOf(game, guest);
            if (relay) { runs++; relayHold(game, relay); expect(relay.offer.pay).toBeGreaterThan(0); }
          }
        }
      }
      for (const [what, n] of Object.entries({ met, runs, lifts, tables, talk })) expect(n, id + ' ' + what).toBeGreaterThan(0);
    }
  }, 30_000);
});

describe('food in the hold', () => {
  it('counts for how far she may go, and only our own', () => {
    const game = fitted('highport');
    expect(storesReach(game)).toBe(sheet(game).provisionsDays);
    const stocked = food(game, 10);
    expect(larderDays(stocked)).toBe(Math.floor((10 * POD_DAYS) / heads(stocked)));
    expect(storesHold(game, storesReach(game), 'highport')).toBeUndefined();
    const why = storesHold(game, storesReach(game) + 40, 'highport')!;
    const asked = Number(/(\d+) more pod/.exec(why)?.[1] ?? 1);
    expect(storesHold(food(game, asked), storesReach(game) + 40, 'highport')).toBeUndefined();
    expect(storesHold(food(game, asked - 1), storesReach(game) + 40, 'highport')).toBeDefined();
  });
  it('is opened when the store room is empty, a pod a head, and written down', () => {
    const game = { ...food(fitted('titan'), 12), provisions: 1 };
    const fed = openLarder(game, 4);
    expect(ownPods(fed, 'food')).toBe(12 - heads(game));
    expect(fed.provisions).toBe(1 + heads(game) * POD_DAYS);
    expect(openLarder({ ...game, provisions: 500 }, 4)).toMatchObject({ provisions: 500 });
  });
  it('is kept back where nobody grows any: Pip does not offer it to the office', () => {
    const there = food(fitted('titania'), 30);
    const keep = keepFood(there, 'titania');
    expect(keep).toBeGreaterThan(0);
    expect(keep).toBeLessThan(30);
    expect(keepFood(food(fitted('occator'), 30), 'occator')).toBe(0);
    expect(wares(food(fitted('titania'), keep), 'titania')).toEqual([]);
    expect(wares(there, 'titania')).toMatchObject([{ goods: 'food', pods: 30 - keep }]);
    expect(exchangeNotice('titania', food(fitted('titania'), keep), 'x')).toMatch(/^Buy/);
    const owner = { id: 'longline', name: 'Longline Deep Space', kind: 'corporation' } as StationOwner;
    for (let week = 0; week < 30; week++) for (const own of [keep, 30]) {
      const game = { ...food(fitted('titania'), own), at: week * 7 * DAY };
      for (const order of procurement(game, 'titania', owner).orders) if (order.goods === 'food') {
        expect(order.pods).toBeLessThanOrEqual(own - keepFood(game, 'titania'));
        if (own <= keepFood(game, 'titania') && !order.priority) expect(order.hold).toMatch(/way back/);
      }
    }
  });
  it('feeds them all the way out to Titania', () => {
    const start = { ...food(fitted('titan'), 30), provisions: sheet(fitted('titan')).provisionsDays * heads(fitted('titan')) };
    let game = tick(start, facts(start.at + 60, 'titan', 'burning', 9.6));
    for (let day = 10; day <= 400; day += 10) game = tick(game, facts(day * DAY, 'titan', 'coasting', 12));
    expect(game.short).toBeFalsy();
    expect(ownPods(game, 'food')).toBeLessThan(30);
    expect(ownPods(game, 'food')).toBeGreaterThan(0);
  });
});

describe('the way there and back', () => {
  const ship = fitted('highport');
  it('is laid on the real orbits from five to forty times as far as the Sun is from us, inside one tank', () => {
    for (const [from, to, least, most] of [['ceres', 'callisto', 60, 230], ['earth', 'titan', 200, 300], ['titan', 'titania', 270, 420], ['titania', 'triton', 650, 920], ['triton', 'pluto', 850, 1_050], ['pluto', 'earth', 900, 1_100]] as const) {
      const course = lay(from, to, DEC_2026 + 100, 1, ship);
      if (typeof course === 'string') throw new Error(from + ' to ' + to + ': ' + course);
      const days = (course.arrival - course.departure) / DAY;
      expect(days, from + ' to ' + to).toBeGreaterThan(least);
      expect(days, from + ' to ' + to).toBeLessThan(most);
      expect(course.fuelUsed, from + ' to ' + to).toBeLessThan(massOf(ship).tankKg);
    }
  }, 30_000);
  it('never strands her: with nothing at all there is a job paid in advance, and no crossing is refused for food', () => {
    for (const id of farTownIds) for (const day of [0, 3, 30, 200]) {
      const broke: Game = { ...lying(id, 7, DEC_2026), at: day * DAY, purse: 0, fuel: 0, provisions: 0, upgrades: { tanks: 1, provisions: 1 } };
      const offer = board(broke, id).find((o) => o.advance);
      expect(offer, id + ' on day ' + day).toBeDefined();
      expect(storesHold(broke, 1_200, id), id).toBeUndefined();
      expect(offer!.pods, id).toBeGreaterThan(0);
    }
  });
});

describe('a save', () => {
  it('of a ship at a far port opens as it was written', () => {
    for (const id of farTownIds) {
      const game = food(sailTo(fitted('highport'), id, 250, towns[id].au), 5);
      const cargo = { ...game, hold: stow(stow(game.hold, 'helium3', 4, 700), 'comet-ice', 1, 3_000) };
      expect(readGame(JSON.parse(JSON.stringify(cargo))), id).toEqual(cargo);
    }
  });
  it('from before the far ports opens too, and knows nothing of them', () => {
    const old = JSON.parse(JSON.stringify(lying('occator', 11, DEC_2026)));
    for (const word of [...farTownIds, 'helium3', 'nitrogen', 'tholin', 'comet-ice']) expect(JSON.stringify(old)).not.toContain('"' + word + '"');
    const game = readGame(old)!;
    expect(game).toEqual(old);
    expect(outward(game)).toBe(false);
    expect(townIds.filter((id) => game.seen[id] && isFarTown(id))).toEqual([]);
  });
});
