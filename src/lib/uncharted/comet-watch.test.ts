import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { comets, fallDays } from '../flight/comets';
import { allComets, cometOf, daysFrom, lostBy, shows, stopSpeed, sunAu } from './comet-path';
import { mooredAs, mooredNumber, nucleus } from './comet-rocks';
import { answerGang, callGang, cometLog, cometRows, cometState, cutComet, gangDays, gangHold, mishap, moorId, ownedBy, pickedUp, postHold, rivalOf, routesFor, sendGang, sendPost, settleComets, stopComet, stopSheet, GANG_PRICE, MET_DAYS } from './comet-watch';
import { newGame } from './game';
import { placeAu } from './legs';
import { raiseRig, rigHold } from './bases';
import { bayHold, galleryFor } from './bays';
import { deepShare, rockOf, rocksIn, shareOf } from './rocks';
import { stow } from './goods';
import { RIG } from './rooms';
import { readGame } from './save';
import { cometTable, farRows } from './guide';
import { DAY, mishapIds, type Did, type Game } from './types';

const BEGIN = 2_461_400.5;
const ok = (d: Did) => { if ('no' in d) throw new Error(d.no); return d.game; };
const firm = (seed = 7, at = 0, account = 900_000): Game => ({ ...newGame(seed, BEGIN), at: at * DAY, company: { name: 'Fuentes & Aunt', since: 0, account, day: at, lines: [], weeks: [], news: [], made: 0 } });
const on = (game: Game, day: number) => settleComets({ ...game, at: day * DAY }, game.at);
const first = cometOf('comet-1')!;

describe('the way a comet falls', () => {
  test('agrees with the chart to a part in a thousand', () => {
    for (const comet of allComets) for (const day of [0, 400, 1_500, 3_000]) {
      const far = Math.hypot(...placeAu(comet.id, BEGIN + day));
      expect(Math.abs(sunAu(comet, BEGIN + day) / far - 1), comet.id).toBeLessThan(1e-3);
    }
  });
  test('takes the days that Barker’s equation gives for one from the Oort cloud', () => {
    for (const comet of comets.filter((c) => !c.real)) for (const au of [5.5, 12]) expect(Math.abs(daysFrom(comet, au) / fallDays(au, comet.q) - 1)).toBeLessThan(0.02);
  });
  test('the known ones are where they were measured: Encke by the Sun in February 2027, and 67P in April 2028', () => {
    expect(sunAu(cometOf('encke')!, 2_461_446.7)).toBeCloseTo(0.339, 2);
    expect(sunAu(cometOf('churyumov')!, 2_461_871.1)).toBeCloseTo(1.213, 2);
    expect(Math.min(...Array.from({ length: 200 }, (_, i) => sunAu(cometOf('bernardinelli')!, 2_462_600 + i * 5)))).toBeCloseTo(10.96, 1);
  });
  test('one that runs with the planets is cheap to stop, and one against them is not', () => {
    const speed = (id: string) => stopSpeed(cometOf(id)!, 'straight');
    expect(speed('comet-5')).toBeLessThan(11);
    expect(speed('comet-10')).toBeGreaterThan(35);
    for (const comet of comets) for (const route of ['straight', 'sun'] as const) {
      const steam = lostBy(comet, route, 'steam'), torch = lostBy(comet, route, 'torch');
      expect(torch).toBeLessThan(steam);
      expect(torch).toBeGreaterThan(0);
      expect(steam).toBeLessThan(0.96);
    }
  });
});

describe('what is left of it', () => {
  test('decides what the deep ground gives', () => {
    const [whole, torch, steam] = [0, 0.27, 0.64].map((lost) => deepShare(moorId({ seed: 7 }, 'comet-3', 'ceres', lost), 'comet-ice'));
    expect(whole).toBe(shareOf('comet-ice'));
    expect(torch / whole).toBeGreaterThan(0.65);
    expect(steam / torch).toBeLessThan(0.65);
    const plain = rocksIn(newGame(7, BEGIN), 'kuiper-step-a')[0];
    expect(deepShare(plain, 'nitrogen')).toBe(shareOf('nitrogen'));
  });
});

describe('the guide', () => {
  test('has the places past Neptune and the comets as the rules have them', () => {
    const guide = readFileSync('docs/UNCHARTED.md', 'utf8');
    for (const row of [...farRows(), ...cometTable()]) expect(guide, row).toContain(row);
  });
});

describe('a nucleus', () => {
  test('is the same where it falls and where it lies, less what was boiled away', () => {
    for (const seed of [1, 2, 3]) for (const comet of comets.filter((c) => !c.real)) {
      const game = { seed }, here = rockOf(moorId(game, comet.id, 'ceres', 0.4))!;
      expect(here.name).toBe(comet.name);
      expect(here.metres).toBeLessThan(kernelOf(seed, comet.id).metres);
      expect(here.site!.ore).toBe('comet-ice');
    }
  });
  test('says in its number what it was and what is left of it', () => {
    for (const comet of comets) for (const lost of [0, 0.23, 0.61, 0.9]) {
      const n = mooredNumber(comet.id, lost);
      expect(n).toBeLessThan(100);
      expect(mooredAs(n).comet).toBe(comet.id);
      expect(Math.abs(mooredAs(n).lost - lost)).toBeLessThan(0.11);
    }
  });
});
const kernelOf = (seed: number, comet: string) => { const key = moorId({ seed }, 'comet-1', 'ceres', 0).split('/')[2]; return nucleus({ key, comet: comet as never })!; };

describe('who knows of it', () => {
  test('everybody sees it some months before it is by the Sun, and a post hears it years before', () => {
    const game = firm();
    const [from, until] = shows(first, first.nearest);
    expect(first.nearest - from).toBeGreaterThan(300);
    expect(cometState(game, first, (from - BEGIN - 2) * DAY)).toBe('hidden');
    expect(cometState(game, first, (from - BEGIN + 2) * DAY)).toBe('seen');
    expect(cometState(game, first, (until - BEGIN + 2) * DAY)).toBe('hidden');
    const third = cometOf('comet-4')!, listening = ok(sendPost(game, third.part));
    const heard = pickedUp(listening, third) / DAY;
    expect(heard).toBeLessThan(shows(third, third.nearest)[0] - BEGIN - 600);
    expect(cometState(listening, third, (heard + 1) * DAY)).toBe('heard');
    expect(cometState(game, third, (heard + 1) * DAY)).toBe('hidden');
  });
  test('a second post hears further, and there is no third', () => {
    let game = firm();
    const part = cometOf('comet-8')!.part;
    game = ok(sendPost(game, part));
    const one = pickedUp(game, cometOf('comet-8')!);
    game = ok(sendPost(game, part));
    expect(pickedUp(game, cometOf('comet-8')!)).toBeLessThan(one - 1_000 * DAY);
    expect(postHold(game, part)).toContain('Two posts');
  });
  test('Encke is on the chart on the first day, and a captain who has never looked up is told nothing', () => {
    const game = newGame(3, BEGIN);
    expect(cometRows(game).map((r) => r.comet.id)).toContain('encke');
    expect(on(game, 500).log).toEqual(game.log);
  });
  test('somebody else files a fresh one in the end, unless it is ours by then', () => {
    const game = firm(), rival = rivalOf(game, first)!;
    expect(ownedBy(game, first, rival.at - 1)).toBeUndefined();
    expect(ownedBy(game, first, rival.at + 1)).toBe(rival.owner);
    expect(rivalOf(game, cometOf('encke')!)).toBeUndefined();
  });
});

describe('a gang', () => {
  const away = (seed = 7, at = 80) => ok(sendGang(firm(seed, at), 'comet-1'));
  const met = (seed = 7) => { const game = away(seed); return on(game, Math.ceil(cometLog(game).chase!.due / DAY)); };
  test('costs the company, and stands on the ice after the days of the real way there', () => {
    const game = away();
    expect(game.company!.account).toBe(900_000 - GANG_PRICE);
    expect(cometLog(game).chase!.due / DAY - 80).toBeCloseTo(gangDays(firm(7, 80), first), 5);
    expect(gangHold(game, 'comet-1')).toContain('already');
    expect(cometLog(met()).chase!.step).toBe('met');
  });
  test('is not sent after an old one, after the largest there is, or too late', () => {
    expect(gangHold(firm(7, 10), 'encke')).toContain('little left');
    expect(gangHold(firm(7, 10), 'bernardinelli')).toContain('Saturn');
    expect(gangHold(firm(7, 900), 'comet-1')).toMatch(/on its way out|name on/);
    expect(gangHold(newGame(7, BEGIN), 'encke')).toContain('company');
  });
  test('is told how and where, and what arrives is a rock of ours that takes a rig', () => {
    const game = met(), plan = { engine: 'steam', route: routesFor(game)[0], place: 'ceres' } as const;
    const steam = stopSheet(game, plan)!, torch = stopSheet(game, { ...plan, engine: 'torch' })!;
    expect(torch.lost).toBeLessThan(steam.lost);
    expect(torch.cost).toBeGreaterThan(steam.cost);
    let next = ok(stopComet(game, plan));
    for (let day = Math.floor(next.at / DAY); cometLog(next).chase && day < 4_000; day += 5) next = on(next, day);
    expect(next.deeds).toHaveLength(1);
    const rock = rockOf(next.deeds[0].site)!;
    expect(rock.name).toBe('Comet Adeyemi');
    expect(galleryFor(rock.metres)).toBeGreaterThan(8);
    expect(cometLog(next).stopped).toBe(1);
    expect(cometRows(next).some((r) => r.comet.id === 'comet-1')).toBe(false);
    const there = { ...next, inPort: true, world: 'ceres', hold: Object.entries(RIG).reduce((hold, [goods, pods]) => stow(hold, goods as never, pods), next.hold) } as Game;
    expect(rigHold(there, rock.id)).toBeUndefined();
    expect(ok(raiseRig(there, rock.id)).deeds[0].outpost).toBeTruthy();
    expect(bayHold(there, rock.id, 'reactor')).toContain('shaft');
  });
  test('ends the same in one long skip and in many short ones', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      let start = met(seed);
      if (cometLog(start).chase!.owner) continue;
      start = ok(stopComet(start, { engine: 'steam', route: routesFor(start)[0], place: 'ahead-60' }));
      const long = on(start, 1_600);
      let short = start;
      for (let day = Math.floor(start.at / DAY) + 1; day <= 1_600; day++) short = on(short, day);
      expect({ ...short, at: 0 }).toEqual({ ...long, at: 0 });
    }
  });
  test('cuts what it can carry and comes home when nobody answers', () => {
    const game = met(), later = on(game, game.at / DAY + MET_DAYS + 1);
    expect(cometLog(later).chase).toBeUndefined();
    if (!cometLog(game).chase!.owner) expect(later.company!.account).toBeGreaterThan(game.company!.account);
    expect('game' in cutComet(game)).toBe(!cometLog(game).chase!.owner);
    expect('game' in callGang(game)).toBe(true);
  });
  test('every mishap has two answers, and each does what it says', () => {
    const base = ok(stopComet(met(), { engine: 'steam', route: 'straight', place: 'ceres' }));
    for (const id of mishapIds) for (const pick of [0, 1] as const) {
      const asked: Game = { ...base, comets: { ...base.comets!, chase: { ...base.comets!.chase!, ask: { id, until: base.at + 10 * DAY } } } };
      const text = mishap(asked, id).ways[pick].does, next = ok(answerGang(asked, pick)), was = asked.comets!.chase!, is = next.comets!.chase;
      const days = /(\d+) days more/.exec(text), money = /([\d,]+) cr/.exec(text);
      if (days) expect(is!.due - was.due).toBe(Number(days[1]) * DAY);
      if (money) expect(Math.abs(next.company!.account - asked.company!.account)).toBe(Number(money[1].replaceAll(',', '')));
      if (id === 'offer' && pick) expect(is).toBeUndefined();
      else expect(is!.ask).toBeUndefined();
    }
  });
});

test('the save keeps all of it, and a save from before it opens', () => {
  const game = ok(sendGang(ok(sendPost(firm(7, 80), 'dragon')), 'comet-1'));
  expect(readGame(JSON.parse(JSON.stringify(game)))).toEqual(game);
  const { comets: _, ...old } = game;
  expect(readGame(JSON.parse(JSON.stringify(old)))?.comets).toBeUndefined();
});
