import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CASING, HEAD_CASE, RIG_DAYS, RIG_PRICE, TRADE_IN } from './drill';
import { layerKinds } from './drill-ground';
import { HEAD_LIFE, heads, ODD_DAYS, orders, rigs, SIDE, STUCK_DAYS, stuckWords } from './drill-run';
import { drillOrders, headIds, rigIds, stuckIds } from './drill-types';
import { cr } from './types';

const doc = readFileSync('docs/UNCHARTED.md', 'utf8'), part = doc.slice(doc.indexOf('#### The drill desk'), doc.indexOf('#### A second rock, and a third'));
const lines = part.split('\n'), starts = (...cells: (string | number)[]) => lines.some((line) => line.startsWith('| ' + cells.join(' | ') + ' |'));

describe('the page on the drill desk', () => {
  it('has the orders, heads and rigs as the game has them', () => {
    for (const id of drillOrders) {
      const o = orders[id], pods = Math.round(o.costs * 100) / 100;
      expect(starts(o.name, '× ' + o.pace, pods + (pods === 1 ? ' pod' : ' pods') + ' of the seam', '× ' + o.wear), id).toBe(true);
    }
    for (const id of headIds) expect(starts(heads[id].name, ...layerKinds.map((kind) => '× ' + heads[id].pace[kind])), id).toBe(true);
    for (const id of rigIds) expect(starts(rigs[id].name, cr(RIG_PRICE[id]), RIG_DAYS[id] + ' days', '× ' + rigs[id].pace, rigs[id].change + ' h', rigs[id].does), id).toBe(true);
  });
  it('has the prices and the days', () => {
    for (const words of [cr(CASING), cr(HEAD_CASE), cr(TRADE_IN), 'cuts ' + HEAD_LIFE + ' pods', SIDE + ' pods at most', 'after ' + ODD_DAYS + ' days']) expect(part).toContain(words);
    for (const id of stuckIds) expect(starts(stuckWords[id], STUCK_DAYS + ' days, and ' + lines.find((line) => line.startsWith('| ' + stuckWords[id] + ' |'))?.split(' days, and ')[1].split(' |')[0]), id).toBe(true);
  });
});
