import { renderToString } from '@solidjs/web';
import { createComponent } from 'solid-js';
import { expect, it } from 'vitest';
import { beltReach, beltReaches } from '~/lib/flight/belt-reaches';
import { stopAt } from '~/lib/uncharted/anchorages';
import { lookHold } from '~/lib/uncharted/belt-scout';
import { newGame } from '~/lib/uncharted/game';
import { USUAL_JD } from '~/lib/uncharted/towns';
import type { Game } from '~/lib/uncharted/types';
import { BeltDial, beltRound } from './BeltDial';
import { ReachPods } from './StationPods';

const nothing = () => {};
const at = (world: string): Game => ({ ...newGame(7, USUAL_JD), story: null, world, inPort: true, call: undefined });
const keys = (html: string) => html.match(/<button[\s\S]*?<\/button>/g) ?? [];
const label = (key: string) => key.match(/aria-label="([^"]*)"/)![1];

it('has every place of the belt on the dial, in the order she would pass them', () => {
  expect(beltRound).toEqual(['ceres', 'ahead-30', 'ahead-60', 'ahead-90', 'ahead-120', 'ahead-150', 'far-side', 'astern-150', 'astern-120', 'astern-90', 'astern-60', 'astern-30']);
  expect(new Set(beltRound).size).toBe(beltReaches.length + 1);
});

it('says of each place how well it is known, whether it has fuel, and that she is here', () => {
  const html = keys(renderToString(() => createComponent(BeltDial, { game: at('ahead-30'), pick: 'ahead-60', here: 'ahead-30', onPick: nothing })));
  expect(html).toHaveLength(12);
  const fuel = html.map((key) => /· Fuel/.test(label(key)));
  expect(fuel).toEqual(beltRound.map((id) => id === 'ceres' || !!beltReach(id)!.camp));
  expect(html.filter((key) => label(key).includes('She is here')).map(label)).toEqual([expect.stringContaining('Bow Shoals')]);
  expect(html.filter((key) => key.includes('aria-pressed="true"')).map(label)).toEqual([expect.stringContaining('Larkspur')]);
});

it('opens a ring at the buoys with the looks on it, and fuel where there is some', () => {
  const ring = (world: string) => {
    const game = at(world);
    return keys(renderToString(() => createComponent(ReachPods, {
      reach: beltReach(world)!, stop: stopAt(game, world), open: true, hold: (kind) => lookHold(game, kind), found: 2, enter: nothing, belt: nothing, look: nothing, ground: nothing,
    }))).filter((key) => key.includes('data-place'));
  };
  const place = (key: string) => key.match(/data-place="(\w+)"/)![1];
  expect(ring('ahead-30').map(place)).toEqual(['belt', 'look', 'look', 'look', 'ground']);
  expect(ring('ahead-60').map(place)).toEqual(['way', 'belt', 'look', 'look', 'look', 'ground']);
  // A look that cannot begin stays on the ring, and says why.
  for (const key of ring('ahead-30').filter((one) => place(one) === 'look')) expect(label(key)).toMatch(key.includes('aria-disabled="true"') ? /·.{8,}/ : / (hours|days)$/);
});
