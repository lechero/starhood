import { describe, expect, it } from 'vitest';
import { engineDesk, engineerSays, driveWords, torchWord } from './engine-desk';
import { engineCounsel, lineCounsel, livesWith, wordOn } from './engine-words';
import { engines } from './engines';
import { lineOutlook, paysBack } from './forecast';
import { lying } from './test-kit';
import { setPlain } from './torch';
import { engineIds, type EngineId, type Game, type Mate } from './types';
import { lines, offerOf } from './upgrades';
import { engineOffer } from './yard';
import { towns } from './towns';

const game = (more: Partial<Game> = {}): Game => ({ ...lying('highport'), epoch: 2_461_423.5, at: 0, ...more });
const wearing = (id: EngineId, more: Partial<Game> = {}) => game({ engines: { fitted: id, owned: ['twins', id] }, ...more });
const standing = (g: Game, id?: Mate['id']): Game => ({ ...g, crew: g.crew.flatMap((m) => (m.station !== 'engineer' ? [m] : id ? [{ ...m, id }] : [])) });
const ice = { goods: 'deuterium' as const, pods: 2, cost: 0 };

describe('what is said about the engines', () => {
  it('has a word of its own from everybody on every engine', () => {
    const said = engineIds.flatMap((id) => [standing(game(), 'mirela-castellan'), standing(game(), 'ingrid-mwangi'), standing(game())].map((g) => wordOn(g, id).text));
    expect(new Set(said).size).toBe(18);
    expect(wordOn(standing(game()), 'hush').mate).toBeUndefined();
    expect(wordOn(game(), 'hush').mate?.station).toBe('engineer');
  });

  it('advises only what this yard fits and she can pay, with money left for the next berth', () => {
    expect(engineCounsel(game({ purse: 4_000 }), 'highport').pick).toBeUndefined();
    expect(engineCounsel(game({ purse: 13_000 }), 'highport').pick).toBeUndefined();
    expect(engineCounsel(game({ purse: 14_000 }), 'highport').pick).toBe('lantern');
    for (const purse of [4_000, 14_000, 18_000, 40_000, 190_000])
      for (const town of ['highport', 'shackleton', 'phobos-yard'] as const)
        for (const meetings of [0, 5])
          for (const fitted of engineIds) {
            const g = wearing(fitted, { purse, tally: { ...game().tally, meetings } }), { pick, text } = engineCounsel(g, town);
            expect(text).not.toMatch(/undefined|NaN/);
            if (!pick) continue;
            const offer = engineOffer(g, towns[town], pick);
            expect([offer.fitted, offer.hold], pick).toEqual([false, undefined]);
            expect(offer.price).toBeLessThan(purse);
          }
  });

  it('reasons from what happened to her: raiders, passengers, fuel', () => {
    const rich = { purse: 60_000 };
    expect(engineCounsel(game({ ...rich, tally: { ...game().tally, meetings: 4 } }), 'highport')).toMatchObject({ pick: 'hush', text: expect.stringContaining('4 times') });
    expect(engineCounsel(game({ ...rich, upgrades: { cabins: 2 } }), 'highport')).toMatchObject({ pick: 'hotfoot' });
    expect(engineCounsel(game(rich), 'highport').text).toMatch(/burns 8\.\d t, and the tanks hold 12\b.*Ceres in \d+ days/);
    // With slip-built tanks there is fuel to spare, and the days count.
    expect(engineCounsel(game({ ...rich, upgrades: { tanks: 3 } }), 'highport').pick).toBe('hotfoot');
    expect(engineCounsel(wearing('torch', rich), 'highport').pick).toBeUndefined();
    // What was bought is not talked down afterwards.
    for (const id of ['lantern', 'hotfoot', 'hush'] as const)
      expect(engineCounsel(wearing(id, { ...rich, upgrades: { cabins: 3 }, tally: { ...game().tally, meetings: 5 } }), 'highport')).toEqual({ text: expect.stringContaining(engines[id].name) });
  });

  it('picks the line that earns its price back soonest, and says in how many trips', () => {
    const g = game({ purse: 20_000 }), { pick, text } = lineCounsel(g, 'highport');
    const offer = offerOf(g, 'highport', pick!), trips = paysBack(lineOutlook(g, 'highport', pick!, offer.next!), offer.price!)!;
    expect(text).toContain(lines[pick!].name.toLowerCase());
    expect(text).toContain(trips === 1 ? 'One full trip' : trips + ' full trips');
    expect(lineCounsel(game({ purse: 2_000 }), 'highport').pick).toBeUndefined();
    // Once nothing pays for itself, what is left is to go farther, and for who has the stores the lane.
    const paid = { hold: 3, cabins: 3, sickbay: 3 } as const, done = (upgrades: Game['upgrades']) => lineCounsel(game({ purse: 90_000, upgrades }), 'highport');
    expect(done(paid)).toMatchObject({ pick: 'provisions', text: expect.stringContaining(towns.callisto.name) });
    expect(done({ ...paid, provisions: 4 }).text).toMatch(/lane/);
  });
});

describe('the engine in the engine room', () => {
  it('speaks of the engine she flies on, and leaves the pair she was built with in peace', () => {
    expect(livesWith(game())).toBeUndefined();
    const fine = (id: EngineId, more?: Partial<Game>) => engineerSays({ ...wearing(id, more), bench: { ...game().bench, stock: {} } });
    expect(fine('lantern')).toContain('Lantern');
    expect(fine('torch', { hold: [ice] })).not.toMatch(/plain/);
    expect(fine('torch', { hold: [] })).toMatch(/plain/);
    expect(engineDesk(wearing('hush')).says).toBeTruthy();
  });
  it('names it, and says how it wears', () => {
    expect(driveWords(game()).name).toBe('Builder’s pair, as built');
    expect(driveWords(wearing('lantern')).wears).toContain('half the rate');
    expect(driveWords(wearing('hotfoot')).wears).toContain('twice as fast');
    expect(driveWords(wearing('torch')).wears).toContain('50% faster');
    expect(engines.torch.wear).toBe(1.5);
  });
  it('says what the torch has to burn', () => {
    expect(torchWord(game())).toBeUndefined();
    const fed = wearing('torch', { hold: [ice] });
    expect(torchWord(fed)).toMatch(/burns heavy ice. 2 pods aboard. A pod lasts for 16 t/);
    expect(torchWord(setPlain(fed, true))).toMatch(/plain.*2 pods of heavy ice stay/);
    expect(torchWord(wearing('torch', { hold: [] }))).toMatch(/no heavy ice aboard, so it runs plain/);
  });
});
