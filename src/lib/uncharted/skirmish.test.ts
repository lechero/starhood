import { describe, expect, it } from 'vitest';
import { partReach } from '../flight/ranges';
import { departures, escort } from './convoys';
import { chinGun, rechargeIn, sweepSeconds } from './equipment';
import { tick } from './game';
import { stow } from './goods';
import { drawMeeting, LIMP_HULL, payToll, run, salvageFor } from './raiders';
import { readGame } from './save';
import { order, relative, skirmish, type Order, type Picture } from './skirmish';
import { facts, lying, ok, refusal } from './test-kit';
import { DAY, type Game } from './types';

const clear = { masks: [] };
const lane = (seed = 7) => drawMeeting({
  ...tick(lying('phobos-yard', seed), facts(60, 'mars', 'accelerating', 1.52)),
  at: 9 * DAY, story: null, hold: stow(stow([], 'food', 6, 0), 'food', 8, 0, 'job-1'),
}, 2.4, true);
const armed = (): Game => ({
  ...lane(), equipment: { drone: true, pulse: true, rack: true, rail: true, suite: true },
  upgrades: { mounts: 2 }, salvos: 2,
});
const plot = (g: Game) => skirmish(g, clear, g.at)!;
const send = (g: Game, action: Order) => ok(order(g, action, clear, g.at));
const reload = (g: Game) => readGame(JSON.parse(JSON.stringify(g)))!;
function until(game: Game, stop: (p: Picture) => boolean) {
  let g = game;
  for (let i = 0; i < 24; i++) {
    const p = plot(g);
    if (stop(p)) return g;
    expect(p.step.dt).toBeGreaterThan(0);
    g = send(g, p.incoming || p.close ? 'evade' : 'advance');
  }
  throw new Error('Did not reach firing window');
}

describe('Raider intercept on the orbital chart', () => {
  it('starts on a bearing, holds fire and acquires the silent hull exactly at the IR stop', () => {
    for (const seed of [3, 5, 7, 9]) {
      const g = lane(seed);
      expect(plot(g).report).toBeUndefined();
      expect(refusal(order(g, 'gun', clear, g.at))).toBe('No lock');
      expect(refusal(order(g, 'launch', clear, g.at))).toBeTruthy();
      const p = plot(until(g, x => !!x.report));
      expect(p.report?.source).toBe('Infrared');
      expect(p.t.distance).toBeCloseTo(p.ir, 2);
      expect(p.gunHold).toBe('Out of range');
    }
  });

  it('uses the fitted gun and sensor suite and stops at each firing window', () => {
    const basic = lane(), fitted = armed();
    expect(plot(fitted).ir).toBeGreaterThan(plot(basic).ir);
    expect(plot(fitted).radar).toBeGreaterThan(plot(basic).radar);
    const gun = until(basic, p => !p.gunHold);
    const rail = until(send(fitted, 'radar'), p => !p.gunHold);
    expect(plot(gun).t.distance).toBe(chinGun(basic).km);
    expect(plot(rail).t.distance).toBe(chinGun(fitted).km);
    expect(plot(gun).close).toBe(true);
    expect(plot(rail).close).toBe(false);
    const shot = send({ ...rail, bench: { ...rail.bench, belts: 1 } }, 'gun');
    expect(shot.salvos).toBe(rail.salvos);
    expect(shot.bench.belts).toBe(0);
    expect(shot.at).toBe(rail.at);
  });

  it('uses the scanner cooldown and loses the short pulse during the approach', () => {
    const g = armed();
    const ping = reload(send(g, 'pulse'));
    expect(plot(ping).report?.source).toBe('Pulse');
    expect(plot(ping).pulseLeft).toBe(sweepSeconds);
    expect(rechargeIn(ping, g.at)).toBeGreaterThan(0);
    expect(refusal(order(ping, 'pulse', clear, g.at))).toBeTruthy();
    const dark = send(ping, 'advance');
    expect(plot(dark).report).toBeUndefined();
    expect(plot(dark).incoming).toBe(true);
    expect(plot(dark).pulseLeft).toBe(0);
  });

  it('respects occlusion on both legs of a drone fix and never fires through a body', () => {
    const g = send(armed(), 'radar'), p = plot(g);
    const masks = [{ name: 'Ceres', radius: 100, at: relative(p.t.distance / 2, p.angle) }];
    expect(skirmish(g, { masks }, g.at)?.report).toBeUndefined();
    const drone = relative(p.t.distance * 0.8, p.angle + 0.28);
    const sky = { masks, drone };
    expect(skirmish(g, sky, g.at)?.report).toEqual({ source: 'Drone', blockedBy: 'Ceres' });
    expect(refusal(order(g, 'salvo', sky, g.at))).toBe('Ceres blocks fire');
    expect(g.salvos).toBe(2);
    const blocked = [...masks, { name: 'Moon', radius: 100, at: relative(p.t.distance / 2, p.angle + 0.28) }];
    expect(skirmish(g, { masks: blocked, drone }, g.at)?.report).toBeUndefined();
  });

  it('warns before impact and resolves the pair with PD, evasion or a linked scout', () => {
    const g = armed();
    const quiet = until(g, p => p.incoming);
    expect(plot(quiet).t.distance).toBe(partReach.laser);
    const threat = send(send(g, 'radar'), 'advance');
    expect(plot(threat).t.distance).toBeGreaterThan(partReach.laser);
    expect(threat.hull).toBe(g.hull);
    expect(send(threat, 'advance').hull).toBe(g.hull - 8);
    expect(send(threat, 'evade').hull).toBe(g.hull);
    const scout = reload(send(g, 'launch'));
    expect(plot(scout).report?.source).toBe('Drone');
    expect(plot(scout).spotted).toBe(true);
    expect(refusal(order(scout, 'launch', clear, scout.at))).toBeTruthy();
    const screened = send(send(scout, 'radar'), 'advance');
    expect(send(screened, 'advance').hull).toBe(g.hull);
    expect(plot(send(screened, 'advance')).t.volley).toBe('spent');
  });

  it('spends a decoy only when evasion needs one, and consumes no ammo for a refused shot', () => {
    const g = armed();
    const stocked = { ...g, bench: { ...g.bench, decoys: 1 } };
    expect(refusal(order(stocked, 'salvo', clear, g.at))).toBe('No lock');
    expect(stocked.salvos).toBe(2);
    const threat = send(send(stocked, 'radar'), 'advance');
    const safe = send(threat, 'evade');
    expect(safe.bench.decoys).toBe(0);
    expect(safe.hull).toBe(g.hull);
    const spotted = send(send(stocked, 'radar'), 'launch');
    expect(send(spotted, 'evade').bench.decoys).toBe(1);
    expect(refusal(order(safe, 'evade', clear, g.at))).toBeTruthy();
  });

  it('lets a gun duel reach a stable close pass without skipping shots or stalling the timer', () => {
    let g = until(lane(), p => !p.gunHold);
    g = { ...g, bench: { ...g.bench, decoys: 12 } };
    for (let i = 0; i < 10; i++) {
      const before = plot(g);
      g = send(g, 'evade');
      const p = plot(g);
      expect(p.t.elapsed).toBeGreaterThan(before.t.elapsed);
      expect(p.t.distance).toBeLessThanOrEqual(before.t.distance);
      expect(p.gunHold).toBeUndefined();
    }
    expect(plot(g).step.speed).toBe(0);
    expect(plot(g).t.log).toHaveLength(8);
  });

  it('gives both named escorts a job only when in formation', () => {
    const s = departures('phobos-yard', 0, 'occator')[0];
    const g = { ...lane(), convoy: s };
    expect(plot(g).screen).toBeUndefined();
    const screened = { ...g, convoy: { ...s, arrival: 20 * DAY } };
    const saved = send(until(screened, p => p.incoming), 'advance');
    expect(saved.hull).toBe(g.hull);
    expect(plot(saved).t.log.join(' ')).toContain(escort(s).wing);
    const close = until(saved, p => p.close);
    const next = plot(send(close, 'evade'));
    expect(next.t.log[0]).toContain(escort(s).lead);
    expect(next.t.hull).toBeLessThan(plot(close).t.hull);
  });

  it('preserves shot results and pending victory across reload, with one salvage payment', () => {
    const g = send(armed(), 'radar');
    expect(plot(g).report?.source).toBe('Radar');
    const shot = send(g, 'salvo');
    expect(shot.salvos).toBe(1);
    expect(plot(shot).t).toEqual(plot(send(reload(g), 'salvo')).t);
    let next = reload(shot);
    for (let i = 0; i < 16 && !plot(next).done; i++) {
      const p = plot(next);
      next = send(next, p.incoming ? 'evade' : !p.missileHold ? 'salvo' : !p.gunHold ? 'gun' : 'advance');
    }
    const done = reload(next);
    expect(plot(done).won).toBe(true);
    expect(done.purse).toBe(g.purse);
    expect(refusal(order(done, 'gun', clear, g.at))).toBeTruthy();
    const resume = send(done, 'finish');
    expect(resume.purse).toBe(g.purse + salvageFor(g, g.meeting!.id));
    expect(resume.tally.meetings).toBe(g.tally.meetings + 1);
    expect(resume.meeting).toBeUndefined();
    expect(refusal(order(resume, 'finish', clear, g.at))).toBeTruthy();
  });

  it('preserves job cargo on defeat and leaves run, toll and claim rules available', () => {
    const g = lane();
    const incoming = until(g, p => p.incoming);
    const beaten = send({ ...incoming, hull: LIMP_HULL + 1 }, 'advance');
    expect(plot(beaten).lost).toBe(true);
    expect(beaten.towed).toBe(true);
    const home = send(reload(beaten), 'finish');
    expect(home.hull).toBe(LIMP_HULL);
    expect(home.hold.find(l => l.job)?.pods).toBe(8);
    expect(home.hold.find(l => !l.job)?.pods).toBe(3);
    expect(ok(payToll(incoming)).purse).toBe(g.purse - g.meeting!.toll);
    expect(ok(run(incoming, 2)).meeting).toBeUndefined();
    expect(skirmish({ ...g, meeting: { ...g.meeting!, site: 'claim' } }, clear, g.at)).toBeUndefined();
  });
});
