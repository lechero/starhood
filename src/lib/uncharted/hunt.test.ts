import { describe, expect, it } from 'vitest';
import { QUIET_RANGE, huntingEars, passiveRange, silentRange } from '../flight/ranges';
import { massOf, tick } from './game';
import { beginHunt, COOLED, CROSSING_KM, crewLag, cruiseBank, endAtPort, habitOf, hunted as standing, huntCounsel, huntHold, huntOrder, huntPace, live, NAMED, playHunt, QUARTER, radiatorLook, reading, STEP, recordFee, runQuiet, shine } from './hunt';
import { daysAboard, QUIET_STORES } from './harbour';
import { drawMeeting, meetingChance, QUIET_RISK, raiders } from './raiders';
import { readGame } from './save';
import { magpie } from './ship';
import { skirmish } from './skirmish';
import { facts, lying, ok, refusal } from './test-kit';
import { DAY, HOUR, type Game } from './types';

const base: Game = { ...tick(lying('phobos-yard', 3), facts(60, 'mars', 'accelerating', 1.52)), at: 9 * DAY, story: null };
const hunted = (seed = 3, raider = 'Cold Tithe', more: Partial<Game> = {}): Game => {
  const g = { ...base, seed, ...more };
  return beginHunt(g, { early: true, id: 'raid-9', raider, at: g.at, toll: 400, hull: 70 });
};
const give = (g: Game, order: Parameters<typeof huntOrder>[1]) => ok(huntOrder(g, order));
/** Play a hunt to its end, with somebody at the radiators who answers a change after so long. */
function fly(g: Game, desk: (g: Game) => Game = (x) => x) {
  let t = g.at;
  while (g.hunt && t < base.at + 10 * DAY) g = playHunt(desk(g), (t += QUARTER));
  return g;
}
const careful = (jets: boolean, lag = HOUR) => (g: Game): Game => {
  const h = g.hunt!;
  if (h.at - h.began >= lag) {
    if (h.burning && h.dark && h.bank > 5) g = give(g, 'open');
    if ((!h.burning || h.bank <= 5) && !huntHold(g, 'seal')) g = give(g, 'seal');
  }
  return jets && !h.burning && g.hunt!.dark && !huntHold(g, 'jet') ? give(g, 'jet') : g;
};
const share = (raider: string, desk?: (g: Game) => Game, more?: Partial<Game>) => {
  let away = 0;
  for (let seed = 1; seed <= 120; seed++) if (fly(hunted(seed, raider, more), desk).shaken) away++;
  return away / 120;
};

describe('a hunt on the lane', () => {
  it('opens far out with a drive lit, before there is anybody to fight', () => {
    const g = tick({ ...base, raids: { day: 8, met: 0, au: 2.3 }, story: { chapter: 4, done: [], began: 0, read: 4, purse: 0, script: 2 } }, facts(9 * DAY + HOUR, 'ceres', 'coasting', 2.4));
    expect(g.meeting).toBeUndefined();
    expect(g.hunt).toMatchObject({ burning: true, dark: false, jets: 2, fix: 0 });
    expect(g.hunt!.km).toBeGreaterThan(4 * QUIET_RANGE);
    // Close enough for us to see the plume, and for them to read open radiators at once.
    expect(g.hunt!.km).toBeLessThan(passiveRange(1.2));
    expect(g.hunt!.km).toBeLessThan(QUIET_RANGE * huntingEars.cold);
    expect(drawMeeting({ ...g, at: g.at + 2 * DAY }, 2.6, true).meeting).toBeUndefined();
  });
  it('takes every range from the one table', () => {
    expect(shine({}, 0, false, 0)).toBeCloseTo(QUIET_RANGE, 6);
    expect(shine({}, 100, false, 0)).toBeCloseTo(2 * QUIET_RANGE, 6);
    expect(shine({}, 90, true, 0)).toBe(silentRange(magpie.metres));
    expect(shine({}, 0, false, 1)).toBeCloseTo(passiveRange(1), 3);
    // Sealed radiators hide nothing while the engines glow, and a radar shouts over both.
    expect(shine({}, 0, true, 1)).toBeCloseTo(passiveRange(1), 3);
    expect(shine({ radar: true }, 0, false, 0)).toBeGreaterThan(QUIET_RANGE);
  });
  it('reads open radiators when they listen, and nothing past their own plume or past sealed ones', () => {
    const g = hunted();
    const listening = { ...g, hunt: { ...g.hunt!, burning: false } };
    expect(reading(g)!.seen).toBe(false);
    expect(reading(listening)!.seen).toBe(true);
    const dark = give(listening, 'seal');
    expect(reading(dark)).toMatchObject({ seen: false, dark: true });
    expect(reading(dark)!.bank).toBeGreaterThan(0);
    expect(reading(dark)!.trail).toBeLessThan(0);
    // The closer they are and the hotter the bank, the better they read us.
    const near = { ...listening, hunt: { ...listening.hunt, km: 200_000 } };
    expect(reading(near)!.trail).toBeGreaterThan(reading(listening)!.trail);
  });
  it('ends the same way at any speed of the clock and through a save', () => {
    for (const seed of [1, 2, 3, 4]) {
      const slow = give(hunted(seed, 'Salt Marten'), 'crew');
      let a = slow, b = slow;
      const end = slow.at + 60 * HOUR;
      for (let t = slow.at; t < end; t += 137) a = playHunt(a, t);
      for (let t = slow.at; t < end; t += 5 * HOUR) b = playHunt(readGame(JSON.parse(JSON.stringify(b)))!, t);
      a = playHunt(a, end);
      b = playHunt(b, end);
      expect(a).toEqual(b);
      expect(a.hunt).toBeUndefined();
    }
  });
  it('catches a captain who does nothing about it, as it always did', () => {
    for (const { name } of raiders) expect(share(name), name).toBeLessThan(0.05);
    const caught = fly(hunted());
    expect(caught.meeting).toMatchObject({ early: true, id: 'raid-9', raider: 'Cold Tithe' });
    expect(caught.meeting!.at - base.at).toBeLessThan(2 * DAY);
    expect(skirmish(caught, { masks: [] }, caught.at)!.early).toBe(true);
    expect(caught.tally.meetings).toBe(base.tally.meetings);
  });
  it('lets a captain who works the radiators slip away more often than not, and nearly always with the jets', () => {
    expect(share('Cold Tithe', careful(false))).toBeGreaterThan(0.4);
    expect(share('Cold Tithe', careful(false))).toBeLessThan(0.75);
    for (const { name } of raiders) expect(share(name, careful(true)), name).toBeGreaterThan(0.7);
    // Sealed from start to finish is no answer: the bank runs over.
    expect(share('Cold Tithe', (g) => (huntHold(g, 'seal') ? g : give(g, 'seal')))).toBeLessThan(0.2);
    // The heat bank from the yard is.
    expect(share('Salt Marten', careful(false), { equipment: { bank: true } })).toBeGreaterThan(share('Salt Marten', careful(false)));
  });
  it('opens the radiators by itself when the bank runs over, and keeps them open until it has cooled', () => {
    let g = give(hunted(), 'seal');
    let t = g.at;
    while (g.hunt!.dark) g = playHunt(g, (t += QUARTER));
    expect(g.hunt!.bank).toBeGreaterThan(94);
    expect(refusal(huntOrder(g, 'seal'))).toContain(COOLED + '%');
    while (g.hunt?.locked) g = playHunt(g, (t += QUARTER));
    if (g.hunt) expect(g.hunt.bank).toBeLessThanOrEqual(COOLED);
  });
  it('cannot hide a burn of our own', () => {
    const g = { ...hunted(), hunt: { ...give(hunted(), 'seal').hunt!, burning: false } };
    const burning = () => 1;
    expect(reading(g, burning)).toMatchObject({ hot: true, seen: true });
    const after = playHunt(g, g.at + QUARTER, burning);
    expect(after.hunt!.dark).toBe(false);
    expect(huntHold(after, 'seal', burning)).toBe('Engines too hot');
  });
  it('spends jets, decoys, the pulse and the scout once each, and the jets are gone in the encounter too', () => {
    let g = hunted(3, 'Cold Tithe', { bench: { ...base.bench, decoys: 1 }, equipment: { pulse: true, drone: true } });
    g = give({ ...g, hunt: { ...g.hunt!, burning: false } }, 'seal');
    const before = g.hunt!.trail;
    g = give(g, 'jet');
    expect(before - g.hunt!.trail).toBeGreaterThan(8);
    g = give(g, 'jet');
    expect(refusal(huntOrder(g, 'jet'))).toBe('Bottle empty.');
    g = give(g, 'decoy');
    expect(g.bench.decoys).toBe(0);
    expect(reading(give(g, 'open'))).toMatchObject({ lured: true, seen: false });
    expect(huntHold(g, 'decoy')).toBe('Burning');
    const trail = g.hunt!.trail;
    g = give(g, 'pulse');
    expect(g.hunt!.fix).toBe(100);
    expect(g.hunt!.trail).toBeGreaterThan(trail);
    expect(huntHold(g, 'pulse')).toBe('Recharging');
    g = give(g, 'scout');
    expect(huntHold(g, 'scout')).toBe('Away');
    expect(huntHold(hunted(), 'pulse')).toBe('Not fitted');
    const met = playHunt({ ...g, hunt: { ...g.hunt!, dark: false, decoy: undefined, trail: 99 } }, g.at + QUARTER);
    expect(met.meeting).toMatchObject({ jets: 0 });
    expect(skirmish(met, { masks: [] }, met.at)!.drift.charges).toBe(0);
  });
  it('learns their name from the plume, faster with the suite, and then knows when they change over', () => {
    const watch = (more: Partial<Game>) => {
      let g = hunted(5, 'Cold Tithe', more), t = g.at;
      while (g.hunt && g.hunt.fix < NAMED) g = playHunt(g.hunt.trail > 60 ? { ...g, hunt: { ...g.hunt, trail: 60 } } : g, (t += QUARTER));
      return { g, hours: (t - base.at) / HOUR };
    };
    const bare = watch({}), suite = watch({ equipment: { suite: true } });
    expect(suite.hours).toBeLessThan(bare.hours);
    const r = reading(suite.g)!;
    expect(r.turnIn).toBe(suite.g.hunt!.until - suite.g.hunt!.at);
    expect(r.habit).toBe(habitOf('Cold Tithe'));
    expect(reading(hunted())!.turnIn).toBeUndefined();
    expect(suite.g.hunt!.log[0].text).toContain('Cold Tithe');
  });
  it('hands the radiators to Tactical, who are quicker with skill and with a name to go by', () => {
    const skilled = (skill: number): Partial<Game> => ({ crew: base.crew.map((m) => (m.station === 'tactical' ? { ...m, skill } : m)) });
    expect(base.crew.some((m) => m.station === 'tactical')).toBe(true);
    expect(crewLag(hunted(3, 'Cold Tithe', skilled(4)))).toBeLessThan(crewLag(hunted(3, 'Cold Tithe', skilled(1))));
    expect(crewLag({ ...hunted(), hunt: { ...hunted().hunt!, fix: 80 } })).toBe(QUARTER);
    const crew = (g: Game) => (g.hunt!.crew ? g : give(g, 'crew'));
    expect(share('Cold Tithe', crew, skilled(4))).toBeGreaterThan(share('Cold Tithe', crew, skilled(1)));
    // A hand on the radiators takes them back.
    expect(give(give(hunted(), 'crew'), 'seal').hunt!.crew).toBeUndefined();
  });
  it('counts a raider shaken off as the one of this crossing, and pays for the plume of one we can name', () => {
    const g = { ...hunted(), hunt: { ...hunted().hunt!, trail: 0.1, fix: 80 } };
    const away = playHunt(g, g.at + QUARTER);
    expect(away.hunt).toBeUndefined();
    expect(away.shaken).toMatchObject({ how: 'lost', raider: 'Cold Tithe', paid: recordFee(80) });
    expect(away.purse).toBe(g.purse + recordFee(80));
    expect(away.tally.meetings).toBe(g.tally.meetings + 1);
    expect(away.tally.shaken).toBe(1);
    expect(away.raids.met).toBeLessThan(0);
    expect(away.hold).toEqual(g.hold);
    expect(away.hull).toBe(g.hull);
    expect(recordFee(NAMED - 1)).toBe(0);
    const unnamed = playHunt({ ...g, hunt: { ...g.hunt, fix: 10 } }, g.at + QUARTER);
    expect(unnamed.shaken!.raider).toBeUndefined();
    expect(unnamed.log[0].text).not.toContain('Cold Tithe');
    for (const entry of [...away.log, ...g.hunt.log]) expect(entry.text.length, entry.text).toBeLessThanOrEqual(140);
  });
  it('is over at the berth', () => {
    const port = endAtPort(hunted());
    expect(port.hunt).toBeUndefined();
    expect(port.shaken!.how).toBe('port');
    const docked = tick(hunted(), facts(base.at + HOUR, 'ceres', 'arrived', 2.77));
    expect(docked.hunt).toBeUndefined();
    expect(docked.call?.town).toBe('occator');
  });
  it('comes down to a pace one can follow, and only while it lasts', () => {
    expect(huntPace(base)).toBeUndefined();
    expect(huntPace(hunted())).toBeLessThanOrEqual(HOUR);
    expect(huntPace(give(hunted(), 'fast'))).toBeGreaterThan(huntPace(hunted())!);
    expect(huntPace(fly(hunted()))).toBeUndefined();
  });
  it('moves the gauges between two steps without ever passing the next one', () => {
    let g = hunted();
    for (let i = 0; i < 40 && g.hunt; i++) {
      const r = reading(g)!;
      const soon = live(r, g.hunt.at + STEP);
      const next = playHunt(g, g.hunt.at + STEP);
      if (next.hunt) {
        expect(next.hunt.trail).toBeCloseTo(soon.trail, 6);
        expect(next.hunt.bank).toBeCloseTo(soon.bank, 6);
        expect(next.hunt.km).toBeCloseTo(soon.km, 3);
      }
      expect(live(r, g.hunt.at + 9 * HOUR)).toEqual(soon);
      g = next;
    }
    expect(CROSSING_KM).toBeGreaterThan(QUIET_RANGE);
  });
  it('always has a word of advice that fits the desk', () => {
    const says = new Set<string>();
    for (let seed = 1; seed < 30; seed++) {
      fly(hunted(seed, raiders[seed % 3].name), (g) => {
        const { text: line, order } = huntCounsel(g, reading(g)!);
        // The lit key can be pressed, and is the one the line names.
        if (order) {
          expect(huntHold(g, order), line).toBeUndefined();
          expect(line).toMatch({ seal: /seal/i, open: /open|let some heat out/i, jet: /cold jet/i }[order as 'seal']);
        } else expect(line).not.toMatch(/^(Seal|Open|Fire)|\. (Seal|Open|Fire) /);
        expect(line.length).toBeGreaterThan(20);
        expect(line).not.toMatch(/\bshe\b|undefined|NaN/i);
        // It never asks for a switch that is already thrown.
        if (/Seal (the radiators|them)|seal the radiators before/i.test(line)) expect(g.hunt!.dark).toBe(false);
        says.add(line);
        return careful(seed % 2 === 0)(g);
      });
    }
    expect(says.size).toBeGreaterThan(6);
  });
});

it('gets most captains away who press nothing but the lit key', () => {
  // An answer takes them a quarter of an hour of flight, half a second at the hunt’s own pace.
  const lit = (g: Game) => {
    const { order } = huntCounsel(g, reading(g)!);
    return order ? give(g, order) : g;
  };
  for (const { name } of raiders.slice(0, 3)) expect(share(name, lit), name).toBeGreaterThan(0.7);
});
it('does not ask for the radiators back the moment they are open', () => {
  // Named, listening for hours yet, and the bank three quarters full.
  const h = hunted().hunt!;
  let g: Game = { ...hunted(), hunt: { ...h, burning: false, dark: true, fix: 80, bank: 75, km: 300_000, until: h.at + 8 * HOUR } };
  expect(huntCounsel(g, reading(g)!).order).toBe('open');
  g = give(g, 'open');
  expect(huntCounsel(g, reading(g)!).order).toBeUndefined();
  let turns = 0;
  let last = 'open' as string | undefined;
  for (let i = 0; i < 90 && g.hunt && !g.hunt.burning; i++) {
    const { order } = huntCounsel(g, reading(g)!);
    if (order === 'open' || order === 'seal') {
      if (order !== last) turns++;
      last = order;
      g = give(g, order);
    }
    g = playHunt(g, g.hunt!.at + STEP);
  }
  expect(turns).toBeLessThanOrEqual(2);
});

describe('quiet running', () => {
  it('lowers the risk, gives them less to start from, and eats more of the stores', () => {
    const loaded = { ...base, quiet: true };
    expect(meetingChance(loaded)).toBeCloseTo(QUIET_RISK * meetingChance(base), 8);
    expect(hunted(3, 'Cold Tithe', { quiet: true }).hunt!.trail).toBeLessThan(hunted().hunt!.trail);
    expect(hunted(3, 'Cold Tithe', { quiet: true }).hunt!.bank).toBeLessThan(hunted().hunt!.bank);
    const day = (g: Game) => g.provisions - tick(g, facts(g.at + DAY, 'mars', 'coasting', 1.5)).provisions;
    expect(day({ ...loaded, provisions: 200 })).toBeCloseTo(1.25 * day({ ...base, provisions: 200 }), 6);
    expect(massOf(loaded)).toEqual(massOf(base));
  });
});

it('opens an old save, and one in the middle of a hunt', () => {
  const g = hunted();
  expect(readGame(JSON.parse(JSON.stringify(g)))).toEqual(g);
  const { quiet: _q, hunt: _h, shaken: _s, ...old } = JSON.parse(JSON.stringify(base));
  expect(readGame(old)).toBeDefined();
});

describe('running quiet', () => {
  it('is an order for the crossing that switches the radar off, and ends when it is given again', () => {
    const on = ok(runQuiet({ ...base, radar: true }));
    expect(on).toMatchObject({ quiet: true, radar: false });
    expect(cruiseBank(on)).toBeLessThan(cruiseBank(base));
    expect(ok(runQuiet(on)).quiet).toBeUndefined();
    expect(refusal(runQuiet(lying('phobos-yard', 3)))).toMatch(/berth/);
  });
  it('makes the stores last for fewer days', () => {
    expect(daysAboard({ ...base, quiet: true })).toBeCloseTo(daysAboard(base) / QUIET_STORES, 5);
  });
});

it('shows on the hull what the desk ordered', () => {
  const g = hunted();
  const open = radiatorLook(g, 0), sealed = radiatorLook(give(g, 'seal'), 0);
  expect(open.sealed).toBe(false);
  expect(sealed.sealed).toBe(true);
  expect(sealed.glow).toBeLessThan(open.glow);
  // A full bank glows brighter than an empty one, and engines that are still hot keep the louvres open.
  expect(radiatorLook({ ...g, hunt: { ...g.hunt!, bank: 100 } }, 0).glow).toBeGreaterThan(open.glow);
  expect(radiatorLook(give(g, 'seal'), 1).sealed).toBe(false);
});

it('stands between the captain and the crossing until the word on how it ended is read', () => {
  const g = hunted();
  expect(standing(g)).toBe('hunt raid-9');
  const away = fly(hunted(3), careful(true));
  const over = away.shaken ? away : { ...away, meeting: undefined, shaken: { id: 'raid-9', at: g.at, hours: 9, paid: 0, how: 'lost' as const } };
  expect(standing(over)).toBe('shaken raid-9');
  expect(standing({ ...over, shaken: { ...over.shaken!, how: 'port' } })).toBeUndefined();
  expect(standing(base)).toBeUndefined();
});

it('hands a raider we have named to the encounter by name', () => {
  const g = hunted();
  const caught = playHunt({ ...g, hunt: { ...g.hunt!, trail: 99.9, fix: 80, burning: false, km: 120_000 } }, g.at + QUARTER);
  expect(caught.meeting).toMatchObject({ raider: 'Cold Tithe', known: true });
  const blind = playHunt({ ...g, hunt: { ...g.hunt!, trail: 99.9, fix: 10, burning: false, km: 120_000 } }, g.at + QUARTER);
  expect(blind.meeting?.known).toBeUndefined();
});
