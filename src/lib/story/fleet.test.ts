import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { formations, formationIds, stations } from './formations';
import { chance, oddsOf } from './operations';
import { encounters, POSTING_STANDS, postingKinds, postings, SIGNAL_WINDOW } from './postings';
import {
  AMBUSH_COSTS,
  BOUNTY,
  claimIds,
  FIRST_RAID,
  FIT,
  HOUR,
  LINE_WARNS,
  LOADING,
  PATROL_WARNS,
  RAID_WINDOW,
  RETAINER_CREDITS,
  RETAINER_EVERY,
  zoneIds,
  type ForceId,
  type ZoneId,
} from './script';
import {
  act,
  battleOf,
  begin,
  issue,
  picture,
  step,
  storySchema,
  type Story,
  type StoryAction,
  type StoryEffect,
  type StoryFacts,
} from './story';

const facts = (over: Partial<StoryFacts> = {}): StoryFacts => ({
  epoch: 2451545,
  now: 0,
  world: 'moon',
  berthed: true,
  gathering: false,
  landed: 0,
  built: {},
  capped: { weapons: false, refit: false, craft: false },
  pickets: 0,
  drones: 0,
  ranges: Object.fromEntries(zoneIds.map((zone) => [zone, 5e8])) as Record<ZoneId, number>,
  lunar: { shackleton: 6000, tranquility: 5700, clavius: 970, 'takaran-picket': 4000 },
  fighting: false,
  ...over,
});
function table(over: Partial<StoryFacts> = {}) {
  let f = facts(over);
  const effects: StoryEffect[] = [];
  let story = begin(f);
  const take = (turn: { story: Story; effects: StoryEffect[] }) => {
    story = turn.story;
    effects.push(...turn.effects);
  };
  take(step(story, f));
  const t = {
    get story() {
      return story;
    },
    get facts() {
      return f;
    },
    effects,
    edit(over: Partial<Story>) {
      story = { ...story, ...over };
    },
    set(over: Partial<StoryFacts>) {
      f = { ...f, ...over };
      take(step(story, f));
    },
    wait: (seconds: number) => t.set({ now: f.now + seconds }),
    order(action: StoryAction) {
      const before = story;
      take(act(story, f, action));
      return story !== before;
    },
    ship: (id: ForceId) => story.ships.find((ship) => ship.id === id)!,
    view: () => picture(story, f),
  };
  return t;
}
type Table = ReturnType<typeof table>;
const signal = (t: Table, ...ships: ForceId[]) => ships.map((ship) => t.order({ kind: 'signal', ship }));
function sailing(...ships: ForceId[]) {
  const t = table();
  t.order({ kind: 'load' });
  signal(t, ...(ships.length ? ships : (['shackleton', 'takaran-picket', 'tranquility'] as const)));
  t.wait(LOADING);
  t.set({ world: undefined, berthed: false });
  return t;
}
function atCeres(...ships: ForceId[]) {
  const t = sailing(...ships);
  t.set({ world: 'ceres', berthed: true, gathering: true });
  for (const claim of claimIds) t.order({ kind: 'supply', claim });
  t.wait(0);
  return t;
}

describe('the task force', () => {
  it('takes three ships of the four, each in a station of her own', () => {
    const t = table();
    expect(signal(t, 'clavius', 'shackleton', 'tranquility', 'takaran-picket')).toEqual([true, true, true, false]);
    expect(t.story.ships.map((ship) => ship.station)).toEqual(['van', 'port', 'starboard']);
    expect(issue(t.story, t.facts, { kind: 'signal', ship: 'takaran-picket' })).toBe(
      'Three ships are all you may take',
    );
    expect(t.view().fleet.room).toBe(0);
  });

  it('brings each ship round in the time her range and drive need', () => {
    const t = table();
    signal(t, 'shackleton', 'clavius');
    const due = (id: ForceId) => t.ship(id).leg!.due;
    expect(due('clavius')).toBeLessThan(due('shackleton'));
    // The slowest of them is on station by the time the yard has finished.
    expect(due('shackleton')).toBeGreaterThan(HOUR);
    expect(due('shackleton')).toBeLessThan(LOADING);
    t.wait(due('clavius'));
    expect(t.ship('clavius').leg).toBeUndefined();
    expect(t.ship('shackleton').leg).toBeDefined();
    expect(battleOf(t.story, t.facts)?.allies.map((ship) => ship.name)).toEqual(['Clavius']);
  });

  it('lets a ship go back to the Moon, and another take her place', () => {
    const t = table();
    signal(t, 'clavius', 'shackleton', 'tranquility');
    expect(issue(t.story, t.facts, { kind: 'release', ship: 'clavius' })).toBe('She is under way');
    t.wait(HOUR);
    expect(t.order({ kind: 'release', ship: 'clavius' })).toBe(true);
    expect(t.view().fleet.ships.find((ship) => ship.id === 'clavius')?.state).toBe('leaving');
    expect(t.order({ kind: 'signal', ship: 'takaran-picket' })).toBe(true);
    expect(t.ship('takaran-picket').station).toBe('van');
    expect(v.safeParse(storySchema, t.story).success).toBe(true);
    t.wait(HOUR);
    expect(t.story.ships.map((ship) => ship.id)).toEqual(['shackleton', 'tranquility', 'takaran-picket']);
  });

  it('swaps two ships when one is given the station of the other', () => {
    const t = table();
    signal(t, 'clavius', 'shackleton');
    expect(t.order({ kind: 'station', ship: 'shackleton', station: 'van' })).toBe(true);
    expect([t.ship('shackleton').station, t.ship('clavius').station]).toEqual(['van', 'port']);
    expect(t.order({ kind: 'station', ship: 'clavius', station: 'rear' })).toBe(true);
    expect(t.order({ kind: 'station', ship: 'clavius', station: 'rear' })).toBe(false);
  });

  it('gives every formation four places well clear of Aurora and of each other', () => {
    for (const id of formationIds) {
      const posts = stations.map((station) => formations[id].posts[station]);
      posts.forEach((post, i) => {
        expect(Math.hypot(...post)).toBeGreaterThan(4000);
        for (const other of posts.slice(i + 1))
          expect(Math.hypot(...post.map((x, k) => x - other[k]))).toBeGreaterThan(4000);
      });
    }
  });

  it('puts the ships in a fight at their stations, as whole as they are', () => {
    const t = atCeres();
    t.edit({ ships: t.story.ships.map((ship) => (ship.id === 'tranquility' ? { ...ship, hull: 40 } : ship)) });
    t.order({ kind: 'formation', formation: 'wedge' });
    const battle = battleOf(t.story, t.facts)!;
    expect(battle.allies.find((ship) => ship.id === 'tranquility')).toMatchObject({
      health: 0.4,
      post: formations.wedge.posts.starboard,
    });
    t.edit({ ships: t.story.ships.map((ship) => ({ ...ship, hull: FIT - 1 })) });
    expect(battleOf(t.story, t.facts)).toBeUndefined();
  });

  it('keeps what a raid did to each ship, and half of it in a screen', () => {
    for (const [formation, left] of [
      ['screen', 80],
      ['line', 60],
    ] as const) {
      const t = atCeres();
      t.order({ kind: 'formation', formation });
      t.wait(FIRST_RAID);
      t.order({ kind: 'engage' });
      t.order({ kind: 'battle', result: 'won', hulls: { shackleton: 60, tranquility: 100 } });
      expect(t.ship('shackleton').hull).toBe(left);
      expect(t.ship('tranquility').hull).toBe(100);
    }
  });

  it('never loses a ship for good', () => {
    const t = atCeres();
    t.wait(FIRST_RAID);
    t.order({ kind: 'engage' });
    t.order({ kind: 'battle', result: 'lost', hulls: { shackleton: 0 } });
    expect(t.ship('shackleton').hull).toBeGreaterThanOrEqual(10);
    t.wait(60 * HOUR);
    expect(t.ship('shackleton').hull).toBe(100);
  });

  it('mends a ship faster beside the tender, at the rear and in column', () => {
    const rate = (t: Table) => t.view().fleet.ships.find((ship) => ship.id === 'shackleton')!.mends;
    const alone = atCeres('shackleton', 'clavius', 'takaran-picket');
    expect(rate(alone)).toBe(1);
    alone.order({ kind: 'station', ship: 'shackleton', station: 'rear' });
    expect(rate(alone)).toBe(2);
    const tended = atCeres();
    expect(rate(tended)).toBe(3);
    tended.order({ kind: 'formation', formation: 'column' });
    expect(rate(tended)).toBe(4);
  });

  it('warns of a raid sooner with a ship on patrol, or in line abreast', () => {
    const window = (t: Table) => {
      t.wait(FIRST_RAID);
      return t.view().raid!.window;
    };
    expect(window(atCeres())).toBe(RAID_WINDOW);
    const line = atCeres();
    line.order({ kind: 'formation', formation: 'line' });
    expect(window(line)).toBe(RAID_WINDOW + LINE_WARNS);
    const patrol = atCeres();
    patrol.order({ kind: 'duty', ship: 'shackleton', duty: { kind: 'patrol' } });
    patrol.wait(HOUR);
    expect(window(patrol)).toBe(RAID_WINDOW + PATROL_WARNS);
  });

  it('lies in wait only with a ship already there, and pays for it', () => {
    const t = atCeres();
    t.order({ kind: 'duty', ship: 'shackleton', duty: { kind: 'guard', claim: 'occator' } });
    t.wait(FIRST_RAID);
    expect(t.view().raid).toMatchObject({ plan: 'meet', wait: 'Needs a ship on patrol, or on guard at Ahuna Mons' });
    expect(t.order({ kind: 'plan', plan: 'wait' })).toBe(false);
    t.order({ kind: 'duty', ship: 'tranquility', duty: { kind: 'patrol' } });
    t.wait(HOUR);
    expect(t.order({ kind: 'plan', plan: 'wait' })).toBe(true);
    expect(battleOf(t.story, t.facts)).toMatchObject({ ambush: true, hostiles: [{ health: 0.75 }] });
    // Calling her in gives the plan away.
    t.order({ kind: 'duty', ship: 'tranquility', duty: { kind: 'form' } });
    expect(battleOf(t.story, t.facts)?.ambush).toBe(false);
    t.wait(HOUR);
    t.order({ kind: 'duty', ship: 'tranquility', duty: { kind: 'patrol' } });
    t.wait(HOUR);
    t.order({ kind: 'plan', plan: 'wait' });
    t.order({ kind: 'engage' });
    t.order({ kind: 'battle', result: 'won' });
    expect(t.effects).toContainEqual(expect.objectContaining({ kind: 'credits', amount: BOUNTY * 1.5 }));
    expect(t.story.claims.ahuna.condition).toBe(100 - AMBUSH_COSTS);
  });

  it('leaves a detached ship at Ceres when Aurora sails', () => {
    const t = atCeres();
    t.order({ kind: 'duty', ship: 'shackleton', duty: { kind: 'patrol' } });
    t.wait(HOUR);
    t.set({ world: 'moon' });
    expect(issue(t.story, t.facts, { kind: 'duty', ship: 'shackleton', duty: { kind: 'form' } })).toBe(
      'Aurora must be at Ceres',
    );
    expect(issue(t.story, t.facts, { kind: 'release', ship: 'shackleton' })).toBe('She is on patrol off Ceres');
  });

  it('reads back a story saved before the ships could be ordered', () => {
    const {
      ships: _,
      formation: __,
      ahead: ___,
      postings: ____,
      operations: _____,
      posted: ______,
      tally: _______,
      ...old
    } = atCeres().story;
    const claims = Object.fromEntries(
      claimIds.map((id) => [id, { condition: 90, supplied: true, paid: 0, mended: 0 }]),
    );
    const saved = { ...old, version: 1, claims, force: ['shackleton', 'tranquility'], guard: 'tranquility' };
    const story = v.parse(storySchema, JSON.parse(JSON.stringify(saved)));
    expect(story.ships).toMatchObject([
      { id: 'shackleton', hull: 100, station: 'van', duty: { kind: 'form' } },
      { id: 'tranquility', hull: 100, station: 'port', duty: { kind: 'patrol' } },
    ]);
    expect(story).toMatchObject({ version: 2, formation: 'screen', claims: { ahuna: { condition: 90, works: 0 } } });
    expect(v.safeParse(storySchema, { ...saved, guard: undefined, force: [] }).success).toBe(true);
    // And what it becomes reads back as itself.
    expect(v.parse(storySchema, JSON.parse(JSON.stringify(story)))).toEqual(story);
  });
});

describe('operations', () => {
  const sent = (t: Table, ...ships: ForceId[]) => {
    const { n } = t.story.postings[0];
    expect(t.order({ kind: 'send', posting: n, ships })).toBe(true);
    return { n, op: () => t.story.operations.find((o) => o.n === n) };
  };

  it('offers work once a claim is supplied, and lets it lapse', () => {
    const t = sailing();
    t.set({ world: 'ceres', berthed: true });
    expect(t.story.postings).toHaveLength(0);
    expect(t.view().workOpen).toBe(false);
    t.order({ kind: 'supply', claim: 'ahuna' });
    t.wait(0);
    expect(t.view().work.postings.map((p) => p.kind)).toEqual(['burst', 'convoy']);
    t.wait(POSTING_STANDS);
    expect(t.story.postings.some((p) => p.n <= 2)).toBe(false);
  });

  it('refuses a ship that is not at hand', () => {
    const t = atCeres();
    const [{ n }] = t.story.postings;
    const why = (ships: ForceId[]) => issue(t.story, t.facts, { kind: 'send', posting: n, ships });
    expect(why([])).toBe('Choose a ship');
    expect(why(['clavius'])).toBe('Clavius: not under your command');
    expect(why(['shackleton', 'tranquility', 'takaran-picket'])).toBe('Two ships at most');
    expect(why(['shackleton', 'shackleton'])).toBe('Two ships at most');
    t.edit({ ships: t.story.ships.map((ship) => ({ ...ship, hull: 12 })) });
    expect(why(['shackleton'])).toBe('Shackleton: too badly hurt');
  });

  it('takes the ships out of the force, signals once, and brings them back', () => {
    const t = atCeres();
    const { op } = sent(t, 'tranquility', 'shackleton');
    expect(battleOf(t.story, t.facts)?.allies.map((ship) => ship.id)).toEqual(['takaran-picket']);
    expect(v.safeParse(storySchema, JSON.parse(JSON.stringify(t.story))).success).toBe(true);
    t.effects.length = 0;
    t.wait(op()!.hail - t.facts.now);
    expect(t.effects).toContainEqual({ kind: 'slow' });
    const [call] = t.view().signals;
    expect(call).toMatchObject({ from: 'Tranquility', title: 'Burst main', left: SIGNAL_WINDOW });
    expect(call.answers.map((a) => [a.id, a.odds, a.fallback])).toEqual([
      ['bold', chance(4, 3), false],
      ['steady', chance(4, 3, 0.25), true],
    ]);
    expect(t.order({ kind: 'answer', to: call.to, answer: 'bold' })).toBe(true);
    expect(t.order({ kind: 'answer', to: call.to, answer: 'steady' })).toBe(false);
    expect(t.view().signals).toHaveLength(0);
    t.wait(op()!.due - t.facts.now);
    expect(op()).toBeUndefined();
    expect(t.story.tally.run).toBe(1);
    expect(t.ship('tranquility')).toMatchObject({ duty: { kind: 'form' }, leg: { from: { kind: 'away' } } });
  });

  it('chooses the steady answer when nobody gives one, however far the clock jumps', () => {
    const t = atCeres();
    const { op } = sent(t, 'tranquility');
    t.wait(40 * HOUR);
    // The signal stands from when it is read.
    expect(t.view().signals[0].left).toBe(SIGNAL_WINDOW);
    expect(op()!.due).toBeGreaterThan(t.facts.now + SIGNAL_WINDOW);
    t.wait(SIGNAL_WINDOW);
    expect(op()!.choice).toBe('steady');
    t.wait(2 * HOUR);
    expect(t.story.tally.run).toBe(1);
  });

  it('waits on patrol at Ceres for an Aurora that has left', () => {
    const t = atCeres();
    const { op } = sent(t, 'tranquility');
    t.set({ world: 'vesta' });
    t.wait(op()!.hail - t.facts.now);
    t.wait(SIGNAL_WINDOW);
    t.wait(20 * HOUR);
    expect(t.ship('tranquility').duty).toEqual({ kind: 'patrol' });
  });

  it('comes out the same however often it is played, and no better than its odds', () => {
    const play = (epoch: number, answer: string) => {
      const t = table({ epoch });
      t.order({ kind: 'load' });
      signal(t, 'shackleton', 'takaran-picket', 'tranquility');
      t.wait(LOADING);
      t.set({ world: 'ceres' });
      t.order({ kind: 'supply', claim: 'ahuna' });
      t.wait(0);
      t.order({ kind: 'send', posting: 1, ships: ['tranquility'] });
      t.wait(7 * HOUR);
      t.order({ kind: 'answer', to: 1, answer });
      t.wait(20 * HOUR);
      return t.story.tally.made;
    };
    const flights = Array.from({ length: 300 }, (_, i) => 2451545 + i);
    const made = (answer: string) => flights.map((epoch) => play(epoch, answer));
    const bold = made('bold');
    const steady = made('steady');
    expect(play(flights[0], 'bold')).toBe(bold[0]);
    const share = (list: number[]) => list.reduce((n, x) => n + x, 0) / list.length;
    const odds = oddsOf('burst', ['tranquility']);
    expect(share(bold)).toBeCloseTo(odds.bold, 0.8);
    expect(share(steady)).toBeCloseTo(odds.steady, 0.8);
    // What comes off boldly would have come off steadily too.
    bold.forEach((x, i) => expect(steady[i]).toBeGreaterThanOrEqual(x));
  });

  it('raises what a claim pays with its works', () => {
    const t = atCeres();
    t.edit({ claims: { ...t.story.claims, ahuna: { ...t.story.claims.ahuna, works: 2 } }, nextRaid: undefined });
    t.effects.length = 0;
    t.wait(RETAINER_EVERY);
    const paid = t.effects.flatMap((e) => (e.kind === 'credits' ? [e.amount] : []));
    expect(paid).toEqual([RETAINER_CREDITS * 1.5, RETAINER_CREDITS, RETAINER_CREDITS]);
  });

  it('follows a raider home only in the search, and never rules out the right place', () => {
    const t = atCeres();
    t.edit({ chapter: 'search', postings: [], nextPosting: 0, clue: 'taken' });
    t.wait(0);
    expect(t.view().work.postings[0].kind).toBe('trail');
    expect(postingKinds.filter((kind) => postings[kind].bold.gain.zones)).toEqual(['trail']);
  });

  it('says every word of a signal within the length the log can hold', () => {
    for (const kind of postingKinds) {
      const { bold, steady, signal, need } = postings[kind];
      for (const text of [signal, bold.won, bold.lost, steady.won, steady.lost]) expect(text.length).toBeLessThan(100);
      // Two ships of the right sort always have better than even odds.
      expect(need).toBeLessThanOrEqual(5);
    }
  });
});

describe('the passage to Ceres', () => {
  const met = (...ships: ForceId[]) => {
    const t = sailing(...ships);
    t.wait(encounters.shadow.after * HOUR);
    return t;
  };

  it('meets a shadow and then a mayday, once each, and only under way', () => {
    const t = met();
    expect(t.view().signals[0]).toMatchObject({ to: 'passage', title: 'A shadow astern' });
    t.order({ kind: 'answer', to: 'passage', answer: 'hold' });
    expect(t.view().signals).toHaveLength(0);
    t.wait(encounters.mayday.after * HOUR);
    expect(t.view().signals[0].title).toBe('Mayday');
    t.wait(SIGNAL_WINDOW);
    expect(t.story.passage).toMatchObject({ met: ['shadow', 'mayday'], open: undefined });
    expect(t.story.claims.ernutet.condition).toBe(95);
    t.wait(100 * HOUR);
    expect(t.view().signals).toHaveLength(0);
  });

  it('counts the ships, the van and the formation', () => {
    const odds = (t: Table, id: string) => t.view().signals[0].answers.find((a) => a.id === id)!.odds!;
    const strong = met('shackleton', 'takaran-picket', 'tranquility');
    const quick = met('clavius', 'takaran-picket', 'tranquility');
    expect(odds(strong, 'van')).toBeGreaterThan(odds(quick, 'van'));
    expect(odds(quick, 'dark')).toBeGreaterThan(odds(strong, 'dark'));
    const before = odds(strong, 'dark');
    strong.order({ kind: 'formation', formation: 'column' });
    expect(odds(strong, 'dark')).toBeGreaterThan(before);
    const guns = odds(quick, 'van');
    quick.order({ kind: 'station', ship: 'takaran-picket', station: 'van' });
    expect(odds(quick, 'van')).toBeGreaterThan(guns);
  });

  it('moves the first raid by what the shadow learned', () => {
    const t = met();
    t.order({ kind: 'answer', to: 'passage', answer: 'hold' });
    expect(t.story.ahead.delay).toBe(-2);
    t.set({ world: 'ceres', berthed: true });
    t.order({ kind: 'supply', claim: 'ahuna' });
    expect(t.story.nextRaid).toBe(t.facts.now + FIRST_RAID - 2 * HOUR);
    expect(t.story.ahead.delay).toBe(0);
  });
});
