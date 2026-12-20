// Phase 5, the powers in motion: what incidents do to the boards, the navy
// commission, the outlaw path, and the choice to fight, run or pay.
import { describe, expect, it } from 'vitest';

import { SECONDS_PER_DAY as DAY } from '../astro/constants';
import { type Career, newCareer, parseCareer } from './career';
import { type Offer, RIDE_SHARE, cannotTake, emptyBook } from './contracts';
import { ContractDesk, STOP_ODDS } from './desk';
import { tollFor } from './encounters';
import type { FactionId } from './factions';
import { SQUADRON_BY_ID } from './forces';
import { IncidentLog, sideOf } from './incidents';
import { PORT_IDS, type PortId } from './ports';
import { RaidLog, squadronStrength } from './raids';
import { captainStrength } from './refits';
import { COMMANDER, FRIGATE_STRENGTH, RANKS, cannotEnlist, rankOf } from './service';
import type { TradeSave } from './trading';

const START = Date.parse('2026-12-10T00:00:00Z');
const fresh = () => newCareer(START, 'powers-test');
const JD = fresh().clock.jd;
const EPOCH = JD - 30;

function docked(c: Career, port: PortId, jd: number): Career {
  return {
    ...c,
    clock: { ...c.clock, jd },
    ships: [{ ...c.ships[0], dockedAt: port }],
    trade: { epoch: EPOCH, fleet: [{ trip: null }] } as unknown as TradeSave,
  };
}
function flying(c: Career, from: PortId, to: PortId, left: number, arrival: number, jd: number, drive = 2): Career {
  return {
    ...c,
    clock: { ...c.clock, jd },
    ships: [{ ...c.ships[0], dockedAt: null }],
    trade: {
      epoch: EPOCH,
      fleet: [{ trip: { from, to, drive, at: (left - EPOCH) * DAY, arrival: (arrival - EPOCH) * DAY } }],
    } as unknown as TradeSave,
  };
}
const standing = (c: Career, values: Partial<Record<FactionId, number>>): Career => ({
  ...c,
  standing: { ...c.standing, ...values },
});

/** Sign an offer at its port, fly to where it ends, and dock there: the career and desk after each step. */
function run(career: Career, offer: Offer, days = 3) {
  const desk = new ContractDesk(career);
  desk.settle(career);
  const signed = desk.command(career, { kind: 'contract', action: 'accept', id: offer.id });
  expect(signed.message).toMatch(/^Signed/);
  const jd = career.clock.jd;
  const away = desk.settle(flying(signed.career, offer.port, offer.to, jd + 0.1, jd + days, jd + 0.1, offer.drive || 2)).career;
  const done = desk.settle(docked(away, offer.to, jd + days + 0.01));
  return { desk, signed: signed.career, done };
}

describe('a navy commission', () => {
  const trusted = standing(docked(fresh(), 'highport', JD), { 'earth-accord': 30 });

  it('wants Trusted standing, a report at the home port, and no ties to Pallas', () => {
    expect(cannotEnlist(docked(fresh(), 'shackleton', JD), 'earth-accord')).toMatch(/Report to Highport/);
    expect(cannotEnlist(docked(fresh(), 'highport', JD), 'earth-accord')).toMatch(/Trusted/);
    expect(cannotEnlist(trusted, 'earth-accord')).toBe('');
    expect(cannotEnlist(standing(trusted, { raiders: 0 }), 'earth-accord')).toMatch(/Pallas/);
  });

  it('closes doors with the rival government and with Pallas', () => {
    const desk = new ContractDesk(trusted);
    const { career: officer, message } = desk.command(trusted, { kind: 'contract', action: 'enlist', id: 'earth-accord' });
    expect(message).toMatch(/reserve commission in the Earth Navy/);
    expect(officer.commission).toMatchObject({ navy: 'earth-accord', points: 0, paidTo: JD });
    expect(officer.standing['mars-commonwealth']).toBe(trusted.standing['mars-commonwealth'] - 10);
    expect(officer.standing.raiders).toBe(trusted.standing.raiders - 10);
    const mars = desk.board('phobos-yard', JD).find((o) => o.client === 'mars-commonwealth')!;
    expect(cannotTake(mars, emptyBook(), officer.standing, 'phobos-yard', JD, officer.commission)).toMatch(
      /will not hire an officer of the Earth Navy/,
    );
    const pallas = desk.board('pallas-freehold', JD)[0];
    expect(cannotTake(pallas, emptyBook(), officer.standing, 'pallas-freehold', JD, officer.commission)).toMatch(
      /navy officers/,
    );
    const saved = parseCareer(JSON.parse(JSON.stringify({ ...officer, trade: undefined, choice: 'run' })));
    expect(saved).toMatchObject({ ok: true, career: { commission: officer.commission, choice: 'run' } });
  });

  it('pays a retainer every thirty days', () => {
    const desk = new ContractDesk(trusted);
    const officer = desk.command(trusted, { kind: 'contract', action: 'enlist', id: 'earth-accord' }).career;
    const later = desk.settle(docked(officer, 'highport', JD + 61)).career;
    expect(later.credits).toBe(officer.credits + 2 * RANKS[0].pay);
    expect(later.commission!.paidTo).toBe(JD + 60);
    expect(desk.settle(docked(later, 'highport', JD + 62)).career.credits).toBe(later.credits);
  });

  it('posts orders that only its officers can sign, and promotes the officers who carry them out', () => {
    // Find a window whose picket duty is at Highport itself, so it starts when signed.
    let jd = JD;
    let orders: Offer | undefined;
    for (let k = 0; k < 40; k++) {
      jd = JD + 3 * k;
      orders = new ContractDesk(fresh())
        .board('highport', jd)
        .find((o) => o.kind === 'orders' && o.to === 'highport' && !o.incident);
      if (orders) break;
    }
    expect(orders).toBeDefined();
    const civilian = standing(docked(fresh(), 'highport', jd), { 'earth-accord': 30 });
    expect(cannotTake(orders!, emptyBook(), civilian.standing, 'highport', jd)).toMatch(/officers of the Earth Navy/);

    const desk = new ContractDesk(civilian);
    const officer = desk.command(civilian, { kind: 'contract', action: 'enlist', id: 'earth-accord' }).career;
    const nearly = { ...officer, commission: { ...officer.commission!, points: RANKS[COMMANDER].points - 1 } };
    const signed = desk.command(nearly, { kind: 'contract', action: 'accept', id: orders!.id });
    expect(signed.message).toMatch(/^Signed: Picket duty at Highport/);
    expect(signed.career.contracts!.jobs[0].started).toBe(jd);
    const done = desk.settle(docked(signed.career, 'highport', jd + orders!.days + 0.01)).career;
    expect(done.contracts!.results.at(-1)!.outcome).toBe('completed');
    expect(rankOf(done.commission!)).toBe(COMMANDER);
    expect(done.log.some((l) => /Promoted to Commander/.test(l.text))).toBe(true);
    expect(captainStrength(done)).toBe(captainStrength(officer) + FRIGATE_STRENGTH);
  });

  it('can be resigned alongside the captain’s own ship, at a small cost', () => {
    const desk = new ContractDesk(trusted);
    const officer = desk.command(trusted, { kind: 'contract', action: 'enlist', id: 'earth-accord' }).career;
    expect(desk.command(docked(officer, 'phobos-yard', JD), { kind: 'contract', action: 'resign', id: '' }).message).toMatch(
      /Bring Aurora to Phobos Yard, where .* waits, to resign/,
    );
    const out = desk.command(officer, { kind: 'contract', action: 'resign', id: '' }).career;
    expect(out.commission).toBeUndefined();
    expect(out.standing['earth-accord']).toBe(officer.standing['earth-accord'] - 5);
  });
});

describe('fight, run or pay', () => {
  it('is chosen ahead of time and kept with the career', () => {
    const desk = new ContractDesk(fresh());
    const { career, message } = desk.command(fresh(), { kind: 'contract', action: 'choose', id: 'run' });
    expect(career.choice).toBe('run');
    expect(message).toBe('If trouble comes, you run.');
    expect(desk.command(fresh(), { kind: 'contract', action: 'choose', id: 'hide' }).message).toBe('No such choice.');
  });

  it('pays raiders a toll to let a convoy pass, or breaks away and leaves it to the guards', () => {
    // The Shackleton escort to Rheasilvia meets the Tacks (contracts.test.ts).
    const career = standing(docked(fresh(), 'shackleton', JD), { selene: 30 });
    const offer = new ContractDesk(career).board('shackleton', JD).find((o) => o.kind === 'escort')!;
    const { desk, signed } = run(career, offer, 2);
    const job = { offer, accepted: JD, started: JD + 0.1, repelled: 0 };
    const fight = desk.convoyStrike(job, JD + 2, captainStrength(signed), 'fight');
    if (fight.outcome === 'deterred' || fight.outcome === 'clear') return;
    expect(desk.convoyStrike(job, JD + 2, captainStrength(signed), 'pay').outcome).toBe('paid');
    expect(desk.convoyStrike(job, JD + 2, captainStrength(signed), 'run').ran).toBe(true);

    const payer = { ...career, choice: 'pay' as const };
    const paid = run(payer, offer, 2).done.career;
    expect(paid.credits).toBe(payer.credits + offer.pay - tollFor(offer.pay));
    expect(paid.standing.raiders).toBe(payer.standing.raiders + 2);
    expect(paid.log.at(-1)!.text).toMatch(/You paid the Tacks/);
  });
});

describe('incidents on the boards', () => {
  const log = new IncidentLog();
  // Not every blockade brings runs: a port too far out for a fast ship to reach before it lifts gets none.
  const runsFor = (b: { id: string; jd: number }) =>
    PORT_IDS.flatMap((p) => new ContractDesk(fresh()).board(p, b.jd + 1)).filter((o) => o.kind === 'runner' && o.incident === b.id);
  const blockade = log
    .through(JD + 730)
    .incidents.filter((x) => x.kind === 'blockade' && x.jd > JD)
    .find((b) => runsFor(b).length > 0)!;

  it('posts blockade runs for the blockaded side while a blockade holds', () => {
    expect(blockade).toBeDefined();
    const at = blockade.jd + 1;
    const desk = new ContractDesk(fresh());
    const runs = PORT_IDS.flatMap((p) => desk.board(p, at)).filter((o) => o.kind === 'runner');
    expect(runs.length).toBeGreaterThan(0);
    for (const r of runs) {
      const b = log.blockadeAt(r.to, at)!;
      expect(b.id).toBe(r.incident);
      expect(sideOf(b.against, b.by)).toContain(r.client);
      expect(r.port).not.toBe(r.to);
    }
  });

  it('settles a run past the picket by the captain’s choice', () => {
    const at = blockade.jd + 0.5;
    const offer = PORT_IDS.flatMap((p) => new ContractDesk(fresh()).board(p, at)).find(
      (o) => o.kind === 'runner' && o.incident === blockade.id,
    );
    if (!offer) return;
    const days = Math.min(2, blockade.until! - at - 0.5);
    for (const choice of ['fight', 'run', 'pay'] as const) {
      const career = { ...docked(fresh(), offer.port, at), choice };
      const done = run(career, offer, days).done.career;
      const result = done.contracts!.results.at(-1)!;
      expect(result.note).toMatch(/Slipped past|fought|ran|gave way/);
      if (/gave way/.test(result.note)) expect(choice).toBe('pay');
      if (result.outcome === 'completed') expect(done.credits).toBe(career.credits + offer.pay);
    }
    expect(STOP_ODDS).toBeGreaterThan(0);
  });

  it('pays danger money for escorts and patrols into a port where the client’s side was just pushed around', () => {
    const boarding = log.incidents.find(
      (x) => x.kind === 'boarding' && x.jd > JD && x.port === 'occator' && x.by === 'mars-commonwealth',
    );
    if (!boarding) return;
    const offers = PORT_IDS.flatMap((p) => new ContractDesk(fresh()).board(p, boarding.jd + 0.5));
    for (const o of offers.filter((o) => o.incident && (o.kind === 'escort' || o.kind === 'patrol')))
      expect(sideOf(log.incidents.find((x) => x.id === o.incident)!.against, 'mars-commonwealth')).toContain(o.client);
  });
});

describe('the outlaw path', () => {
  const pallas = new ContractDesk(fresh()).board('pallas-freehold', JD);

  it('posts hot cargo for anyone but navy officers, and rides only for captains the crews trust', () => {
    const smuggle = pallas.find((o) => o.kind === 'smuggle')!;
    expect(smuggle.client).toBe('raiders');
    expect(cannotTake(smuggle, emptyBook(), fresh().standing, 'pallas-freehold', JD)).toBe('');
    const ride = pallas.find((o) => o.kind === 'ride');
    if (ride) {
      expect(cannotTake(ride, emptyBook(), fresh().standing, 'pallas-freehold', JD)).toMatch(/Run cargo for Pallas first/);
      expect(cannotTake(ride, emptyBook(), { ...fresh().standing, raiders: -10 }, 'pallas-freehold', JD)).toBe('');
    }
  });

  it('lands hot cargo, or meets customs and the captain’s choice', () => {
    const offer = pallas.find((o) => o.kind === 'smuggle')!;
    const career = docked(fresh(), 'pallas-freehold', JD);
    const done = run(career, offer).done.career;
    const result = done.contracts!.results.at(-1)!;
    expect(result.note).toMatch(/without a look from customs|Customs stopped you/);
    if (/without a look/.test(result.note)) {
      expect(done.credits).toBe(career.credits + offer.pay);
      expect(done.standing.raiders).toBe(career.standing.raiders + 6);
    }
  });

  it('adds a rider’s ship to the crew’s strikes, and pays a share of what it takes', () => {
    const ride = pallas.find((o) => o.kind === 'ride');
    if (!ride) return;
    const crew = SQUADRON_BY_ID.get(ride.crew)!;
    const from = Math.max(JD, ride.deadline - 3);
    const effects = { relations: fresh().relations, duties: [], scattered: [] };
    const alone = new RaidLog(undefined, { ...effects, rides: [] }).recent(from + 60, 60, ride.to);
    const rode = new RaidLog(undefined, {
      ...effects,
      rides: [{ crew: crew.id, port: ride.to, from, until: from + 60, strength: 1 }],
    }).recent(from + 60, 60, ride.to);
    for (const r of rode.filter((r) => r.crew === crew)) {
      expect(r.withRider).toBe(true);
      expect(r.attack).toBe(squadronStrength(crew) + 1);
    }
    expect(alone.every((r) => !r.withRider)).toBe(true);
    expect(RIDE_SHARE).toBeGreaterThan(0);
  });
});
