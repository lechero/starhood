import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { marks, stepsOf, worked } from './engine-marks';
import { engineCounsel, goodsWords, markChanges } from './engine-words';
import { engineAt, engineIn, engineList, engines, lit, markOf } from './engines';
import { engineOutlook, markOutlook, withMark } from './forecast';
import { massOf } from './game';
import { plantGoods, stow } from './goods';
import { markRows } from './guide';
import { iceHold, icePods, feedTorch, setPlain } from './torch';
import { goodsIn } from './rooms';
import { readGame } from './save';
import { lying, ok } from './test-kit';
import { engineIds, HOUR, type EngineId, type Game } from './types';
import { sheet } from './upgrades';
import { engineOffer, fitEngine, markOffer, workUp } from './yard';

const wearing = (id: EngineId, more: Partial<Game> = {}): Game => ({ ...lying('highport'), purse: 400_000, engines: { fitted: id, owned: [...new Set(['twins', id] as const)] }, ...more });
/** With everything in the hold that the next step asks for. */
const ready = (game: Game): Game => {
  const { mark } = markOffer(game, { yard: 3 })!;
  return { ...game, upgrades: { ...game.upgrades, hold: 3 }, hold: goodsIn(mark.goods).reduce((hold, goods) => stow(hold, goods, mark.goods[goods]!, 0), [] as Game['hold']) };
};

describe('the steps of an engine', () => {
  it('are two or three for each of the first five, made of what only our own plants make', () => {
    for (const id of engineIds) expect(stepsOf(id), id).toBe(id === 'bonfire' ? 0 : id === 'twins' || id === 'torch' ? 2 : 3);
    for (const steps of Object.values(marks)) for (const mark of steps) {
      expect(goodsIn(mark.goods).length, mark.name).toBeGreaterThan(0);
      for (const goods of goodsIn(mark.goods)) expect(plantGoods, mark.name).toContain(goods);
    }
  });
  it('make an engine better at what it is for and worse at nothing', () => {
    for (const { id } of engineList) for (let n = 1; n <= stepsOf(id); n++) {
      const [was, is] = [engineAt(id, n - 1), engineAt(id, n)];
      for (const more of ['gives', 'pace', 'g'] as const) expect(is[more], id + n).toBeGreaterThanOrEqual(was[more]);
      for (const less of ['heat', 'wear'] as const) expect(is[less], id + n).toBeLessThanOrEqual(was[less]);
      expect(markChanges(was, is).length, id + n).toBeGreaterThan(0);
      expect(is.mass).toBeGreaterThan(was.mass);
    }
  });
  it('never turn one engine into another', () => {
    const top = (id: EngineId) => engineAt(id, stepsOf(id));
    // The Hotfoot stays the quickest that burns what every harbour sells, and slower than the Torch. The Lantern stays the thriftiest of them.
    expect(top('hotfoot').pace).toBeLessThan(engines.torch.pace);
    for (const id of ['twins', 'lantern', 'hush'] as const) expect(top(id).pace).toBeLessThan(engines.hotfoot.pace);
    for (const id of ['twins', 'hotfoot', 'hush'] as const) expect(top(id).gives).toBeLessThan(engines.lantern.gives);
    for (const id of ['twins', 'lantern', 'hotfoot', 'torch'] as const) expect(top(id).heat).toBeGreaterThan(engines.hush.heat);
    expect(top('torch').pace).toBeLessThan(engines.bonfire.pace);
  });
  it('fly her as the card says', () => {
    const game = wearing('lantern'), better = withMark(withMark(game));
    expect(engineIn(better)).toMatchObject({ name: 'Lantern', gives: marks.lantern![1].to.gives, wear: marks.lantern![1].to.wear });
    expect(massOf(better).trim!).toBeGreaterThan(massOf(game).trim!);
    expect(sheet(better).dryKg - sheet(game).dryKg).toBe(marks.lantern![0].mass + marks.lantern![1].mass);
    expect(markOutlook(game, 'highport').line).toMatch(/less/);
    expect(sheet(withMark(withMark(withMark(wearing('hotfoot'))))).plume.rating).toBeGreaterThan(sheet(wearing('hotfoot')).plume.rating);
    expect(worked(engines.hush, 0)).toBe(engines.hush);
  });
  it('makes a pod last longer in the Torch', () => {
    const game = withMark(wearing('torch', { hold: [{ goods: 'deuterium', pods: 2, cost: 0 }] }));
    expect(icePods(game, 17_500)).toBe(1);
    expect(icePods(wearing('torch', { hold: game.hold }), 17_500)).toBe(2);
  });
});

describe('the yard works it up', () => {
  it('for our own goods, credits and days on the slip', () => {
    const game = ready(wearing('lantern')), { mark } = markOffer(game, { yard: 3 })!;
    const after = ok(workUp(game, 'highport'));
    expect(markOf(after)).toBe(1);
    expect(after.hold).toEqual([]);
    expect(game.purse - after.purse).toBe(mark.price);
    expect(after.busy!.until - game.at).toBe(mark.hours * HOUR);
    expect(after.tally.refits).toBe(game.tally.refits + 1);
    expect(markOffer(after, { yard: 3 })).toMatchObject({ done: 1, of: 3, mark: marks.lantern![1] });
  });
  it('says what is missing, and where the last step is done', () => {
    expect(markOffer(wearing('lantern'), { yard: 3 })!.hold).toMatch(/6 hard alloy.*We have 0/);
    expect(workUp(wearing('lantern'), 'highport')).toHaveProperty('no');
    const twice = ready(withMark(withMark(wearing('lantern'))));
    expect(markOffer(twice, { yard: 2 })!.hold).toMatch(/Highport or Phobos/);
    expect(markOffer(twice, { yard: 3 })!.hold).toBeUndefined();
    expect(markOffer(withMark(twice), { yard: 3 })).toBeUndefined();
    expect(markOffer(wearing('bonfire'), { yard: 3 })).toBeUndefined();
    expect(workUp(wearing('bonfire'), 'highport')).toHaveProperty('no');
  });
  it('keeps what was done to an engine while another one hangs there', () => {
    const game = withMark(wearing('lantern', { engines: { fitted: 'lantern', owned: ['twins', 'lantern', 'hush'] } }));
    const back = ok(fitEngine(ok(fitEngine(game, 'highport', 'hush')), 'highport', 'lantern'));
    expect(markOf(back)).toBe(1);
    expect(markOf(back, 'hush')).toBe(0);
  });
  it('is what Pip advises when we carry what it takes, and Pip names the goods when we do not', () => {
    const game = ready(wearing('lantern'));
    expect(engineCounsel({ ...game, purse: 20_000 }, 'highport')).toMatchObject({ pick: 'lantern', text: expect.stringContaining('hard nozzles') });
    expect(engineCounsel(wearing('lantern', { purse: 20_000 }), 'highport').text).toContain(goodsWords(marks.lantern![0].goods));
    expect(engineCounsel(wearing('twins', { purse: 4_000 }), 'highport').text).not.toMatch(/alloy/);
  });
  it('has a row in the guide for every step', () => {
    const guide = readFileSync('docs/UNCHARTED.md', 'utf8');
    for (const row of markRows()) expect(guide, row).toContain(row);
  });
});

describe('the Bonfire', () => {
  const pod = { goods: 'helium3', pods: 3, cost: 0 } as const;
  it('is for a house with a concern to run, and takes our alloy and our sections', () => {
    const house: Game = { ...wearing('torch'), upgrades: { hold: 3 }, company: { name: 'X', founded: 0, account: 0, lines: [], books: [] } as unknown as Game['company'] };
    expect(engineOffer(wearing('torch'), { yard: 3 }, 'bonfire').hold).toMatch(/“A concern”.*not in it/);
    expect(engineOffer(house, { yard: 2 }, 'bonfire').hold).toMatch(/Highport or Phobos/);
    expect(engineOffer({ ...house, purse: 100_000 }, { yard: 3 }, 'bonfire').hold).toMatch(/We are “A house”/);
    expect(engineOffer(house, { yard: 3 }, 'bonfire').hold).toMatch(/20 hard alloy and 8 hull sections/);
    const fitted = ok(fitEngine({ ...house, hold: stow(stow([], 'alloy', 21, 0), 'sections', 8, 0) }, 'highport', 'bonfire'));
    expect(fitted.hold).toEqual([{ goods: 'alloy', pods: 1, cost: 0 }]);
    expect(house.purse - fitted.purse).toBe(engines.bonfire.price);
  });
  it('flies before anybody can buy helium-3, and is another engine with it', () => {
    const plain = wearing('bonfire', { hold: [] }), fed = wearing('bonfire', { hold: [pod] });
    expect([lit(plain), lit(fed), lit(setPlain(fed, true))]).toEqual([false, true, false]);
    expect(massOf(plain).pace).toBe(engines.bonfire.feed!.plain.pace);
    expect(massOf(fed).pace).toBe(engines.bonfire.pace);
    expect(iceHold(plain, 40_000)).toBeUndefined();
    expect(iceHold(fed, 40_000)).toMatch(/Bonfire wants 4 pods of helium-3.*we have 3/);
    const flown = feedTorch(fed, 15_000);
    expect(flown.hold).toEqual([{ ...pod, pods: 1 }]);
    expect(flown.engines!.burnt).toBe(5_000);
    // Even plain it is no step back from the pair she was built with.
    for (const key of ['gives', 'pace'] as const) expect(engines.bonfire.feed!.plain[key]).toBeGreaterThan(1);
  });
  it('does not burn what is left of the other one’s pod', () => {
    const torch = feedTorch(wearing('torch', { engines: { fitted: 'torch', owned: ['twins', 'torch', 'bonfire'] }, hold: [{ goods: 'deuterium', pods: 1, cost: 0 }] }), 5_000);
    expect(torch.engines!.burnt).toBe(5_000);
    expect(ok(fitEngine(torch, 'highport', 'bonfire')).engines!.burnt).toBeUndefined();
    // With one of them only, a pod that is open waits in the yard with the engine.
    const only = { ...torch, engines: { ...torch.engines!, owned: ['twins', 'torch'] as EngineId[] } };
    expect(ok(fitEngine(only, 'highport', 'twins')).engines!.burnt).toBe(5_000);
  });
  it('is judged by what it does here and now: no port that deals in helium-3, no days saved by it', () => {
    expect(engineOutlook(wearing('twins'), 'highport', 'bonfire').line).toMatch(/Ceres in/);
  });
});

it('opens a save from before the steps, and keeps them in one from after', () => {
  const old = JSON.parse(JSON.stringify(wearing('hotfoot')));
  expect(old.engines).not.toHaveProperty('marks');
  expect(readGame(old)).toEqual(old);
  expect(markOf(readGame(old)!)).toBe(0);
  for (const game of [withMark(wearing('hotfoot')), withMark(wearing('twins')), wearing('bonfire', { hold: [{ goods: 'helium3', pods: 2, cost: 0 }] })]) {
    const plain = JSON.parse(JSON.stringify(game));
    expect(readGame(plain)).toEqual(plain);
  }
  // More steps than there are is as far as it goes.
  expect(engineIn(wearing('twins', { engines: { fitted: 'twins', owned: ['twins'], marks: { twins: 9 } } }))).toEqual(engineAt('twins', 2));
});
