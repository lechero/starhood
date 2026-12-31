import { describe, expect, it } from 'vitest';
import { patrolRoutes } from './distress';
import { stow } from './goods';
import { tick } from './game';
import { drawMeeting } from './raiders';
import { order, skirmish, type Order } from './skirmish';
import { counsel, inTime, slipOdds } from './skirmish-advice';
import { facts, lying, ok } from './test-kit';
import { DAY, type DistressRoute, type Game } from './types';

const met = (seed: number) => drawMeeting({
  ...tick(lying('phobos-yard', seed), facts(60, 'mars', 'accelerating', 1.52)),
  at: 9 * DAY, story: null, hold: stow(stow([], 'food', 6, 0), 'food', 8, 0, 'job-1'),
}, 2.4, true);
const station: DistressRoute[] = [{ channel: 'guard', force: 'Occator Port Guard', ship: 'OWC Sovereign', port: 'Occator', reply: 900, arrival: 90_000, chance: 45 }];

function follow(seed: number, help: boolean) {
  let g: Game = met(seed);
  const start = g.hull;
  const said: string[] = [];
  for (let i = 0; i < 80; i++) {
    const masks = { masks: [], routes: help ? patrolRoutes(g, station, []) : [] };
    const p = skirmish(g, masks, g.at)!;
    if (p.done) return { p, lost: start - g.hull, said, escape: p.t.escape, turns: i };
    const next = counsel(p, masks.routes);
    if (said.at(-1) !== next.text) said.push(next.text);
    g = ok(order(g, next.order as Order, masks, g.at));
  }
  throw new Error('Still engaged: ' + said.at(-1));
}

const played = (help: boolean) => Array.from({ length: 200 }, (_, i) => follow(i + 1, help));

describe('Pip’s advice against a raider', () => {
  it('sends for a patrol that gets here first, and then nobody loses a hull point', () => {
    const all = played(true);
    expect(all.every((x) => x.escape === 'rescued' && x.lost === 0)).toBe(true);
    expect(all[0].said[0]).toMatch(/can reach us before they do. Send the SOS/);
  });
  it('goes cold where nobody can come, slips past most of them and rarely limps home', () => {
    const all = played(false);
    expect(all[0].said[0]).toMatch(/Go cold/);
    expect(all.filter((x) => x.escape === 'slipped').length).toBeGreaterThan(130);
    expect(all.filter((x) => x.p.lost).length).toBeLessThan(10);
  });
  it('quotes the odds the two jets really have', () => {
    for (const seed of [3, 8, 21, 40]) {
      let g = met(seed);
      const plot = () => skirmish(g, { masks: [] }, g.at)!;
      const quoted = slipOdds(plot());
      for (const jet of ['cold', 'port', 'port'] as const) g = ok(order(g, jet, { masks: [] }, g.at));
      expect(Math.abs(plot().drift.coast.chance - quoted), String(seed)).toBeLessThanOrEqual(2);
    }
    expect(inTime(skirmish(met(3), { masks: [] }, 9 * DAY)!, [])).toBeUndefined();
  });
  it('keeps every line short enough to stand over the chart of a phone', () => {
    for (const line of new Set([...played(true), ...played(false)].flatMap((x) => x.said))) expect(line.length, line).toBeLessThanOrEqual(96);
  });
});
