import { describe, expect, it } from 'vitest';
import type { GameFacts } from '../flight/deck-profile';
import { round, rumourKinds, rumoursAt } from './bar';
import { assay, buyClaim, listing, look, sites } from './claims';
import { dismiss, hire, hires, looking, officers } from './crew';
import { newGame, tick } from './game';
import { buy, sell } from './goods';
import { buyFuel, buyProvisions, payBerth, payCrew, rename } from './harbour';
import { accept, board, cancel, handOver, jobHold, load } from './jobs';
import { drawMeeting, fight, payToll, run } from './raiders';
import { fareIds, placeIds, townIds, DAY, HOUR, type Did, type Game, type PlaceId, type TownId } from './types';
import { keepers, towns, type KeeperId } from './towns';
import { repair, upgrade } from './yard';
import {
  afterDeal, allGreetings, allLines, answer, apart, bookingPatterns, cameFrom, choose, crewSay, fareMoods, fareSay, fareVoices, fill, greeting, hireIds, hireMoments, hireSay, hireVoices, isOfficer, keeperVoices, logPatterns, officerEvents, officerIds, officerVoices, placeLines, results, rumourPatterns, say, wantedSay, type BookingEvent, type Facts, type LogEvent, type OfficerEvent, type Result,
} from './words';

/** Facts as long as the game can make them, so a filled line is as long as it gets. */
const long: Facts = { engine: 'Builder’s pair',
  time: '12:59 PM', tier: 3,
  hull: 130, hold: '48 pods in the hold', owed: '12,480 cr', margin: '12,480 cr', mate: 'Marguerite',
  goods: 'Platinum group', cargo: 'platinum group', to: 'Occator Exchange', here: '2,400 cr', there: '1,100 cr',
  town: 'Occator Exchange', job: 'Food for the belt, and the tomatoes have right of way', pay: '12,350 cr',
  site: 'Freeholder’s Luck', raider: 'Black Kestrel', line: 1.9,
  name: 'Marguerite Zeller', desk: 'Shuttle pilot', wage: '16 cr', was: 'Left the Commonwealth navy with a clean record.',
  world: 'Vesta', points: 60, fee: '150 cr', craft: 'Harvester Three', skill: 5,
  what: 'The purse does not cover it. They take the 12,480 cr there is and 24 pods.',
  word: 'She has been on the Ceres lane since the convoys thinned.',
  fuel: '20.0 t', tonnes: '20.0 t', heads: 12, crew: 6, rate: '96 cr', days: '112 days', pods: 48, late: '25 days', part: 'Fabricator lines',
  patches: 12, hours: '12 hours',
};
/** A game as far as a greeting looks at it. */
const morning = { at: 0, seed: 7 };
const seeds = Array.from({ length: 40 }, (_, i) => i);
const clean = (line: string) => {
  expect(line.trim()).not.toBe('');
  expect(line).not.toMatch(/[{}]|undefined|NaN/);
  expect(line.length).toBeLessThanOrEqual(140);
};
/** The results that can happen in a place of a town: a yard of level 3 sends nobody on, and an outfitter sells no craft. */
const possible = <P extends PlaceId>(town: (typeof townIds)[number], place: P) =>
  (results[place] as readonly Result<P>[]).filter((result) => {
    if (place !== 'yard') return true;
    if (result === 'bigger') return towns[town].yard < 3;
    if (result === 'craft' || result === 'craftSold' || result === 'cradles') return towns[town].yard >= 2;
    return true;
  });

describe('every key the rules and the screens ask for', () => {
  it('has three different greetings for every keeper, and a line under every place', () => {
    expect(Object.keys(keeperVoices).sort()).toEqual(Object.keys(keepers).sort());
    for (const id of Object.keys(keepers) as KeeperId[]) {
      expect(allGreetings[id]).toHaveLength(3);
      expect(new Set(allGreetings[id]).size).toBe(3);
      const filled = allGreetings[id].map((pattern) => fill(pattern, long));
      expect(new Set(filled).size).toBe(3);
      filled.forEach(clean);
    }
    for (const place of placeIds) expect(placeLines[place]).toBeTruthy();
  });
  it('has a line for each result of each command, for the keeper of every place of every town', () => {
    let count = 0;
    for (const town of townIds)
      for (const place of towns[town].places) {
        const keeper = towns[town].keepers[place];
        expect(keeper, town + ' ' + place).toBeDefined();
        for (const result of possible(town, place)) {
          clean(say.keeper(keeper!, place, result, long, 1));
          count++;
        }
        clean(greeting(keeper!, town, 14 * HOUR + 600, morning));
      }
    expect(count).toBeGreaterThan(100);
    // A place a keeper does not keep has no line, and says nothing.
    expect(say.keeper('broker', 'bar', 'round')).toBe('');
  });
  it('has eight lines for each officer of the crew', () => {
    expect(officers.map((p) => p.id)).toEqual([...officerIds]);
    for (const id of officerIds) for (const event of officerEvents) clean(say.officer(id, event, long, 1));
    expect(Object.keys(officerVoices).sort()).toEqual([...officerIds].sort());
  });
  it('has two lines for each of the twelve hires', () => {
    expect(hires.map((p) => p.id).sort()).toEqual([...hireIds].sort());
    expect(hireIds).toHaveLength(12);
    for (const id of hireIds) {
      for (const moment of hireMoments) clean(say.hire(id, moment));
      expect(say.hire(id, 'met')).not.toBe(say.hire(id, 'hired'));
    }
    expect(Object.keys(hireVoices)).toHaveLength(12);
    expect(hireSay('ingrid-mwangi', 'hired', 'x')).toBe(say.hire('ingrid-mwangi', 'hired'));
    expect(hireSay('dov-marchetti', 'hired', 'His own word.')).toBe('His own word.');
  });
  it('has three lines for each kind of passenger', () => {
    for (const kind of fareIds) for (const mood of fareMoods) for (const seed of seeds) clean(say.fare(kind, mood, long, seed));
  });
  it('has five ways to tell each kind of rumour', () => {
    expect(Object.keys(rumourPatterns).sort()).toEqual([...rumourKinds].sort());
    for (const kind of rumourKinds) {
      expect(rumourPatterns[kind]).toHaveLength(5);
      const told = new Set(seeds.map((seed) => say.rumour(kind, long, seed)));
      expect(told.size).toBe(5);
      told.forEach(clean);
    }
  });
  it('has one pattern for each event of the log and each booking', () => {
    for (const event of Object.keys(logPatterns) as LogEvent[]) {
      expect(logPatterns[event]).toHaveLength(1);
      clean(say.log(event, long));
    }
    for (const event of Object.keys(bookingPatterns) as BookingEvent[]) {
      expect(bookingPatterns[event]).toHaveLength(1);
      clean(say.booking(event, long));
    }
    expect(say.log('berthed', { town: 'Highport' })).toBe('Berthed at Highport.');
    expect(say.booking('fuel', { fuel: '1.2 t', town: 'Highport' })).toBe('1.2 t of fuel at Highport');
  });
});

describe('every line', () => {
  const lines = allLines();
  it('is counted: about three hundred of them', () => {
    expect(lines.length).toBeGreaterThanOrEqual(290);
    const count = (group: string) => lines.filter((l) => l.group === group).length;
    expect(count('greetings')).toBe((14 + 16 + 13) * 3);
    expect(count('officers')).toBe(4 * 8);
    expect(count('hires')).toBe(12 * 2);
    expect(count('rumours')).toBe(5 * 5);
    expect(count('passengers')).toBeGreaterThanOrEqual(fareIds.length * 3);
  });
  it('is not empty, and is 140 characters at most with the longest facts the game can give', () => {
    for (const line of lines) {
      expect(line.text.trim(), line.who + ' ' + line.when).not.toBe('');
      const filled = fill(line.text, long);
      expect(filled, line.text).not.toMatch(/[{}]|undefined|NaN/);
      expect(filled.length, filled).toBeLessThanOrEqual(140);
      expect(filled.length, line.text).toBeGreaterThan(0);
    }
  });
  it('is said once only: no two lines of the file are the same', () => {
    const texts = lines.filter((l) => l.group !== 'log' && l.group !== 'bookings').map((l) => l.text);
    expect(new Set(texts).size).toBe(texts.length);
  });
  it('never prints a brace when a fact is missing: it says a line without the slot', () => {
    for (const id of Object.keys(keepers) as KeeperId[]) clean(say.greeting(id, {}, 3));
    for (const town of townIds)
      for (const place of towns[town].places)
        for (const result of possible(town, place)) clean(say.keeper(towns[town].keepers[place]!, place, result, {}, 3));
    for (const id of officerIds) for (const event of officerEvents) clean(say.officer(id, event, {}, 3));
    for (const kind of fareIds) for (const mood of fareMoods) for (const seed of seeds) clean(say.fare(kind, mood, {}, seed));
    for (const kind of rumourKinds) clean(say.rumour(kind, {}, 3));
    for (const event of Object.keys(logPatterns) as LogEvent[]) clean(say.log(event));
    for (const event of Object.keys(bookingPatterns) as BookingEvent[]) clean(say.booking(event));
  });
  it('uses plain marks: no straight apostrophe, no double space, no dash for a pause', () => {
    for (const line of lines) expect(line.text, line.text).not.toMatch(/'| {2}|—|–|\s$|^\s/);
  });
});

describe('one habit of speech each', () => {
  const said = (id: KeeperId) => allLines().filter((l) => l.who === id).map((l) => fill(l.text, long));
  const officer = (id: string) => allLines().filter((l) => l.who === id && l.group === 'officers').map((l) => fill(l.text, long));
  const all = (lines: string[], habit: RegExp) => {
    expect(lines.length).toBeGreaterThan(5);
    for (const line of lines) expect(line, line).toMatch(habit);
  };
  it('keeps to it, keeper by keeper', () => {
    all(said('odile-brandt'), /first.*Then/);
    all(said('tin-aguiar'), /the look of/);
    all(said('halvard-nkemelu'), /\b(pay|paid|payment)\b/i);
    all(said('petra-ilves'), /weigh|heav|light/i);
    all(said('babajide-stroud'), /\b(eat|eggs|breakfast|toast|plate|feed|canteen)\b/i);
    all(said('iris-kowalczyk'), /weld|seam|plate|slip|built/i);
    all(said('lucan-mbeki'), /^(It is |You berthed at |Logged in at )?12:59 PM/);
    all(said('rosalind-achterberg'), /kind|on the left/);
    all(said('emeka-solheim'), /^(Look|Spend|Tell|Leave|Keep|Stand|Stop|Mind|Fly|Take|Count|Come)\b/);
    all(said('yusra-halloran'), /\bline/);
    all(said('old-benedikt'), /\?$/);
    all(said('anselm-rao'), /paper|deed/);
    // The five further ports.
    all(said('zdenka-aurelio'), /wind/i);
    all(said('coralie-nwosu'), /\bvote/);
    all(said('tavish-oduya'), /members/);
    all(said('ragna-whitlow'), /night|dark|shade|shadow/);
    all(said('cormac-adeyemi'), /\bheat|\bhot\b/);
    all(said('philippa-renko'), /shift/i);
    all(said('ottoline-greaves'), /company/i);
    all(said('dragan-moyo'), /portion/);
    all(said('leopold-asante'), /survey/);
    all(said('bronagh-idowu'), /count/i);
    all(said('hesper-vallance'), /scale/);
    all(said('little-anatol'), /\blast\b/i);
    all(said('ysolde-ferreira'), /flag/);
    all(said('quillon-mbatha'), /\bask/i);
    all(said('nan-kettleby'), /table/);
    all(said('ephraim-dunmore'), /seal/i);
    // The five beyond the belt.
    all(said('solveig-marchbank'), /dose/i);
    all(said('ansgar-quaye'), /\bice\b/i);
    all(said('bettina-osei'), /spoon/i);
    all(said('ebbe-haugland'), /haze/);
    all(said('marisol-ekwueme'), /\b(gram|tonne)/);
    all(said('fenwick-sorley'), /tide/i);
    all(said('ulrike-penhallow'), /season|spring|summer|autumn|winter/i);
    all(said('domingo-stensrud'), /chair/);
    all(said('kazimir-oduwole'), /year/);
    all(said('inga-batbayar'), /spare/i);
    all(said('celestine-mwale'), /geyser/i);
    all(said('hedda-torvik'), /lamp/);
    all(said('barnaby-adisa'), /kettle/i);
    all(said('broker'), /board/);
    all(said('agent'), /\bread\b/i);
  });
  it('keeps to it, officer by officer', () => {
    all(officer('junia-vale'), /liner/i);
    all(officer('dov-marchetti'), /\d|One ship/);
    all(officer('sefa-lindqvist'), /\bbook\b/);
    all(officer('mirela-castellan'), /\bshe\b/i);
  });
});

describe('the picker', () => {
  it('fills a slot with its fact, and leaves out a sentence whose fact is missing', () => {
    expect(fill('It is {time}. She is full.', { time: '06:40' })).toBe('It is 06:40. She is full.');
    expect(fill('It is {time}. She is full.')).toBe('She is full.');
    expect(fill('Berthed at {town}.')).toBe('');
    expect(fill('{a} and {b}.', { a: 1 })).toBe('');
    expect(fill('Costs {n}.', { n: 0 })).toBe('Costs 0.');
  });
  it('says a pattern with all its facts before one that lost a sentence, and the plain line last', () => {
    const set = ['It is {time}. Full.', 'Plainly full.'];
    expect(new Set(seeds.map((seed) => choose(set, {}, seed)))).toEqual(new Set(['Plainly full.']));
    expect(new Set(seeds.map((seed) => choose(set, { time: '06:40' }, seed))).size).toBe(2);
    expect(choose(['It is {time}. Full.'], {}, 1)).toBe('Full.');
    expect(choose(['Berthed at {town}.'], {}, 1, undefined, 'Entered.')).toBe('Entered.');
    expect(say.rumour('price', {})).not.toMatch(/[{}]/);
  });
  it('gives the same line for the same seed', () => {
    for (const seed of seeds) {
      expect(greeting('old-benedikt', 'occator', 5_000, { ...morning, seed })).toBe(greeting('old-benedikt', 'occator', 5_000, { ...morning, seed }));
      expect(say.rumour('job', long, [seed, 'x'])).toBe(say.rumour('job', long, [seed, 'x']));
    }
  });
  it('knows which pattern a line came from, whatever filled it', () => {
    const [first, second] = rumourPatterns.crew;
    expect(cameFrom(first, fill(first, long))).toBe(true);
    expect(cameFrom(first, fill(first, { ...long, name: 'Pavo Lindahl', town: 'Highport' }))).toBe(true);
    expect(cameFrom(second, fill(first, long))).toBe(false);
    expect(cameFrom('Is that all? (Yes.)', 'Is that all? (Yes.)')).toBe(true);
  });
  it('does not say the same line twice in a row when there is another', () => {
    let sets = 0;
    const twice = (pick: (seed: number, last?: string) => string) => {
      sets++;
      for (const seed of seeds) {
        const first = pick(seed);
        expect(pick(seed, first)).not.toBe(first);
        expect(pick(seed + 1, first)).not.toBe(first);
      }
    };
    for (const id of Object.keys(keepers) as KeeperId[]) {
      twice((seed, last) => say.greeting(id, long, seed, last));
      twice((seed, last) => greeting(id, 'occator', seed * 900, morning, last));
    }
    for (const kind of rumourKinds) twice((seed, last) => say.rumour(kind, long, seed, last));
    twice((seed, last) => say.fare('family', 'pleased', long, seed, last));
    expect(sets).toBe((14 + 16 + 13) * 2 + 5 + 1);
    // The same pattern with another fact in it is still the same line said again.
    for (const seed of seeds) {
      const first = say.rumour('crew', long, seed);
      const pattern = rumourPatterns.crew.find((p) => cameFrom(p, first))!;
      expect(cameFrom(pattern, say.rumour('crew', { ...long, name: 'Pavo Lindahl' }, seed, first))).toBe(false);
    }
  });
  it('goes through every way of saying a thing before it says one again', () => {
    for (const kind of rumourKinds)
      for (const seed of seeds) {
        const told: string[] = [];
        for (let n = 0; n < 5; n++) told.unshift(say.rumour(kind, long, [seed, n], told));
        expect(new Set(told).size).toBe(5);
        // With all five told, the sixth is still not the one told last.
        expect(say.rumour(kind, long, seed, told)).not.toBe(told[0]);
      }
  });
  it('compares the words of a keeper’s answer, not the figure after them', () => {
    const first = say.greeting('broker', {}, 1);
    for (const seed of seeds) expect(say.greeting('broker', {}, seed, first + '\n12 pods aboard for 2,160 cr.')).not.toBe(first);
  });
});

describe('for the rules', () => {
  const game = (): Game => ({ ...newGame(5), at: 3 * 86_400 + 14 * HOUR + 600 });
  it('answers in the words of the keeper of that place in that town, with the figure on a line of its own', () => {
    const said = answer(game(), 'phobos-yard', 'harbour', 'fuel', '12.0 t aboard for 1,320 cr.');
    expect(said).toBe('It is 2:10 PM. Tanks closed and logged. A captain who fuels early sleeps well.\n12.0 t aboard for 1,320 cr.');
    expect(apart(said)).toEqual({ words: 'It is 2:10 PM. Tanks closed and logged. A captain who fuels early sleeps well.', figure: '12.0 t aboard for 1,320 cr.' });
    expect(apart('Only a figure.')).toEqual({ words: 'Only a figure.', figure: '' });
    expect(answer(game(), 'occator', 'yard', 'short', 'You are 40 cr short.')).toMatch(/^The cage stays locked\..*\nYou are 40 cr short\.$/);
    // Nobody keeps a claims office at Highport, and the outfitter sells no craft: the figure stands alone.
    expect(answer(game(), 'highport', 'claims', 'claim', 'A figure.')).toBe('A figure.');
    expect(answer(game(), 'occator', 'yard', 'craft', 'A figure.')).toBe('A figure.');
    expect(answer(game(), undefined, 'harbour', 'wages', 'A figure.')).toBe('A figure.');
    expect(answer(game(), 'highport', 'exchange', 'bought')).toBe('Done, at the board’s price. Watch it now: it has seen you buy.');
  });
  it('lets one officer aboard speak of an event, another one the next time, and nobody twice in six hours', () => {
    let g = game();
    g = crewSay(g, 'castOff');
    expect(g.log).toHaveLength(1);
    const first = g.log[0];
    expect(g.crew.map((m) => m.name)).toContain(first.who);
    expect(first.text).not.toMatch(/[{}]|undefined/);
    expect(crewSay({ ...g, at: g.at + HOUR }, 'castOff').log).toHaveLength(1);
    // Another event is another matter, and may be spoken of at once.
    expect(crewSay({ ...g, at: g.at + HOUR }, 'arrive').log).toHaveLength(2);
    for (let n = 0; n < 12; n++) {
      const before = g.log[0];
      g = crewSay({ ...g, at: g.at + 7 * HOUR }, 'castOff');
      expect(g.log[0].who).not.toBe(before.who);
      expect(g.log[0].text).not.toBe(before.text);
    }
    expect(g.log).toHaveLength(13);
  });
  it('says nothing with no officer aboard, and lets a lone officer say it again', () => {
    const g = game();
    const strangers = { ...g, crew: [{ id: 'pavo-lindahl', name: 'Pavo Lindahl', station: 'pilot' as const, skill: 2, wage: 9, work: 0 }] };
    expect(crewSay(strangers, 'arrive')).toBe(strangers);
    let alone: Game = { ...g, crew: g.crew.filter((m) => m.id === 'sefa-lindqvist') };
    alone = crewSay(alone, 'arrive');
    alone = crewSay({ ...alone, at: alone.at + 7 * HOUR }, 'arrive');
    expect(alone.log.map((n) => n.who)).toEqual(['Sefa Lindqvist', 'Sefa Lindqvist']);
  });
  it('counts for Dov with the real numbers of the ship', () => {
    const g: Game = { ...game(), hull: 47, owed: 240, hold: [{ goods: 'food', pods: 12 }] };
    const only = { ...g, crew: g.crew.filter((m) => m.id === 'dov-marchetti') };
    expect(crewSay(only, 'castOff').log[0].text).toBe('47 hull points and 12 pods in the hold. I count before every cast off. It costs nothing.');
    expect(crewSay({ ...only, hold: [] }, 'castOff').log[0].text).toMatch(/^47 hull points and an empty hold\./);
    expect(crewSay(only, 'wagesLate').log[0].text).toMatch(/^The crew is owed 240 cr\./);
    expect(afterDeal(only, 1_300, 1_000).log[0].text).toMatch(/^300 cr over what they cost\./);
    expect(afterDeal(only, 900, 1_000).log[0].text).toMatch(/^100 cr under what they cost\./);
    // Ore from her own claim cost nothing, and a sale at cost is no news.
    expect(afterDeal(only, 900, 0)).toBe(only);
    expect(afterDeal(only, 900, 900)).toBe(only);
  });
  it('thanks for the upgrade in the officer’s own way, and plainly for anybody else', () => {
    const g = game();
    for (const id of officerIds) expect(wantedSay(g, id)).toBe(say.officer(id, 'wanted', { hull: g.hull }, [g.seed, 'wanted', id]));
    expect(wantedSay(g, 'silas-varga')).toBe('That is the one I wanted. Thank you, Captain.');
    expect(isOfficer('silas-varga')).toBe(false);
  });
  it('names somebody of the crew in a passenger’s line, or says it without a name', () => {
    const g = game();
    expect(new Set(seeds.map((seed) => fareSay(g, 'family', 'pleased', seed))).size).toBe(2);
    expect(seeds.some((seed) => fareSay(g, 'family', 'pleased', seed).includes('gives Mirela a drawing'))).toBe(true);
    const nobody = { ...g, crew: [] };
    for (const seed of seeds) expect(fareSay(nobody, 'family', 'pleased', seed)).toMatch(/leaves a drawing of the ship on the bunk/);
    expect(fareSay(g, 'miners', 'aboard')).toBe(say.fare('miners', 'aboard'));
  });
});

describe('through the rules', () => {
  const at = (elapsed: number, world: string, phase = 'arrived', au = 1, fuel = 6_000): GameFacts => ({ elapsed, world, phase, au, fuel });
  const lying = (town: TownId = 'highport', seed = 7) => tick(newGame(seed), at(0, towns[town].world, 'parked'));
  /** She casts off, and is told at another port some days later. */
  const sailTo = (game: Game, town: TownId, days: number) =>
    tick(tick(game, at(game.at + 60, game.world ?? 'earth', 'burning')), at(game.at + days * DAY, towns[town].world, 'arrived'));
  const words = (d: Did) => apart('no' in d ? d.no : (d.say ?? ''));
  const made = (d: Did): Game => {
    if ('no' in d) throw new Error(d.no);
    return d.game;
  };
  const lineOf = (town: TownId, place: PlaceId, result: string) =>
    (keeperVoices[towns[town].keepers[place]!] as unknown as Record<string, Record<string, readonly string[]>>)[place][result];
  /** The keeper of that place said one of their lines for that result, and the figure came after it. */
  const answered = (d: Did, town: TownId, place: PlaceId, result: string, figure: RegExp) => {
    const said = words(d);
    const game = 'game' in d ? d.game : undefined;
    expect(lineOf(town, place, result).some((pattern) => cameFrom(pattern, said.words)), said.words).toBe(true);
    clean(said.words);
    expect(said.figure).toMatch(figure);
    return game;
  };
  const whoSpoke = (game: Game, event: OfficerEvent) =>
    game.log.find((entry) => entry.who && officerIds.some((id) => officerVoices[id][event].some((pattern) => cameFrom(pattern, entry.text))));

  it('tells every rumour of every bar cleanly, and no two of a kind the same way one after the other', () => {
    let told = 0;
    for (const seed of [1, 7, 23])
      for (let day = 0; day < 60; day += 4)
        for (const town of townIds) {
          const game: Game = { ...newGame(seed), at: day * DAY };
          const list = rumoursAt(game, town);
          expect(rumoursAt(game, town).map((r) => r.text)).toEqual(list.map((r) => r.text));
          for (const kind of rumourKinds) {
            const ofKind = list.filter((r) => r.kind === kind);
            const patterns = ofKind.map((r) => rumourPatterns[kind].findIndex((pattern) => cameFrom(pattern, r.text)));
            ofKind.forEach((r) => clean(r.text));
            expect(patterns).not.toContain(-1);
            patterns.forEach((pattern, i) => expect(pattern, ofKind[i].text).not.toBe(patterns[i - 1]));
            if (patterns.length <= 5) expect(new Set(patterns).size).toBe(patterns.length);
            told += ofKind.length;
          }
        }
    expect(told).toBeGreaterThan(500);
  });
  it('hands over a round in the barkeeper’s words, keeps the rumour as it was told, and tells the next one another way', () => {
    let game = lying('phobos-yard');
    for (let n = 0; n < 3; n++) {
      const d = round(game);
      const next = answered(d, 'phobos-yard', 'bar', 'round', /\S/)!;
      expect(words(d).figure).toBe(next.rumours[0].text);
      expect(next.rumours[0].text).not.toContain('\n');
      expect(next.ledger[0].text).toBe('A round at Phobos Yard');
      // What the bar has left to tell of that kind is not told the way the last one was.
      const kind = next.rumours[0].kind;
      const pattern = rumourPatterns[kind].find((p) => cameFrom(p, next.rumours[0].text))!;
      const after = rumoursAt(next, 'phobos-yard').filter((r) => r.kind === kind && r.id !== next.rumours[0].id);
      if (after.length) expect(cameFrom(pattern, after[0].text)).toBe(false);
      game = next;
    }
    answered(round(game), 'phobos-yard', 'bar', 'enough', /three things/);
    answered(round({ ...lying('highport'), purse: 5 }), 'highport', 'bar', 'short', /15 cr short/);
  });
  it('answers at the harbour office in the harbour master’s words, with the figure after them', () => {
    const game = lying('highport');
    answered(buyFuel(game, 'highport', 1_000), 'highport', 'harbour', 'fuel', /^1\.0\st aboard for \d+ cr\.$/);
    answered(buyFuel(game, 'highport', 0), 'highport', 'harbour', 'full', /^The tanks are full\.$/);
    answered(buyFuel({ ...game, purse: 0 }, 'highport', 1_000), 'highport', 'harbour', 'short', /short/);
    const stocked = answered(buyProvisions({ ...game, provisions: 0 }, 'highport'), 'highport', 'harbour', 'stores', /^Stores for \d+ days aboard, [\d,]+ cr\.$/)!;
    expect(stocked.ledger[0].text).toMatch(/^Stores for \d+ aboard at Highport$/);
    answered(buyProvisions({ ...game, provisions: 9_999 }, 'highport'), 'highport', 'harbour', 'full', /stores are full/);
    const paid = answered(payBerth(game), 'highport', 'harbour', 'berth', /^Docking fees paid · \d+ cr\.$/)!;
    expect(paid.ledger[0].text).toBe('Docking fees at Highport');
    answered(payBerth({ ...game, purse: 0 }), 'highport', 'harbour', 'short', /short/);
    answered(payCrew({ ...game, owed: 68 }), 'highport', 'harbour', 'wages', /^The crew is paid: 68 cr\.$/);
    answered(payCrew({ ...game, owed: 68, purse: 0 }), 'highport', 'harbour', 'short', /purse is empty/);
    answered(rename(game, 'Second Wind'), 'highport', 'harbour', 'renamed', /^She is Second Wind from today/);
    // Lucan gives the time first, and it is the time on the voyage clock.
    const late = { ...lying('phobos-yard'), at: 2 * DAY + 6 * HOUR + 40 * 60 };
    expect(words(payBerth(late)).words).toBe('It is 6:40 AM. Docking fees paid and entered. You are in good standing here.');
  });
  it('answers at the exchange, the yard, the bar and the claims office the same way', () => {
    const game = lying('highport');
    const goods = towns.highport.sells[0];
    const bought = answered(buy(game, 'highport', goods, 2), 'highport', 'exchange', 'bought', /^2 pods aboard for [\d,]+ cr\.$/)!;
    expect(bought.ledger[0].text).toMatch(/^Bought 2 pods of [a-z -]+ at Highport$/);
    // One pod is a pod in the ledger.
    const one = buy(game, 'highport', goods, 1);
    expect('game' in one && one.game.ledger[0].text).toMatch(/^Bought 1 pod of [a-z -]+ at Highport$/);
    answered(buy(game, 'highport', goods, 99), 'highport', 'exchange', 'full', /room for \d+ more pods/);
    answered(buy({ ...game, purse: 1 }, 'highport', goods, 2), 'highport', 'exchange', 'short', /short for 2 pods/);
    answered(sell(game, 'highport', towns.highport.wants[0], 3), 'highport', 'exchange', 'none', /0 pods of your own/);
    answered(repair(game, 'highport'), 'highport', 'yard', 'sound', /sound/);
    const mended = answered(repair({ ...game, hull: 40 }, 'highport', 5), 'highport', 'yard', 'repaired', /^5 points mended for \d+ cr\./)!;
    expect(mended.ledger[0].text).toBe('Hull points mended at Highport: 5');
    // One point is said without a plural to get wrong.
    const onePoint = repair({ ...game, hull: 40 }, 'highport', 1);
    expect('game' in onePoint && onePoint.game.ledger[0].text).toBe('Hull points mended at Highport: 1');
    expect(whoSpoke(mended, 'repair')).toBeDefined();
    answered(upgrade({ ...game, purse: 0 }, 'highport', 'hold'), 'highport', 'yard', 'short', /short/);
    const fitted = answered(upgrade({ ...game, purse: 50_000 }, 'highport', 'hold'), 'highport', 'yard', 'upgraded', /^Hold: 32 to 40 pods for [\d,]+ cr\./)!;
    expect(fitted.ledger[0].text).toBe('Hold to tier 1 at Highport');
    // Sefa wanted the hold, and thanks for it in her own way.
    expect(fitted.log[0]).toMatchObject({ who: 'Sefa Lindqvist', text: officerVoices['sefa-lindqvist'].wanted[0] });
    // The outfitter of Occator sends a drive on to a yard, in Yusra's words.
    answered(upgrade({ ...lying('occator'), purse: 50_000 }, 'occator', 'drive'), 'occator', 'yard', 'bigger', /job for a yard/);
    const full = { ...game, upgrades: { ...game.upgrades, hold: 3 as const } };
    answered(upgrade(full, 'highport', 'hold'), 'highport', 'yard', 'done', /^Fitted as far as it goes\.$/);

    const ceres = lying('occator');
    const site = listing(ceres)[0];
    answered(look(ceres, site.id), 'occator', 'claims', 'paper', /\S/);
    const assayed = answered(assay({ ...ceres, purse: 99_000 }, site.id), 'occator', 'claims', /above the paper/.test(words(assay({ ...ceres, purse: 99_000 }, site.id)).figure) ? 'above' : 'assay', /^The assay says \d+ to \d+ pods/)!;
    expect(assayed.ledger[0].text).toBe('Assay of ' + site.name);
    answered(assay({ ...ceres, purse: 0 }, site.id), 'occator', 'claims', 'short', /short/);
    const owned = answered(buyClaim({ ...ceres, purse: 99_000 }, site.id), 'occator', 'claims', 'claim', /is yours for [\d,]+ cr/)!;
    expect(owned.ledger[0].text).toBe('Deed of ' + site.name);
    const away = sites.find((s) => !listing(ceres).some((x) => x.id === s.id))!;
    answered(buyClaim(ceres, away.id), 'occator', 'claims', 'gone', /not on offer today/);
  });
  it('lets somebody who signs on say their own word, and the barkeeper see them go', () => {
    let hired = 0;
    for (const town of townIds) {
      const game = lying(town);
      for (const person of looking(game, town)) {
        const free = { ...game, crew: game.crew.slice(0, 2) };
        const next = answered(hire(free, town, person.id), town, 'bar', 'hired', new RegExp('^' + person.name + ' signs on as '))!;
        expect(next.log[0]).toEqual({ at: next.at, who: person.name, text: hireVoices[person.id as keyof typeof hireVoices].hired[0] });
        answered(dismiss(next, town, person.id), town, 'bar', 'letGo', /goes ashore at /);
        hired++;
      }
    }
    expect(hired).toBeGreaterThanOrEqual(8);
  });
  it('writes what a party does as it comes aboard and goes ashore, and the agent answers each step', () => {
    const seen = new Set<string>();
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8])
      for (const town of townIds) {
        const game = lying(town, seed);
        // A posting further than her stores reach is refused in a figure, not in a line of the agent's.
        for (const offer of board(game, town).filter((o) => o.party && !o.pods && o.heads <= 4 && !jobHold(game, o))) {
          const taken = answered(accept(game, offer), town, 'jobs', 'taken', /^Taken: /)!;
          answered(cancel(taken, offer.id), town, 'jobs', 'givenBack', /^Given back\./);
          const aboard = answered(load(taken, offer.id), town, 'jobs', 'loaded', /^Loading takes /)!;
          const kind = offer.party!;
          expect(fareVoices[kind].aboard.some((pattern) => cameFrom(pattern, aboard.log[0].text)), aboard.log[0].text).toBe(true);
          const there = sailTo(aboard, offer.to, 2);
          const d = handOver(there, offer.id);
          const paid = answered(d, offer.to, 'jobs', /of it a tip/.test(words(d).figure) ? 'tipped' : / late: /.test(words(d).figure) ? 'late' : 'paid', /^Paid [\d,-]+ cr/)!;
          const mood = /of it a tip/.test(words(d).figure) ? 'pleased' : 'sour';
          const word = paid.log.find((entry) => fareVoices[kind][mood].some((pattern) => cameFrom(pattern, entry.text)));
          expect(word, kind + ' ' + mood).toBeDefined();
          clean(word!.text);
          seen.add(kind);
        }
      }
    expect(seen.size).toBeGreaterThanOrEqual(3);
  });
  it('lets an officer have a word when she casts off, arrives and meets a shadow, and writes every entry cleanly', () => {
    let game = lying('highport');
    expect(game.log.map((entry) => entry.text)).toEqual(['Berthed at Highport.']);
    game = sailTo(game, 'shackleton', 3);
    const texts = game.log.map((entry) => entry.text);
    expect(texts).toContain('Cast off from Highport.');
    expect(texts).toContain('Berthed at Shackleton Port.');
    expect(whoSpoke(game, 'castOff')).toBeDefined();
    // The wages of three days are paid on arrival, so it is an arrival and not a complaint.
    expect(whoSpoke(game, 'arrive')).toBeDefined();
    expect(whoSpoke(game, 'wagesLate')).toBeUndefined();
    expect(whoSpoke(sailTo({ ...lying('highport'), purse: 0 }, 'shackleton', 3), 'wagesLate')).toBeDefined();

    const out: Game = { ...tick(game, at(game.at + 60, 'moon', 'burning')), at: game.at + 9 * DAY, hold: [{ goods: 'machinery', pods: 12 }] };
    const met = drawMeeting(out, 2.5, true);
    expect(met.meeting).toBeDefined();
    expect(met.log.some((entry) => entry.text.startsWith('A shadow astern. Somebody'))).toBe(true);
    expect(met.log.some((entry) => entry.text.includes(met.meeting!.raider))).toBe(false);
    expect(whoSpoke(met, 'shadow')).toBeDefined();
    for (const answer of [run(met), fight(met), payToll(met), payToll({ ...met, purse: 0 })]) {
      const after = made(answer);
      expect(after.log.some((entry) => entry.text.includes(met.meeting!.raider) && !entry.text.startsWith('A shadow'))).toBe(true);
      for (const entry of [...after.log, ...game.log]) {
        expect(entry.text.trim()).not.toBe('');
        expect(entry.text).not.toMatch(/[{}]|undefined|NaN/);
        expect(entry.text.length, entry.text).toBeLessThanOrEqual(140);
      }
      for (const row of after.ledger) expect(row.text).toMatch(/^[^{}]+$/);
    }
  });
});
