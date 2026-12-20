import { beforeAll, describe, expect, it } from 'vitest';
import { SECONDS_PER_DAY as DAY } from '../astro/constants';
import { planCourse } from '../flight/navigation';
import { Propagator } from '../flight/propagator';
import { VEGA_TANK_KG, berthAt, transferToTrip, tripToTransfer } from './bridge';
import { newCareer, parseCareer, type Career } from './career';
import { ContractDesk } from './desk';
import { cannotResign } from './service';
import { livingSol } from './system';
import {
  commitCourse,
  settleVega,
  tripOf,
  vegaArrives,
  vegaCommand,
  vegaCourse,
  vegaKm,
  vegaOrder,
} from './vega';

const NOW = Date.UTC(2026, 11, 20, 12);

/** A captain the Earth Navy trusts, docked at Highport. */
function trusted(): Career {
  const c = newCareer(NOW, 'vega');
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
  vegaCommand(career, { kind: 'vega', action: 'fly', to: 'shackleton', drive: 1, longCoast: false });

let officer: Career;
let flying: Career;
beforeAll(() => {
  officer = enlist(trusted());
  flying = fly(officer).career;
});

describe('the loan', () => {
  it('comes with a commission: Vega, fuelled at the navy home port', () => {
    expect(officer.vega).toMatchObject({
      navy: 'earth-accord',
      dockedAt: 'highport',
      fuelKg: VEGA_TANK_KG,
      trip: null,
      arrivalFuelKg: null,
    });
    expect(officer.log.at(-1)!.text).toContain('lends you the frigate Vega');
  });

  it('reaches officers commissioned before Vega was lent', () => {
    const { vega: _, ...before } = officer;
    const settled = settleVega(before, before.clock.jd + 1);
    expect(settled.vega).toMatchObject({ dockedAt: 'highport', fuelKg: VEGA_TANK_KG, since: before.clock.jd + 1 });
    expect(settled.log.at(-1)!.text).toBe('The Earth Navy lends you the frigate Vega at Highport.');
  });

  it('goes back when the captain resigns, but not while she flies', () => {
    expect(cannotResign(flying)).toBe('Bring Vega to a berth before you resign.');
    const berthed = settleVega(flying, vegaArrives(flying.vega!)! + 0.01);
    expect(cannotResign(berthed)).toBe('');
    const resigned = new ContractDesk(berthed).command(berthed, { kind: 'contract', action: 'resign', id: '' }).career;
    expect(resigned.commission).toBeUndefined();
    expect(resigned.vega).toBeUndefined();
    expect('vega' in resigned).toBe(false);
  });
});

describe('flying her on Living Sol', () => {
  it('plots from her berth and keeps the fuel the planner promises', () => {
    const loan = flying.vega!;
    expect(loan.dockedAt).toBeNull();
    expect(loan.trip).toMatchObject({ from: 'highport', to: 'shackleton', drive: 1, longCoast: false });
    expect(loan.epoch).toBe(officer.clock.jd);
    expect(loan.fuelKg).toBe(VEGA_TANK_KG);
    expect(loan.arrivalFuelKg).toBeGreaterThan(0);
    expect(loan.arrivalFuelKg).toBeLessThan(VEGA_TANK_KG);
    expect(flying.log.at(-1)!.text).toBe('Vega set out from Highport for Shackleton Port.');
  });

  it('berths on Sol’s date, not before', () => {
    const arrives = vegaArrives(flying.vega!)!;
    expect(settleVega(flying, arrives - 1 / 1440).vega!.trip).not.toBeNull();
    const berthed = settleVega(flying, arrives + 1);
    expect(berthed.vega).toMatchObject({
      dockedAt: 'shackleton',
      fuelKg: flying.vega!.arrivalFuelKg,
      trip: null,
      arrivalFuelKg: null,
      epoch: arrives,
    });
    expect(berthed.log.at(-1)).toEqual({ jd: arrives, text: expect.stringMatching(/^Vega berthed at Shackleton Port with \d+\.\d t of fuel\.$/) });
  });

  it('will not set out twice, nor for the port she is at', () => {
    expect(fly(flying).message).toBe('Vega is already under way.');
    const home = vegaCommand(officer, { kind: 'vega', action: 'fly', to: 'highport', drive: 1, longCoast: false });
    expect(home.message).toBe('Vega is berthed at Highport already.');
    const odd = vegaCommand(officer, { kind: 'vega', action: 'fly', to: 'shackleton', drive: 1.2, longCoast: false });
    expect(odd.message).toBe('Choose 1, 1.5, 2, 2.5 or 3 g.');
  });

  it('refuels at a berth, on the navy’s account', () => {
    const berthed = settleVega(flying, vegaArrives(flying.vega!)! + 1);
    const full = vegaCommand(berthed, { kind: 'vega', action: 'refuel' });
    expect(full.career.vega!.fuelKg).toBe(VEGA_TANK_KG);
    expect(full.career.credits).toBe(berthed.credits);
    expect(full.message).toBe('Refuelled Vega at Shackleton Port; the Earth Navy pays.');
    expect(vegaCommand(full.career, { kind: 'vega', action: 'refuel' }).message).toBe("Vega's tanks are full.");
    expect(vegaCommand(flying, { kind: 'vega', action: 'refuel' }).message).toBe('Vega refuels at a berth.');
  });

  it('is in the save, in flight and berthed', () => {
    for (const career of [officer, flying]) {
      const parsed = parseCareer(JSON.parse(JSON.stringify(career)));
      expect(parsed.ok && parsed.career.vega).toEqual(career.vega);
    }
    const broken = { ...flying, vega: { ...flying.vega!, dockedAt: 'highport' } };
    expect(parseCareer(JSON.parse(JSON.stringify(broken))).ok).toBe(false);
  });

  it('is drawn along the course she flies: at her berth until she leaves, at the far berth when she arrives', () => {
    const loan = flying.vega!;
    const course = vegaCourse(loan)!;
    expect(course.arrival).toBeCloseTo(loan.trip!.arrival, 6);
    const start = vegaKm(loan, course, loan.epoch);
    const end = vegaKm(loan, course, vegaArrives(loan)!);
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
    const course = planCourse(livingSol, vegaOrder('highport', 'shackleton', jd, 0, 2, false, VEGA_TANK_KG, gravity));
    const trip = tripOf(course, 'highport', 'shackleton');
    // /ship counts from its own epoch; the bridge carries the course across.
    const shipEpoch = jd - 0.5;
    const transfer = tripToTransfer(trip, gravity, shipEpoch, VEGA_TANK_KG)!;
    const back = transferToTrip(transfer, shipEpoch, jd)!;
    const done = commitCourse(officer, back, jd, course.startFuel - course.fuelUsed);
    expect(done.message).toBe('Vega set out from Highport for Shackleton Port.');
    expect(done.career.vega!.trip!.arrival).toBeCloseTo(trip.arrival, 3);
    expect(done.career.vega!.arrivalFuelKg).toBeCloseTo(course.startFuel - course.fuelUsed, 6);
  });

  it('is refused from another berth, after its departure, or past the fuel aboard', () => {
    const jd = officer.clock.jd;
    const course = planCourse(livingSol, vegaOrder('shackleton', 'highport', jd, 0, 2, false, VEGA_TANK_KG));
    const wrong = commitCourse(officer, tripOf(course, 'shackleton', 'highport'), jd, 1000);
    expect(wrong.message).toBe('Vega is berthed at Highport already.');
    const home = planCourse(livingSol, vegaOrder('highport', 'shackleton', jd, 0, 2, false, VEGA_TANK_KG));
    const trip = tripOf(home, 'highport', 'shackleton');
    expect(commitCourse(officer, trip, jd - 2, 1000).message).toBe('That course departed in the past. Plot it again.');
    expect(commitCourse(officer, trip, jd, VEGA_TANK_KG + 1).message).toBe('That course needs more fuel than Vega carries.');
    expect(berthAt('shackleton').body).toBe('moon');
  });

  it('needs a loan', () => {
    const civilian = trusted();
    const course = planCourse(livingSol, vegaOrder('highport', 'shackleton', civilian.clock.jd, 0, 2, false, VEGA_TANK_KG));
    const trip = tripOf(course, 'highport', 'shackleton');
    expect(commitCourse(civilian, trip, civilian.clock.jd, 1000).message).toBe('No navy has lent you Vega.');
    expect(DAY).toBe(86_400);
  });
});
