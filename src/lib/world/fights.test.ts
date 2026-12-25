// S3 · Fights you fly. A commissioned captain sails the lent ship: the desk
// follows her trips, and the trouble waiting at her arrival is an encounter
// /ship can fly. What was flown settles the job in place of the desk's roll.
import { beforeAll, describe, expect, it } from 'vitest';

import { SECONDS_PER_DAY as DAY } from '../astro/constants';
import { aboard, ownShipWaits } from './aboard';
import { LENT_HULL, LENT_NAME, type Outcome } from './bridge';
import { newCareer, parseCareer, type Career } from './career';
import { type Job, type Offer, emptyBook } from './contracts';
import { ContractDesk, HAIL_KM, encounterAt, recordFlown, seedOf, whereIs } from './desk';
import { tollFor } from './encounters';
import { STANDOFF_KM } from './forces';
import { IncidentLog } from './incidents';
import { lentArrives, lentCommand, settleLoan } from './lent-ship';
import { LENT_DRIVE } from './lent-identity';
import { LivingMarket } from './market';
import { PORTS, PORT_IDS, type PortId } from './ports';
import { guardStrength, squadronStrength, strengthOf } from './raids';
import { captainStrength } from './refits';
import { cannotBuy } from './yard';

const NOW = Date.UTC(2026, 11, 20, 12);

/** A captain the Earth Navy trusts, docked at Highport. */
function trusted(): Career {
  const c = newCareer(NOW, 'fights');
  return { ...c, ships: [{ ...c.ships[0], dockedAt: 'highport' }], standing: { ...c.standing, 'earth-accord': 30 } };
}
const enlist = (c: Career) =>
  new ContractDesk(c).command(c, { kind: 'contract', action: 'enlist', id: 'earth-accord' }).career;
const at = (c: Career, jd: number): Career => ({ ...c, clock: { ...c.clock, jd } });
const accept = (desk: ContractDesk, c: Career, id: string) => desk.command(c, { kind: 'contract', action: 'accept', id });

/** What the page's worker does each step (market.worker.ts): settle, berth her, settle again. */
function step(desk: ContractDesk, career: Career, jd: number) {
  const first = desk.settle(at(career, jd));
  const berthed = settleLoan(first.career, jd);
  return berthed === first.career ? first.career : desk.settle(berthed).career;
}

/** The lent ship on a real course to `to` from her berth, moved in time to arrive at `arrival`. */
function sailing(career: Career, to: PortId, arrival: number): Career {
  let c = career;
  if (c.loan!.dockedAt === to) c = { ...c, loan: { ...c.loan!, dockedAt: to === 'highport' ? 'shackleton' : 'highport' } };
  for (const drive of [2, 1, 3])
    for (const longCoast of [false, true]) {
      const loan = lentCommand(c, { kind: 'lent', action: 'fly', to, drive, longCoast }).career.loan!;
      if (!loan.trip) continue;
      return at({ ...c, loan: { ...loan, epoch: arrival - loan.trip.arrival / DAY } }, arrival - 0.5);
    }
  throw Error(`No course to ${to}`);
}

let officer: Career;
let template: Offer;
beforeAll(() => {
  officer = enlist(trusted());
  const desk = new ContractDesk(officer);
  template = PORT_IDS.flatMap((p) => desk.board(p, officer.clock.jd)).find((o) => o.kind === 'escort')!;
});

describe('aboard the lent ship', () => {
  it('puts a commissioned captain aboard her: her hull and drive, and no parts of theirs', () => {
    expect(aboard(officer)).toMatchObject({
      name: LENT_NAME,
      hull: LENT_HULL,
      drive: LENT_DRIVE,
      docked: 'highport',
      fittedId: null,
    });
    expect(captainStrength(officer)).toBe(strengthOf(LENT_HULL));
    expect(cannotBuy(officer, 'plating-light')).toBe(`${LENT_NAME} is the navy's ship: the yards refit your own.`);
    const own = officer.ships[0].name;
    expect(ownShipWaits(officer)).toBe(`${own} waits at Highport while you sail ${LENT_NAME}.`);
    expect(aboard(trusted()).name).toBe(own);
    expect(ownShipWaits(trusted())).toBe('');
  });

  it('keeps the captain’s own ship waiting where they enlisted', () => {
    const saved = parseCareer(JSON.parse(JSON.stringify({ ...officer, ships: [{ ...officer.ships[0], fuelKg: 20000 }] })));
    if (!saved.ok) throw Error(saved.error);
    const market = new LivingMarket(saved.career);
    const order = { kind: 'fly', from: 'highport', to: 'shackleton', drive: 1, longCoast: false } as const;
    expect(market.advance(0, order).message).toBe(ownShipWaits(officer));
  }, 20000);

  it('settles the jobs she carries at her arrivals', () => {
    const desk = new ContractDesk(officer);
    for (const offer of desk.board('highport', officer.clock.jd).filter((o) => o.kind === 'courier')) {
      const signed = accept(desk, officer, offer.id);
      if (!signed.message.startsWith('Signed')) continue;
      const away = lentCommand(signed.career, { kind: 'lent', action: 'fly', to: offer.to, drive: 3, longCoast: false }).career;
      const arrives = away.loan!.trip ? lentArrives(away.loan!)! : null;
      if (arrives === null || arrives > offer.deadline) continue;
      expect(whereIs(away)).toMatchObject({ docked: null, trip: { from: 'highport', to: offer.to } });
      const done = step(desk, away, arrives + 0.01);
      expect(done.loan!.dockedAt).toBe(offer.to);
      expect(done.contracts!.results.at(-1)!.note).toBe(`Delivered the parcel to ${PORTS[offer.to].name}.`);
      return;
    }
    throw Error('No parcel out of Highport that she could bring in time');
  });

  it('starts the escort she sails with, on a course /ship set while this page was closed', () => {
    const desk = new ContractDesk(officer);
    for (let d = 0; d < 30; d++) {
      const here = at(officer, officer.clock.jd + d);
      for (const offer of desk.board('highport', here.clock.jd).filter((o) => o.kind === 'escort')) {
        const signed = accept(desk, here, offer.id);
        if (!signed.message.startsWith('Signed')) continue;
        const away = lentCommand(signed.career, { kind: 'lent', action: 'fly', to: offer.to, drive: offer.drive, longCoast: false }).career;
        if (!away.loan!.trip) continue;
        // The page opens again with her already under way.
        const done = step(new ContractDesk(away), away, lentArrives(away.loan!)! + 0.01);
        expect(done.log.some((l) => l.text === `Left Highport in formation with the ${offer.lead}.`)).toBe(true);
        expect(done.contracts!.results.at(-1)!.note).not.toMatch(/sailed without you/);
        return;
      }
    }
    throw Error('No escort out of Highport that she could fly');
  });
});

describe('trouble at her arrival', () => {
  let convoy: Career;
  let job: Job;

  beforeAll(() => {
    // A port and date where the strongest crew lying off it strikes a hauler, even with Aurora alongside.
    const desk = new ContractDesk(officer);
    const ambush = (() => {
      for (let d = 1; d < 365; d += 0.25)
        for (const port of PORT_IDS) {
          const jd = officer.clock.jd + d;
          const crews = desk.raids.lurkers(port, jd);
          if (!crews.length) continue;
          const defence = guardStrength(desk.raids.guardsAt(port, jd)) + captainStrength(officer) + strengthOf('Hauler');
          if (Math.max(...crews.map(squadronStrength)) >= defence) return { port, jd };
        }
      throw Error('No crew in a year would strike her convoy');
    })();
    const sail = sailing(officer, ambush.port, ambush.jd);
    const trip = whereIs(sail).trip!;
    const offer: Offer = { ...template, id: `escort:test:${trip.from}`, port: trip.from, to: trip.to, leadHull: 'Hauler', deadline: trip.left };
    job = { offer, accepted: trip.left - 1, started: trip.left, repelled: 0 };
    convoy = { ...sail, contracts: { ...emptyBook(), jobs: [job] } };
  });

  it('is an encounter /ship can fly, and the same event the desk rolls', () => {
    const e = encounterAt(convoy, convoy.clock.jd)!;
    const pay = job.offer.pay;
    expect(e).toMatchObject({ id: seedOf(job), kind: 'raid', port: job.offer.to, standoffKm: STANDOFF_KM, stakes: { pay, toll: tollFor(pay) } });
    expect(e.jd).toBeCloseTo(whereIs(convoy).trip!.arrival, 9);
    expect(e.allies[0]).toEqual({ name: job.offer.lead, faction: job.offer.client, hulls: ['Hauler'] });
    const rolled = new ContractDesk(convoy).convoyStrike(job, e.jd, captainStrength(convoy));
    expect(['repelled', 'taken']).toContain(rolled.outcome);
    expect(rolled.crew!.name).toBe(e.enemy.name);
    expect(e.enemy.hulls).toEqual(rolled.crew!.ships.map((s) => s.hull));
    // Nothing once she is in, and nothing for a captain without a loan.
    expect(encounterAt(convoy, e.jd + 0.01)).toBeNull();
    expect(encounterAt({ ...convoy, loan: undefined }, convoy.clock.jd)).toBeNull();
  });

  it('keeps a flown outcome once, and only for the fight that waits', () => {
    const e = encounterAt(convoy, convoy.clock.jd)!;
    const won: Outcome = { encounter: e.id, result: 'repelled', ran: false, flown: true, damage: 0.2 };
    expect(recordFlown(convoy, { ...won, encounter: 'convoy:nobody' }).message).toBe(`That fight is not waiting for ${LENT_NAME}.`);
    expect(recordFlown(convoy, { ...won, flown: false }).message).toBe('That outcome does not hold together.');
    expect(recordFlown(convoy, { ...won, result: 'paid', ran: true }).message).toBe('That outcome does not hold together.');
    const kept = recordFlown(convoy, won);
    expect(kept.message).toBe(`Fought off ${PORTS[e.port].name}. It settles when ${LENT_NAME} berths there.`);
    expect(kept.career.contracts!.flown).toEqual([won]);
    expect(recordFlown(kept.career, { ...won, result: 'taken' }).message).toMatch(/^That fight is over/);
    const saved = parseCareer(JSON.parse(JSON.stringify(kept.career)));
    if (!saved.ok) throw Error(saved.error);
    expect(saved.career.contracts!.flown).toEqual([won]);
  });

  it('settles the job by what was flown, in place of the roll', () => {
    const e = encounterAt(convoy, convoy.clock.jd)!;
    const { pay, bonus } = job.offer;
    const settle = (flown?: Omit<Outcome, 'encounter' | 'flown' | 'damage'>) => {
      const c = flown ? recordFlown(convoy, { encounter: e.id, flown: true, damage: 0, ...flown }).career : convoy;
      const done = step(new ContractDesk(c), c, e.jd + 0.01);
      expect(done.contracts!.flown ?? []).toEqual([]);
      return done.contracts!.results.at(-1)!;
    };
    const lost = settle({ result: 'taken', ran: false });
    expect(lost.outcome).toBe('failed');
    expect(lost.note).toMatch(/took her cargo/);
    expect(settle({ result: 'repelled', ran: false })).toMatchObject({ outcome: 'completed', credits: pay + bonus });
    expect(settle({ result: 'repelled', ran: true }).note).toMatch(/You broke away; her guns and the port's guards drove them off/);
    expect(settle({ result: 'paid', ran: false }).credits).toBe(pay - tollFor(pay));
    // Away, the odds settle it, as they always did.
    const roll = new ContractDesk(convoy).convoyStrike(job, e.jd, captainStrength(convoy)).outcome;
    expect(settle().outcome).toBe(roll === 'taken' ? 'failed' : 'completed');
  });

  it('hails her at a blockade, and a run flown past the picket lands the cargo', () => {
    const jd = officer.clock.jd;
    const blockade = new IncidentLog()
      .through(jd + 365)
      .incidents.find((x) => x.kind === 'blockade' && x.jd > jd && (x.until ?? x.jd) > x.jd + 1)!;
    for (let k = 0; k < 20; k++) {
      const arrival = blockade.jd + 0.5;
      const offer: Offer = { ...template, kind: 'runner', id: `runner:test:${k}:${blockade.id}`, to: blockade.port, incident: blockade.id, deadline: arrival + 1 };
      const runner: Job = { offer, accepted: arrival - 3, started: null, repelled: 0 };
      const run = { ...sailing(officer, blockade.port, arrival), contracts: { ...emptyBook(), jobs: [runner] } };
      const e = encounterAt(run, run.clock.jd);
      if (!e) continue; // This picket let her by: no fight to fly.
      expect(e).toMatchObject({ id: `runner:${offer.id}`, kind: 'blockade', standoffKm: HAIL_KM, stakes: { pay: offer.pay, toll: 0 } });
      const flown = recordFlown(run, { encounter: e.id, result: 'repelled', ran: false, flown: true, damage: 0.1 }).career;
      const result = step(new ContractDesk(flown), flown, arrival + 0.01).contracts!.results.at(-1)!;
      expect(result).toMatchObject({ outcome: 'completed', credits: offer.pay });
      expect(result.note).toMatch(/You fought your way in/);
      return;
    }
    throw Error('No picket hailed her');
  });
});
