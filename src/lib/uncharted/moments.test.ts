import { describe, expect, it } from 'vitest';
import { voyageSeconds } from '../flight/voyage-pace';
import { tick } from './game';
import { payBerth } from './harbour';
import { accept, board, handOver, load } from './jobs';
import { LED, landfall, led, loadingLine, paySlip, progress, quiet } from './moments';
import { loadingSeconds } from './port-clock';
import { shots } from './shots';
import { advanceStory, leaveStory, orders, readCard } from './story';
import { facts, lying, ok } from './test-kit';
import { DAY, HOUR, type Game } from './types';

const both = ['first-machinery', 'first-survey'];
/** At Highport with both jobs for the Moon signed for, and the first of them on its way aboard. */
function signed() {
  let g = ok(payBerth(readCard(lying())));
  for (const id of both) g = ok(accept(g, board(g, 'highport', 12000).find((o) => o.id === id)!));
  return g;
}
function landed(days = 1.1) {
  let g = signed();
  for (const id of both) {
    g = ok(load(g, id));
    g = tick(g, facts(g.busy!.until + 1, 'earth', 'parked'));
  }
  const out = tick(g, facts(g.at + 60, 'earth', 'accelerating'));
  return { out, there: tick(out, facts(out.at + days * DAY, 'moon')) };
}

describe('what a delivery paid', () => {
  const pay = (g: Game) => both.reduce((game, id) => ok(handOver(game, id)), g);
  it('lists every job with its tip, and adds up to what the purse got', () => {
    const { there } = landed(), after = pay(there), slip = paySlip(there, after)!;
    expect(slip.rows.map((row) => row.title)).toEqual(['Machinery for the slips', 'Survey team to the Moon']);
    expect(slip.total).toBe(after.purse - there.purse);
    expect(slip.rows.reduce((sum, row) => sum + row.base + row.tip - row.late, 0)).toBe(slip.total);
    expect(slip.pods).toBe(12);
    expect(slip.line).toMatch(/first pay/);
  });
  it('is not the first pay twice, and owns up to being late', () => {
    const { there } = landed();
    const one = ok(handOver(there, both[0])), two = ok(handOver(one, both[1]));
    expect(paySlip(one, two)!.line).not.toMatch(/first pay/);
    const late = landed(9).there, first = ok(handOver(late, both[0]));
    expect(paySlip(first, ok(handOver(first, both[1])))!.line).toMatch(/late/);
  });
  it('says nothing of any other move', () => {
    const g = signed();
    expect(paySlip(g, g)).toBeUndefined();
    expect(paySlip(g, { ...g, purse: g.purse + 500 })).toBeUndefined();
  });
});

describe('the moments Pip leads through', () => {
  it('end with the first base, or with the story', () => {
    const g = lying();
    expect(led(g)).toBe(true);
    expect(led({ ...g, story: { ...g.story!, chapter: LED + 1 } })).toBe(false);
    expect(led(leaveStory(g))).toBe(false);
  });
  it('keep a page of the story back while there is something to see', () => {
    const g = lying();
    expect((['parked', 'coasting', 'arrived'] as const).every((phase) => quiet(g, phase))).toBe(true);
    expect((['waiting', 'accelerating', 'flipping', 'braking'] as const).some((phase) => quiet(g, phase))).toBe(false);
    expect(quiet(leaveStory(g), 'accelerating')).toBe(true);
  });
  it('count the orders of the chapter', () => {
    const g = readCard(lying()), rows = orders(g);
    expect(progress(g)).toEqual({ title: 'Papers', n: 1, done: rows.filter((o) => o.done).length, of: rows.length });
    let g2 = signed();
    for (const id of both) {
      g2 = ok(load(g2, id));
      g2 = tick(g2, facts(g2.busy!.until + 1, 'earth', 'parked'));
    }
    const further = progress(advanceStory(g2))!;
    expect(further.done).toBeGreaterThan(0);
    expect(further.done).toBeLessThanOrEqual(further.of);
    expect(progress(leaveStory(g))).toBeUndefined();
  });
  it('name a port the first time she comes in, and only then', () => {
    const { out, there } = landed();
    expect(landfall(out, there)).toEqual({ name: 'Shackleton Port', world: 'the Moon' });
    expect(landfall(there, there)).toBeUndefined();
    expect(landfall(undefined, there)).toBeUndefined();
    const known = { ...out, tally: { ...out.tally, visited: [...out.tally.visited, 'shackleton' as const] } };
    expect(landfall(known, there)).toBeUndefined();
    expect(landfall(there, out)).toBeUndefined();
  });
});

describe('the loading that is filmed', () => {
  const skip = (g: Game) => ({ from: g.at, until: g.busy!.until, speed: 1 });
  it('gets its seconds by the hours it takes, and none when the arm has nothing to lift', () => {
    const g = signed(), pods = ok(load(g, 'first-machinery'));
    expect(loadingSeconds(pods, skip(pods))).toBeGreaterThanOrEqual(5);
    expect(loadingSeconds(pods, { ...skip(pods), from: pods.at - 30 * HOUR })).toBe(10);
    // Only people come aboard.
    const people = ok(load(g, 'first-survey'));
    expect(loadingSeconds(people, skip(people))).toBe(0);
    // A wait that ends before it, or after it, is no loading.
    expect(loadingSeconds(pods, { ...skip(pods), until: pods.busy!.until - 60 })).toBe(0);
  });
  it('is told by whoever has the hold', () => {
    const g = lying(), hand = g.crew.find((mate) => mate.station === 'operations')!;
    expect(loadingLine(g)).toContain(hand.name.split(' ')[0]);
    expect(loadingLine({ ...g, crew: [] })).toMatch(/arm/i);
  });
});

describe('the shots of her', () => {
  it('stand to starboard, where the planet and the station are behind her', () => {
    for (const shot of Object.values(shots)) {
      shot.frames.forEach((frame, i) => {
        expect(frame.round, shot.name).toBeLessThan(0);
        expect(frame.round, shot.name).toBeGreaterThan(-180);
        if (i) expect(frame.t, shot.name).toBeGreaterThan(shot.frames[i - 1].t);
      });
      expect(shot.frames.at(-1)!.t, shot.name).toBeGreaterThanOrEqual(shot.in + shot.out);
    }
  });
  it('look down on her deck, but for the way out: that starts below the station and ends above her', () => {
    for (const { name, frames } of Object.values(shots)) {
      const below = frames.filter(frame => frame.rise < 0);
      if (name !== 'depart') expect(below, name).toEqual([]);
      else expect(below).toEqual(frames.slice(0, below.length));
      expect(frames.at(-1)!.rise, name).toBeGreaterThan(0);
    }
  });
  it('have the time the voyage gives them', () => {
    // She is seen off until the engines go out, and in until she has lain a while at her berth.
    expect(shots.depart.frames.at(-1)!.t).toBeLessThan(voyageSeconds.wait + voyageSeconds.port + voyageSeconds.burn + 1);
    expect(shots.dock.frames.at(-1)!.t).toBeGreaterThan(voyageSeconds.berth + 3);
  });
});
