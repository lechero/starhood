import { describe, expect, it } from 'vitest';
import { accepting, bookingHold, departures, escort, inFormation, joinConvoy, launchWindow, musterLead, withdrawConvoy } from './convoys';
import { courseHold, tick } from './game';
import { stow } from './goods';
import { payBerth } from './harbour';
import { portStop } from './port-clock';
import { answers, drawMeeting } from './raiders';
import { readGame } from './save';
import { balance, facts, lying, ok, refusal } from './test-kit';
import { DAY, townIds, type Game } from './types';

const reload = (g: Game) => readGame(JSON.parse(JSON.stringify(g)))!;
const berth = ok(payBerth(lying('phobos-yard')));
const lane = departures('phobos-yard', 0, 'occator')[0];
const booked = ok(joinConvoy(berth, lane));
const transfer = { origin: 'mars', target: 'ceres', drive: 1, start: lane.depart, arrival: lane.depart + 33 * DAY };
const underway = { ...facts(lane.depart, 'mars', 'accelerating', 1.52), transfer };
const ask = { from: 'mars', to: 'ceres', drive: 1, fuelKg: 5000, seconds: 33 * DAY };

describe('protected departures', () => {
  it.each(townIds)('has stable, bookable departures from %s', from => {
    const list = departures(from, 0);
    expect(list.length).toBeGreaterThan(1);
    expect(departures(from, 1)).toEqual(list);
    for (const sailing of list) expect(bookingHold(lying(from), sailing)).toBeUndefined();
  });

  it('rejects stale, duplicate, unaffordable and wrong-station bookings', () => {
    expect(departures('shackleton', 0, 'ishtar')).toEqual([]);
    expect(refusal(joinConvoy(lying(), lane))).toMatch(/station/);
    expect(refusal(joinConvoy({ ...berth, purse: 0 }, lane))).toMatch(/need/);
    expect(refusal(joinConvoy(berth, { ...lane, depart: lane.depart + 1 }))).toMatch(/closed/);
    const busy = { ...berth, busy: { until: lane.depart + launchWindow, what: 'Refit' } };
    expect(refusal(joinConvoy(busy, lane))).toMatch(/work/);
    expect(refusal(joinConvoy(booked, lane))).toMatch(/Withdraw/);
    expect(refusal(joinConvoy({ ...berth, at: lane.depart - musterLead }, lane))).toMatch(/closed/);
  });

  it('stops at muster and cast-off, lets the captain withdraw and expires without a fee', () => {
    expect(reload(booked).convoy).toEqual(lane);
    expect(readGame({ ...booked, convoy: { ...lane, depart: lane.depart + 1 } })).toBeUndefined();
    expect(readGame({ ...booked, convoy: { ...lane, arrival: 1 } })).toBeUndefined();
    expect(booked.purse).toBe(berth.purse);
    const muster = portStop(booked)!;
    expect(muster.until).toBe(lane.depart - musterLead);
    const ready = tick(reload(booked), facts(muster.until, 'mars'));
    expect(accepting(lane, ready.at)).toBe(false);
    expect(portStop(ready)?.until).toBe(lane.depart);
    expect(courseHold(ready, ask)).toMatch(/window/);
    const canceled = ok(withdrawConvoy(ready, lane));
    expect(reload(canceled).convoy).toBeUndefined();
    expect(courseHold(canceled, ask)).toBeUndefined();
    const missed = tick(ready, facts(lane.depart + launchWindow, 'mars'));
    expect(missed.convoy).toBeUndefined();
    expect(missed.log.some(n => n.text.includes('Missed'))).toBe(true);
    expect(missed.purse).toBe(berth.purse);
    expect(departures(lane.from, missed.at)).not.toContainEqual(lane);
  });

  it('charges once at the committed order, even after an orbital wait or reload', () => {
    const ready = tick(booked, facts(lane.depart, 'mars'));
    expect(courseHold(ready, ask)).toBeUndefined();
    expect(courseHold(ready, { ...ask, drive: 1.5 })).toMatch(/1 g/);
    expect(courseHold({ ...ready, purse: Math.round(ready.owed) }, ask)).toMatch(/wages/);
    const waiting = tick(ready, { ...underway, phase: 'waiting' });
    expect(inFormation(waiting)).toBeDefined();
    const active = reload(tick(reload(waiting), underway));
    expect(refusal(withdrawConvoy(active, lane))).toBeDefined();
    const later = tick(active, { ...underway, elapsed: lane.depart + DAY });
    expect(later.ledger.filter(r => r.kind === 'Escort').map(r => r.amount)).toEqual([-escort(lane).fee]);
    expect(later.purse).toBe(balance(later));
    expect(tick(later, facts(transfer.arrival, 'ceres')).convoy).toBeUndefined();
    const diverted = { ...underway, elapsed: later.at + 1, transfer: { ...transfer, target: 'moon' } };
    expect(tick(later, diverted).convoy).toBeUndefined();
    expect(tick(later, facts(later.at + 1, 'mars', 'coasting')).convoy).toBeUndefined();
  });

  it('does not cover a different lane or an early departure', () => {
    for (const flight of [{ ...transfer, target: 'moon' }, { ...transfer, start: 0 }]) {
      const out = tick(booked, { ...underway, transfer: flight });
      expect(inFormation(out)).toBeUndefined();
      expect(out.ledger.some(r => r.kind === 'Escort')).toBe(false);
    }
  });

  it('screens actual U12 draws and names the cutters helping against a raider who gets through', () => {
    const out = reload(tick({ ...booked, hold: stow([], 'food', 20, 0, 'job') }, underway));
    const game = { ...out, at: 9 * DAY };
    const solo = { ...game, convoy: undefined };
    let met = 0, guarded = 0;
    for (let seed = 0; seed < 100; seed++) {
      const alone = drawMeeting({ ...solo, seed }, 2.7);
      const together = drawMeeting({ ...game, seed }, 2.7);
      if (alone.meeting) met++;
      if (together.meeting) guarded++;
      if (alone.meeting && !together.meeting) expect(together.log[0].text).toContain(escort(lane).lead);
    }
    expect(guarded).toBeGreaterThan(0);
    expect(guarded).toBeLessThan(met);
    const helped = drawMeeting(game, 2.4, true);
    const a = answers(helped)!, b = answers(drawMeeting(solo, 2.4, true))!;
    expect(a.run).toBeGreaterThan(b.run);
    expect(a.fight).toBeGreaterThan(b.fight);
    expect(a.runParts.at(-1)![0]).toContain(escort(lane).wing);
    expect(a.fightParts.at(-1)![0]).toContain(escort(lane).lead);
    expect(answers({ ...helped, meeting: { ...helped.meeting!, site: 'claim' } })?.fight).toBe(b.fight);
  });
});
