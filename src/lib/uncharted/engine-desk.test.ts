import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BAD, BAD_CHANCE, handPace, systems, WORN, WORN_CHANCE } from './engine-room';
import { build, openCoupling, service } from './engineering';
import { bunkerWord, conditionWord, engineDesk, engineerSays, engineWord, firstPick, readList, readSystems, roundsWord, waitsAft } from './engine-desk';
import { tick } from './game';
import { aftRows, systemRows } from './guide';
import { facts, lying, ok } from './test-kit';
import { HOUR, systemIds, workIds, type Engineering, type Game, type HumPart, type Mate } from './types';

const room = (game: Game, part: Partial<Engineering>): Game => ({ ...game, engineering: { wear: {}, built: [], ...game.engineering, ...part } });
const stocked = (game: Game): Game => ({ ...game, bench: { ...game.bench, stock: { metals: 300, basalt: 150, pgm: 10 } } });
const bare = (game: Game): Game => ({ ...game, bench: { ...game.bench, stock: {} } });
const standing = (game: Game, id?: Mate['id']): Game => ({
  ...game, crew: game.crew.flatMap((m) => (m.station !== 'engineer' ? [m] : id ? [{ ...m, id }] : [])),
});
const everyone = [lying(), standing(lying(), 'ingrid-mwangi'), standing(lying())];
const told = (part: HumPart): Partial<Engineering> => ({ hum: { part, at: 0, read: true } as Engineering['hum'] });

describe('the engineering desk', () => {
  it('opens on what fails first, and on the next thing that can be built', () => {
    const sound = stocked(lying());
    expect(firstPick(sound, 'systems')).toBeUndefined();
    const worn = room(sound, { wear: { drive: WORN + 5, arm: BAD + 1, air: 20 } });
    expect(readSystems(worn).slice(0, 2)).toEqual(['arm', 'drive']);
    expect(new Set(readSystems(worn))).toEqual(new Set(systemIds));
    expect(firstPick(worn, 'systems')).toEqual({ kind: 'system', id: 'arm' });
    // Lashed up comes before everything that is only worn.
    expect(firstPick(room(worn, { lashed: ['reactor'] }), 'systems')).toEqual({ kind: 'system', id: 'reactor' });
    const first = firstPick(sound, 'build')!;
    expect(engineDesk(sound, first).main).toMatchObject({ move: 'build', label: 'Build it', hold: undefined });
    expect(firstPick(room(sound, { built: [...workIds] }), 'build')).toBeUndefined();
  });
  it('lists what can be built, then what asks for more, then what is built', () => {
    const game = room(stocked(lying()), { built: ['jigs'] }), order = readList(game);
    expect(order.at(-1)).toBe('jigs');
    const open = order.slice(0, -1).map((id) => !engineDesk(game, { kind: 'work', id }).main!.hold);
    expect(open).toEqual([...open].sort((a, b) => Number(b) - Number(a)));
    expect(open).toContain(false);
    // What is built asks for nothing more.
    expect(engineDesk(game, { kind: 'work', id: 'jigs' }).main).toBeUndefined();
    // The collar is on nobody's list before the crack is found.
    expect(order).not.toContain('collar');
    expect(readList(room(game, told('crack')))).toContain('collar');
  });
  it('says on the key what a service takes, and why it cannot be had', () => {
    const game = room(stocked(lying()), { wear: { pumps: 60 } }), pick = { kind: 'system', id: 'pumps' } as const;
    const { main } = engineDesk(game, pick);
    expect(main).toMatchObject({ move: 'service', system: 'pumps', label: 'Take it apart', hold: undefined });
    expect(main!.small).toMatch(/^\d+h( \d+m)?, \d+ kg of metal$/);
    // With an empty bunker the old parts go back in, in twice the time.
    const poor = engineDesk(bare(game), pick).main!;
    expect(poor.hold).toBeUndefined();
    const hours = (small: string) => { const [, h, m] = small.match(/^(\d+)h(?: (\d+)m)?/)!; return Number(h) + Number(m ?? 0) / 60; };
    expect(hours(poor.small!)).toBeCloseTo(2 * hours(main!.small!), 0);
    expect(poor.small).not.toContain('metal');
    expect(engineDesk(game, { kind: 'system', id: 'air' }).main!.hold).toBeTruthy();
  });
  it('shows the job in hand, and lets it be skipped to at a berth or set down', () => {
    const game = room(stocked(lying()), { wear: { pumps: 60 } }), busy = ok(service(game, 'pumps'));
    const until = busy.engineering!.job!.until, half = (busy.at + until) / 2;
    const open = engineDesk(busy, { kind: 'system', id: 'drive' }, half);
    expect(open.job).toMatchObject({ name: 'Service: ' + systems.pumps.name, at: 'pumps' });
    expect(open.job!.share).toBeCloseTo(0.5, 3);
    expect([open.main?.move, open.other?.move]).toEqual(['skip', 'down']);
    expect(engineWord(busy, half)).toBe(open.job!.left);
    expect(engineDesk({ ...busy, inPort: false }).main).toBeUndefined();
    const first = firstPick(game, 'build')!;
    if (first.kind === 'work') expect(engineDesk(ok(build(game, first.id))).job!.share).toBe(0);
    // Done, and the desk is free again.
    const done = tick(busy, { ...facts(until + HOUR, 'earth', 'parked'), docked: true } as Parameters<typeof tick>[1]);
    expect(done.engineering!.job).toBeUndefined();
  });
  it('points aft for a hum or something badly worn, and never while there is a job', () => {
    const game = stocked(lying());
    expect(waitsAft(game)).toBeUndefined();
    expect(engineWord(game)).toBe('Sound');
    expect(waitsAft(room(game, { wear: { arm: WORN + 1 } }))).toBeUndefined();
    expect(waitsAft(room(game, { wear: { arm: BAD + 1 } }))?.title).toBe('Cargo arm: badly worn');
    const humming = room(game, told('heard'));
    expect(waitsAft(humming)?.hint).toBe(engineerSays(humming));
    expect(engineWord(humming)).toBe('Waits');
    expect(waitsAft(ok(openCoupling(humming)))).toBeUndefined();
  });
  it('says who stands there, what the rounds do and what is in the bunker', () => {
    expect(roundsWord(lying())).toMatch(/^Mirela Castellan · skill 2 · the rounds mend 1\.0 a day$/);
    expect(roundsWord(standing(lying()))).toBe('Nobody stands here · no rounds');
    expect(roundsWord(ok(service(room(stocked(lying()), { wear: { pumps: 60 } }), 'pumps')))).toMatch(/off the rounds$/);
    expect(bunkerWord(bare(lying()))).toBe('0 kg metal');
    expect(bunkerWord(stocked(lying()))).toBe('300 kg metal, 150 kg basalt, 10 kg platinum group');
    expect(['drive', 'pumps', 'arm', 'air'].map((id) => conditionWord(room(lying(), { wear: { drive: 1, pumps: 10, arm: 40, air: 99 } }), id as 'drive')))
      .toEqual(['As new', 'Sound', 'Used', 'Badly worn']);
  });
  it('has a line for every engineer, and for Pip where nobody stands, in every state she can be in', () => {
    const states: Partial<Engineering>[] = [
      {}, { built: [...workIds] },
      ...systemIds.flatMap((id) => [{ wear: { [id]: WORN + 5 } }, { wear: { [id]: BAD + 5 } }, { lashed: [id] }]),
      ...(['heard', 'crack', 'quiet', 'answer'] as const).map(told),
    ];
    for (const game of everyone) {
      const lines = states.flatMap((state) => [stocked, bare].map((fill) => engineerSays(room(fill(game), state))));
      lines.push(engineerSays(ok(service(room(stocked(game), { wear: { pumps: 60 } }), 'pumps'))));
      for (const line of lines) {
        expect(line.length, line).toBeLessThanOrEqual(150);
        expect(line, line).toMatch(/[.!?]$/);
        expect(line, line).not.toMatch(/["']|--|—|–| {2}|undefined|NaN/);
      }
    }
    // Three voices, not one.
    expect(new Set(everyone.map((game) => engineerSays(bare(game)))).size).toBe(3);
  });
  it('is what the guide says', () => {
    const guide = readFileSync('docs/UNCHARTED.md', 'utf8');
    for (const row of [...systemRows(), ...aftRows()]) expect(guide, row).toContain(row);
    expect(guide).toContain(handPace(2).toFixed(1) + ' point a day at skill 2 and ' + (handPace(3) - handPace(2)).toFixed(2) + ' more for each point');
    expect(guide).toContain('From ' + WORN + ' points a system is **Worn**, and something small fails on ' + 100 * WORN_CHANCE + '% more');
    expect(guide).toContain('From ' + BAD + ' it is **Badly worn**, and that is ' + 100 * BAD_CHANCE + '%');
  });
});
