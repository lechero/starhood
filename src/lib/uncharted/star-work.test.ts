import { describe, expect, it } from 'vitest';
import { LY_AU } from '../astro/constants';
import { alerts } from './company';
import { settleCompany } from './company-clock';
import { newGame } from './game';
import { jobLeft, starStop, beginKeel, beginMirror, beginProbe, fileOf, giveStars, jobKit, keepWorld, lookAt, lookCloser, lookDays, lookHold, mirrorsUp, ownProbeAt, planetsAt, probeFar, probeStars, seesTo, starBook, starDay, starTakes, starsOpen, tellAll, tellPays, undecided } from './star-work';
import { ground, mild, nearStar, nearStars } from './star-data';
import { goodsIn } from './rooms';
import { readGame } from './save';
import { DAY, type Did, type Game } from './types';

const rich = (): Game => { const game = { ...newGame(), seed: 1 }; return { ...game, company: { name: 'Us', since: game.at, account: 2_000_000, day: Math.floor(game.at / DAY), lines: [], weeks: [], news: [], made: 0 } }; };
const go = (d: Did): Game => { if ('no' in d) throw new Error(d.no); return d.game; };
/** All the pods a job wants, as if a line had brought them. */
const filled = (game: Game) => goodsIn(jobKit(starBook(game).job!)).reduce((g, goods) => starTakes(g, goods, 999).game, game);
const on = (game: Game, days: number) => settleCompany({ ...game, at: game.at + days * DAY });
const glass = (at: ('home' | 'belt' | 'deep')[]) => on(at.reduce((g, site) => filled(go(beginMirror(g, site))), rich()), 111);
const until = (game: Game) => on(game, (starBook(game).look!.until - game.at) / DAY + 1);

describe('the Far Glass', () => {
  it('is out of the way until the company is a concern', () => {
    expect(starsOpen(rich(), 2)).toBe(false);
    expect(starsOpen(rich(), 3)).toBe(true);
    expect(starsOpen({ company: undefined }, 4)).toBe(false);
    expect(alerts({ ...rich(), company: { ...rich().company!, account: 1000 } }).some((a) => a.kind === 'star')).toBe(false);
  });
  it('sees farther the farther apart its mirrors hang, and needs two', () => {
    expect(seesTo([{ at: 'deep' }])).toBe(0);
    expect(seesTo([{ at: 'home' }, { at: 'home' }])).toBeGreaterThan(4.3);
    expect(seesTo([{ at: 'belt' }, { at: 'home' }])).toBeGreaterThan(seesTo([{ at: 'home' }, { at: 'home' }]));
    expect(seesTo([{ at: 'deep' }, { at: 'deep' }])).toBeGreaterThan(Math.max(...nearStars.map((s) => s.ly)));
  });
  it('waits for its goods, and then for the way to its place', () => {
    let game = go(beginMirror(rich(), 'belt'));
    expect(game.company!.account).toBe(2_000_000 - 21_000);
    expect('no' in beginMirror(game, 'home')).toBe(true);
    expect(jobLeft(game, 'sheet')).toBe(10);
    game = filled(game);
    expect(starBook(game).job).toBeUndefined();
    expect(mirrorsUp(game)).toHaveLength(0);
    expect(starStop(game, game.at)?.label).toBe('A mirror is in its place');
    expect(mirrorsUp(on(game, 46))).toHaveLength(1);
    expect(lookHold(on(game, 46), nearStars[0])).toBeTruthy();
  });
  it('takes pods from the hold at Highport, and only what it is made of', () => {
    const game = go(beginMirror(rich(), 'home'));
    const loaded: Game = { ...game, call: { town: 'highport', since: game.at, berthPaid: true, rounds: 0 }, hold: [{ goods: 'sheet', pods: 14, cost: 1400 }, { goods: 'food', pods: 3, cost: 9 }] };
    const after = go(giveStars(loaded));
    expect(after.hold).toEqual([{ goods: 'sheet', pods: 4, cost: 400 }, { goods: 'food', pods: 3, cost: 9 }]);
    expect('no' in giveStars({ ...loaded, call: undefined })).toBe(true);
  });
  it('is faster with more mirrors', () => {
    const star = nearStar('tau-ceti')!;
    expect(lookDays(star, 0, 4)).toBe(Math.ceil(lookDays(star, 0, 2) / 2));
  });
});

describe('what it finds', () => {
  it('leaves the planets that are known as they are, and marks its own', () => {
    for (const star of nearStars) {
      const list = planetsAt(7, star);
      if (star.planets.length) expect(list).toBe(star.planets);
      else for (const p of list) { expect(p.ours).toBe(true); expect(p.au).toBeGreaterThan(0); expect(Number.isFinite(p.tempK + p.days + p.radius + p.earths)).toBe(true); }
      expect(planetsAt(7, star)).toEqual(list);
    }
  });
  it('comes to a world with air within a few looks, whatever the seed', () => {
    const tries: number[] = [];
    for (let seed = 1; seed <= 60; seed++) {
      let game: Game = { ...glass(['home', 'belt', 'belt', 'home']), seed }, n = 0;
      const goals = nearStars.filter((s) => !lookHold(game, s)).sort((a, b) => Number(b.planets.some((p) => mild(p) && ground(p))) - Number(a.planets.some((p) => mild(p) && ground(p))) || a.ly - b.ly);
      for (const star of goals) {
        game = until(go(lookAt(game, star.id))); n++;
        const at = planetsAt(seed, star).findIndex((p) => mild(p) && ground(p));
        if (at < 0) continue;
        game = until(go(lookCloser(game, star.id, at))); n++;
        if (fileOf(game, star.id)!.air === 'air') break;
      }
      expect(undecided(game)).toHaveLength(1);
      tries.push(n);
    }
    expect(Math.max(...tries)).toBeLessThanOrEqual(12);
    expect(tries.reduce((a, b) => a + b) / tries.length).toBeLessThan(5);
  });
  it('says so with news, and one long wait ends like many short ones', () => {
    const start = go(lookAt(glass(['home', 'home']), 'proxima-cen')), days = Math.ceil((starBook(start).look!.until - start.at) / DAY) + 2;
    let short = start;
    for (let i = 0; i < days; i++) short = on(short, 1);
    expect(starBook(on(start, days))).toEqual(starBook(short));
    expect(short.company!.news.some((n) => n.text.includes('Proxima Centauri'))).toBe(true);
    expect(starBook(short).look).toBeUndefined();
  });
});

describe('what comes of it', () => {
  const world = () => { const game = glass(['home', 'home']); return { ...game, stars: { ...game.stars!, known: { 'proxima-cen': { planet: 0, air: 'air' as const } } } }; };
  it('asks the captain, who tells it or keeps it', () => {
    const game = world(), told = go(tellAll(game, 'proxima-cen')), kept = go(keepWorld(game, 'proxima-cen', ' New  Hull '));
    expect(alerts(game).find((a) => a.kind === 'star')?.id).toBe('stars/proxima-cen');
    expect(told.company!.account - game.company!.account).toBe(15_000);
    expect(fileOf(told, 'proxima-cen')!.name).toBeTruthy();
    expect(tellPays(told, { air: 'air' })).toBe(7_500);
    expect(kept.company!.account).toBe(game.company!.account);
    expect(fileOf(kept, 'proxima-cen')).toMatchObject({ told: 'own', name: 'New Hull' });
    expect('no' in tellAll(kept, 'proxima-cen')).toBe(true);
    expect(probeStars(kept)).toEqual(['proxima-cen']);
  });
  it('sends a probe that passes Voyager 1 within a week, and then lays a keel', () => {
    let game = go(keepWorld(world(), 'proxima-cen', 'Aunt'));
    expect('no' in beginKeel(game, 4, 'Later')).toBe(true);
    game = filled(go(beginProbe(game, 'needle', 'proxima-cen')));
    const { probe } = starBook(game);
    expect(probeFar(probe!, game.at + 6 * DAY)).toBeGreaterThan(190);
    expect(on(game, 7).company!.news.some((n) => n.text.includes('Voyager 1'))).toBe(true);
    expect(Math.hypot(...ownProbeAt(probe!, game.at + (4.25 / 0.2) * 365.25 * DAY)) / LY_AU).toBeCloseTo(4.25, 1);
    expect('no' in beginKeel(game, 3, 'Later')).toBe(true);
    game = filled(go(beginKeel(game, 4, 'Later')));
    expect(starBook(game).keel?.name).toBe('Later');
    expect('no' in beginKeel(game, 4, 'Again')).toBe(true);
    const kept = readGame(JSON.parse(JSON.stringify(game)));
    expect(kept?.stars).toEqual(game.stars);
  });
  it('keeps a game whose star is no longer on the list, and one that never looked up', () => {
    const game = world(), { stars: _, ...old } = game;
    expect(readGame(JSON.parse(JSON.stringify({ ...game, stars: { mirrors: [], known: { nowhere: {} } } })))).toBeTruthy();
    expect(readGame(JSON.parse(JSON.stringify(old)))?.stars).toBeUndefined();
    expect(starDay(old as Game, game.at)).toBe(old);
  });
});
