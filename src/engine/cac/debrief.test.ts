import { describe, expect, it } from 'vitest';
import { debrief } from './debrief';
import { firstWatch, follow, stepAt, type Desk } from './lesson';
import { flight, group, km, picture, track } from './staged';
import type { AirReport } from './types';

const report = (over: {
  won?: boolean;
  raiders?: Partial<AirReport['raiders']>;
  sums?: Partial<AirReport['sums']>;
  ships?: AirReport['ships'];
}): AirReport => ({
  exercise: { id: 'two-sides', name: 'From two sides' },
  goal: 'Let no more than two bombers get through to Aurora.',
  won: over.won ?? true,
  seconds: 600,
  raiders: { all: 16, fired: 0, through: 0, stopped: 12, turned: 4, inbound: 0, ...over.raiders },
  sums: {
    kills: 12,
    byWing: 12,
    rounds: 0,
    stoppedByWing: 0,
    stoppedByShips: 0,
    hits: 0,
    lost: 0,
    reach: 400 * km,
    flown: 24,
    lowest: 0.5,
    lowestName: 'Alpha 2',
    ...over.sums,
  } as AirReport['sums'],
  ships: over.ships ?? [{ name: 'Aurora', left: 1 }],
});

it('starts the lesson again with the fight', () => {
  const desk = (time: number, over: Partial<Desk> = {}): Desk => ({
    air: picture({ time, groups: [group('C1', 'Lead group', [track({ id: 70 })])], tracks: [track({ id: 70 })] }),
    running: true,
    ...over,
  });
  const second = follow(firstWatch, undefined, desk(4, { track: 70 }));
  expect(second.at).toBe(1);
  expect(follow(firstWatch, second, desk(5)).at).toBe(1);
  expect(follow(firstWatch, second, desk(0)).at).toBe(0);
});

describe('the debrief', () => {
  it('says how many were too many, and who came out of it worst', () => {
    const ships = [
      { name: 'Aurora', left: 1 },
      { name: 'Good Fortune', left: 0.4 },
    ];
    const lost = debrief({ ...report({ won: false, raiders: { through: 7, fired: 9 }, ships }), allowed: 4 });
    expect(lost.figures[1]).toEqual({ name: 'Got through', value: '7', note: '4 at most' });
    expect(lost.text).toMatch(/Good Fortune has 40% of her hull left\.$/);
    expect(debrief(report({})).text).not.toContain('hull');
  });
  it('gives the numbers of the raid', () => {
    const { figures, title, better } = debrief(report({}));
    expect(title).toBe('Clean sweep');
    expect(figures[0]).toEqual({ name: 'Raiders stopped', value: '16 of 16', note: '12 shot down, 4 turned back' });
    expect(figures.map((f) => f.name)).toContain('Lowest tank');
    expect(better).toBeUndefined();
  });
  it('says what was done well even when the fight was lost, and one thing to do better', () => {
    const lost = debrief(
      report({
        won: false,
        raiders: { fired: 5, through: 4, stopped: 12, turned: 0 },
        sums: { reach: 310 * km, rounds: 24, stoppedByShips: 20, hits: 4 },
      }),
    );
    expect(lost.title).toBe('They got through');
    expect(lost.well.length).toBeGreaterThan(0);
    expect(lost.better).toContain('Send them out sooner');
  });
  it('blames the fuel when it was the fuel', () => {
    const { better } = debrief(
      report({ won: false, raiders: { fired: 5, through: 5 }, sums: { lowest: 0.11, reach: 352 * km } }),
    );
    expect(better).toContain('tanks ran dry');
  });
  it('names the ship that was lost', () => {
    const { title } = debrief(
      report({
        won: false,
        ships: [
          { name: 'Aurora', left: 1 },
          { name: 'Lantern', left: 0 },
        ],
      }),
    );
    expect(title).toBe('Lantern was lost');
  });
  it('tells a controller who launched nobody to launch', () => {
    const { better, figures } = debrief(
      report({ won: false, raiders: { fired: 9, through: 9, stopped: 7, turned: 0 }, sums: { flown: 4 } }),
    );
    expect(better).toContain('Launch early');
    // Nobody who let none of them fire was late.
    expect(debrief(report({ sums: { flown: 6 } })).better).toBeUndefined();
    expect(figures.find((f) => f.name === 'Fighters lost')!.value).toBe('0 of 4');
  });
});

describe('the first lesson', () => {
  const lead = group('C1', 'Lead group', [track({ at: [560 * km, 0, 0] })]);
  const second = group('C2', 'Second group', [track({ at: [0, 900 * km, 0] })]);
  const pair = flight({ id: 'P1', name: 'Picket pair 1', berth: false }, [0, 0, 0], [0, 0, 0], 2);
  const desk = (over: Partial<Omit<Desk, 'air'>> & { air?: Partial<Desk['air']> } = {}): Desk => ({
    running: false,
    ...over,
    air: picture({ groups: [lead, second], flights: [pair], ...over.air }),
  });
  it('goes on when the player has done what it asks, one step at a time', () => {
    const track = lead.members[0].id;
    expect(stepAt(firstWatch, 0, desk())).toBe(0);
    expect(stepAt(firstWatch, 0, desk({ track }))).toBe(1);
    expect(stepAt(firstWatch, 1, desk({ track, flight: 'P1' }))).toBe(2);
    const sent = { ...pair, order: { kind: 'Attack' as const, target: track } };
    expect(stepAt(firstWatch, 2, desk({ track, flight: 'P1', air: { flights: [sent] } }))).toBe(3);
  });
  it('never goes back, and does not hold up who is ahead of it', () => {
    expect(stepAt(firstWatch, 4, desk())).toBe(4);
    const over = desk({ air: { groups: [], flights: [], result: 'Aurora defended' } });
    expect(stepAt(firstWatch, 0, over)).toBe(firstWatch.length - 1);
  });
});
