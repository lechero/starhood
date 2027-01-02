import { readFileSync, statSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { alerts, buyVi, register, startLine, transfer } from './company';
import { companyStep, offerTip } from './company-advice';
import { settleCompany } from './company-clock';
import { isSoft, pageAbout, pressing } from './company-views';
import { newGame } from './game';
import { ownerIds } from './owners';
import { sign } from './powers-contracts';
import { mark, powersOf, withPowers } from './powers-standing';
import type { Contract } from './powers-types';
import { canCarry } from './powers-lanes';
import { favourRows, houseRows, memberRowsOf, sheetRows } from './powers-tables';
import { contractView, envoyPictures, movesSay, openOffers, othersAt, powerCalls, powerRows, powerSheet, powersWord, powerView, rivalViews } from './powers-views';
import { allCallers, MOST_RIVALS, rivalCallers } from './rival-callers';
import { rivalsOf } from './rivals';
import { regionIds, rockOf, rocksIn } from './rocks';
import { DAY, townIds, type Deed, type Did, type Game } from './types';

const START = 203 * DAY;
const ok = (d: Did) => { if ('no' in d) throw new Error(d.no); return d.game; };
function rock() {
  for (let seed = 1; seed < 400; seed++) {
    const game = newGame(seed, 2_461_400.5);
    for (const region of regionIds.slice(0, 3)) for (const id of rocksIn(game, region)) { const r = rockOf(id); if (r?.solid && r.site?.ore === 'iron-nickel') return { game, id }; }
  }
  throw new Error('no such rock');
}
const { game: fresh, id: site } = rock();
const deed: Deed = { site, day: 190, price: 2_000, taken: 0, state: 'held', outpost: { ready: START - 20 * DAY, pods: 0, at: START, works: ['drill'], seen: 99 } };
const captain: Game = { ...fresh, at: START, purse: 20_000, inPort: true, world: 'ceres', deeds: [deed], call: { town: 'occator', since: START, berthPaid: true, rounds: 0 }, tally: { ...fresh.tally, visited: ['highport', 'shackleton', 'phobos-yard', 'occator'] } };
const plain = ok(transfer(ok(buyVi(ok(register(captain, 'Norgate & Niece')))), 8_000));
const run = (game: Game, days: number) => settleCompany({ ...game, at: game.at + days * DAY });
const offer = (change: Partial<Contract> = {}): Contract => ({ id: 'contract/1/mars-commonwealth', of: 'mars-commonwealth', kind: 'supply', title: '100 pods of metals for Phobos Yard', town: 'phobos-yard', goods: 'metals', want: 100, days: 200, each: 40, prize: 5_000, open: START + 30 * DAY, ...change });
const offered = withPowers(run(plain, 0), { ...powersOf(run(plain, 0)), offers: [offer()], signed: [] });

describe('what the page about the powers shows', () => {
  test('two pictures of everybody who speaks, small enough for a card', () => {
    const files = envoyPictures();
    expect(new Set(files).size).toBe(2 * (ownerIds.length + 3));
    for (const file of files) expect(statSync('public' + file).size, file).toBeLessThan(file.includes('-small') ? 20_000 : 60_000);
  });
  test('a sheet and a standing for each of them, also before there is a company', () => {
    for (const id of ownerIds) {
      expect(powerSheet(id).name.length).toBeGreaterThan(3);
      expect(movesSay(id).length, id).toBeGreaterThan(10);
      for (const game of [captain, plain]) expect(powerView(game, id)).toBeTruthy();
    }
    expect(powerRows(captain)).toHaveLength(ownerIds.length);
    expect(powerCalls(captain)).toEqual([]);
    expect(powersWord(captain)).toMatch(/as soon as there is an us/);
  });
  test('a reason is shown with its points, the last one first', () => {
    const game = mark(mark(plain, 'halden', -4, 'We dig on its ground', START), 'halden', 6, 'We brought it pumps', START + DAY);
    const view = JSON.stringify(powerView(game, 'halden'));
    expect(view.indexOf('We brought it pumps')).toBeGreaterThan(0);
    expect(view.indexOf('We brought it pumps')).toBeLessThan(view.indexOf('We dig on its ground'));
  });
  test('an offer whose days are up is not shown, though the week is not over', () => {
    const days = (n: number) => ({ ...offered, at: offered.powers!.offers[0].open + n * DAY });
    expect(openOffers(days(0))).toHaveLength(1);
    expect(openOffers(days(0.1))).toHaveLength(0);
    expect(powerCalls(days(0.1)).some((call) => call.id.startsWith('offer/'))).toBe(false);
  });
  test('an offer is news, and never an alarm or the next step', () => {
    const list = alerts(offered), one = list.find((a) => a.id.startsWith('offer/'))!;
    expect(one.text).toMatch(/^The Commonwealth offers a contract worth 9,000 cr/);
    expect(isSoft(one)).toBe(true);
    expect(pressing(list).some((a) => a.id === one.id)).toBe(false);
    expect(companyStep(offered)?.page).not.toBe('powers');
    expect(offerTip(offered, '')).toMatchObject({ page: 'powers', about: offer().id });
    expect(offerTip(offered, offer().id)).toBeUndefined();
    expect(['power/selene', 'rival/roke', offer().id].map((about) => pageAbout(plain, about))).toEqual(['powers', 'powers', 'powers']);
  });
  test('a contract that nothing of ours works on says what is missing, until a line does it', () => {
    const signed = ok(sign(offered, offer().id)), c = powersOf(signed).signed[0];
    expect(canCarry(signed, c)).toBe('No ship of ours calls at Phobos Yard.');
    expect(powerCalls(signed)[0]).toMatchObject({ id: 'stuck/' + c.id });
    const wrong = ok(startLine(signed, 'ship/auntie-vi', [{ at: 'occator', loads: ['food'] }, { at: 'phobos-yard', loads: [] }]));
    expect(canCarry(wrong, c)).toMatch(/loads metals/);
    const right = ok(startLine(signed, 'ship/auntie-vi', [{ at: 'highport', loads: ['metals'] }, { at: 'phobos-yard', loads: [] }]));
    expect(canCarry(right, c)).toBeUndefined();
    const late = { ...right, at: c.signed! + (c.days - 12) * DAY };
    expect(powerCalls(late)[0].text).toMatch(/12 days left, and 100 to go/);
    expect(companyStep(late)?.page).toBe('powers');
    expect(contractView(signed, c)).toBeTruthy();
  });
});

describe('the other companies, as they are seen', () => {
  const game = run(plain, 40);
  test('each has a card, and a word where it sells', () => {
    expect(rivalViews(game)).toHaveLength(rivalsOf(game).length);
    expect(townIds.some((town) => othersAt(game, town).length > 0)).toBe(true);
  });
  test('a few ships in their own paint, and one list for as long as nobody comes or goes', () => {
    let seen = 0;
    for (const world of ['ceres', 'mars', 'earth', 'moon']) for (let day = 0; day < 120; day += 3) {
      const t = game.at + day * DAY, list = rivalCallers(game, world, t);
      expect(list.length).toBeLessThanOrEqual(MOST_RIVALS);
      for (const ship of list) { seen++; expect(ship.coat).toBeGreaterThan(0); expect(ship.house).toBeTruthy(); expect(ship.id).toMatch(/^rival\//); }
      expect(rivalCallers(game, world, t + 60)).toBe(list);
    }
    expect(seen).toBeGreaterThan(20);
    const ours = [{ id: 'a', name: 'A', hull: 'mule', sound: 90 }] as const, theirs = rivalCallers(game, 'ceres', game.at);
    expect(allCallers(ours, [], 'ceres')).toBe(ours);
    if (theirs.length) expect(allCallers(ours, theirs, 'ceres')).toBe(allCallers(ours, theirs, 'ceres'));
  });
});

test('the tables in docs/POWERS.md are the rules', () => {
  const doc = readFileSync('docs/POWERS.md', 'utf8');
  for (const row of [...sheetRows(), ...favourRows(), ...memberRowsOf(), ...houseRows()]) expect(doc, row).toContain(row);
});
