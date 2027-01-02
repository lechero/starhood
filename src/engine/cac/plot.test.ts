import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { castOf, exerciseById } from '../battle-scenarios';
import { practice } from '../battle-trials';
import { freshMemory, type PlotMemory } from './layout';
import { airPicture } from './picture';
import { paintPlot } from './plot';
import { fit, openingView } from './view';

// A whole fight on a canvas that takes every stroke and only writes down what
// was drawn. What a player sees from one drawing to the next is measured here.

interface Word {
  text: string;
  x: number;
  y: number;
  alpha: number;
}
function standIn() {
  const words: Word[] = [];
  const strokes: string[] = [];
  const state: Record<string, unknown> = { globalAlpha: 1 };
  const ctx = new Proxy(state, {
    get(_, name: string) {
      if (name === 'measureText') return (text: string) => ({ width: 7 * text.length });
      if (name.startsWith?.('create')) return () => ({ addColorStop() {} });
      if (name in state) return state[name];
      return (...given: unknown[]) => {
        strokes.push(name + given.filter((x) => typeof x !== 'object').join());
        if (name !== 'fillText') return;
        const [text, x, y] = given as [string, number, number];
        words.push({ text, x, y, alpha: state.globalAlpha as number });
      };
    },
    set(_, name: string, value) {
      state[name] = value;
      strokes.push(name + String(value));
      return true;
    },
  });
  const make = () => ({ width: 0, height: 0, getContext: () => ctx }) as unknown as HTMLCanvasElement;
  return { canvas: make(), make, words, strokes };
}
const paper = standIn();
beforeAll(() => void vi.stubGlobal('document', { createElement: paper.make }));
afterAll(() => void vi.unstubAllGlobals());

function fight(id: string) {
  const exercise = exerciseById(id)!;
  const { game } = practice(exercise.location);
  game.scenario = castOf(exercise);
  game.assemble();
  game.engage(exercise.start, 3);
  game.deck?.launch('eagles', true, 0);
  return game;
}
const size = { width: 1440, height: 756 };
const free = { x: 306, y: 66, w: 828, h: 612 };
function draw(game: ReturnType<typeof fight>, memory: PlotMemory, now: number, more = {}) {
  const air = airPicture(game);
  paper.words.length = paper.strokes.length = 0;
  const view = fit(openingView, air.tracks, { ...size, free });
  const given = { ...size, air, view, now, still: false, seconds: 1 / 20, units: 'auto' as const, free, covered: [] };
  return paintPlot(paper.canvas, { ...given, memory, ...more });
}

it('keeps its labels in place through a fight', () => {
  const game = fight('scramble');
  const memory = freshMemory();
  let changes = 0,
    seconds = 0;
  let sides = new Map<string, number>();
  for (let n = 0; n < 240 && game.fighting; n++) {
    game.advance(1 / 20);
    draw(game, memory, n / 20);
    const shown = [...memory.slots].filter(([, s]) => s.alpha > 0.5);
    for (const [key, { side }] of shown) if (sides.has(key) && sides.get(key) !== side) changes++;
    sides = new Map(shown.map(([key, { side }]) => [key, side]));
    seconds += shown.length / 20;
  }
  expect(seconds).toBeGreaterThan(40);
  expect(changes / seconds).toBeLessThan(1 / 8);
});
it('rests while the clock is held, and draws the same with motion turned off', () => {
  const game = fight('scramble');
  const memory = freshMemory();
  for (let n = 0; n < 60; n++) {
    game.advance(1 / 20);
    draw(game, memory, n / 20);
  }
  let steps = 0;
  do draw(game, memory, 3);
  while (memory.moving && ++steps < 400);
  expect(steps).toBeLessThan(400);

  const quiet = freshMemory();
  const still = { still: true, seconds: 0 };
  draw(game, quiet, 1, still);
  draw(game, quiet, 2, still);
  const first = [...paper.strokes];
  draw(game, quiet, 7.3, still);
  const number = /-?\d+(\.\d+)?(e-?\d+)?/g;
  const shape = (list: string[]) => list.join('\n').replace(number, '');
  const sizes = (list: string[]) => list.join('\n').match(number)!.map(Number);
  expect(shape(paper.strokes)).toBe(shape(first));
  const before = sizes(first);
  // Marks that share a place still settle by hundredths of a pixel.
  expect(Math.max(...sizes(paper.strokes).map((x, i) => Math.abs(x - before[i])))).toBeLessThan(0.1);
  expect(quiet.moving).toBe(false);
});
it('answers a tap on everybody who is drawn, with room for a finger', () => {
  const game = fight('scramble');
  const hits = draw(game, freshMemory(), 0, { coarse: true, seconds: 0 });
  const air = airPicture(game);
  const marks = hits.filter((h) => h.track !== undefined && !h.behind);
  for (const f of air.flights.filter((f) => !f.lead.held)) expect(marks.some((h) => h.flight === f.id)).toBe(true);
  for (const h of marks) expect(h.radius).toBeGreaterThanOrEqual(22);
});
it('never writes the name of somebody our sensors do not have', () => {
  const game = fight('scramble');
  const hidden = game.units.filter((u) => !u.friendly);
  game.tracks.known = (u) => u.friendly;
  draw(game, freshMemory(), 0, { seconds: 0 });
  const text = paper.words.map((w) => w.text).join('\n');
  expect(text).toContain('Aurora');
  for (const u of hidden) expect(text).not.toContain(u.name);
});
