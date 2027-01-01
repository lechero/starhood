import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { look, trip, siteOf } from './claims';
import {
  breakdownChance, credit, dismiss, fightPoints, growthUnit, haggle, hire, hires, jobBonus, loadingPace, looking, nextStep, officers,
  runPoints, skill, stationNames, trim, wageFor, wagesPerDay, workPace,
} from './crew';
import { desk, desks } from './desks';
import { MEND_HOURS_MOST, breakdown, castOffHold, tick } from './game';
import { quoteBuy, quoteSell } from './goods';
import { crewRows } from './guide';
import { payBerth } from './harbour';
import { loadHours } from './jobs';
import { readGame } from './save';
import { magpie } from './ship';
import { begin, byLegs, captains, cross, provision } from './sim';
import { DEC_2026, facts, lying, ok, refusal } from './test-kit';
import { DAY, berths, firstTownIds, furtherTownIds, stations, type Game, type Mate, type Station } from './types';
import { repairQuote } from './yard';

const guide = readFileSync('docs/UNCHARTED.md', 'utf8');
const mate = (station: Station, level: number, id = 'x-' + station): Mate => ({ id, name: 'Somebody', station, skill: level, wage: 9, work: 0 });
const withCrew = (game: Game, crew: Mate[]): Game => ({ ...game, crew });

describe('C1 and C2: four officers and twelve hires', () => {
  it('starts with one officer at each station, and wages of 34 cr a day', () => {
    const game = lying('highport');
    expect(game.crew.map((m) => m.station)).toEqual([...stations]);
    expect(officers.map((p) => p.name)).toEqual(['Junia Vale', 'Dov Marchetti', 'Sefa Lindqvist', 'Mirela Castellan']);
    expect(wagesPerDay(game)).toBe(34);
    for (const p of officers) expect(p.trait?.length).toBeGreaterThan(10);
  });
  it('has twelve hires, three at each port, and each of the four new berths among them', () => {
    expect(hires).toHaveLength(12);
    // Crew sign on at the first four ports. The further five have nobody looking.
    for (const town of firstTownIds) expect(hires.filter((p) => p.town === town), town).toHaveLength(3);
    for (const town of furtherTownIds) expect(looking(lying(town, 21), town), town).toEqual([]);
    for (const berth of berths) expect(hires.some((p) => p.station === berth), berth).toBe(true);
    for (const p of hires) expect(p.wage).toBe(wageFor(p.skill));
    expect(new Set([...officers, ...hires].map((p) => p.id)).size).toBe(16);
    // A shuttle pilot and a prospector can be found at or before Ceres.
    expect(hires.filter((p) => p.station === 'pilot').map((p) => p.town)).toEqual(['shackleton', 'occator']);
    expect(hires.filter((p) => p.station === 'prospector').map((p) => p.town)).toEqual(['occator', 'occator']);
  });
  it('draws who is in the bar from the save and the day: the same after a reload, two or three, only people of that port', () => {
    for (const town of firstTownIds)
      for (const day of [0, 3, 9, 40]) {
        const game = { ...lying(town, 21), at: day * DAY };
        const there = looking(game, town);
        expect(there.length).toBeGreaterThanOrEqual(2);
        expect(there.length).toBeLessThanOrEqual(3);
        expect(there.every((p) => p.town === town)).toBe(true);
        expect(looking(readGame(JSON.parse(JSON.stringify(game)))!, town)).toEqual(there);
      }
    const faces = new Set(Array.from({ length: 30 }, (_, seed) => looking(lying('highport', seed), 'highport').map((p) => p.id).join()));
    expect(faces.size).toBeGreaterThan(1);
  });
  it('signs on a hire for a berth, up to six bunks, and replaces an officer at a station', () => {
    let game = lying('occator', 2);
    const prospector = looking(game, 'occator').find((p) => p.station === 'prospector')!;
    game = ok(hire(game, 'occator', prospector.id));
    expect(game.crew).toHaveLength(5);
    expect(wagesPerDay(game)).toBe(34 + prospector.wage);
    const pilot = { ...game, at: 0 };
    const second = [0, 4, 8, 12, 16].map((d) => ({ ...pilot, at: d * DAY })).find((g) => looking(g, 'occator').some((p) => p.station === 'pilot'))!;
    const six = ok(hire(second, 'occator', 'ezekiel-moto'));
    expect(six.crew).toHaveLength(magpie.bunks);
    const other = looking(six, 'occator').find((p) => p.station === 'prospector');
    if (other) expect(refusal(hire(six, 'occator', other.id))).toMatch(/All 6 bunks are taken/);
    expect(refusal(hire(game, 'occator', 'caspian-oyelaran'))).toMatch(/Nobody of that name is looking/);
    // A hire for a station takes the officer's place, and the officer waits at that port.
    const high = [0, 4, 8, 12].map((d) => ({ ...lying('highport', 2), at: d * DAY })).find((g) => looking(g, 'highport').some((p) => p.id === 'caspian-oyelaran'))!;
    const swapped = ok(hire(high, 'highport', 'caspian-oyelaran'));
    expect(swapped.crew).toHaveLength(4);
    expect(skill(swapped, 'helm')).toBe(4);
    expect(swapped.ashore.highport).toEqual(['junia-vale']);
    expect(looking(swapped, 'highport').map((p) => p.id)).toContain('junia-vale');
  });
  it('lets somebody go with what they are owed, and they are back on that port’s list', () => {
    const game = { ...ok(hire(lying('occator', 2), 'occator', looking(lying('occator', 2), 'occator').find((p) => p.station === 'prospector')!.id)), owed: 86 };
    const who = game.crew[4];
    const gone = ok(dismiss(game, 'occator', who.id));
    expect(gone.crew).toHaveLength(4);
    expect(gone.ledger[0]).toMatchObject({ kind: 'Wages', amount: -Math.round((86 * who.wage) / (34 + who.wage)) });
    expect(gone.owed).toBeCloseTo(86 - Math.round((86 * who.wage) / (34 + who.wage)), 5);
    expect(looking(gone, 'occator').map((p) => p.id)).toContain(who.id);
    expect(looking({ ...gone, at: 30 * DAY }, 'occator').map((p) => p.id)).toContain(who.id);
    expect(looking(gone, 'highport').map((p) => p.id)).not.toContain(who.id);
    expect(refusal(dismiss({ ...game, purse: 0 }, 'occator', who.id))).toMatch(/owed first/);
    expect(refusal(dismiss(gone, 'occator', who.id))).toMatch(/not aboard/);
  });
});

describe('C3 and U14: one tested effect for each desk', () => {
  const base = lying('highport');
  const at = (station: Station, level: number) => withCrew(base, [mate(station, level)]);
  it('helm: 2% more from the drive and 4 points at getting clear for each point', () => {
    expect(trim(at('helm', 1))).toBe(1.02);
    expect(trim(at('helm', 4))).toBe(1.08);
    expect(runPoints(at('helm', 4))).toBe(16);
    // Junia's light hand is 3% on top.
    expect(trim(base)).toBe(1.07);
    expect(trim(withCrew(base, []))).toBe(0.95);
  });
  it('tactical and gunner: points in a fight', () => {
    expect(fightPoints({ ...at('tactical', 2), hull: 60, upgrades: {} }, 60)[0][1]).toBe(10);
    expect(fightPoints({ ...at('tactical', 3), hull: 60, upgrades: {} }, 60)[0][1]).toBe(18);
    expect(fightPoints({ ...at('tactical', 5), hull: 60, upgrades: {} }, 60)[0][1]).toBe(31);
    expect(fightPoints({ ...withCrew(base, []), hull: 60, upgrades: {} }, 60)).toEqual([['Nobody at Tactical: guns at half rate', -15]]);
    const gunner = fightPoints({ ...withCrew(base, [mate('tactical', 2), mate('gunner', 3)]), hull: 60, upgrades: {} }, 60);
    expect(gunner[1][1]).toBe(10);
    // Dov counts rounds when the hull is under half.
    expect(fightPoints({ ...base, hull: 20 }, 60).map(([, p]) => p)).toEqual([10, 5]);
  });
  it('operations: 1.5% on every price, 2% on every job, 10% faster loading for each point', () => {
    expect(haggle(at('operations', 2))).toBeCloseTo(0.03, 6);
    expect(jobBonus(at('operations', 2))).toBeCloseTo(0.04, 6);
    expect(loadingPace(at('operations', 2))).toBeCloseTo(1 / 1.2, 6);
    expect(loadingPace(withCrew(base, []))).toBe(1.5);
    expect(quoteBuy(at('operations', 4), 'highport', 'machinery', 1)).toBeLessThan(quoteBuy(withCrew(base, []), 'highport', 'machinery', 1)!);
    expect(quoteSell(at('operations', 4), 'highport', 'ice', 1)).toBeGreaterThan(quoteSell(withCrew(base, []), 'highport', 'ice', 1)!);
    expect(loadHours(withCrew(base, []), { pods: 20, heads: 0 })).toBe(4.5);
    expect(loadHours(at('operations', 5), { pods: 20, heads: 0 })).toBe(2);
  });
  it('engineer: 10% faster work for each point, and half the breakdowns from skill 3', () => {
    expect(workPace(at('engineer', 2))).toBeCloseTo(1 / 1.2, 6);
    expect(workPace(base, true)).toBeCloseTo((1 / 1.2) * 0.8, 6);
    expect(breakdownChance(at('engineer', 2))).toBe(0.015);
    expect(breakdownChance(at('engineer', 3))).toBe(0.0075);
    expect(repairQuote({ ...at('engineer', 5), hull: 40 }, 'highport').hours).toBeLessThan(repairQuote({ ...withCrew(base, []), hull: 40 }, 'highport').hours);
  });
  it('pilot, prospector and steward: quicker trips, a quarter more ore and a look at the ground, fares that pay more', () => {
    const haulani = siteOf('haulani-rim')!;
    const wren = { kind: 'wren' as const, name: 'Wren One', pack: 'drill' as const };
    expect(trip(base, wren, haulani)).toMatchObject({ hours: 3, pods: 2, aDay: 16 });
    expect(trip(withCrew(base, [mate('pilot', 3)]), wren, haulani).hours).toBeCloseTo(3 / 1.3, 2);
    expect(trip(withCrew(base, [mate('prospector', 2)]), wren, haulani).pods).toBe(2.5);
    const read = ok(look(withCrew(base, [mate('prospector', 2)]), 'haulani-rim'));
    expect(read.assays['haulani-rim'].high).toBeGreaterThan(read.assays['haulani-rim'].low);
    expect(ok(look(base, 'haulani-rim')).assays['haulani-rim']).toBeUndefined();
    expect(jobBonus(withCrew(base, [mate('steward', 3)]), true)).toBeCloseTo(0.12, 6);
    expect(jobBonus(withCrew(base, [mate('steward', 3)]), false)).toBe(0);
    // Short rations cost every desk a point, unless a steward is aboard.
    expect(skill({ ...base, short: true }, 'operations')).toBe(2);
    expect(skill({ ...withCrew(base, [...base.crew, mate('steward', 2)]), short: true }, 'operations')).toBe(3);
  });
  it('works with every desk empty, at skill 0, and says what that costs', () => {
    const empty = withCrew(base, []);
    for (const station of [...stations, ...berths]) {
      const d = desk(empty, station);
      expect(d).toMatchObject({ empty: true, skill: 0, who: undefined, name: stationNames[station] });
      expect(d.effect).toMatch(/^(Nobody|No) /);
      expect(skill(empty, station)).toBe(0);
    }
    expect(wagesPerDay(empty)).toBe(0);
    for (const n of [trim(empty), haggle(empty), jobBonus(empty, true), loadingPace(empty), workPace(empty), runPoints(empty), breakdownChance(empty)])
      expect(Number.isFinite(n)).toBe(true);
    // She can still be sailed: the crossing is flown with nobody aboard but her captain.
    const ship = begin(4, DEC_2026, 'highport');
    const alone = { ...ship, game: withCrew(ship.game, []) };
    const ready = provision(alone, { ...captains.careful, trades: false }, 'shackleton', byLegs);
    expect(cross(ready.ship, captains.careful, 'shackleton', ready.flight!).no).toBeUndefined();
  });
  it('names the effect with its number where the skill is shown', () => {
    const lines = Object.fromEntries(desks(base).map((d) => [d.station, d.effect]));
    expect(lines.helm).toBe('The drive gives 7% more for the same fuel, and 8 points at getting clear (2% and 4 points a skill point).');
    expect(lines.tactical).toBe('10 points in a fight (5 a skill point, 3 more at skill 3, 6 more at skill 5).');
    expect(lines.operations).toBe('Buys and sells 4.5% better, jobs pay 6% more, loading is 30% faster.');
    expect(lines.engineer).toBe('Repairs and the bench are 20% faster. Something small fails on 1.50% of days under way. The rounds mend 1.0 points of wear a day.');
    expect(desk(withCrew(base, [mate('gunner', 3)]), 'gunner').effect).toBe('10 points in a fight on the second gun (4, and 2 a skill point).');
    expect(desk(withCrew(base, [mate('steward', 2)]), 'steward').effect).toBe('Fares pay 8% more (4% a skill point), and short rations cost no desk a point.');
    expect(desks(base)).toHaveLength(8);
  });
  it('grows a point at each threshold of work done, to 5 and no further, and says so', () => {
    const grown = credit(base, 'helm', 5);
    expect(skill(grown, 'helm')).toBe(3);
    expect(grown.log[0].text.length).toBeGreaterThan(5);
    expect(nextStep(grown.crew[0])).toBe(15);
    expect(skill(credit(base, 'helm', 1_000), 'helm')).toBe(5);
    expect(skill(credit(credit(base, 'helm', 1_000), 'helm', 1_000), 'helm')).toBe(5);
    expect(credit(base, 'helm', 4).log).toHaveLength(base.log.length);
    expect(credit(withCrew(base, []), 'helm', 50)).toEqual(withCrew(base, []));
    for (const station of [...stations, ...berths]) expect(growthUnit[station].length).toBeGreaterThan(3);
    // A crossing is a unit of the helm's work.
    const sailed = tick(tick(ok(payBerth(base)), facts(60, 'earth', 'accelerating')), facts(DAY, 'moon', 'arrived'));
    expect(sailed.crew[0].work).toBe(1);
  });
  it('a breakdown costs a patch plate, or hours at the next berth, and never the hull', () => {
    const under: Game = { ...tick(ok(payBerth(base)), facts(60, 'earth', 'accelerating')), at: 5 * DAY };
    const plate = breakdown({ ...under, bench: { ...under.bench, patches: 2 } });
    expect(plate.bench.patches).toBe(1);
    expect(plate.mend).toBeUndefined();
    expect(plate.hull).toBe(under.hull);
    const lashed = breakdown(under);
    expect(lashed.mend).toBeGreaterThanOrEqual(1);
    expect(lashed.mend).toBeLessThanOrEqual(8);
    expect(lashed.hull).toBe(under.hull);
    let worst = lashed;
    for (let day = 6; day < 40; day++) worst = breakdown(worst, day);
    expect(worst.mend).toBe(MEND_HOURS_MOST);
    expect(worst.hull).toBe(under.hull);
    const berthed = tick(worst, facts(30 * DAY, 'mars', 'arrived', 1.52));
    expect(berthed.mend).toBeUndefined();
    expect(castOffHold(ok(payBerth(berthed)))).toMatch(/Mending what broke on the way: 12 hours more/);
    // Over a hundred long crossings the hull is never touched by one.
    for (let seed = 1; seed <= 100; seed++) {
      const ship = begin(seed, DEC_2026 + 400, 'phobos-yard');
      const ready = provision({ ...ship, game: { ...ship.game, story: null, purse: 9_000 } }, { ...captains.careful, trades: false }, 'occator', byLegs);
      const crossed = cross(ready.ship, captains.careless, 'occator', ready.flight!);
      if (!crossed.met) expect(crossed.ship.game.hull, 'seed ' + seed).toBe(60);
    }
  });
  it('is the table in the guide', () => {
    for (const row of crewRows()) expect(guide, row).toContain(row);
  });
});
