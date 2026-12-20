import { describe, expect, it } from 'vitest';
import { command, shieldTime } from './combat';
import {
  advance,
  collect,
  launch,
  ports,
  ready,
  restore,
  selectPort,
  startingPort,
  training,
  upgrade,
  type Patrol,
} from './patrol';

function tick(p: Patrol, seconds: number) {
  for (let i = 0; i < seconds * 20; i++) p = advance(p, 0.05);
  return p;
}
function clear(p: Patrol) {
  for (let i = 0; i < 24 && p.phase === 'combat'; i++) p = tick(command(p, 'rail'), 1.2);
  return p;
}
describe('courier patrol', () => {
  it('can complete every leg with the starting railgun, collecting each reward once', () => {
    let p = ready();
    for (const port of [...ports.slice(1), ports[0]]) {
      const { save } = p;
      expect(ports[p.target]).toBe(port);
      const combat = tick(launch(p), 4.1);
      expect(combat.phase).toBe('combat');
      expect(selectPort(combat, 2)).toBe(combat);
      expect(collect(combat)).toBe(combat);
      const arrived = tick(clear(combat), 5);
      expect(arrived.phase).toBe('arrived');
      p = collect(arrived);
      expect(collect(p)).toBe(p);
      expect(p.save.credits).toBe(save.credits + port.reward);
      expect(ports[p.save.home]).toBe(port);
    }
    expect(p.save.deliveries).toBe(5);
  });
  it('locks out double fire, takes shield damage first and lets a pilot retry', () => {
    const p = tick(launch(ready()), 4.1);
    expect(tick(p, 6.1)).toMatchObject({ shields: 78, hull: 100 });
    const shot = command(p, 'rail', 1);
    expect(command(shot, 'rail', 0)).toBe(shot);
    expect(tick(shot, 1.5).contacts[1].health).toBe(3);
    const lost = tick(p, 30);
    expect(lost).toMatchObject({ phase: 'lost', hull: 0, shields: 0, contacts: [] });
    expect(ready(lost.save, lost.target)).toEqual(ready());
  });
  it('lets the pilot focus an armored raider or hit the next one due to fire', () => {
    const p = tick(launch(selectPort(ready(), 2)), 4.1);
    const hit = command(p, 'rail', 1);
    expect(hit.contacts[1].health).toBe(4);
    const reloaded = tick(hit, 1.2);
    expect(reloaded.contacts[1].health).toBe(3);
    expect(tick(command(reloaded, 'rail', 1), 0.6).contacts[1].health).toBe(2);
    expect(tick(command(reloaded, 'rail'), 0.6).contacts[0].health).toBe(2);
  });
  it('keeps drills and invalid routes out of the economy', () => {
    const p = ready();
    expect(selectPort(p, 0)).toBe(p);
    expect(selectPort(p, 8)).toBe(p);
    const practice = clear(training(p));
    expect(practice.phase).toBe('cleared');
    expect(collect(practice).save).toEqual(startingPort);
  });
  it('validates checkpoints and enforces upgrade limits', () => {
    const p = upgrade(ready());
    expect(p.save).toMatchObject({ credits: 250, level: 1 });
    expect(upgrade(p)).toBe(p);
    const max = ready({ ...startingPort, level: 3, credits: 5000 });
    expect(upgrade(max)).toBe(max);
    expect(command(training(max), 'rail').cooldown.rail).toBeLessThan(command(training(p), 'rail').cooldown.rail);
    expect(upgrade(launch(ready())).save).toEqual(startingPort);
    expect(restore(JSON.stringify(p.save))).toEqual(p.save);
    for (const bad of [null, '{}', 'x', JSON.stringify({ ...p.save, home: ports.length })])
      expect(restore(bad)).toEqual(startingPort);
  });
});

describe('Aurora combat', () => {
  it('launches one pair, splits targets and brings them back after clearing the lane', () => {
    const p = command(tick(launch(ready()), 4.1), 'fighters');
    expect(command(p, 'fighters')).toBe(p);
    expect(p.wing).toHaveLength(2);
    const flying = tick(p, 0.95);
    expect(flying.wing[0].x).toBeLessThan(50);
    expect(flying.wing[1].x).toBeGreaterThan(50);
    const firstPass = tick(flying, 2.5);
    expect(firstPass.contacts.filter((c) => c.health < c.armor)).toHaveLength(2);
    const clear = tick(firstPass, 16);
    expect(clear).toMatchObject({ phase: 'approach', wing: [], contacts: [], rounds: [] });
    expect(command(clear, 'fighters')).toBe(clear);
    expect(p.contacts.every((c) => c.health === c.armor)).toBe(true);
  });
  it('delays the strongest raider with plasma while railguns keep firing', () => {
    const p = training(ready());
    const heavy = command(p, 'plasma');
    expect(command(heavy, 'plasma')).toBe(heavy);
    const hit = tick(command(heavy, 'rail'), 1);
    expect(hit.contacts[0].health).toBe(2);
    expect(hit.contacts[1].health).toBe(1);
    expect(hit.contacts[1].firesIn).toBeCloseTo(p.contacts[1].firesIn + 1);
    expect(command(tick(hit, 4.2), 'plasma').rounds).toHaveLength(1);
  });
  it('fires one guided volley including torpedoes and skips targets already covered by incoming damage', () => {
    const salvo = command(training(ready()), 'missiles');
    expect(command(salvo, 'missiles')).toBe(salvo);
    expect(salvo.rounds.map((s) => s.kind)).toEqual(['missile', 'torpedo', 'missile']);
    expect(tick(salvo, 2).contacts.map((c) => c.health)).toEqual([2, 2, 2, 4]);
    const combined = command(command(salvo, 'plasma'), 'rail');
    expect(combined.rounds.map((s) => s.target)).toEqual([0, 1, 2, 3, 0]);
    const focus = tick(command(tick(command(training(ready()), 'rail'), 1.2), 'rail'), 1.2);
    expect(command(command(focus, 'missiles'), 'rail').rounds.at(-1)?.target).toBe(1);
  });
  it('recharges, blocks, and counters only during the shield window', () => {
    const hit = tick(training(ready()), 7.4);
    expect(hit.shields).toBe(56);
    const boost = command(hit, 'shields');
    expect(boost.shields).toBe(91);
    expect(tick(boost, 1.1).rounds[0].kind).toBe('defense');
    expect(tick(boost, 2.4).rounds[0].kind).toBe('flak');
    const blocked = tick(boost, 3.8);
    expect(blocked.shields).toBe(91);
    expect(blocked.contacts[2].health).toBe(2);
    expect(blocked.contacts[3].health).toBe(3);
    const exposed = tick(blocked, 1);
    expect(shieldTime(exposed)).toBe(0);
    expect(command(exposed, 'shields')).toBe(exposed);
    expect(exposed.shields).toBe(69);
  });
  it.each([1 / 60, 0.05, 0.1])('keeps Eagles on the scope and clears a drill with %f second frames', (dt) => {
    let flight = command(training(ready()), 'fighters');
    let maxRadius = 0;
    for (let frame = 0; frame < 24 / dt && flight.phase === 'combat'; frame++) {
      flight = advance(flight, dt);
      for (const f of flight.wing) maxRadius = Math.max(maxRadius, Math.hypot(f.x - 50, f.y - 50));
    }
    expect(maxRadius).toBeLessThan(50);
    expect(flight.phase).toBe('cleared');
    expect(flight.save).toEqual(startingPort);
  });
});
