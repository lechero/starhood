import { describe, expect, it } from 'vitest';
import { holdingAt, takingsOf, type Holdings } from '../flight/ship-holdings';
import { designFor, facilitiesFor, facilityKey } from '../flight/ship-stations';
import { FACTIONS } from '../world/factions';
import {
  GUARD,
  HEAD_MONEY,
  backersLine,
  bountyFor,
  hullsText,
  operatorOf,
  raidReport,
  reportLine,
  reporterFor,
  reporterLine,
  stakeAt,
} from './raid-report';

const crews = [
  { id: 'raider/black-kestrel', name: 'Black Kestrel', hulls: 1, doing: 'Prowling · Jupiter orbit' },
  { id: 'raider/cinder-jack', name: 'Cinder Jack', hulls: 1, doing: 'Lying up' },
];

describe('who runs a station', () => {
  it('follows from what the station is', () => {
    for (const world of ['earth', 'jupiter', 'saturn']) {
      for (const port of facilitiesFor(world)) {
        const power = FACTIONS[operatorOf(port)];
        const design = designFor(port);
        if (design === 'shipyard' || design === 'drydock') expect(power.id, port.name).toBe('selene');
        if (design === 'terminal' || design === 'logistics') expect(power.id, port.name).toBe('meridian');
        if (design === 'depot') expect(power.id, port.name).toBe('occator');
        if (design === 'mining' || design === 'foundry') expect(power.id, port.name).toBe('halden');
        // Nobody's station is the raiders'.
        expect(power.kind, port.name).not.toBe('outlaws');
      }
    }
  });

  it('gives Mars its own public works, and Ceres to the water company', () => {
    const works = facilitiesFor('mars').filter((port) => ['relay', 'research', 'rescue'].includes(designFor(port)));
    for (const port of works) expect(operatorOf(port), port.name).toBe('mars-commonwealth');
    for (const port of facilitiesFor('ceres')) expect(operatorOf(port), port.name).toBe('occator');
  });
});

describe('what a world has at stake', () => {
  it('adds up the takings of every station, by the power that runs it', () => {
    const stake = stakeAt('jupiter', {});
    const ports = facilitiesFor('jupiter');
    expect(stake.stations).toBe(ports.length);
    const gross = ports.reduce((sum, port) => sum + takingsOf(facilityKey(port), holdingAt({}, facilityKey(port))), 0);
    expect(stake.takings).toBe(gross);
    expect(stake.backers.reduce((sum, backer) => sum + backer.takings, 0)).toBe(gross);
    expect(stake.backers.reduce((n, backer) => n + backer.stations, 0)).toBe(ports.length);
    // The power with the most to lose comes first.
    const takings = stake.backers.map((backer) => backer.takings);
    expect([...takings].sort((a, b) => b - a)).toEqual(takings);
    expect(stake.own).toBe(0);
  });

  it('counts what the flagship owns there as her own stake', () => {
    const key = facilityKey(facilitiesFor('jupiter')[0]);
    const holdings: Holdings = { [key]: { share: 25, tiers: { docks: 0, hangar: 0, plant: 0 }, stock: 0, invested: 0 } };
    const stake = stakeAt('jupiter', holdings);
    expect(stake.own).toBe(Math.floor(takingsOf(key, holdings[key]) / 4));
    expect(stakeAt('saturn', holdings).own).toBe(0);
  });
});

describe('who reports the raiders', () => {
  const backers = stakeAt('saturn', {}).backers;

  it('is the guard cutter on the beat where there is one', () => {
    const reporter = reporterFor(['Outrider', 'Second'], backers);
    expect(reporter).toEqual({ name: 'Outrider', kind: 'guard', ...GUARD });
    expect(reporterLine(reporter)).toBe('Outrider · Orbital Guard');
  });

  it('is the security arm of the company with the most to lose where there is none', () => {
    const lead = backers.find((backer) => FACTIONS[backer.faction].kind === 'company')!;
    const reporter = reporterFor([], backers);
    expect(reporter.kind).toBe('company');
    expect(reporter.faction).toBe(lead.faction);
    expect(reporter.name).toBe(FACTIONS[lead.faction].short + ' security');
    expect(reporter.force).toBe(FACTIONS[lead.faction].name);
    expect(reporterLine(reporter)).toBe(reporter.name);
    // A government's stations do not make it a company's watch.
    const state = reporterFor([], [{ faction: 'earth-accord', takings: 9000, stations: 3 }, ...backers]);
    expect(state.faction).toBe(lead.faction);
  });

  it('falls to the free captains where nobody trades', () => {
    expect(reporterFor([], []).faction).toBe('independents');
  });
});

describe('a report', () => {
  const report = raidReport({
    world: 'jupiter',
    name: 'Jupiter',
    haven: 'Carme Roost',
    raiders: crews,
    cutters: ['Outrider'],
    shipping: ['Galilean Star'],
    holdings: {},
  });

  it('prices the bounty from the hulls and the trade they prey on', () => {
    expect(report.hulls).toBe(2);
    expect(report.bounty).toBe(bountyFor(2, report.stake.takings));
    expect(report.bounty).toBeGreaterThan(2 * HEAD_MONEY);
    expect(report.bounty % 50).toBe(0);
    expect(bountyFor(1, 0)).toBe(HEAD_MONEY);
    expect(bountyFor(0, 0)).toBe(0);
    // A flight under one name pays for each of its ships.
    expect(bountyFor(3, 1000) - bountyFor(1, 1000)).toBe(2 * HEAD_MONEY);
  });

  it('says who reports it, and for whom', () => {
    expect(report.reporter.name).toBe('Outrider');
    expect(reportLine(report)).toBe('Orbital Guard cutter Outrider reports 2 raiders working Jupiter from Carme Roost.');
    const lone = raidReport({ ...report, raiders: crews.slice(0, 1), cutters: [], holdings: {}, haven: undefined });
    expect(reportLine(lone)).toBe(lone.reporter.name + ' reports one raider working Jupiter.');
    expect(lone.reporter.kind).toBe('company');
  });

  it('names the companies that add to the purse', () => {
    const names = report.stake.backers
      .filter((backer) => FACTIONS[backer.faction].kind === 'company')
      .map((backer) => FACTIONS[backer.faction].short);
    expect(names.length).toBeGreaterThan(1);
    expect(backersLine(report.stake)).toBe(names.slice(0, -1).join(', ') + ' and ' + names.at(-1));
    expect(backersLine(report.stake, 1)).toBe(names[0]);
    expect(backersLine({ ...report.stake, backers: [] })).toBe('');
  });

  it('counts hulls in words', () => {
    expect(hullsText(1)).toBe('1 hull');
    expect(hullsText(3)).toBe('3 hulls');
  });
});
