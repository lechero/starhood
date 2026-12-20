import { beforeAll, describe, expect, it } from 'vitest';
import { SECONDS_PER_DAY as DAY } from '../astro/constants';
import { planCourse } from '../flight/navigation';
import { Propagator } from '../flight/propagator';
import { LENT_HULL, LENT_NAME, LENT_TANK_KG, berthAt, transferToTrip, tripToTransfer } from './bridge';
import { newCareer, parseCareer, type Career } from './career';
import { ContractDesk } from './desk';
import { cannotResign } from './service';
import { livingSol } from './system';
import {
  commitCourse,
  settleLoan,
  tripOf,
  lentArrives,
  lentCommand,
  lentCourse,
  lentKm,
  lentOrder,
} from './lent-ship';

const NOW = Date.UTC(2026, 11, 20, 12);
const HULL = LENT_HULL.toLowerCase();

/** A captain the Earth Navy trusts, docked at Highport. */
function trusted(): Career {
  const c = newCareer(NOW, 'lent');
  return {
    ...c,
    ships: [{ ...c.ships[0], dockedAt: 'highport' }],
    standing: { ...c.standing, 'earth-accord': 30 },
  };
}

function enlist(career: Career) {
  return new ContractDesk(career).command(career, { kind: 'contract', action: 'enlist', id: 'earth-accord' }).career;
}

const fly = (career: Career) =>
  lentCommand(career, { kind: 'lent', action: 'fly', to: 'shackleton', drive: 1, longCoast: false });

let officer: Career;
let flying: Career;
beforeAll(() => {
  officer = enlist(trusted());
  flying = fly(officer).career;
});

describe('the loan', () => {
  it('comes with a commission: the lent ship, fuelled at the navy home port', () => {
    expect(officer.loan).toMatchObject({
      navy: 'earth-accord',
      dockedAt: 'highport',
      fuelKg: LENT_TANK_KG,
      trip: null,
      arrivalFuelKg: null,
    });
    expect(officer.log.at(-1)!.text).toContain(`lends you the ${HULL} ${LENT_NAME}`);
  });

  it('reaches officers commissioned before the lent ship was lent', () => {
    const { loan: _, ...before } = officer;
    const settled = settleLoan(before, before.clock.jd + 1);
    expect(settled.loan).toMatchObject({ dockedAt: 'highport', fuelKg: LENT_TANK_KG, since: before.clock.jd + 1 });
    expect(settled.log.at(-1)!.text).toBe(`The Earth Navy lends you the ${HULL} ${LENT_NAME} at Highport.`);
  });

  it('goes back alongside the captain’s own ship when they resign, but not while she flies', () => {
    expect(cannotResign(flying)).toBe(`Bring ${LENT_NAME} to a berth before you resign.`);
    const at = (c: Career, jd: number) => ({ ...c, clock: { ...c.clock, jd } });
    const shackleton = settleLoan(flying, lentArrives(flying.loan!)! + 0.01);
    const own = officer.ships[0].name;
    expect(cannotResign(shackleton)).toBe(`Bring ${LENT_NAME} to Highport, where ${own} waits, to resign.`);
    const back = lentCommand(at(shackleton, shackleton.loan!.epoch + 0.01), {
      kind: 'lent',
      action: 'fly',
      to: 'highport',
      drive: 1,
      longCoast: false,
    }).career;
    const home = settleLoan(back, lentArrives(back.loan!)! + 0.01);
    expect(home.loan!.dockedAt).toBe('highport');
    expect(cannotResign(home)).toBe('');
    const resigned = new ContractDesk(home).command(home, { kind: 'contract', action: 'resign', id: '' }).career;
    expect(resigned.commission).toBeUndefined();
    expect(resigned.loan).toBeUndefined();
    expect('loan' in resigned).toBe(false);
  });

  it('survives the rename: an S1 save kept the loan as `vega`', () => {
    const { loan, ...rest } = JSON.parse(JSON.stringify(flying)) as Career;
    const parsed = parseCareer({ ...rest, vega: loan });
    if (!parsed.ok) throw Error(parsed.error);
    expect(parsed.career.loan).toEqual(flying.loan);
    expect('vega' in parsed.career).toBe(false);
  });
});

describe('flying her on Living Sol', () => {
  it('plots from her berth and keeps the fuel the planner promises', () => {
    const loan = flying.loan!;
    expect(loan.dockedAt).toBeNull();
    expect(loan.trip).toMatchObject({ from: 'highport', to: 'shackleton', drive: 1, longCoast: false });
    expect(loan.epoch).toBe(officer.clock.jd);
    expect(loan.fuelKg).toBe(LENT_TANK_KG);
    expect(loan.arrivalFuelKg).toBeGreaterThan(0);
    expect(loan.arrivalFuelKg).toBeLessThan(LENT_TANK_KG);
    expect(flying.log.at(-1)!.text).toBe(`${LENT_NAME} set out from Highport for Shackleton Port.`);
  });

  it('berths on Sol’s date, not before', () => {
    const arrives = lentArrives(flying.loan!)!;
    expect(settleLoan(flying, arrives - 1 / 1440).loan!.trip).not.toBeNull();
    const berthed = settleLoan(flying, arrives + 1);
    expect(berthed.loan).toMatchObject({
      dockedAt: 'shackleton',
      fuelKg: flying.loan!.arrivalFuelKg,
      trip: null,
      arrivalFuelKg: null,
      epoch: arrives,
    });
    expect(berthed.log.at(-1)).toEqual({ jd: arrives, text: expect.stringMatching(new RegExp(`^${LENT_NAME} berthed at Shackleton Port with \\d+\\.\\d t of fuel\\.$`)) });
  });

  it('will not set out twice, nor for the port she is at', () => {
    expect(fly(flying).message).toBe(`${LENT_NAME} is already under way.`);
    const home = lentCommand(officer, { kind: 'lent', action: 'fly', to: 'highport', drive: 1, longCoast: false });
    expect(home.message).toBe(`${LENT_NAME} is berthed at Highport already.`);
    const odd = lentCommand(officer, { kind: 'lent', action: 'fly', to: 'shackleton', drive: 1.2, longCoast: false });
    expect(odd.message).toBe('Choose 1, 1.5, 2, 2.5 or 3 g.');
  });

  it('refuels at a berth, on the navy’s account', () => {
    const berthed = settleLoan(flying, lentArrives(flying.loan!)! + 1);
    const full = lentCommand(berthed, { kind: 'lent', action: 'refuel' });
    expect(full.career.loan!.fuelKg).toBe(LENT_TANK_KG);
    expect(full.career.credits).toBe(berthed.credits);
    expect(full.message).toBe(`Refuelled ${LENT_NAME} at Shackleton Port; the Earth Navy pays.`);
    expect(lentCommand(full.career, { kind: 'lent', action: 'refuel' }).message).toBe(`${LENT_NAME}'s tanks are full.`);
    expect(lentCommand(flying, { kind: 'lent', action: 'refuel' }).message).toBe(`${LENT_NAME} refuels at a berth.`);
  });

  it('is in the save, in flight and berthed', () => {
    for (const career of [officer, flying]) {
      const parsed = parseCareer(JSON.parse(JSON.stringify(career)));
      expect(parsed.ok && parsed.career.loan).toEqual(career.loan);
    }
    const broken = { ...flying, loan: { ...flying.loan!, dockedAt: 'highport' } };
    expect(parseCareer(JSON.parse(JSON.stringify(broken))).ok).toBe(false);
  });

  it('is drawn along the course she flies: at her berth until she leaves, at the far berth when she arrives', () => {
    const loan = flying.loan!;
    const course = lentCourse(loan)!;
    expect(course.arrival).toBeCloseTo(loan.trip!.arrival, 6);
    const start = lentKm(loan, course, loan.epoch);
    const end = lentKm(loan, course, lentArrives(loan)!);
    const last = course.samples.at(-1)!.position;
    expect(start).toEqual(course.samples[0].position);
    expect(end).toEqual(last);
    expect(Math.hypot(end[0] - start[0], end[1] - start[1], end[2] - start[2])).toBeGreaterThan(300_000);
  });
});

describe('a course from /ship', () => {
  it('becomes the same trip, from her berth', () => {
    const jd = officer.clock.jd;
    const gravity = new Propagator(livingSol, jd);
    const course = planCourse(livingSol, lentOrder('highport', 'shackleton', jd, 0, 2, false, LENT_TANK_KG, gravity));
    const trip = tripOf(course, 'highport', 'shackleton');
    // /ship counts from its own epoch; the bridge carries the course across.
    const shipEpoch = jd - 0.5;
    const transfer = tripToTransfer(trip, gravity, shipEpoch, LENT_TANK_KG)!;
    const back = transferToTrip(transfer, shipEpoch, jd)!;
    const done = commitCourse(officer, back, jd, course.startFuel - course.fuelUsed);
    expect(done.message).toBe(`${LENT_NAME} set out from Highport for Shackleton Port.`);
    expect(done.career.loan!.trip!.arrival).toBeCloseTo(trip.arrival, 3);
    expect(done.career.loan!.arrivalFuelKg).toBeCloseTo(course.startFuel - course.fuelUsed, 6);
  });

  it('is refused from another berth, after its departure, or past the fuel aboard', () => {
    const jd = officer.clock.jd;
    const course = planCourse(livingSol, lentOrder('shackleton', 'highport', jd, 0, 2, false, LENT_TANK_KG));
    const wrong = commitCourse(officer, tripOf(course, 'shackleton', 'highport'), jd, 1000);
    expect(wrong.message).toBe(`${LENT_NAME} is berthed at Highport already.`);
    const home = planCourse(livingSol, lentOrder('highport', 'shackleton', jd, 0, 2, false, LENT_TANK_KG));
    const trip = tripOf(home, 'highport', 'shackleton');
    expect(commitCourse(officer, trip, jd - 2, 1000).message).toBe('That course departed in the past. Plot it again.');
    expect(commitCourse(officer, trip, jd, LENT_TANK_KG + 1).message).toBe(`That course needs more fuel than ${LENT_NAME} carries.`);
    expect(berthAt('shackleton').body).toBe('moon');
  });

  it('needs a loan', () => {
    const civilian = trusted();
    const course = planCourse(livingSol, lentOrder('highport', 'shackleton', civilian.clock.jd, 0, 2, false, LENT_TANK_KG));
    const trip = tripOf(course, 'highport', 'shackleton');
    expect(commitCourse(civilian, trip, civilian.clock.jd, 1000).message).toBe(`No navy has lent you ${LENT_NAME}.`);
    expect(DAY).toBe(86_400);
  });
});
