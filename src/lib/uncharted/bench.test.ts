import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { benchHold, feed, finishWork, hoursFor, make, metalKg, patch, PATCH_POINTS, recipes, stockKg, type ItemId } from './bench';
import { tick } from './game';
import { stow } from './goods';
import { benchRows } from './guide';
import { facts, lying, ok, refusal } from './test-kit';
import { HOUR, type Game } from './types';
import { sheet } from './upgrades';

const guide = readFileSync('docs/UNCHARTED.md', 'utf8');
/** A full bunker at the start: 600 kg, with the stone and the platinum a harvester asks for. */
const stocked = (game: Game): Game => ({ ...game, bench: { ...game.bench, stock: { metals: 475, basalt: 120, pgm: 5 } } });

/** Her Lark sold, so that one cradle is empty. */
const room = (game: Game): Game => ({ ...game, craft: game.craft.slice(0, 1) });

describe('H10: the bench', () => {
  it('holds 600 kg, and that is enough material for every item on its list', () => {
    const game = stocked(lying('highport'));
    expect(sheet(game).bunkerKg).toBe(600);
    expect(stockKg(game)).toBe(600);
    for (const r of Object.values(recipes)) expect(r.metal + (r.basalt ?? 0) + (r.pgm ?? 0), r.id).toBeLessThanOrEqual(600);
  });
  it('makes the small things at once and says why it cannot make the rest', () => {
    const game = stocked(lying('highport'));
    const holds = Object.fromEntries((Object.keys(recipes) as ItemId[]).map((id) => [id, benchHold(game, id)]));
    expect(holds).toEqual({
      patch: undefined,
      decoy: undefined,
      belt: undefined,
      missiles: 'Needs the weapon bay fitted: gun mounts at tier 2.',
      plating: 'Needs tooling 2. A medium part is past hand tools.',
      harvester: 'Needs a second fabricator line.',
      crates: 'We have no drawings for it.',
      eyes: 'We have no drawings for it.',
      boat: 'We have no drawings for it.',
    });
    // Fitted for it, each of them can be made from the same 600 kg.
    const fitted: Game = { ...room(game), equipment: { rack: true }, upgrades: { mounts: 2, tooling: 2, lines: 1 }, fab: { prints: ['crates', 'eyes', 'boat'] } };
    for (const id of Object.keys(recipes) as ItemId[]) expect(benchHold(fitted, id), id).toBeUndefined();
    expect(refusal(make(game, 'harvester'))).toContain('Needs a second fabricator line.');
  });
  it('says what material is missing, in kilograms', () => {
    const game = lying('highport');
    expect(benchHold(game, 'patch')).toBe('Needs 30 kg of metal in the bunker. There is 0 kg.');
    const fitted: Game = { ...room(game), upgrades: { lines: 1 }, bench: { ...game.bench, stock: { metals: 400 } } };
    expect(benchHold(fitted, 'harvester')).toBe('Needs 120 kg of basalt in the bunker.');
    expect(benchHold({ ...fitted, bench: { ...fitted.bench, stock: { metals: 400, basalt: 120 } } }, 'harvester')).toBe('Needs 5 kg of platinum group in the bunker.');
  });
  it('takes pods of her own into the bunker, up to its room', () => {
    const game = { ...lying('highport'), hold: stow(stow([], 'metals', 14, 100), 'food', 2, 10) };
    const fed = ok(feed(game, 'metals', 12));
    expect(metalKg(fed)).toBe(600);
    expect(fed.hold.find((l) => l.goods === 'metals')?.pods).toBe(2);
    expect(refusal(feed(fed, 'metals', 1))).toContain('The bunker has room for 0 more pods.');
    expect(refusal(feed(game, 'food', 1))).toMatch(/works metal, basalt and platinum group/);
    expect(refusal(feed(game, 'metals', 15))).toMatch(/You have 14 pods/);
    const job = { ...game, hold: stow([], 'metals', 5, 0, 'job-1') };
    expect(refusal(feed(job, 'metals', 1))).toMatch(/You have 0 pods/);
  });
  it('works one item a line, takes its material once and finishes on the clock', () => {
    const game = stocked(lying('highport'));
    const made = ok(make(game, 'patch'));
    expect(metalKg(made)).toBe(445);
    expect(hoursFor(game, 'patch')).toBe(1.7);
    expect(made.bench.queue).toHaveLength(1);
    expect(refusal(make(made, 'decoy'))).toContain('The line is busy.');
    expect(finishWork({ ...made, at: HOUR }).bench.patches).toBe(0);
    const done = tick(made, facts(2 * HOUR, 'earth', 'parked'));
    expect(done.bench.patches).toBe(1);
    expect(done.bench.queue).toHaveLength(0);
    expect(finishWork(done)).toBe(done);
    expect(done.tally.made).toBe(30);
    // Tooling makes the bench quicker: a quarter for each level.
    expect(hoursFor({ ...game, upgrades: { tooling: 2 } }, 'patch')).toBe(1.1);
  });
  it('builds a harvester into an empty cradle once she has two lines', () => {
    const full: Game = { ...stocked(lying('highport')), upgrades: { lines: 1 } };
    expect(benchHold(full, 'harvester')).toBe('Needs an empty cradle.');
    const made = ok(make(room(full), 'harvester'));
    const done = tick(made, facts(24 * HOUR, 'earth', 'parked'));
    expect(done.craft.map((c) => c.kind)).toEqual(['wren', 'harvester']);
    expect(done.craft[1].name).toBe('Harvester One');
    expect(benchHold({ ...stocked(done), upgrades: { lines: 1 } }, 'harvester')).toBe('Needs an empty cradle.');
  });
  it('mends 5 hull points with a patch plate, never past her frame', () => {
    const game = { ...lying('highport'), hull: 40, bench: { ...lying('highport').bench, patches: 2 } };
    const once = ok(patch(game));
    expect(once.hull).toBe(40 + PATCH_POINTS);
    expect(once.bench.patches).toBe(1);
    expect(ok(patch({ ...once, hull: 58 })).hull).toBe(60);
    expect(refusal(patch({ ...once, hull: 60 }))).toContain('Her hull is sound.');
    expect(refusal(patch({ ...game, bench: { ...game.bench, patches: 0 } }))).toMatch(/No patch plate aboard/);
  });
  it('is the table in the guide', () => {
    for (const row of benchRows()) expect(guide, row).toContain(row);
  });
});
