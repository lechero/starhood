import { describe, expect, it } from 'vitest';
import { AU_KM } from '../astro/constants';
import { CYCLE_ANCHOR_JD } from '../world/forces';
import { distressRoutes, patrolRoutes } from './distress';
import { magpie } from './ship';
import { partReach, QUIET_RANGE, silentRange } from '../flight/ranges';
import { departures, escort } from './convoys';
import { chinGun, rechargeIn, sweepSeconds } from './equipment';
import { tick } from './game';
import { stow } from './goods';
import { drawMeeting, LIMP_HULL, payToll, run, salvageFor } from './raiders';
import { readGame } from './save';
import { order, relative, skirmish, type Order, type Picture } from './skirmish';
import { facts, lying, ok, refusal } from './test-kit';
import { DAY, type DistressRoute, type Game } from './types';

const clear = { masks: [] };
const warning = (seed = 7) => drawMeeting({
  ...tick(lying('phobos-yard', seed), facts(60, 'mars', 'accelerating', 1.52)),
  at: 9 * DAY, story: null, hold: stow(stow([], 'food', 6, 0), 'food', 8, 0, 'job-1'),
}, 2.4, true);
// Existing saves open at the toll. Exercise the same firing windows
// independently of the new approach and radio watch.
const lane = (seed = 7): Game => {
  const g = warning(seed);
  return { ...g, meeting: { ...g.meeting!, early: undefined } };
};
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

describe('Passive intercept watch', () => {
  it('spots the courier on passive IR before the toll and gives the suite more warning', () => {
    const g = warning();
    const stock = plot(g);
    expect(stock.early).toBe(true);
    expect(stock.t.distance).toBeCloseTo(QUIET_RANGE, 2);
    expect(stock.report?.source).toBe('Infrared');
    const boosted = plot({ ...g, equipment: { suite: true } });
    expect(boosted.t.distance).toBeGreaterThan(stock.t.distance);
    expect(boosted.step.toContact).toBeGreaterThan(stock.step.toContact);
    expect(refusal(order(g, 'gun', clear, g.at))).toBeTruthy();
    const hail = until(g, p => !p.early);
    expect(plot(hail).t.elapsed).toBeCloseTo(stock.step.toContact);
    expect(plot(hail).report).toBeUndefined();
    expect(plot(hail).t.distance).toBe(plot(lane()).t.distance);
    expect(refusal(order(hail, 'cold', clear, g.at))).toBeTruthy();
  });

  it('gets no early warning through a body', () => {
    const g = warning();
    const masks = [{ name: 'Ceres', radius: 100, at: relative(plot(g).t.distance / 2, plot(g).angle) }];
    expect(skirmish(g, { masks }, g.at)?.early).toBe(false);
    expect(refusal(order(g, 'cold', { masks }, g.at))).toBeTruthy();
  });

  it('cuts radar, hides the radiators and shifts the local track on a finite gas supply', () => {
    const g = { ...warning(), radar: true };
    const cold = send(g, 'cold');
    expect(cold.radar).toBe(false);
    expect(plot(cold).signature).toBe(silentRange(magpie.metres));
    expect(plot(cold).report?.source).toBe('Infrared');
    expect(plot({ ...cold, fuel: 12000 }).drift.impulse).toBeLessThan(plot(cold).drift.impulse);
    const port = reload(send(cold, 'port'));
    const starboard = send(cold, 'starboard');
    expect(plot(port).drift.charges).toBe(1);
    expect(plot(port).drift.offset).toBe(-plot(starboard).drift.offset);
    expect(plot(port).angle).toBeGreaterThan(plot(starboard).angle);
    expect(plot(port).drift.coast.chance).toBe(plot(cold).drift.port.chance);
    const more = send(port, 'port'), cancel = send(port, 'starboard');
    expect(plot(cancel).drift.speed).toBe(0);
    expect(plot(more).drift.coast.chance).toBeGreaterThan(plot(cancel).drift.coast.chance);
    for (const action of ['cold', 'port', 'starboard', 'radar', 'pulse', 'launch'] as const)
      expect(refusal(order(more, action, clear, more.at))).toBeTruthy();
    expect(more.fuel).toBe(g.fuel);
    expect(more.at).toBe(g.at);
  });

  it('settles a silent escape once, without a toll or salvage, or resumes the same encounter', () => {
    const outcomes = new Set<string>();
    for (let seed = 0; seed < 24; seed++) {
      const g = warning(seed);
      const drift = send(send(send(g, 'cold'), 'port'), 'port');
      const end = until(drift, p => !p.early);
      expect(plot(until(reload(drift), p => !p.early)).t).toEqual(plot(end).t);
      outcomes.add(plot(end).t.escape ?? 'found');
      if (!plot(end).t.escape) {
        expect(plot(end).t.drift).toBeUndefined();
        expect(end.meeting?.id).toBe(g.meeting?.id);
        continue;
      }
      const clear = send(reload(end), 'finish');
      expect(clear.meeting).toBeUndefined();
      expect(clear.purse).toBe(g.purse);
      expect(clear.hold).toEqual(g.hold);
      expect(clear.tally.meetings).toBe(g.tally.meetings + 1);
    }
    expect(outcomes).toEqual(new Set(['slipped', 'found']));
  });
});

describe('Distress channel', () => {
  const post = (id: string, km: number) => ({ body: { id }, position: [km, 0, 0] as [number, number, number] });
  const calls = distressRoutes(CYCLE_ANCHOR_JD, [0, 0, 0], [post('ceres', 1000), post('earth', AU_KM)], []);
  const call = (g: Game, route: DistressRoute) => ok(order(g, route.channel, { masks: [], routes: [route] }, g.at));

  it('picks the nearest port watch and an available naval group, accounting for light time and blocked links', () => {
    const [guard, fleet] = calls;
    expect(guard.channel).toBe('guard');
    expect(guard.ship).toBe('OWC Cerealia');
    expect(fleet.channel).toBe('navy');
    expect(fleet.force).toBe('Earth Navy');
    expect(fleet.ship).not.toBe('EAS Concord');
    expect(fleet.reply).toBeGreaterThan(guard.reply);
    expect(fleet.arrival).toBeGreaterThan(DAY);
    expect(fleet.arrival).toBeGreaterThan(fleet.reply);
    const screen = [{ name: 'Moon', radius: 50, at: post('moon', 400).position }];
    expect(distressRoutes(CYCLE_ANCHOR_JD, [0, 0, 0], [post('earth', AU_KM)], screen)).toEqual([]);
    const nearest = distressRoutes(CYCLE_ANCHOR_JD, [0, 0, 0], [post('earth', 10000), post('mars', 2000)], []);
    expect(nearest.find(r => r.channel === 'guard')?.force).toBe('Phobos Watch');
  });

  it('offers distinct lane patrols only with a clear approach and no reroll on reload', () => {
    const g = warning();
    const routes = patrolRoutes(g, calls, []);
    expect(routes.map(r => r.channel)).toEqual(['guard', 'navy']);
    expect(routes[0].arrival).toBeLessThan(routes[1].arrival);
    expect(routes[0].ship).not.toBe(calls[0].ship);
    expect(patrolRoutes(reload(g), calls, [])).toEqual(routes);
    const mask = { name: 'Rock', radius: 25, at: [-800, 600, 0] as [number, number, number] };
    expect(patrolRoutes(g, calls, [mask])).toEqual([]);
  });

  it.each(['guard', 'navy'] as const)('waits for the %s pair, covers the volley and awards no salvage for rescue', channel => {
    const g = warning();
    const route = patrolRoutes(g, calls, []).find(r => r.channel === channel)!;
    const sent = reload(call(g, route));
    expect(plot(sent).patrol).toBeUndefined();
    const reply = send(sent, 'advance');
    expect(plot(reply).t.elapsed).toBe(route.reply);
    expect(plot(reply).patrol).toMatchObject({ remaining: 1, fire: false, cover: false });
    const onStation = reload(until(reply, p => p.arrivalIn === 0));
    const at = plot(onStation);
    expect(at.t.elapsed).toBeCloseTo(route.arrival);
    expect(at.patrol).toMatchObject({ remaining: 0, fire: false, cover: true });
    expect(at.done).toBe(false);
    expect(at.t.hull).toBe(plot(g).t.hull);
    const incoming = until(onStation, p => p.incoming);
    expect(plot(incoming).cover).toBe(route.patrol!.wing);
    const defended = send(incoming, 'advance');
    expect(defended.hull).toBe(g.hull);
    expect(plot(defended).t.log.join(' ')).toContain(route.patrol!.wing);
    const rescue = reload(until(defended, p => p.done));
    expect(plot(rescue).t.escape).toBe('rescued');
    expect(plot(rescue).t.patrolHit).toBe(channel === 'guard' ? 9 : 15);
    const safe = send(rescue, 'finish');
    expect(safe.purse).toBe(g.purse);
    expect(safe.meeting).toBeUndefined();
  });

  it('reveals the ship, preserves the pending call through reload and stops at the radio reply', () => {
    const g = send(send(warning(), 'cold'), 'port');
    const route = { ...calls[1], reply: 85, chance: 100 };
    const sent = reload(call(g, route));
    expect(plot(sent).t.drift).toBeUndefined();
    expect(plot(sent).replyIn).toBe(85);
    expect(refusal(order(sent, 'guard', { ...clear, routes: calls }, g.at))).toBeTruthy();
    expect(refusal(order(sent, 'cold', clear, g.at))).toBeTruthy();
    const heard = send(sent, 'advance');
    expect(plot(heard).t.elapsed).toBe(plot(g).t.elapsed + route.reply);
    expect(plot(heard).t.escape).toBe('warned');
    const safe = send(reload(heard), 'finish');
    expect(safe.purse).toBe(g.purse);
    expect(safe.log[0].text).toContain(route.ship);
    expect(refusal(order(safe, 'finish', clear, g.at))).toBeTruthy();
  });

  it('keeps the courier closing after an ignored challenge until a nearby cutter actually arrives', () => {
    const route = { ...calls[0], chance: 0 };
    const answer = send(call(warning(), route), 'advance');
    expect(plot(answer).replyIn).toBe(0);
    expect(plot(answer).done).toBe(false);
    const arrival = until(reload(answer), p => p.done);
    expect(plot(arrival).t.elapsed).toBeCloseTo(route.arrival);
    expect(plot(arrival).t.escape).toBe('rescued');
  });

  it('allows a late call but exposes our position to the raider before the answer arrives', () => {
    const g = lane();
    expect(refusal(order(g, 'navy', clear, g.at))).toBeTruthy();
    const exposed = send(call(g, calls[1]), 'advance');
    expect(plot(exposed).replyIn).toBeGreaterThan(0);
    expect(plot(exposed).incoming).toBe(true);
    expect(ok(payToll(exposed)).meeting).toBeUndefined();
  });
});
