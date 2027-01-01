import { describe, expect, it } from 'vitest';
import { dig, siteOf, trueReserve } from './claims';
import { castOffHold, tick } from './game';
import { payBerth } from './harbour';
import { core, craftFor, file, fileFee, findsAt, looks, prospectsOf, survey, surveyHold, surveyHours, unseen } from './prospecting';
import { regions, rockOf, rocksIn } from './rocks';
import { readGame } from './save';
import { coreSpread } from './soundings';
import { facts, lying, ok, refusal } from './test-kit';
import { DAY, HOUR, type Game } from './types';

const drilled = (game: Game): Game => ({ ...game, craft: game.craft.map((c) => (c.kind === 'wren' ? { ...c, pack: 'drill' as const } : c)) });
const at = (town: 'occator' | 'rheasilvia' | 'highport' = 'occator', seed = 7) => drilled(ok(payBerth({ ...lying(town, seed), purse: 9_000 })));
/** What the craft that is out is out for. */
const errand = (game: Game) => game.craft.find((c) => c.away)?.away;
/** Let the clock run while she lies where she is. */
const wait = (game: Game, hours: number, steps = 1) => {
  let next = game;
  const from = game.at;
  for (let i = 1; i <= steps; i++) next = tick(next, facts(from + (hours * HOUR * i) / steps, game.world!, 'parked'));
  return next;
};
const surveyed = (seed = 7) => {
  const out = ok(survey(at('occator', seed), 'shallows'));
  return wait(out, (errand(out)!.until - out.at) / HOUR + 0.01);
};
const keeperOf = (game: Game, region: 'shallows' | 'splinters' = 'shallows') => rocksIn(game, region).find((id) => rockOf(id)!.n === 1)!;
const coredKeeper = (seed = 7) => {
  const out = ok(core(surveyed(seed), keeperOf(surveyed(seed))));
  return wait(out, (errand(out)!.until - out.at) / HOUR + 0.01);
};

describe('surveying a region', () => {
  it('takes a craft for some hours and nothing from the purse, and puts three rocks on the plot', () => {
    const game = at();
    const out = ok(survey(game, 'shallows'));
    expect(out.purse).toBe(game.purse);
    // The Lark goes to look, and the Wren stays home with the drill.
    expect(out.craft[0].away).toBeUndefined();
    expect(out.craft[1].away).toMatchObject({ site: 'region/shallows', task: 'survey', until: game.at + surveyHours(game, regions.shallows) * HOUR });
    expect(prospectsOf(wait(out, 1)).finds).toEqual([]);
    const back = surveyed();
    expect(errand(back)).toBeUndefined();
    expect(findsAt(back, 'ceres').map((f) => f.id).reverse()).toEqual(rocksIn(back, 'shallows').slice(0, 3));
    expect(back.log[0].text).toMatch(/^Lark One is back from The Shallows with 3 rocks on the plot: /);
    expect(back.tally.shuttleRuns).toBe(game.tally.shuttleRuns + 1);
    expect(back.tally.dug).toBe(0);
  });
  it('comes out the same however often the clock is read', () => {
    const out = ok(survey(at(), 'long-drift'));
    const [once, often] = [wait(out, 12), wait(out, 12, 97)];
    expect(often.prospects).toEqual(once.prospects);
    expect(often.craft).toEqual(once.craft);
  });
  it('goes on where the last one stopped until the region has no more', () => {
    let game = surveyed();
    expect(unseen(game, 'shallows')).toBe(3);
    game = ok(survey(game, 'shallows'));
    game = wait(game, 12);
    expect(unseen(game, 'shallows')).toBe(0);
    expect(new Set(prospectsOf(game).finds.map((f) => f.id)).size).toBe(regions.shallows.rocks);
    expect(surveyHold(game, 'shallows')).toMatch(/on the plot already/);
    expect(readGame(JSON.parse(JSON.stringify(game)))).toEqual(game);
  });
  it('sees one more with the survey sensor suite', () => {
    expect(looks(at())).toBe(3);
    const out = ok(survey({ ...at(), equipment: { suite: true } }, 'shallows'));
    expect(prospectsOf(wait(out, 12)).finds).toHaveLength(4);
  });
  it('is flown from a berth beside the region, by a craft that is in its cradle', () => {
    expect(surveyHold(at('highport'), 'shallows')).toMatch(/must lie at Ceres/);
    expect(surveyHold(at(), 'splinters')).toMatch(/must lie at Vesta/);
    const out = ok(survey(at(), 'shallows'));
    expect(surveyHold(out, 'long-drift')).toMatch(/One craft out at a time/);
    const wren = { ...at(), craft: at().craft.slice(0, 1) };
    expect(ok(survey(wren, 'shallows')).craft[0].away?.task).toBe('survey');
    expect(surveyHold(ok(survey(wren, 'shallows')), 'long-drift')).toBe('Wren One is out already.');
    expect(craftFor({ ...at(), craft: [] }, 'ceres', false)).toEqual({ index: -1, hold: 'She carries no craft.' });
    expect(castOffHold(out)).toBe('Lark One is out at The Shallows. Recall it first.');
  });
  it('is called off when she casts off, and nothing is put on the plot', () => {
    const out = ok(survey(at(), 'shallows'));
    const gone = tick(out, facts(out.at + 60, 'ceres', 'burning'));
    expect(errand(gone)).toBeUndefined();
    expect(prospectsOf(tick(gone, facts(gone.at + 2 * DAY, 'ceres', 'arrived'))).finds).toEqual([]);
  });
});

describe('coring a rock', () => {
  it('needs the drill, and says what is inside to within a third', () => {
    const game = surveyed();
    const id = keeperOf(game);
    expect(refusal(core({ ...game, craft: [{ kind: 'wren', name: 'Wren One' }] }, id))).toMatch(/needs a drill pack/);
    expect(refusal(core({ ...game, craft: game.craft.slice(1) }, id))).toBe('Lark One takes no drill. Send a Wren.');
    expect(refusal(core(game, rocksIn(game, 'long-drift')[0]))).toMatch(/not on the plot/);
    const back = coredKeeper();
    const site = siteOf(id)!;
    const real = trueReserve(back, site);
    expect(back.assays[id]).toMatchObject({ low: Math.round(real * 0.7), high: Math.round(real * 1.3) });
    expect(back.log[0].text).toMatch(/hydrated ore.*one piece all through/);
    expect(refusal(core(back, id))).toMatch(/has been cored/);
  });
  it('is read closer with a prospector aboard', () => {
    const game = at();
    const jorun = { id: 'jorun-keita', name: 'Jorun Keita', station: 'prospector' as const, skill: 2, wage: 9, work: 0 };
    expect(coreSpread(game)).toBe(0.3);
    expect(coreSpread({ ...game, crew: [...game.crew, jorun] })).toBe(0.1);
  });
  it('finds nothing in some, and there is nothing to file then', () => {
    let seen = false;
    for (let seed = 1; seed < 40 && !seen; seed++) {
      const game = { ...at('occator', seed) };
      const id = rocksIn(game, 'long-drift').find((rock) => !rockOf(rock)!.site);
      if (!id) continue;
      const found: Game = { ...game, prospects: { seen: { 'long-drift': 8 }, finds: [{ id, day: 0 }] } };
      const back = wait(ok(core(found, id)), 5);
      expect(back.log[0].text).toMatch(/Nothing in it but rock/);
      expect(refusal(file(back, id))).toMatch(/nothing in .* to file/);
      expect(back.assays[id]).toBeUndefined();
      seen = true;
    }
    expect(seen).toBe(true);
  });
});

describe('filing a rock', () => {
  it('asks for a core first, then a fee well under what a paper costs', () => {
    const game = surveyed();
    const id = keeperOf(game);
    expect(refusal(file(game, id))).toMatch(/see a core first/);
    const back = coredKeeper();
    const fee = fileFee(rockOf(id)!);
    expect(fee).toBeLessThan(siteOf(id)!.price * 0.3);
    const filed = ok(file(back, id));
    expect(filed.purse).toBe(back.purse - fee);
    expect(filed.deeds).toEqual([{ site: id, day: 0, at: filed.at, price: fee, taken: 0, state: 'held' }]);
    expect(refusal(file(filed, id))).toMatch(/yours already/);
    expect(refusal(file({ ...back, purse: 10 }, id))).toMatch(/short/);
    expect(readGame(JSON.parse(JSON.stringify(filed)))).toEqual(filed);
    // From here it is a claim like any other.
    const digging = ok(dig(filed, 0, id));
    expect(digging.craft[0].away).toMatchObject({ site: id, goods: 'hydrate' });
    expect(wait(digging, 5).hold).toEqual([expect.objectContaining({ goods: 'hydrate', pods: 2 })]);
  });
  it('is done at a registrar who keeps that ring', () => {
    const back = coredKeeper();
    const id = keeperOf(back);
    const elsewhere = (town: 'highport' | 'rheasilvia' | 'pallas-freehold'): Game => ({ ...back, call: { ...back.call!, town } });
    expect(refusal(file(elsewhere('highport'), id))).toMatch(/at a claims office/);
    expect(refusal(file(elsewhere('rheasilvia'), id))).toMatch(/keeps the deep belt/);
    expect(refusal(file(elsewhere('pallas-freehold'), id))).toMatch(/keeps no record/);
  });
});
