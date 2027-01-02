import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { groundRows, moonRows } from './moon-guide';
import { bayHold, balance, bays, dayAt, flows, galleryFor, orderBay, peopleIn } from './bays';
import { bedUnder, buyClaim, listing, officeOf, priceOf, siteOf, sites } from './claims';
import type { Bay, BayId } from './company-types';
import { newGame } from './game';
import { goodsNames, listPrice, moonGoods, wantsHere } from './goods';
import { liftCost, liftPrice, machinesFor, nightAt, onMoon, openBay, sunOn } from './moon-works';
import { laneBuy, sourcesOf } from './lines';
import { aimDriver, caughtFor, driverWords, leftFor, thrown } from './mass-driver';
import { groundTip, isMoonTown, letsGround, moonHold, moonTowns, townFor } from './moon-office';
import { groundsOf, moonSite, moonSites } from './moon-sites';
import { groundGreetings, groundVoices } from './moon-words';
import { climb, moonIds, moons, overhead, sunTurns } from './moons';
import { paceOf, tugPrice } from './outposts';
import { deepShare, shareOf } from './rocks';
import { visitHold } from './rock-site';
import { readGame } from './save';
import { towns } from './towns';
import { DAY, townIds, type Deed, type Did, type Game } from './types';

const BEGIN = 2_461_400.5, AT = 400 * DAY;
const ok = (d: Did) => { if ('no' in d) throw new Error(d.no); return d.game; };
const captain = (town: Game['call'] extends infer C ? NonNullable<C> extends { town: infer T } ? T : never : never, purse = 120_000): Game => ({ ...newGame(7, BEGIN), at: AT, purse, inPort: true, world: towns[town].world, call: { town, since: AT, berthPaid: true, rounds: 0 } });
const firm = (town: Parameters<typeof captain>[0], purse = 120_000): Game => ({ ...captain(town, purse), company: { name: 'Fuentes & Aunt', since: 0, account: 50_000, day: 400, lines: [], weeks: [], news: [], made: 0 } });
/** A base on a piece of ground, with these bays open and something in store. */
const based = (game: Game, id: string, open: BayId[], store: NonNullable<Deed['gallery']>['store'] = {}, more: Partial<Record<BayId, Partial<Bay>>> = {}): Game => ({
  ...game, deeds: [...game.deeds, { site: id, day: 300, price: siteOf(id)!.price, taken: 0, state: 'held', outpost: { ready: 0, pods: 0, at: AT, works: ['drill'], seen: 99 }, base: { rooms: [{ id: 'shaft', since: 0, ready: 1 }], cut: 1 }, gallery: { bays: open.map((bay) => ({ id: bay, since: 0, ready: 1, ran: 1, ...more[bay] })), store } }],
});
const only = (game: Game) => game.deeds[0];

describe('what is true of a moon', () => {
  test('gravity, size and the speed to get away from it agree with one another', () => {
    for (const id of moonIds) {
      const { gravity, km, escape, loose } = moons[id];
      // The two little moons of Mars are no balls, so theirs is a figure for the middle of them.
      expect(Math.abs(Math.sqrt(2 * gravity * km * 1_000) / 1_000 / escape - 1), id).toBeLessThan(loose ? 0.1 : 0.05);
    }
  });
  test('the sky is as full as it should be: the Earth is two degrees wide, Mars forty from Phobos, Jupiter nineteen from Io', () => {
    expect(overhead(moons.moon)).toBeCloseTo(1.9, 1);
    expect(overhead(moons.phobos)).toBeGreaterThan(40);
    expect(overhead(moons.io)).toBeCloseTo(19, 0);
  });
  test('a night on the Moon is two weeks, and every night ends', () => {
    for (let day = 0; day < 60; day += 3) {
      const { up, days } = sunTurns(8.5, 31.4, BEGIN + day);
      expect(days).toBeGreaterThan(0);
      expect(days).toBeLessThan(15);
      expect(sunTurns(8.5, 31.4, BEGIN + day + days + 0.1).up).toBe(!up);
    }
  });
  test('the heavier the moon, the dearer the way up, and nothing where nothing weighs anything', () => {
    expect(climb(moons.ganymede)).toBeGreaterThan(climb(moons.moon));
    const way = (id: string) => liftPrice('moon/' + id);
    expect(liftCost('moon/stickney', 30)).toBe(0);
    expect(way('swift')).toBe(0);
    expect(way('cairo')).toBeLessThan(way('tranquillity') / 5);
    expect(way('tranquillity')).toBeGreaterThan(2);
    expect(way('uruk')).toBeGreaterThan(way('lofn'));
    expect(liftCost('the-sisters', 30)).toBe(0);
  });
});

describe('the papers', () => {
  test('there is ground on every moon, each at a real place, and no two alike', () => {
    for (const id of moonIds) expect(moonSites.some((s) => s.moon === id), id).toBe(true);
    for (const key of ['id', 'name', 'paper'] as const) expect(new Set(moonSites.map((s) => s[key])).size).toBe(moonSites.length);
    for (const s of moonSites) {
      expect(Math.abs(s.at[0]), s.id).toBeLessThanOrEqual(90);
      expect(s.at[1], s.id).toBeGreaterThanOrEqual(0);
      expect(s.at[1], s.id).toBeLessThan(360);
      expect(s.ring).toBe('moon');
      expect(siteOf(s.id)).toBe(s);
    }
  });
  test('the three new raw materials come out of the ground there, and somebody buys each of them', () => {
    for (const goods of moonGoods) {
      expect(moonSites.some((s) => s.ore === goods), goods).toBe(true);
      expect(townIds.filter((town) => wantsHere(town, goods)).length, goods).toBeGreaterThan(2);
      expect(goodsNames[goods]).toBeTruthy();
    }
  });
  test('everything that is dug on a moon is wanted at some port, and a tug flies where its own port wants it', () => {
    for (const s of moonSites) {
      const port = moonTowns.find((town) => towns[town].world === s.near)!;
      expect(townIds.some((town) => wantsHere(town, s.ore)), s.id).toBe(true);
      expect(tugPrice(s) > 0, s.id).toBe(wantsHere(port, s.ore));
    }
  });
  test('no ground gives more of an ore than the ore itself allows', () => {
    for (const s of moonSites) expect(deepShare(s.id, s.ore), s.id).toBeLessThanOrEqual(shareOf(s.ore));
    expect(deepShare('moon/haworth', 'ice')).toBeLessThan(0.5);
    expect(deepShare('moon/asgard', 'ice')).toBe(1);
  });
});

describe('who lets the ground', () => {
  test('a captain without a company finds no such office, and the papers of the belt are the same as ever', () => {
    for (const town of moonTowns) {
      expect(letsGround(captain(town), town)).toBe(false);
      expect(townFor(captain(town), town)).toBe(towns[town]);
      expect(towns[town].places).not.toContain('claims');
    }
    const game = captain('occator');
    expect(listing(game).every((s) => s.ring !== 'moon')).toBe(true);
    expect(listing({ ...firm('occator') })).toEqual(listing(game));
    expect(sites.some((s) => s.ring === 'moon')).toBe(false);
  });
  test('a company finds it at four ports, with all the ground of the moons there and nothing else', () => {
    for (const town of moonTowns) {
      const game = firm(town);
      expect(townFor(game, town).places).toContain('claims');
      expect(townFor(game, town)).toBe(townFor(game, town));
      expect(officeOf(game)).toBe(town);
      expect(listing(game).map((s) => s.id).sort()).toEqual(groundsOf(towns[town].world).map((s) => s.id).sort());
      expect(groundGreetings[town].length).toBeGreaterThan(40);
      for (const lines of Object.values(groundVoices[town])) expect(lines[0]).toBeTruthy();
    }
    expect(isMoonTown('occator')).toBe(false);
  });
  test('ground is bought like a claim, and a deed of it is a deed', () => {
    const game = firm('shackleton'), site = moonSite('moon/tranquillity')!, next = ok(buyClaim(game, site.id));
    expect(next.purse).toBe(game.purse - priceOf(game, site));
    expect(only(next)).toMatchObject({ site: site.id, state: 'held' });
    expect(listing(next).some((s) => s.id === site.id)).toBe(false);
    expect('no' in buyClaim(captain('shackleton'), site.id)).toBe(true);
    expect(bedUnder(only(next))!.solid).toBe(true);
  });
  test('Pip speaks of it once there is a company with the money for it, and not after the first deed', () => {
    expect(groundTip(captain('shackleton'))).toBeUndefined();
    expect(groundTip(firm('shackleton', 3_000))).toBeUndefined();
    expect(groundTip(firm('occator'))).toBeUndefined();
    for (const town of moonTowns) expect(groundTip(firm(town))).toMatch(/only to a company/);
    expect(groundTip(ok(buyClaim(firm('shackleton'), 'moon/gerlache')))).toBeUndefined();
  });
  test('a company may look at ground before it buys, from the port it belongs to', () => {
    expect(visitHold(firm('shackleton'), 'moon/haworth')).toBeUndefined();
    expect(visitHold(captain('shackleton'), 'moon/haworth')).toMatch(/company/);
    expect(moonHold(firm('callisto'), 'moon/haworth')).toMatch(/Shackleton/);
  });
});

describe('a base on the ground', () => {
  test('mirrors stand idle in the long night, hardly ever on a peak, and never in the dark', () => {
    const gives = (id: string, day: number) => onMoon('moon/' + id, bays.sun, BEGIN + day).power;
    const month = Array.from({ length: 59 }, (_, i) => gives('tranquillity', i / 2));
    expect(new Set(month)).toEqual(new Set([0, 3]));
    expect(month.filter((n) => n).length / month.length).toBeCloseTo(0.5, 1);
    expect(sunOn(moonSite('moon/gerlache')!, BEGIN)).toBe(0.85);
    for (const id of ['haworth', 'ligeia', 'cairo']) expect(bayHold(based(firm('shackleton'), 'moon/' + id, []), 'moon/' + id, 'sun'), id).toMatch(/reactor/);
    expect(nightAt('moon/gerlache', BEGIN)).toBeUndefined();
    expect(nightAt('moon/littrow', BEGIN)!.days).toBeGreaterThan(0);
  });
  test('people live by what comes through: eight on Callisto, two on Io, and six where Ganymede keeps the belts off', () => {
    const people = (id: string) => peopleIn(only(based(firm('callisto'), 'moon/' + id, ['habitat'])), AT);
    expect([people('lofn'), people('galileo-regio'), people('uruk'), people('pele'), people('tranquillity')]).toEqual([8, 4, 6, 2, 6]);
  });
  test('on Io machines do what people may not, and a base without them asks for some', () => {
    const bare = based(firm('callisto'), 'moon/loki', ['habitat', 'drill', 'drill', 'reactor'], { food: 20, filters: 10, cells: 10 });
    const lack = balance(only(bare), AT, BEGIN + 400);
    expect(lack.hands - lack.people).toBe(3);
    expect(machinesFor('moon/loki', 3)).toBe(2);
    expect(machinesFor('moon/asgard', 3)).toBe(0);
    expect(flows(bare, only(bare)).find((f) => f.goods === 'drones')!.out).toBeGreaterThan(0);
    const run = (drones: number) => dayAt(bare, { ...only(bare), gallery: { ...only(bare).gallery!, store: { ...only(bare).gallery!.store, drones } } }, AT + DAY).deed.gallery!;
    const pace = (drones: number) => run(drones).bays.find((b) => b.id === 'drill')!.ran!;
    expect(pace(0)).toBeLessThan(0.5);
    expect(pace(2)).toBe(1);
    expect(run(2).store.drones!).toBeLessThan(2);
  });
  test('a drill on Phobos pushes itself away until a shaft holds it', () => {
    const deed = only(based(firm('phobos-yard'), 'moon/stickney', []));
    expect(paceOf({ ...deed, base: undefined })).toBe(paceOf(deed) / 2);
  });
  test('its port has what it lives on, at a price, and nobody else’s base gets any', () => {
    for (const goods of ['cells', 'filters', 'food', 'metals', 'machinery'] as const) {
      const each = laneBuy('callisto', goods, 'moon/lofn')!;
      expect(each, goods).toBeCloseTo(listPrice('callisto', goods)! * 1.1, 0);
      expect(laneBuy('callisto', goods, 'the-sisters'), goods).toBeUndefined();
      expect(laneBuy('callisto', goods, true), goods).toBeUndefined();
      expect(sourcesOf(goods, 'moon/lofn').some((s) => s.town === 'callisto')).toBe(true);
      expect(sourcesOf(goods, 'moon/lofn').slice(0, -1)).toEqual(sourcesOf(goods));
    }
    expect(laneBuy('callisto', 'glass', 'moon/lofn')).toBeUndefined();
  });
  test('has room for as many bays as the largest shaft serves', () => {
    for (const s of moonSites) expect(galleryFor(bedUnder({ site: s.id })!.metres), s.id).toBeGreaterThanOrEqual(8);
  });
});

describe('the mass driver', () => {
  const dug = based(firm('shackleton'), 'moon/procellarum', ['reactor', 'habitat', 'massdriver'], { basalt: 100, food: 20, filters: 5, cells: 9 });
  test('stands where there is weight and no air, and nowhere else', () => {
    for (const s of moonSites) {
      const can = ['moon', 'callisto', 'ganymede', 'io'].includes(s.moon), game = based(firm('shackleton'), s.id, []);
      expect(!bayHold(game, s.id, 'massdriver'), s.id).toBe(can);
    }
    expect(bayHold(based(dug, 'the-sisters', []), 'the-sisters', 'massdriver')).toBeTruthy();
    expect('no' in orderBay(dug, 'moon/procellarum', 'massdriver')).toBe(true);
  });
  test('throws what the day allows, and the port pays for it, less for the next load', () => {
    const next = thrown(dug, AT + DAY), { threw } = openBay(only(next), 'massdriver', AT + DAY)!;
    expect(threw!.pods).toBe(6);
    expect(next.company!.account - dug.company!.account).toBe(threw!.cr);
    expect(only(next).gallery!.store.basalt).toBe(94);
    expect(openBay(only(thrown(next, AT + 2 * DAY)), 'massdriver', AT + 2 * DAY)!.threw!.cr).toBeLessThan(threw!.cr);
  });
  test('without power it throws nothing', () => {
    const cold = based(firm('shackleton'), 'moon/procellarum', ['massdriver'], { basalt: 100 }, { massdriver: { ran: 0 } });
    expect(thrown(cold, AT + DAY).company!.account).toBe(cold.company!.account);
  });
  test('what its port has no use for goes to haulers, for much less than a ship of ours would get', () => {
    expect(wantsHere('callisto', 'ice')).toBe(false);
    const each = caughtFor(dug, 'callisto', 'ice', 1), best = Math.max(...townIds.map((town) => (wantsHere(town, 'ice') ? listPrice(town, 'ice')! : 0)));
    expect(each).toBeGreaterThan(20);
    expect(each).toBeLessThan(best / 3);
  });
  test('leaves a hold full for a ship of ours that loads there', () => {
    const ship = { id: 'ship/vi', hull: 'mule' as const, name: 'Left Glove', sound: 90, cost: 1, works: [], due: AT, use: 'freighter' as const, ready: 0, paid: 0 };
    const line = { ship: ship.id, stops: [{ at: 'shackleton', loads: ['trade'] }, { at: 'moon/procellarum', loads: ['makes'] }], since: 0, next: 0, to: 'shackleton', due: AT + 9 * DAY, loops: 0, cargo: [], sum: { bought: 0, sold: 0, ring: 0, fuel: 0, port: 0, crew: 0, other: 0 }, days: 0 };
    const served = { ...dug, oldShips: [ship], company: { ...dug.company!, lines: [line] } } as unknown as Game, hold = leftFor(served, 'moon/procellarum');
    expect(leftFor(dug, 'moon/procellarum')).toBe(0);
    expect(hold).toBeGreaterThan(10);
    const threw = (basalt: number) => openBay(only(thrown({ ...served, deeds: [{ ...only(served), gallery: { ...only(served).gallery!, store: { basalt } } }] }, AT + DAY)), 'massdriver', AT + DAY)!.threw!.pods;
    // The rig brings up twelve more in the day.
    expect(threw(hold - 20)).toBe(0);
    expect(threw(hold - 10)).toBe(2);
    expect(threw(hold + 20)).toBe(6);
    expect(driverWords(served, only(served))!.ours).toBe(hold);
  });
  test('can throw for our ships instead, and then sells nothing', () => {
    const aimed = ok(aimDriver(dug, 'moon/procellarum', 'ships'));
    expect(thrown(aimed, AT + DAY)).toBe(aimed);
    expect(driverWords(aimed, only(aimed))!.ships).toBe(true);
    expect(openBay(only(ok(aimDriver(aimed, 'moon/procellarum', 'port'))), 'massdriver', AT)).not.toHaveProperty('aim');
  });
});

describe('the guide', () => {
  test('has the moons and the ground on them as the rules have them', () => {
    const guide = readFileSync('docs/UNCHARTED.md', 'utf8');
    for (const row of [...moonRows(), ...groundRows()]) expect(guide, row).toContain(row);
  });
});

describe('the save', () => {
  test('keeps ground on a moon, with its driver and where that is aimed', () => {
    const game = ok(aimDriver(based(firm('shackleton'), 'moon/procellarum', ['reactor', 'habitat', 'massdriver'], { basalt: 40, ilmenite: 3 }), 'moon/procellarum', 'ships'));
    const read = readGame(JSON.parse(JSON.stringify(game)))!;
    expect(only(read)).toEqual(only(game));
  });
  test('one from before there was any ground on a moon opens as it was', () => {
    const old = based(firm('occator'), 'the-sisters', ['sun', 'habitat'], { food: 9 });
    const read = readGame(JSON.parse(JSON.stringify(old)))!;
    expect(read.company!.account).toBe(old.company!.account);
    expect(read.deeds).toEqual(old.deeds);
    expect(letsGround(read, 'titan')).toBe(true);
  });
});
