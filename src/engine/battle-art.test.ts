import { expect, it } from 'vitest';
import { drawing, markSize, type Mark } from './battle-art';
import { battlePicture, scopeHit } from './battle-scope';
import { arena } from './battle-trials';
import { capitals, craft } from './capital-table';
import { fighterViews, sortieView } from './fighter-command';

it('has a distinct plan view for every hull, small craft and round', () => {
  const models: Mark[] = [
    ...new Set([...capitals, ...craft].map((ship) => ship.hull)),
    'aurora', 'petrel', 'Missiles', 'Torpedoes', 'Drones', 'Slugs', 'unknown',
  ];
  const plans = models.map((model) => {
    const plan = drawing(model);
    expect(plan.some((plate) => plate.paint === 'hull'), model).toBe(true);
    for (const { points } of plan) {
      expect(points.length % 2).toBe(0);
      expect(points.length).toBeGreaterThanOrEqual(6);
      expect(points.every((n) => Math.abs(n) <= 51), model).toBe(true);
    }
    return JSON.stringify(plan);
  });
  expect(new Set(plans).size).toBe(models.length);
});

it('steps down from formation to gun range, sortie and the orbital chart', () => {
  for (const kind of ['Ship', 'Fighter', 'Shuttle', 'Torpedo'] as const) {
    const widths = [...fighterViews, sortieView, { km: 95_000 }].map(({ km }) => markSize(kind, km));
    expect(widths.slice(1).every((size, i) => size < widths[i])).toBe(true);
    expect(markSize(kind, 4, true, true)).toBe(widths.at(-1));
    expect(markSize(kind, 4, true)).toBeGreaterThan(widths[0]);
  }
});

it('picks the nearest overlapping mark, including its enlarged extremities', () => {
  const hits = [{ x: 10, y: 10, id: 1, radius: 25 }, { x: 25, y: 10, id: 2 }];
  expect(scopeHit(hits, 10, 10)?.id).toBe(1);
  expect(scopeHit(hits, 24, 10)?.id).toBe(2);
  expect(scopeHit(hits, 10, 34)?.id).toBe(1);
  expect(scopeHit(hits, 10, 36)).toBeUndefined();
});

it('withholds the hull of a lost or unresolved target', () => {
  const game = arena();
  const [foe] = game.targets;
  const mark = () => battlePicture(game, game.flag.id).tracks.find((t) => t.id === foe.id);
  expect(mark()?.model).toBe(foe.model);
  const held = game.tracks.of(foe)!;
  held.error = 1e9;
  expect(mark()?.model).toBe('unknown');
  held.source = 'Lost';
  expect(mark()?.model).toBe('unknown');
  held.seen = false;
  expect(mark()).toBeUndefined();
});
