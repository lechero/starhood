import { beforeAll, describe, expect, it } from 'vitest';

import { SECONDS_PER_DAY as DAY } from '../astro/constants';
import { classShip, fittableClasses } from '../fitting/class-frames';
import { loose, partById } from '../fitting/components';
import { faults, type Loadout } from '../fitting/hardpoints';
import { loadoutOf } from '../fitting/locker';
import { forSale, priceOf, resaleOf } from '../fitting/recipes';
import { registry } from '../flight/registry';
import { newCareer, parseCareer, type Career } from './career';
import { emptyBook, type Job, type Offer } from './contracts';
import { ContractDesk, crewOdds } from './desk';
import { HULLS } from './fleet';
import { LivingMarket } from './market';
import { PORT_IDS, type PortId } from './ports';
import { random } from './random';
import { squadronStrength, strengthOf } from './raids';
import { captainStrength, fittedTo, fittingShip, lockerOf, repairsFor } from './refits';
import type { TradeSave } from './trading';
import { buyPart, cannotBuy, cannotSell, quoteWork, sellPart, settleWork, startWork, stopWork } from './yard';

const NOW = Date.UTC(2026, 11, 25);
const at = (port: PortId | null, more: Partial<Career> = {}): Career => {
  const c = newCareer(NOW, 'yard-test');
  return { ...c, credits: 100_000, ships: [{ ...c.ships[0], dockedAt: port }], ...more };
};
const liked = (id: keyof Career['standing'], n: number, port: PortId) => {
  const c = at(port);
  return { ...c, standing: { ...c.standing, [id]: n } };
};
const read = (value: unknown) => {
  const parsed = parseCareer(JSON.parse(JSON.stringify(value)));
  if (!parsed.ok) throw Error(parsed.error);
  return parsed.career;
};
const later = (c: Career, hours: number): Career => ({ ...c, clock: { ...c.clock, jd: c.clock.jd + hours / 24 } });
const put = (c: Career, mount: string, part?: string): Loadout => {
  const { [mount]: _, ...fit } = fittedTo(c).fit;
  return { fit: part ? { ...fit, [mount]: part } : fit };
};

describe('a career saved with the four old refits', () => {
  // What each was worth when they were a list of their own.
  const worth = { 'point-defence': 0.5, armour: 0.5, sensors: 0.5, missiles: 1.5 };
  const ids = Object.keys(worth) as (keyof typeof worth)[];
  const every = Array.from({ length: 16 }, (_, bits) => ids.filter((_, i) => bits & (1 << i)));

  // One test for each class: the market plans real courses, which takes seconds.
  it.each(HULLS)('is worth the same in a fight on a %s, with every set of refits', (hull) => {
    const own = { ...at('highport').ships[0], class: hull, fuelKg: registry[hull].tank * 1000 };
    const old = new LivingMarket(at('highport', { ships: [own] })).advance(0).career;
    for (const refits of every) {
      const now = read({ ...old, fitted: { [own.id]: refits } });
      const before = strengthOf(hull) + refits.reduce((sum, id) => sum + worth[id], 0);
      expect(captainStrength(now), refits.join()).toBe(before);
      expect(repairsFor(now, 1001)).toBe(refits.includes('armour') ? 501 : 1001);
      expect(now).not.toHaveProperty('fitted');
      expect(now.log).toEqual(old.log);
      expect(faults(fittingShip(own).frame, fittedTo(now), partById)).toEqual([]);
      // Read again, it is the same save.
      expect(read(now)).toEqual(now);
    }
  }, 60_000);

  it('has a mount for each refit on every class that works the lanes', () => {
    for (const hull of fittableClasses)
      for (const mount of ['defense', 'belt', 'mast', 'bay'])
        expect(
          classShip(hull).frame.hardpoints.find((p) => p.id === mount && !p.builtIn),
          `${hull} ${mount}`,
        ).toBeDefined();
  });

  it('leaves a refit nobody knows out, and says so', () => {
    const now = read({ ...at('highport'), fitted: { 'ship-1': ['armour', 'warp-drive'] } });
    expect(lockerOf(now).fits).toEqual({ 'ship-1': { fit: { belt: 'plating-light' } } });
    expect(now.log.at(-1)!.text).toMatch(/does not know was left out/);
  });

  it('puts the refits of a ship that is gone in the store', () => {
    const now = read({ ...at('highport'), fitted: { 'ship-9': ['missiles'] } });
    expect(lockerOf(now)).toMatchObject({ parts: { 'cells-m': 1 }, fits: {} });
  });
});

describe('parts in a save', () => {
  it('are absent until the captain has one', () => {
    expect(read(at('highport'))).not.toHaveProperty('locker');
  });

  it('go to the store from a mount that is gone, and out when nobody knows them, with a message', () => {
    const locker = {
      parts: { 'death-ray': 1 },
      plans: [],
      kept: [],
      fits: { 'ship-1': { fit: { chin: 'pdl', belt: 'old' } } },
    };
    const now = read({ ...at('highport'), locker });
    expect(lockerOf(now)).toMatchObject({ parts: { pdl: 1 }, fits: {} });
    const said = now.log.slice(-2).map((l) => l.text);
    expect(said[0]).toMatch(/came back to the store/);
    expect(said[1]).toMatch(/death-ray, old/);
  });

  it('stay with work that is in hand', () => {
    const start = buyPart(at('highport'), 'chain-gun').career;
    const working = startWork(start, put(start, 'ring', 'chain-gun')).career;
    expect(read(working)).toEqual(working);
  });
});

describe('a yard', () => {
  it('works for captains its owner deals with, on their own ship', () => {
    expect(cannotBuy(at('shackleton'), 'pdl-grid')).toBe('');
    expect(cannotBuy(at(null), 'pdl-grid')).toBe('Dock at a shipyard first.');
    expect(cannotBuy(at('occator'), 'pdl-grid')).toMatch(/has no shipyard/);
    for (const n of [-30, -80]) {
      const c = liked('selene', n, 'shackleton');
      expect(cannotBuy(c, 'pdl-grid')).toMatch(/will not work on your ship/);
      expect(cannotSell({ ...c, locker: { ...lockerOf(c), parts: { pdl: 1 } } }, 'pdl')).toMatch(
        /will not work on your ship/,
      );
      expect(quoteWork(c, put(c, 'ring', 'chain-gun')).issue).toMatch(/will not work on your ship/);
    }
  });

  it('keeps military sensors for the captains it trusts, and missiles for the navy yards', () => {
    expect(cannotBuy(at('shackleton'), 'sensor-suite')).toMatch(/wants Trusted standing first/);
    expect(cannotBuy(liked('selene', 30, 'shackleton'), 'sensor-suite')).toBe('');
    expect(cannotBuy(liked('selene', 30, 'shackleton'), 'cells-m')).toMatch(/does not sell these/);
    expect(cannotBuy(at('highport'), 'cells-m')).toMatch(/wants Trusted standing first/);
    expect(cannotBuy(liked('earth-accord', 30, 'highport'), 'cells-m')).toBe('');
    expect(cannotBuy(at('highport'), 'disruptor')).toBe('No yard sells these.');
    expect(cannotBuy(at('highport'), 'no-such-part')).toBe('No yard sells these.');
  });

  it('sells for the price, buys back for half, and never pays a captain to go round', () => {
    for (const { id } of loose.filter((p) => forSale(p.id) && !cannotBuy(at('highport'), p.id))) {
      const start = at('highport', { credits: priceOf(id) });
      expect(cannotBuy({ ...start, credits: priceOf(id) - 1 }, id)).toBe('Not enough credits.');
      const { career } = buyPart(start, id);
      expect(career.credits).toBe(0);
      expect(lockerOf(career).parts).toEqual({ [id]: 1 });
      const back = sellPart(career, id).career;
      expect(back.credits).toBe(resaleOf(id));
      expect(back.credits).toBeLessThanOrEqual(start.credits / 2);
      expect(lockerOf(back).parts).toEqual({});
      expect(sellPart(back, id)).toEqual({ career: back, message: 'None in store.' });
    }
  });

  it('puts a part on when the gang is done, and not before', () => {
    const start = buyPart(at('highport'), 'plating-light').career;
    const { hours, fee } = quoteWork(start, put(start, 'belt', 'plating-light'));
    expect([hours, fee]).toEqual([6, 150]);
    const desk = new ContractDesk(start);
    const working = desk.command(start, {
      kind: 'contract',
      action: 'refit',
      id: '',
      to: put(start, 'belt', 'plating-light'),
    }).career;
    expect(working.credits).toBe(start.credits - fee);
    expect(captainStrength(working)).toBe(1);
    expect(quoteWork(working, put(working, 'belt')).issue).toMatch(/still at work/);
    expect(settleWork(later(working, 5.9))).toHaveProperty('yard');
    const done = desk.settle(later(working, 6)).career;
    expect(done).not.toHaveProperty('yard');
    expect(captainStrength(done)).toBe(1.5);
    expect(lockerOf(done)).toMatchObject({ parts: {}, fits: { 'ship-1': { fit: { belt: 'plating-light' } } } });
  });

  it('changes nothing when the captain sends the gang away or sails first', () => {
    const start = buyPart(at('highport'), 'chain-gun').career;
    const working = startWork(start, put(start, 'ring', 'chain-gun')).career;
    expect(lockerOf(stopWork(working).career)).toEqual(lockerOf(start));
    const jd = working.clock.jd;
    const trip = { from: 'highport', to: 'shackleton', at: 0.5 * 3600, arrival: 9 * DAY };
    const away: Career = {
      ...later(working, 48),
      ships: [{ ...working.ships[0], dockedAt: null }],
      trade: { epoch: jd, fleet: [{ trip }] } as unknown as TradeSave,
    };
    const left = settleWork(away);
    expect(left).not.toHaveProperty('yard');
    expect(lockerOf(left)).toEqual(lockerOf(start));
    expect(left.log.at(-1)!.text).toMatch(/before the gang was done/);
  });

  it('neither makes nor loses a part or a credit, whatever the captain does', () => {
    const roll = random('career-yard');
    let c = liked('earth-accord', 30, 'highport');
    c = { ...c, credits: 1e6 };
    /** Parts of the captain's, in store and on the ship. Her own are left out. */
    const owned = (x: Career) => {
      const ship = fittingShip(x.ships[0]);
      const all = { ...lockerOf(x).parts };
      for (const [mount, id] of Object.entries(loadoutOf(ship, x.locker?.fits[ship.id]).fit))
        if (id !== ship.standard.fit[mount]) all[id] = (all[id] ?? 0) + 1;
      return all;
    };
    const mounts = fittingShip(c.ships[0]).frame.hardpoints.map((p) => p.id);
    let fits = 0;
    for (let i = 0; i < 2000; i++) {
      const before = owned(c);
      const id = loose[Math.floor(roll() * loose.length)].id;
      const what = roll();
      if (what < 0.3) {
        const next = buyPart(c, id).career;
        if (next !== c) before[id] = (before[id] ?? 0) + 1;
        c = next;
      } else if (what < 0.45) {
        const next = sellPart(c, id).career;
        if (next !== c && !--before[id]) delete before[id];
        c = next;
      } else {
        const held = Object.keys(lockerOf(c).parts);
        const part = roll() < 0.3 ? undefined : held[Math.floor(roll() * held.length)];
        const next = startWork(c, put(c, mounts[Math.floor(roll() * mounts.length)], part)).career;
        if (next !== c) fits++;
        c = settleWork(later(next, 200));
      }
      expect(owned(c)).toEqual(before);
      expect(c.credits).toBeLessThanOrEqual(1e6);
    }
    expect(fits).toBeGreaterThan(100);
    expect(read(c)).toEqual(c);
  });
});

describe('the odds shown before a raid', () => {
  const FIGHTS = 4000;
  let gunned: Career, bare: Career, desk: ContractDesk;
  let ambush: { port: PortId; jd: number; crew: ReturnType<ContractDesk['raids']['lurkers']>[number] };
  beforeAll(() => {
    bare = at('highport');
    const bought = buyPart(bare, 'chain-gun').career;
    gunned = settleWork(later(startWork(bought, put(bought, 'ring', 'chain-gun')).career, 1));
    desk = new ContractDesk(bare);
    // A port and a date where a crew lies off that would fight a hauler and her escort, with the gun or without.
    ambush = (() => {
      for (let d = 1; d < 365; d += 0.5)
        for (const port of PORT_IDS) {
          const jd = bare.clock.jd + d;
          const crews = desk.raids.lurkers(port, jd);
          if (!crews.length) continue;
          const crew = crews.reduce((a, b) => (squadronStrength(b) > squadronStrength(a) ? b : a));
          if (crewOdds(gunned, desk.raids, port, crew, jd, 'Hauler') !== null) return { port, jd, crew };
        }
      throw Error('No crew in a year would strike her convoy');
    })();
  });
  const offer = (kind: Offer['kind'], i: number) =>
    ({
      id: `${kind}:odds:${i}`,
      kind,
      to: ambush.port,
      port: ambush.port,
      client: 'halden',
      crew: ambush.crew.id,
      leadHull: 'Hauler',
      pay: 1000,
    }) as Offer;

  it('are what a few thousand strikes on a convoy come to, with a chain gun and without', () => {
    const shown = [bare, gunned].map((c) => crewOdds(c, desk.raids, ambush.port, ambush.crew, ambush.jd, 'Hauler')!);
    expect(shown[1]).toBeGreaterThan(shown[0]);
    for (const [k, career] of [bare, gunned].entries()) {
      let won = 0;
      for (let i = 0; i < FIGHTS; i++) {
        const job: Job = { offer: offer('escort', i), accepted: 0, started: 0, repelled: 0 };
        won += +(desk.convoyStrike(job, ambush.jd, captainStrength(career)).outcome === 'repelled');
      }
      expect(Math.abs(won / FIGHTS - shown[k])).toBeLessThan(0.05);
    }
  });

  it('are what a few thousand hunts come to, with a chain gun and without', () => {
    for (const career of [bare, gunned]) {
      const chance = crewOdds(career, desk.raids, ambush.port, ambush.crew, ambush.jd, null)!;
      const there = {
        ...career,
        clock: { ...career.clock, jd: ambush.jd },
        ships: [{ ...career.ships[0], dockedAt: ambush.port }],
      };
      let won = 0;
      for (let i = 0; i < 1500; i++) {
        const hunt = offer('bounty', i);
        const jobs: Job[] = [{ offer: hunt, accepted: 0, started: null, repelled: 0 }];
        // A desk of its own each time would work out a year of raids again. A lost hunt changes none of them.
        const roll = random(`hunt:${hunt.id}:${Math.floor(ambush.jd * 4)}`)();
        if (i < 40) {
          const one = new ContractDesk(there).command(
            { ...there, contracts: { ...emptyBook(), jobs } },
            { kind: 'contract', action: 'hunt', id: hunt.id },
          );
          expect(one.career.contracts!.results.at(-1)!.outcome === 'completed').toBe(roll < chance);
        }
        won += +(roll < chance);
      }
      expect(Math.abs(won / 1500 - chance)).toBeLessThan(0.05);
    }
  });
});
