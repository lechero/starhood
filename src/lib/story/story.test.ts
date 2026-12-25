import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import {
  BOUNTY,
  CLUE_RAID,
  DAY,
  FIRST_RAID,
  HOUR,
  LOADING,
  PATROL_WARNS,
  PLUNDER,
  RAID_WINDOW,
  RETAINER_EVERY,
  STORES,
  claimIds,
  droneSeconds,
  zoneIds,
  type ForceId,
  type ZoneId,
} from './script';
import {
  act,
  battleOf,
  begin,
  hiding,
  issue,
  picture,
  step,
  storySchema,
  type Story,
  type StoryAction,
  type StoryEffect,
  type StoryFacts,
} from './story';

const AU = 149_597_870.7;
const ranges = Object.fromEntries(zoneIds.map((zone, i) => [zone, (2 + i) * AU])) as Record<ZoneId, number>;
const facts = (over: Partial<StoryFacts> = {}): StoryFacts => ({
  epoch: 2451545,
  now: 0,
  world: 'earth',
  berthed: true,
  gathering: false,
  landed: 0,
  built: {},
  capped: { weapons: false, refit: false, craft: false },
  pickets: 0,
  drones: 0,
  ranges,
  fighting: false,
  ...over,
});

// A small table to play the story on: the facts move as the test says, and
// every effect the story asks for is kept.
function table(start: Partial<StoryFacts> = {}) {
  let f = facts(start);
  let story = begin(f);
  const effects: StoryEffect[] = [];
  const take = (turn: { story: Story; effects: StoryEffect[] }) => {
    story = turn.story;
    effects.push(...turn.effects);
  };
  return {
    get story() {
      return story;
    },
    get facts() {
      return f;
    },
    effects,
    set(over: Partial<StoryFacts>) {
      f = { ...f, ...over };
      take(step(story, f));
    },
    wait(seconds: number) {
      f = { ...f, now: f.now + seconds };
      take(step(story, f));
    },
    order(action: StoryAction) {
      const before = story;
      take(act(story, f, action));
      return story !== before;
    },
    view: () => picture(story, f),
  };
}

// As far as the Ceres claims, supplied, with the first raid called.
function atCeres() {
  const t = table();
  t.set({ world: 'moon' });
  t.order({ kind: 'load' });
  muster(t);
  t.wait(LOADING);
  t.set({ world: 'ceres', gathering: true });
  for (const claim of claimIds) t.order({ kind: 'supply', claim });
  return t;
}
function muster(t: ReturnType<typeof table>, ships: ForceId[] = ['shackleton', 'tranquility', 'takaran-picket']) {
  for (const ship of ships) t.order({ kind: 'signal', ship });
}
// One operation from the board, answered the steady way.
function operate(t: ReturnType<typeof table>, ships: ForceId[] = ['shackleton']) {
  const [{ n }] = t.story.postings;
  t.order({ kind: 'send', posting: n, ships });
  const op = () => t.story.operations.find((o) => o.n === n);
  t.wait(op()!.hail - t.facts.now);
  t.order({ kind: 'answer', to: n, answer: 'steady' });
  t.wait(op()!.due - t.facts.now);
}
function win(t: ReturnType<typeof table>) {
  t.order({ kind: 'engage' });
  t.order({ kind: 'battle', result: 'won' });
}
// Through the arsenal, to the search.
function searching() {
  const t = atCeres();
  t.wait(FIRST_RAID);
  win(t);
  operate(t);
  t.set({
    landed: 700,
    built: { missiles: 1, frames: 1, scout: 1, pickets: 1, drones: 2 },
    pickets: 1,
    drones: 2,
  });
  return t;
}

describe('the story', () => {
  it('begins at the muster with nothing done', () => {
    const t = table();
    expect(t.story.chapter).toBe('muster');
    expect(t.view().objectives.map((o) => o.done)).toEqual([false, false, false, false]);
    expect(t.view().chapter.briefed).toBe(false);
    t.order({ kind: 'brief' });
    expect(t.view().chapter.briefed).toBe(true);
  });

  it('refuses the yard and the squadron anywhere but the Moon', () => {
    const t = table();
    expect(issue(t.story, t.facts, { kind: 'load' })).toBe('Aurora must lie at the Moon');
    expect(t.order({ kind: 'signal', ship: 'shackleton' })).toBe(false);
    t.set({ world: 'moon', berthed: false });
    expect(t.order({ kind: 'load' })).toBe(false);
  });

  it('loads stores over two hours and brings feedstock aboard with them', () => {
    const t = table();
    t.set({ world: 'moon' });
    expect(t.story.done).toContain('moon');
    expect(t.order({ kind: 'load' })).toBe(true);
    t.wait(LOADING - 1);
    expect(t.story.stores).toBe(0);
    expect(t.view().stores.state).toBe('loading');
    t.wait(1);
    expect(t.story.stores).toBe(STORES);
    expect(t.effects).toContainEqual({ kind: 'stock', material: 'metal', kg: 300 });
    expect(t.order({ kind: 'load' })).toBe(false);
  });

  it('opens the Ceres chapter once the stores are aboard and three ships are on station', () => {
    const t = table();
    t.set({ world: 'moon' });
    t.order({ kind: 'load' });
    t.wait(LOADING);
    expect(t.story.chapter).toBe('muster');
    muster(t);
    expect(t.story.done).toContain('muster');
    expect(t.story.done).not.toContain('form');
    t.wait(LOADING);
    expect(t.story.chapter).toBe('claims');
    expect(t.story.briefed).toBe(false);
  });

  it('puts stores ashore only at Ceres, twenty tonnes a claim', () => {
    const t = table();
    t.set({ world: 'moon' });
    t.order({ kind: 'load' });
    muster(t);
    t.wait(LOADING);
    expect(t.order({ kind: 'supply', claim: 'ahuna' })).toBe(false);
    t.set({ world: 'ceres' });
    expect(t.order({ kind: 'supply', claim: 'ahuna' })).toBe(true);
    expect(t.story.stores).toBe(STORES - 20);
    expect(t.order({ kind: 'supply', claim: 'ahuna' })).toBe(false);
    expect(t.story.nextRaid).toBe(t.facts.now + FIRST_RAID);
  });

  it('pays a retainer and sends ore from a supplied claim', () => {
    const t = atCeres();
    t.effects.length = 0;
    t.wait(RETAINER_EVERY - FIRST_RAID);
    // The raid has been called by now and waits. The retainer is not due yet.
    t.wait(FIRST_RAID);
    expect(t.effects.filter((e) => e.kind === 'credits')).toHaveLength(3);
    expect(t.effects).toContainEqual({ kind: 'stock', material: 'ice', kg: 40 });
  });

  it('caps what a long absence is paid for', () => {
    const t = atCeres();
    t.order({ kind: 'engage' });
    t.effects.length = 0;
    t.wait(400 * DAY);
    const paid = t.effects.filter((e) => e.kind === 'credits').reduce((n, e) => n + ('amount' in e ? e.amount : 0), 0);
    expect(paid).toBe(3 * 8 * 60);
    t.effects.length = 0;
    t.wait(HOUR);
    expect(t.effects.filter((e) => e.kind === 'credits')).toHaveLength(0);
  });

  it('calls a raid, slows the clock, and opens the window from when it is read', () => {
    const t = atCeres();
    t.wait(30 * DAY);
    expect(t.story.raid).toMatchObject({ strength: 'light', until: t.facts.now + RAID_WINDOW });
    expect(t.effects).toContainEqual({ kind: 'slow' });
    expect(t.view().raid?.names).toEqual(['Rust Heron']);
  });

  it('pays a bounty and finishes the chapter when the raid is beaten', () => {
    const t = atCeres();
    t.wait(FIRST_RAID);
    expect(t.order({ kind: 'battle', result: 'won' })).toBe(false);
    win(t);
    expect(t.story.raids).toEqual({ met: 1, won: 1, lost: 0 });
    expect(t.effects).toContainEqual(expect.objectContaining({ kind: 'credits', amount: BOUNTY }));
    expect(t.story.claims.ahuna.condition).toBe(100);
    expect(t.story.chapter).toBe('claims');
    operate(t);
    expect(t.story.chapter).toBe('arsenal');
    expect(t.story.nextRaid).toBeGreaterThan(t.facts.now);
  });

  it('plunders the claim when nobody meets the raid, and the raiders come back', () => {
    const t = atCeres();
    t.wait(FIRST_RAID);
    t.wait(RAID_WINDOW);
    expect(t.story.raid).toBeUndefined();
    expect(t.story.claims.ahuna.condition).toBe(100 - PLUNDER);
    expect(t.story.raids).toEqual({ met: 1, won: 0, lost: 0 });
    expect(t.story.chapter).toBe('claims');
    t.wait(3 * DAY);
    expect(t.story.raid?.claim).toBe('occator');
  });

  it('holds the deadline while the battle is fought, and counts a defeat', () => {
    const t = atCeres();
    t.wait(FIRST_RAID);
    t.order({ kind: 'engage' });
    t.wait(RAID_WINDOW * 2);
    expect(t.story.raid?.engaged).toBe(true);
    t.order({ kind: 'battle', result: 'lost' });
    expect(t.story.raids).toEqual({ met: 1, won: 0, lost: 1 });
    expect(t.story.claims.ahuna.condition).toBeLessThan(100);
  });

  it('lets a guard ship and picket flights blunt a raid nobody meets', () => {
    const t = atCeres();
    t.order({ kind: 'duty', ship: 'shackleton', duty: { kind: 'guard', claim: 'ahuna' } });
    t.set({ pickets: 1 });
    t.wait(FIRST_RAID);
    t.wait(RAID_WINDOW);
    expect(t.story.claims.ahuna.condition).toBe(100 - 5);
    // The same ship does nothing for a claim she is not at.
    const elsewhere = atCeres();
    elsewhere.order({ kind: 'duty', ship: 'shackleton', duty: { kind: 'guard', claim: 'occator' } });
    elsewhere.wait(FIRST_RAID);
    elsewhere.wait(RAID_WINDOW);
    expect(elsewhere.story.claims.ahuna.condition).toBe(100 - PLUNDER);
  });

  it('mends a claim an hour at a time once the raiders are gone', () => {
    const t = atCeres();
    t.wait(FIRST_RAID);
    t.wait(RAID_WINDOW);
    const hurt = t.story.claims.ahuna.condition;
    t.wait(5 * HOUR);
    expect(t.story.claims.ahuna.condition).toBe(hurt + 5);
  });

  it('counts only what is built and landed since the story began', () => {
    const t = table({ landed: 5000, built: { missiles: 9, scout: 2 } });
    t.set({ world: 'moon' });
    t.order({ kind: 'load' });
    muster(t);
    t.wait(LOADING);
    t.set({ world: 'ceres', gathering: true });
    for (const claim of claimIds) t.order({ kind: 'supply', claim });
    t.wait(FIRST_RAID);
    win(t);
    operate(t);
    expect(t.story.chapter).toBe('arsenal');
    expect(t.view().objectives.every((o) => !o.done)).toBe(true);
    t.set({ landed: 5300 });
    expect(t.view().objectives[0].progress).toEqual({ have: 300, need: 600, unit: 'kg' });
    t.set({ built: { missiles: 10, scout: 2 } });
    expect(t.story.done).toContain('weapons');
    expect(t.story.done).not.toContain('craft');
  });

  it('does not ask for what can no longer be ordered', () => {
    const t = searching();
    expect(t.story.chapter).toBe('search');
    const capped = atCeres();
    capped.wait(FIRST_RAID);
    win(capped);
    operate(capped);
    capped.set({ capped: { weapons: true, refit: true, craft: true } });
    expect(capped.story.done).toEqual(expect.arrayContaining(['weapons', 'refit', 'craft']));
  });

  it('sends Hollow Crown with a Jung-built escort as the search opens', () => {
    const t = searching();
    expect(t.story.nextRaid).toBe(t.facts.now + CLUE_RAID);
    t.wait(CLUE_RAID);
    expect(t.view().raid?.names).toEqual(['Hollow Crown', 'Jung gunboat']);
    expect(battleOf(t.story, t.facts)).toMatchObject({
      hostiles: [{ hull: 'wayfarer' }, { hull: 'jung-gunboat' }],
      allies: [{ name: 'Shackleton' }, { name: 'Tranquility' }, { name: 'Takaran picket' }],
      pickets: 1,
    });
    win(t);
    expect(t.story.clue).toBe('taken');
    expect(t.story.ruled).toHaveLength(2);
    expect(t.story.ruled).not.toContain(hiding(t.story));
  });

  it('launches a drone only in the search, one to a zone, and spends it', () => {
    const early = atCeres();
    early.set({ drones: 2 });
    expect(early.order({ kind: 'launch', zone: 'greeks' })).toBe(false);
    const t = searching();
    const zone = zoneIds.find((id) => id !== hiding(t.story))!;
    expect(t.order({ kind: 'launch', zone })).toBe(true);
    expect(t.effects).toContainEqual({ kind: 'drone' });
    expect(t.order({ kind: 'launch', zone })).toBe(false);
    expect(t.story.probes[0].arrive).toBe(t.facts.now + droneSeconds(ranges[zone]));
    t.set({ drones: 0 });
    const other = zoneIds.find((id) => id !== zone)!;
    expect(issue(t.story, t.facts, { kind: 'launch', zone: other })).toBe('No recon drone aboard');
  });

  it('rules out more ground with every empty search and never the right one', () => {
    const t = searching();
    const here = hiding(t.story);
    const zone = zoneIds.find((id) => id !== here)!;
    t.order({ kind: 'launch', zone });
    t.wait(droneSeconds(ranges[zone]));
    expect(t.story.searched).toEqual([zone]);
    expect(t.story.ruled).toHaveLength(1);
    expect(t.story.ruled).not.toContain(here);
    expect(t.view().recon?.zones.find((z) => z.id === zone)?.state).toBe('empty');
  });

  it('finds the incursion and ends the raids', () => {
    const t = searching();
    const here = hiding(t.story);
    t.order({ kind: 'launch', zone: here });
    t.wait(droneSeconds(ranges[here]) + 1);
    expect(t.story.found?.zone).toBe(here);
    expect(t.story.chapter).toBe('contact');
    expect(t.view().complete).toBe(true);
    expect(t.story.raid).toBeUndefined();
    expect(t.story.nextRaid).toBeUndefined();
    t.wait(30 * DAY);
    expect(t.story.raid).toBeUndefined();
  });

  it('hides the incursion in a different place on a different flight', () => {
    const places = new Set(Array.from({ length: 40 }, (_, i) => hiding({ seed: 2451545 + i * 3.7 })));
    expect(places.size).toBeGreaterThan(3);
    expect(hiding({ seed: 2451545 })).toBe(hiding({ seed: 2451545.4 }));
  });

  it('keeps a detached ship out of a fight away from Ceres', () => {
    const t = atCeres();
    t.order({ kind: 'duty', ship: 'tranquility', duty: { kind: 'patrol' } });
    t.wait(HOUR);
    expect(battleOf(t.story, t.facts)?.allies).toHaveLength(3);
    expect(battleOf(t.story, { ...t.facts, world: 'jupiter' })?.allies.map((ship) => ship.name)).toEqual([
      'Shackleton',
      'Takaran picket',
    ]);
    expect(t.order({ kind: 'duty', ship: 'tranquility', duty: { kind: 'patrol' } })).toBe(false);
    expect(t.order({ kind: 'duty', ship: 'tranquility', duty: { kind: 'form' } })).toBe(true);
  });

  it('hands the tracker the order an objective is carried out with, and why it must wait', () => {
    const t = table();
    const goal = (id: string) => t.view().objectives.find((o) => o.id === id)!;
    // Anywhere else the way to the Moon comes first.
    expect(goal('stores')).toMatchObject({ go: 'moon', act: undefined });
    t.set({ world: 'moon', berthed: false });
    expect(goal('stores').act).toEqual({
      order: { kind: 'load' },
      word: 'Load stores',
      hold: 'Aurora must lie at the Moon',
    });
    t.set({ berthed: true });
    expect(goal('stores').act?.hold).toBeUndefined();
    expect(goal('muster')).toMatchObject({ go: 'fleet', progress: { have: 0, need: 3 } });
    t.order({ kind: 'load' });
    expect(goal('stores').act).toMatchObject({ word: 'Loading · 2 h', hold: 'The yard is loading' });
    // Off her berth she is still at the Moon, and the yard still cannot reach her.
    t.set({ berthed: false });
    expect(issue(t.story, t.facts, { kind: 'signal', ship: 'clavius' })).toBe('Aurora must lie at the Moon');
  });

  it('names each fight, so a battle knows which raid it is', () => {
    const t = atCeres();
    expect(battleOf(t.story, t.facts)).toMatchObject({ tag: 'force', title: 'Task force exercise', message: '' });
    t.wait(FIRST_RAID);
    const first = battleOf(t.story, t.facts)!;
    expect(first).toMatchObject({ tag: 'raid:0', title: 'Raid on Ahuna Mons' });
    expect(first.message).toBe('Defend Ahuna Mons · Disable Rust Heron');
    expect(first.hostiles?.map((ship) => ship.name)).toEqual(['Rust Heron']);
    win(t);
    t.wait(3 * DAY);
    expect(battleOf(t.story, t.facts)?.tag).toBe('raid:1');
    // Away from the claims there is no raid to meet, only the squadron.
    expect(battleOf(t.story, { ...t.facts, world: 'vesta' })?.tag).toBe('force');
  });

  it('says who kept the worst of an unmet raid away', () => {
    const alone = atCeres();
    alone.wait(FIRST_RAID);
    alone.wait(RAID_WINDOW);
    expect(alone.story.log[0].text).toBe(
      'Nobody met them. Rust Heron plundered Ahuna Mons: condition down ' + PLUNDER + '.',
    );
    const covered = atCeres();
    covered.order({ kind: 'duty', ship: 'shackleton', duty: { kind: 'patrol' } });
    covered.set({ pickets: 1 });
    covered.wait(FIRST_RAID);
    covered.wait(RAID_WINDOW + PATROL_WARNS);
    expect(covered.story.log[0].text).toMatch(
      /condition down \d+\. Shackleton and the pickets kept the worst of it away\.$/,
    );
    const flight = atCeres();
    flight.set({ pickets: 2 });
    flight.wait(FIRST_RAID);
    flight.wait(RAID_WINDOW);
    expect(flight.story.log[0].text).toMatch(/\. The pickets kept the worst of it away\.$/);
  });

  it('reports the contact in plain words', () => {
    const t = searching();
    const here = hiding(t.story);
    t.order({ kind: 'launch', zone: here });
    t.wait(droneSeconds(ranges[here]) + 1);
    expect(t.story.log.map((line) => line.text)).toContainEqual(
      expect.stringMatching(/^Contact\. The drone has a Jung forward squadron in the .+, lying dark\.$/),
    );
  });

  it('returns the same story when nothing has moved', () => {
    const t = atCeres();
    t.wait(0);
    const before = t.story;
    expect(step(before, t.facts).story).toBe(before);
  });

  it('reads back from a save at every stage, and refuses a damaged one', () => {
    for (const story of [table().story, atCeres().story, searching().story]) {
      const copy = JSON.parse(JSON.stringify(story));
      expect(v.parse(storySchema, copy)).toEqual(story);
    }
    const story = atCeres().story;
    const [first, ...rest] = story.ships;
    // Two ships in one place, and a ship away on work nobody has.
    const doubled = { ...story, ships: [first, { ...rest[0], station: first.station }] };
    expect(v.safeParse(storySchema, doubled).success).toBe(false);
    const lost = { ...story, ships: [{ ...first, duty: { kind: 'away', op: 7 } }] };
    expect(v.safeParse(storySchema, lost).success).toBe(false);
  });
});

it('leads to the world an order is carried out at before the work there', () => {
  const claims: Story = { ...begin(facts({ world: 'mars' })), chapter: 'claims', done: ['ceres'] };
  const goal = (world?: string) =>
    picture(claims, facts({ world })).objectives.find((objective) => objective.id === 'gather');
  expect(goal('mars')?.go).toBe('ceres');
  expect(goal()?.go).toBe('ceres');
  expect(goal('ceres')?.go).toBe('resources');
  const muster = begin(facts({ world: 'earth' }));
  const load = (world: string) =>
    picture(muster, facts({ world })).objectives.find((objective) => objective.id === 'stores');
  expect(load('earth')).toMatchObject({ go: 'moon', act: undefined });
  expect(load('moon')?.act?.word).toBe('Load stores');
});
