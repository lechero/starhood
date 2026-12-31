import { expect, it } from 'vitest';
import { tick } from '../../lib/uncharted/game';
import { drawMeeting } from '../../lib/uncharted/raiders';
import { skirmish } from '../../lib/uncharted/skirmish';
import { facts, lying } from '../../lib/uncharted/test-kit';
import { DAY } from '../../lib/uncharted/types';
import { actionPlot, zoomTo } from './skirmish-chart';

const flight = tick(lying('phobos-yard', 7), facts(60, 'mars', 'accelerating', 1.52));
const game = drawMeeting({ ...flight, at: 9 * DAY, story: null }, 2.4, true);
const contact = skirmish(game, { masks: [] }, game.at)!;
const plot = (zoom: ReturnType<typeof zoomTo>) =>
  actionPlot(game, contact, game.at, undefined, undefined, 0, 0, zoom);

it('keeps drawing a paused encounter until the zoom settles and reverses from the current scale', () => {
  const fit = plot(zoomTo(1))(0).km;
  const zoom = zoomTo(2, 100, zoomTo(1));
  const out = plot(zoom);
  expect(out(100).km).toBe(fit);
  expect(out(250).moving).toBe(true);
  expect(out(250).km).toBeGreaterThan(fit);
  expect(out(250).km).toBeLessThan(2 * fit);
  expect(out(400).km).toBe(2 * fit);
  expect(out(400).moving).toBe(false);

  const back = plot(zoomTo(1, 250, zoom));
  expect(back(250).km).toBe(out(250).km);
  expect(back(550).km).toBe(fit);
  expect(back(550).moving).toBe(false);
});

it('sets the requested scale immediately when motion is reduced', () => {
  const fit = plot(zoomTo(1))(0).km;
  const instant = plot(zoomTo(0.75, 100))(100);
  expect(instant.km).toBe(fit * 0.75);
  expect(instant.moving).toBe(false);
});
