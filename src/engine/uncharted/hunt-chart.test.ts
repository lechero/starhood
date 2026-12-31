import { expect, it } from 'vitest';
import { tick } from '../../lib/uncharted/game';
import { beginHunt, huntOrder, live, reading } from '../../lib/uncharted/hunt';
import { facts, lying, ok } from '../../lib/uncharted/test-kit';
import { DAY, type Game } from '../../lib/uncharted/types';
import { huntLook, huntPlot, trailInk } from './hunt-chart';

const flight = tick(lying('phobos-yard', 7), facts(60, 'mars', 'accelerating', 1.52));
const base: Game = { ...flight, at: 9 * DAY, story: null };
const game = beginHunt(base, { early: true, id: 'raid-9', raider: 'Cold Tithe', at: base.at, toll: 400, hull: 70 });
const plot = (g: Game, look = huntLook(), opts = {}) => huntPlot(g, reading(g)!, g.hunt!.at, look, { running: false, still: false, zoom: 1, ...opts });

it('frames both ships and follows the zoom without a jump', () => {
  const look = huntLook();
  const fit = plot(game, look)(1000).km;
  expect(fit).toBeGreaterThan(live(reading(game)!, game.hunt!.at).km);
  const closer = plot(game, look, { zoom: 0.5 });
  const first = closer(1050);
  expect(first.km).toBeLessThan(fit);
  expect(first.km).toBeGreaterThan(fit / 2);
  expect(first.moving).toBe(true);
  let last = first;
  for (let t = 1100; t < 4000; t += 50) last = closer(t);
  expect(last.km).toBeCloseTo(fit / 2, -4);
});

it('rests once a paused hunt has settled, and goes on while the clock runs', () => {
  const look = huntLook();
  plot(game, look)(5000);
  expect(plot(game, look)(5100).moving).toBe(false);
  expect(plot(game, look, { running: true })(5200).moving).toBe(true);
});

it('closes the bloom over a second or so when the radiators are sealed, and at once with motion reduced', () => {
  const look = huntLook();
  plot(game, look)(5000);
  const open = look.reach;
  const sealed = ok(huntOrder(game, 'seal'));
  plot(sealed, look)(5050);
  expect(look.reach).toBeLessThan(open);
  expect(look.reach).toBeGreaterThan(reading(sealed)!.reach);
  const still = huntLook();
  plot(game, still, { still: true })(5000);
  plot(sealed, still, { still: true })(5050);
  expect(still.reach).toBeCloseTo(reading(sealed)!.reach, 3);
});

it('puffs once for a jet, and colours the box by what they know', () => {
  const look = huntLook();
  plot(game, look)(5000);
  plot(ok(huntOrder(game, 'jet')), look)(5050);
  expect(look.puff).toBe(5050);
  expect(new Set([10, 50, 90].map(trailInk)).size).toBe(3);
});
