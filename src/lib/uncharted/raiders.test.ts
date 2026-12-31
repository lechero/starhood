import { describe, expect, it } from 'vitest';
import { MIN_TOLL } from '../world/encounters';
import { castOffHold, tick } from './game';
import { stow, usedPods } from './goods';
import { payBerth } from './harbour';
import { accept, board, load } from './jobs';
import { LIMP_HULL, LOST_HULL, PATROLLED_AU, RAIDER_DAYS, TOW_FEE, WON_HULL, abroad, answers, counsel, drawMeeting, fight, holdWorth, meetingChance, payToll, raiders, run } from './raiders';
import { readGame } from './save';
import { begin, byLegs, captains, cross, provision, type Ship } from './sim';
import { DEC_2026, facts, lying, ok, refusal } from './test-kit';
import { DAY, HOUR, type Game } from './types';
import { repair } from './yard';

/** Under way past Mars with a full hold of somebody's food: worth following. */
const lane = (seed = 3): Game => ({ ...tick(lying('phobos-yard', seed), facts(60, 'mars', 'accelerating', 1.52)), at: 9 * DAY, story: null, hold: stow([], 'food', 20, 0, 'job-1') });
/** One crossing with the food job aboard, the story left, answered by paying. */
function crossing(seed: number, start: number, from: 'shackleton' | 'phobos-yard', to: 'phobos-yard' | 'occator') {
  let ship: Ship = begin(seed, start, from);
  ship = { ...ship, game: { ...ship.game, story: null, purse: 20_000 } };
  const offer = board(ship.game, from).find((o) => o.first && o.to === to && o.pods >= 18)!;
  ship = { ...ship, game: ok(load(ok(accept(ship.game, offer)), offer.id)) };
  const ready = provision(ship, { ...captains.careful, trades: false }, to, byLegs);
  return cross(ready.ship, { ...captains.careless }, to, ready.flight!);
}

describe('U12: raiders on the lane', () => {
  it('never meets her inside 1.9 AU: not once in 300 crossings from the Moon to Mars', () => {
    expect(PATROLLED_AU).toBe(1.9);
    let met = 0;
    for (let seed = 1; seed <= 300; seed++) if (crossing(seed, DEC_2026, 'shackleton', 'phobos-yard').met) met++;
    expect(met).toBe(0);
    expect(drawMeeting(lane(), 1.89, true).meeting).toBeUndefined();
    expect(drawMeeting({ ...lane(), inPort: true }, 2.5, true).meeting).toBeUndefined();
  });
  it('meets a full hold from Mars to Ceres in about half the crossings, in a quick month and in a slow one', () => {
    for (const start of [DEC_2026, DEC_2026 + 400]) {
      let met = 0;
      for (let seed = 1; seed <= 400; seed++) if (crossing(seed, start, 'phobos-yard', 'occator').met) met++;
      expect(met / 400, 'start ' + start).toBeGreaterThan(0.4);
      expect(met / 400, 'start ' + start).toBeLessThan(0.6);
    }
  });
  it('draws an empty hold far less often: the chance is 0.15 an AU empty and 0.8 with 3,000 cr aboard', () => {
    const full = lane();
    expect(holdWorth(full)).toBe(3_000);
    expect(meetingChance(full)).toBeCloseTo(0.8, 5);
    expect(meetingChance({ ...full, hold: [] })).toBeCloseTo(0.15, 5);
    expect(meetingChance({ ...full, hold: stow([], 'food', 10, 0, 'job-1') })).toBeCloseTo(0.475, 5);
  });
  it('is drawn from the save: the same crossing meets the same raider on the same day after a reload', () => {
    const seed = Array.from({ length: 60 }, (_, i) => i + 1).find((s) => crossing(s, DEC_2026, 'phobos-yard', 'occator').met)!;
    const a = crossing(seed, DEC_2026, 'phobos-yard', 'occator');
    const b = crossing(seed, DEC_2026, 'phobos-yard', 'occator');
    expect(a.met).toBeDefined();
    expect(a.ship.game).toEqual(b.ship.game);
    const met = drawMeeting(lane(), 2.4, true);
    expect(drawMeeting(readGame(JSON.parse(JSON.stringify(lane())))!, 2.4, true).meeting).toEqual(met.meeting);
    // Whoever works the lane these eight days is who comes up astern.
    expect(met.meeting!.raider).toBe(abroad(met, 9).name);
    expect(RAIDER_DAYS).toBe(8);
    expect(raiders.map((r) => r.name)).toContain(met.meeting!.raider);
  });
  it('shows the odds it rolls, part by part', () => {
    const a = answers(drawMeeting(lane(), 2.4, true))!;
    expect(a.runParts.reduce((n, [, p]) => n + p, 0) / 100).toBeCloseTo(a.run, 5);
    expect(a.fightParts.reduce((n, [, p]) => n + p, 0) / 100).toBeCloseTo(a.fight, 5);
    expect(a.toll).toBeGreaterThanOrEqual(MIN_TOLL);
    expect(a.runParts.map(([what]) => what).join(' | ')).toMatch(/Her drive, 1.5 g against 1.2 g \| Helm \| Load, 20 pods/);
    expect(answers(lane())).toBeUndefined();
    expect(refusal(run(lane()))).toMatch(/Nobody is astern/);
  });
  it('H12: the card is within 10 points of the fight as flown, for the starting fit and for a good one', () => {
    // `scripts/uncharted-battle.ts`, 40 fights a fit against Cold Tithe: 65% and 100%.
    const astern = (game: Game): Game => ({ ...game, meeting: { id: 'raid-9', raider: 'Cold Tithe', at: game.at, toll: 200, hull: 70 } });
    const start = answers(astern(lane()))!;
    expect(start.fightParts[0]).toEqual(['Her hull and guns against theirs', 55]);
    expect(Math.abs(start.fight * 100 - 65)).toBeLessThanOrEqual(10);
    const fitted = answers(astern({ ...lane(), hull: 100, upgrades: { frame: 2, mounts: 1, drive: 1 } }))!;
    expect(fitted.fight).toBeGreaterThanOrEqual(0.9);
    // Nobody at Tactical, and it is a poor bet. A hull half gone, and it is no better than even.
    expect(answers(astern({ ...lane(), crew: [] }))!.fight).toBeLessThan(0.45);
    expect(answers(astern({ ...lane(), hull: 30 }))!.fight).toBeLessThanOrEqual(0.5);
    expect([WON_HULL, LOST_HULL]).toEqual([[8, 28], [40, 54]]);
    for (let seed = 1; seed <= 40; seed++) {
      const met = astern(lane(seed));
      const after = ok(fight(met));
      const lost = met.hull - after.hull;
      if (after.purse > met.purse) expect(lost >= 8 && lost <= 28, 'won, lost ' + lost).toBe(true);
      else expect(lost >= 40, 'beaten, lost ' + lost).toBe(true);
    }
  });
  it('ends every answer in a clear state: nobody astern, one meeting counted, none again before a port', () => {
    const met = { ...drawMeeting(lane(), 2.4, true), hold: [...stow([], 'food', 10, 0, 'job-1'), ...stow([], 'machinery', 10, 1_800)] };
    for (const [name, answer] of [['run', run(met)], ['run and drop', run(met, 6)], ['fight', fight(met)], ['pay', payToll(met)]] as const) {
      const after = ok(answer);
      expect(after.meeting, name).toBeUndefined();
      expect(after.tally.meetings).toBe(1);
      expect(after.hull).toBeGreaterThanOrEqual(LIMP_HULL);
      expect(after.purse).toBeGreaterThanOrEqual(0);
      // What belongs to a job is never taken or dropped.
      expect(after.hold.find((l) => l.job)?.pods).toBe(10);
      expect(drawMeeting({ ...after, at: after.at + 2 * DAY }, 2.7, true).meeting).toBeUndefined();
      expect(readGame(JSON.parse(JSON.stringify(after)))).toEqual(after);
      expect(after.jobs.every((j) => !!j.fought === (name === 'fight' && j.loaded))).toBe(true);
    }
    expect(ok(run(met))).toEqual(ok(run(met)));
    expect(ok(fight(met))).toEqual(ok(fight(met)));
    // A port clears the lane for the next crossing.
    const berthed = tick(ok(payToll(met)), facts(40 * DAY, 'ceres', 'arrived', 2.77));
    const out = { ...tick(ok(payBerth(berthed)), facts(40 * DAY + 60, 'ceres', 'accelerating', 2.77)), at: 44 * DAY };
    expect(drawMeeting(out, 2.4, true).meeting).toBeDefined();
  });
  it('takes what an empty purse cannot pay in pods, and answers for a captain who does not', () => {
    const met = { ...drawMeeting(lane(), 2.4, true), hold: stow([], 'machinery', 20, 3_600), purse: 40 };
    const poor = ok(payToll(met));
    expect(poor.purse).toBe(0);
    expect(usedPods(poor)).toBe(10);
    const waiting = tick({ ...drawMeeting(lane(), 2.4, true), purse: 2_000 }, facts(9 * DAY + 7 * HOUR, 'ceres', 'coasting', 2.4));
    expect(waiting.meeting).toBeUndefined();
    expect(waiting.purse).toBeLessThan(2_000);
    expect(waiting.tally.meetings).toBe(1);
  });
  it('never loses the ship: at 10 hull points a tug brings her in for a fee, once', () => {
    expect(TOW_FEE).toBeLessThan(MIN_TOLL);
    // Find a fight that is lost with a weak hull.
    let lost: Game | undefined;
    for (let seed = 1; seed < 80 && !lost; seed++) {
      const met = { ...drawMeeting(lane(seed), 2.4, true), hull: 14 };
      const after = ok(fight(met));
      if (after.hull === LIMP_HULL) lost = after;
    }
    expect(lost).toBeDefined();
    expect(lost!.towed).toBe(true);
    expect(lost!.log.some((n) => /tug .*120 cr/i.test(n.text))).toBe(true);
    const purse = lost!.purse;
    const berthed = tick(lost!, facts(40 * DAY, 'ceres', 'arrived', 2.77));
    expect(berthed.towed).toBeUndefined();
    expect(berthed.ledger.find((r) => r.text === 'Tow into Occator Exchange')).toMatchObject({ kind: 'Repair', amount: -TOW_FEE });
    expect(berthed.ledger.filter((r) => r.text.startsWith('Tow into'))).toHaveLength(1);
    expect(purse - berthed.purse).toBeGreaterThanOrEqual(TOW_FEE);
    const paid = ok(payBerth(berthed));
    expect(castOffHold(paid)).toMatch(/Her hull is at 10 points. A yard must see her before she casts off/);
    const mended = tick(ok(repair(paid, 'occator', 10)), facts(41 * DAY, 'ceres', 'parked', 2.77));
    expect(castOffHold(mended)).toBeUndefined();
    // A tug asks only what the purse holds.
    const broke = tick({ ...lost!, purse: 50 }, facts(40 * DAY, 'ceres', 'arrived', 2.77));
    expect(broke.ledger.find((r) => r.text.startsWith('Tow into'))?.amount).toBe(-50);
    expect(broke.purse).toBeGreaterThanOrEqual(0);
  });
  it('names first the answer Pip would give at a claim: a sure fight, else the toll, else the better odds', () => {
    const at = (game: Game): Game => ({ ...game, meeting: { id: 'jump-1', raider: 'Cold Tithe', at: game.at, toll: 900, hull: 70, site: 'claim' } });
    const plain = at({ ...lane(), purse: 2_000 });
    expect(counsel(plain)).toEqual(['pay', 'fight', 'run']);
    const poor = { ...plain, purse: 100 };
    const a = answers(poor)!;
    expect(counsel(poor)).toEqual(a.fight > a.run ? ['fight', 'run', 'pay'] : ['run', 'fight', 'pay']);
    const strong = { ...plain, hull: 100, equipment: { rail: true }, bench: { ...plain.bench, belts: 1 } } as Game;
    expect(answers(strong)!.fight).toBeGreaterThan(0.7);
    expect(counsel(strong)[0]).toBe('fight');
    // Good odds are no comfort to a hull that a lost fight would leave limping.
    expect(counsel({ ...strong, hull: LIMP_HULL + 20 })[0]).toBe('pay');
    expect(counsel(lane())).toEqual([]);
  });
});
