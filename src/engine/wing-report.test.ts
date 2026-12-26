import { expect, it } from 'vitest';
import { industrySchema, loseFighter, openIndustry, order, settle } from '../lib/flight/ship-industry';
import { parse } from 'valibot';
import { musterRoll } from './aurora/squadrons';
import { wingReport } from './wing-report';

it('counts one returning wingman, a vacant stand and exactly one replacement through a save', () => {
  const damaged = loseFighter(openIndustry(), 'eagle');
  const roll = musterRoll('eagle', damaged.wings.eagle);
  Object.assign(roll[0], { ready: roll[0].ready - 1, out: 1, returning: 1 });
  expect(wingReport('eagle', damaged, roll)).toMatchObject({ready:46, away:1, returning:1, lost:1, spares:0});
  const restored = parse(industrySchema, JSON.parse(JSON.stringify(order(damaged, 'eagle'))));
  expect(wingReport('eagle', restored, roll).building).toBe(1);
  const done = settle(settle(restored, 2461400, 7200), 2461400, 7300);
  expect(wingReport('eagle', done, musterRoll('eagle', done.wings.eagle))).toMatchObject({
    ready:48, away:0, returning:0, lost:0, spares:0, building:0,
  });
});
