import { describe, expect, it } from 'vitest';
import {
  advance,
  collect,
  fire,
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
  for (let i = 0; i < 10 && p.phase === 'combat'; i++) p = tick(fire(p), 1.2);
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
    expect(tick(p, 4.1)).toMatchObject({ shields: 60, hull: 100 });
    const shot = fire(p, 1);
    expect(fire(shot, 0)).toBe(shot);
    expect(fire(tick(shot, 1.5), 1).contacts[1].health).toBe(0);
    const lost = tick(p, 30);
    expect(lost).toMatchObject({ phase: 'lost', hull: 0, shields: 0, contacts: [] });
    expect(ready(lost.save, lost.target)).toEqual(ready());
  });
  it('lets the pilot focus an armored raider or hit the next one due to fire', () => {
    const p = tick(launch(selectPort(ready(), 2)), 4.1);
    const hit = fire(p, 1);
    expect(hit.contacts[1].health).toBe(1);
    const reloaded = tick(hit, 1.2);
    expect(fire(reloaded, 1).contacts[1].health).toBe(0);
    expect(fire(reloaded).contacts[0].health).toBe(0);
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
    expect(fire(training(max)).cooldown).toBeLessThan(fire(training(p)).cooldown);
    expect(upgrade(launch(ready())).save).toEqual(startingPort);
    expect(restore(JSON.stringify(p.save))).toEqual(p.save);
    for (const bad of [null, '{}', 'x', JSON.stringify({ ...p.save, home: ports.length })])
      expect(restore(bad)).toEqual(startingPort);
  });
});
