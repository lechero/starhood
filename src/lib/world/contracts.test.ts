import { describe, expect, it } from 'vitest';

import { SECONDS_PER_DAY as DAY } from '../astro/constants';
import { type Career, newCareer, parseCareer } from './career';
import {
  BOARD_DAYS,
  ESCORT_WAIT_DAYS,
  MAX_JOBS,
  PARTNER_RATE,
  REPAIRS,
  TRUSTED,
  TURNAROUND_DAYS,
  board,
  cannotTake,
  emptyBook,
  inFormation,
  type Offer,
} from './contracts';
import { ContractDesk } from './desk';
import { FACTION_IDS, type FactionId, relation } from './factions';
import { REFITS, cannotFit, captainStrength, repairsFor } from './refits';
import { SQUADRON_BY_ID } from './forces';
import type { PortId } from './ports';
import type { TradeSave } from './trading';

const START = Date.parse('2026-12-10T00:00:00Z');
const fresh = () => newCareer(START, 'contract-test');
const EPOCH = fresh().clock.jd - 30;

/** The career with its ship docked at a port on a date. */
function docked(c: Career, port: PortId, jd: number): Career {
  return {
    ...c,
    clock: { ...c.clock, jd },
    ships: [{ ...c.ships[0], dockedAt: port }],
    trade: { epoch: EPOCH, fleet: [{ trip: null }] } as unknown as TradeSave,
  };
}
/** The career with its ship between two ports, as the exchange would record it. */
function flying(c: Career, from: PortId, to: PortId, drive: number, left: number, arrival: number, jd: number): Career {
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

function signed(port: PortId, kind: Offer['kind'], tweak: (c: Career) => Career = (c) => c) {
  const jd = fresh().clock.jd;
  const career = tweak(docked(fresh(), port, jd));
  const desk = new ContractDesk(career);
  desk.settle(career);
  const offer = desk.board(port, jd).find((o) => o.kind === kind)!;
  const { career: next, message } = desk.command(career, { kind: 'contract', action: 'accept', id: offer.id });
  expect(message).toMatch(/^Signed/);
  return { desk, offer, career: next, jd };
}

describe('contract boards', () => {
  const desk = new ContractDesk(fresh());
  const jd = fresh().clock.jd;

  it('are the same for the same port and window, and change with the next posting', () => {
    const a = desk.board('highport', jd).map((o) => o.id);
    expect(desk.board('highport', jd + 0.5).map((o) => o.id)).toEqual(a);
    expect(new ContractDesk(fresh()).board('highport', jd).map((o) => o.id)).toEqual(a);
    expect(desk.board('highport', jd + BOARD_DAYS).map((o) => o.id)).not.toEqual(a);
  });

  it('exist only where a port has a contracts office, or a black market', () => {
    expect(desk.board('psyche-deep', jd)).toEqual([]);
    const pallas = desk.board('pallas-freehold', jd);
    expect(pallas.length).toBeGreaterThan(0);
    expect(pallas.every((o) => o.client === 'raiders' && (o.kind === 'smuggle' || o.kind === 'ride'))).toBe(true);
    // Halden's war work follows its ordinary board while the claims campaign is on.
    expect(desk.board('rheasilvia', jd).map((o) => o.kind)).toEqual([
      'courier',
      'courier',
      'escort',
      'patrol',
      'charter',
      'bounty',
      'front',
      'supply',
      'assault',
    ]);
  });

  it('carry the same bounty everywhere for a crew that is striking, with danger money near it', () => {
    const bounties = (['highport', 'occator', 'rheasilvia'] as const).map((p) => desk.board(p, jd).find((o) => o.kind === 'bounty')!);
    expect(new Set(bounties.map((b) => b.id)).size).toBe(1);
    expect(bounties[0].crew).toBe('raiders-tacks');
    expect(bounties[0].to).toBe('rheasilvia');
    const patrol = desk.board('rheasilvia', jd).find((o) => o.kind === 'patrol')!;
    expect(patrol.danger).toBe(true);
    const quiet = desk.board('terminator', jd).find((o) => o.kind === 'patrol')!;
    expect(quiet.danger).toBe(false);
    expect(patrol.pay / patrol.days).toBeGreaterThan(quiet.pay / quiet.days);
  });

  it('say why a job cannot be taken', () => {
    const offers = desk.board('highport', jd);
    const courier = offers.find((o) => o.kind === 'courier')!;
    const book = emptyBook();
    const standing = fresh().standing;
    expect(cannotTake(courier, book, standing, null, jd)).toMatch(/Dock/);
    expect(cannotTake(courier, book, standing, 'occator', jd)).toMatch(/Sign at Highport/);
    expect(cannotTake(courier, book, standing, 'highport', courier.expires + 1)).toMatch(/lapsed/);
    expect(cannotTake({ ...courier, needs: 25 }, book, standing, 'highport', jd)).toMatch(/Trusted/);
    expect(cannotTake(courier, book, standing, 'highport', jd)).toBe('');
    const full = { ...book, jobs: Array.from({ length: MAX_JOBS }, () => ({ offer: courier, accepted: jd, started: null, repelled: 0 })) };
    expect(cannotTake({ ...courier, id: 'x' }, full, standing, 'highport', jd)).toMatch(/3 jobs/);
    const escort = offers.find((o) => o.kind === 'escort')!;
    const busy = { ...book, jobs: [{ offer: { ...escort, id: 'other' }, accepted: jd, started: null, repelled: 0 }] };
    expect(cannotTake(escort, busy, standing, 'highport', jd)).toMatch(/ties up your ship/);
  });
});

describe('a courier job', () => {
  it('pays on delivery before the deadline, and pleases the client more than its rivals', () => {
    const { desk, offer, career, jd } = signed('highport', 'courier');
    desk.settle(flying(career, 'highport', offer.to, 3, jd + 0.1, jd + 5, jd + 0.1));
    const { career: done, notes } = desk.settle(docked(career, offer.to, jd + 5.01));
    expect(notes[0]).toMatch(/Delivered/);
    expect(done.credits).toBe(career.credits + offer.pay);
    expect(done.standing[offer.client]).toBe(2);
    for (const id of FACTION_IDS)
      if (id !== offer.client && id !== 'raiders' && relation(done.relations, offer.client, id).stance === 'rival')
        expect(done.standing[id]).toBe(-1);
    expect(done.contracts!.jobs).toEqual([]);
    expect(done.contracts!.results.at(-1)).toMatchObject({ id: offer.id, outcome: 'completed', credits: offer.pay });
    expect(desk.board('highport', jd).some((o) => o.id === offer.id)).toBe(true);
    expect(cannotTake(offer, done.contracts!, done.standing, 'highport', jd)).toBe('Already taken.');
  });

  it('fails when the deadline passes first', () => {
    const { desk, offer, career } = signed('highport', 'courier');
    const { career: late, notes } = desk.settle(docked(career, 'highport', offer.deadline + 0.1));
    expect(notes[0]).toMatch(/missed its deadline/);
    expect(late.standing[offer.client]).toBe(-3);
    expect(late.credits).toBe(career.credits);
  });
});

describe('an escort job', () => {
  it('needs you to leave with the convoy, at its drive, for its port', () => {
    const { desk, offer, career, jd } = signed('highport', 'escort');
    const { career: left, notes } = desk.settle(flying(career, 'highport', offer.to, 3, jd + 0.1, jd + 4, jd + 0.1));
    expect(notes[0]).toMatch(/without the/);
    expect(left.contracts!.jobs).toEqual([]);
  });

  it('holds the convoy for you when you sign late, and sails without you after that', () => {
    const { desk, offer, career, jd } = signed('highport', 'escort');
    const held = career.contracts!.jobs[0].offer.deadline;
    expect(held).toBeGreaterThanOrEqual(jd + ESCORT_WAIT_DAYS);
    expect(held).toBeGreaterThanOrEqual(offer.deadline);
    const late = held + 0.01;
    const { career: left, notes } = desk.settle(flying(career, 'highport', offer.to, offer.drive, late, late + 4, late));
    expect(notes[0]).toMatch(/sailed without you/);
    expect(left.contracts!.results.at(-1)!.outcome).toBe('failed');
  });

  it('pays when you bring the convoy in, with a bonus when you beat raiders off', () => {
    const { desk, offer, career, jd } = signed('highport', 'escort');
    const away = desk.settle(flying(career, 'highport', offer.to, offer.drive, jd + 0.1, jd + 20, jd + 0.1)).career;
    expect(away.contracts!.jobs[0].started).toBeCloseTo(jd + 0.1, 9);
    const { career: done } = desk.settle(docked(away, offer.to, jd + 20.01));
    expect(done.credits).toBe(career.credits + offer.pay);
  });

  it('meets the raiders working the port it brakes into', () => {
    const { desk, offer, career, jd } = signed('shackleton', 'escort', (c) => ({ ...c, standing: { ...c.standing, selene: 30 } }));
    expect(offer.to).toBe('rheasilvia');
    expect(offer.danger).toBe(true);
    const away = desk.settle(flying(career, 'shackleton', 'rheasilvia', 1, jd + 0.1, jd + 2, jd + 0.1)).career;
    const job = away.contracts!.jobs[0];
    const strike = desk.convoyStrike(job, jd + 2);
    expect(strike.crew).toBe(SQUADRON_BY_ID.get('raiders-tacks'));
    const { career: done } = desk.settle(docked(away, 'rheasilvia', jd + 2.01));
    const expected = { taken: -REPAIRS, repelled: offer.pay + offer.bonus, deterred: offer.pay, clear: offer.pay, paid: NaN }[
      strike.outcome
    ];
    expect(done.credits).toBe(career.credits + expected);
    expect(done.contracts!.results.at(-1)!.outcome).toBe(strike.outcome === 'taken' ? 'failed' : 'completed');
  });
});

describe('a patrol', () => {
  it('starts at once when signed at the station, and pays after its days', () => {
    const { desk, offer, career, jd } = signed('occator', 'patrol');
    expect(career.contracts!.jobs[0].started).toBe(jd);
    expect(career.contracts!.duties).toEqual([{ port: 'occator', from: jd, until: jd + offer.days, strength: 1 }]);
    const midway = desk.settle(docked(career, 'occator', jd + 1)).career;
    expect(midway.contracts!.jobs).toHaveLength(1);
    const { career: done, notes } = desk.settle(docked(midway, 'occator', jd + offer.days + 0.01));
    expect(notes.at(-1)).toMatch(/Finished/);
    const repelled = done.contracts!.results.at(-1)!.credits - offer.pay;
    expect(repelled % offer.bonus).toBe(0);
    expect(done.credits).toBe(career.credits + offer.pay + repelled);
  });

  it('is abandoned if you leave early, and the watch ends when you leave', () => {
    const { desk, offer, career, jd } = signed('occator', 'patrol');
    const { career: left } = desk.settle(flying(career, 'occator', 'phobos-yard', 3, jd + 1, jd + 30, jd + 1));
    expect(left.contracts!.results.at(-1)!.outcome).toBe('abandoned');
    expect(left.standing[offer.client]).toBe(-4);
    expect(left.contracts!.duties[0].until).toBeCloseTo(jd + 1, 9);
  });
});

describe('a bounty', () => {
  it('finds no crew away from where it works', () => {
    const { desk, offer, career, jd } = signed('highport', 'bounty');
    const { message, career: same } = desk.command(career, { kind: 'contract', action: 'hunt', id: offer.id });
    expect(message).toMatch(/No sign of the Tacks off Highport/);
    expect(same).toBe(career);
    expect(jd).toBeGreaterThan(0);
  });

  it('is a fight off the port the crew works, won or lost', () => {
    const { desk, offer, career, jd } = signed('rheasilvia', 'bounty');
    const { career: after, message } = desk.command(career, { kind: 'contract', action: 'hunt', id: offer.id });
    const result = after.contracts!.results.at(-1)!;
    expect(message).toBe(after.log.at(-1)!.text);
    const tacks = SQUADRON_BY_ID.get('raiders-tacks')!;
    if (result.outcome === 'completed') {
      expect(after.credits).toBe(career.credits + offer.pay);
      expect(after.contracts!.scattered).toEqual([{ crew: tacks.id, at: jd }]);
      expect(desk.raids.lurkers('rheasilvia', jd + 0.5)).not.toContain(tacks);
    } else {
      expect(result.outcome).toBe('failed');
      expect(after.credits).toBe(career.credits - REPAIRS);
    }
    expect(after.contracts!.jobs).toEqual([]);
  });

  it('is withdrawn when the crew goes home before anyone finds them', () => {
    const { desk, offer, career, jd } = signed('highport', 'bounty');
    const tacks = SQUADRON_BY_ID.get('raiders-tacks')!;
    const raid = desk.raids.recent(jd + 30, 60, 'rheasilvia').find((r) => r.crewLeft !== null)!;
    expect(raid.crewLeft!).toBeLessThan(offer.deadline);
    const gone = raid.crewLeft! + 0.5;
    expect(desk.raids.lurkers('rheasilvia', gone)).not.toContain(tacks);
    const { career: after, notes } = desk.settle(docked(career, 'highport', gone));
    expect(notes[0]).toMatch(/went home before anyone found them/);
    expect(after.contracts!.results.at(-1)!.outcome).toBe('withdrawn');
    expect(after.credits).toBe(career.credits);
    // Word got round: the crew is no longer reported, so no board posts the bounty again.
    expect(desk.board('highport', gone).some((o) => o.kind === 'bounty')).toBe(false);
  });
});

describe('saves', () => {
  it('keep the contract book through validation', () => {
    const { career } = signed('occator', 'patrol');
    const saved = { ...career, trade: undefined, ships: [{ ...career.ships[0], dockedAt: 'occator' as const }] };
    const parsed = parseCareer(JSON.parse(JSON.stringify(saved)));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.career.contracts).toEqual(career.contracts);
    const tampered = JSON.parse(JSON.stringify(saved));
    tampered.contracts.jobs[0].offer.pay = -5;
    expect(parseCareer(tampered).ok).toBe(false);
  });
});

describe('a quiet Sol', () => {
  it('posts no bounties when no crew has struck lately', () => {
    const jd = fresh().clock.jd;
    const offers = board('rheasilvia', jd, { reported: new Map() });
    expect(offers.every((o) => o.kind !== 'bounty')).toBe(true);
  });
});

/** A career that stands at `value` with `client`. */
const standing = (client: FactionId, value: number) => (c: Career) => ({ ...c, standing: { ...c.standing, [client]: value } });

describe('standing', () => {
  it('decides who will deal with you: nothing when Hostile, parcels only when Wary', () => {
    const jd = fresh().clock.jd;
    const desk = new ContractDesk(fresh());
    // Standing tiers alone: leave out what a well-paid job would also want.
    const escort = { ...desk.board('highport', jd).find((o) => o.kind === 'escort')!, needs: 0 };
    const parcel = { ...escort, kind: 'courier' as const };
    const at = (value: number) => ({ ...fresh().standing, [escort.client]: value });
    expect(cannotTake(escort, emptyBook(), at(-60), 'highport', jd)).toMatch(/will not deal with you/);
    expect(cannotTake(parcel, emptyBook(), at(-60), 'highport', jd)).toMatch(/will not deal with you/);
    expect(cannotTake(escort, emptyBook(), at(-30), 'highport', jd)).toMatch(/only trusts you with parcels/);
    expect(cannotTake(parcel, emptyBook(), at(-30), 'highport', jd)).toBe('');
    expect(cannotTake(escort, emptyBook(), at(0), 'highport', jd)).toBe('');
  });
});

describe('a charter', () => {
  const jd = fresh().clock.jd;
  const desk = new ContractDesk(fresh());

  it('is posted where a company that runs convoys has its home, along its own lanes', () => {
    for (const [port, client] of [
      ['highport', 'meridian'],
      ['shackleton', 'selene'],
      ['rheasilvia', 'halden'],
      ['occator', 'occator'],
    ] as const) {
      const charter = desk.board(port, jd).find((o) => o.kind === 'charter')!;
      expect(charter.client).toBe(client);
      expect(charter.needs).toBe(TRUSTED);
      const legs = charter.legs!;
      expect(legs.length).toBeGreaterThanOrEqual(2);
      expect(legs[0].from).toBe(port);
      for (let k = 1; k < legs.length; k++) expect(legs[k].from).toBe(legs[k - 1].to);
      expect(charter.to).toBe(legs.at(-1)!.to);
      expect(charter.pay).toBe(legs.reduce((sum, l) => sum + l.pay, 0));
    }
    expect(desk.board('phobos-yard', jd).some((o) => o.kind === 'charter')).toBe(false);
  });

  it('wants Trusted standing', () => {
    const charter = desk.board('shackleton', jd).find((o) => o.kind === 'charter')!;
    expect(cannotTake(charter, emptyBook(), fresh().standing, 'shackleton', jd)).toMatch(/wants Trusted standing/);
  });

  it('flies leg after leg, paid as each convoy docks, with a bonus at the end', () => {
    const { desk, offer, career, jd } = signed('shackleton', 'charter', standing('selene', 30));
    const legs = offer.legs!;
    let c = career;
    let t = jd;
    let paid = 0;
    for (const [k, leg] of legs.entries()) {
      const left = t + 0.1;
      c = desk.settle(flying(c, leg.from, leg.to, offer.drive, left, left + 10, left)).career;
      const job = c.contracts!.jobs[0];
      expect(job.started).toBeCloseTo(left, 9);
      expect(inFormation(c.contracts)?.name).toBe(leg.lead);
      const strike = desk.convoyStrike(job, left + 10, captainStrength(c));
      const before = c.credits;
      const { career: after, notes } = desk.settle(docked(c, leg.to, left + 10.01));
      if (strike.outcome === 'taken') {
        expect(notes[0]).toMatch(/charter is over/);
        expect(after.credits).toBe(before - REPAIRS);
        expect(after.contracts!.results.at(-1)!.credits).toBe(paid - REPAIRS);
        return;
      }
      const legPay = leg.pay + (strike.outcome === 'repelled' ? Math.round(leg.pay / 2) : 0);
      paid += legPay;
      if (k < legs.length - 1) {
        expect(after.credits).toBe(before + legPay);
        const next = after.contracts!.jobs[0];
        expect(next.leg).toBe(k + 1);
        expect(next.started).toBeNull();
        expect(next.due).toBeCloseTo(left + 10 + TURNAROUND_DAYS, 9);
        expect(next.earned).toBe(paid);
        expect(inFormation(after.contracts)).toBeNull();
      } else {
        expect(after.credits).toBe(before + legPay + offer.bonus);
        expect(after.contracts!.jobs).toEqual([]);
        const result = after.contracts!.results.at(-1)!;
        expect(result.outcome).toBe('completed');
        expect(result.credits).toBe(paid + offer.bonus);
        expect(after.standing.selene).toBe(30 + 8);
      }
      c = after;
      t = left + 10.01;
    }
  });

  it('is over when the captain misses a convoy, and keeps what the legs paid', () => {
    const { desk, offer, career, jd } = signed('shackleton', 'charter', standing('selene', 30));
    const [first, second] = offer.legs!;
    let c = desk.settle(flying(career, first.from, first.to, offer.drive, jd + 0.1, jd + 10, jd + 0.1)).career;
    c = desk.settle(docked(c, first.to, jd + 10.01)).career;
    const job = c.contracts!.jobs[0];
    if (!job) return; // raiders took the first convoy: covered above
    const late = job.due! + 0.5;
    const { career: after, notes } = desk.settle(flying(c, second.from, second.to, offer.drive, late, late + 10, late));
    expect(notes[0]).toMatch(/sailed without you/);
    const result = after.contracts!.results.at(-1)!;
    expect(result.outcome).toBe('failed');
    expect(result.credits).toBe(job.earned);
    expect(after.standing.selene).toBe(30 - 3);
  });

  it('meets the raiders where they work: a strike beaten off pays half again, a lost one ends it', () => {
    const { desk, career, jd } = signed('rheasilvia', 'charter', standing('halden', 30));
    const job = career.contracts!.jobs[0];
    const [first] = job.offer.legs!;
    expect(first.to).toBe('psyche-deep');
    // The Corvids work Psyche from late January 2027.
    const arrive = Date.parse('2027-02-01T00:00:00Z') / 86_400_000 + 2_440_587.5;
    const away = desk.settle(flying(career, 'rheasilvia', 'psyche-deep', 1, jd + 0.1, arrive, jd + 0.1)).career;
    const strike = desk.convoyStrike(away.contracts!.jobs[0], arrive, captainStrength(away));
    expect(strike.crew?.id).toBe('raiders-corvids');
    // Try other charters until one convoy is lost and one is beaten off, so both ends are covered.
    const outcomes = new Map<string, Career>();
    for (let n = 0; n < 60 && outcomes.size < 2; n++) {
      const offer = { ...job.offer, id: `charter:test:${n}` };
      const trial: Career = { ...away, contracts: { ...away.contracts!, jobs: [{ ...away.contracts!.jobs[0], offer }] } };
      const fresh = new ContractDesk(trial);
      fresh.settle(trial);
      const outcome = fresh.convoyStrike(trial.contracts!.jobs[0], arrive, captainStrength(trial)).outcome;
      if (outcome === 'clear' || outcome === 'deterred' || outcomes.has(outcome)) continue;
      const { career: after, notes } = fresh.settle(docked(trial, 'psyche-deep', arrive + 0.01));
      outcomes.set(outcome, after);
      if (outcome === 'taken') {
        expect(notes[0]).toMatch(/took her cargo\. The charter is over/);
        expect(after.credits).toBe(trial.credits - REPAIRS);
        expect(after.contracts!.jobs).toEqual([]);
      } else {
        expect(after.credits).toBe(trial.credits + first.pay + Math.round(first.pay / 2));
        expect(after.contracts!.jobs[0].leg).toBe(1);
      }
    }
    expect([...outcomes.keys()].sort()).toEqual(['repelled', 'taken']);
  });

  it('pays a Partner a fifth more', () => {
    const offer = desk.board('shackleton', jd).find((o) => o.kind === 'charter')!;
    const { career } = signed('shackleton', 'charter', standing('selene', 70));
    const terms = career.contracts!.jobs[0].offer;
    expect(terms.legs!.map((l) => l.pay)).toEqual(offer.legs!.map((l) => Math.round(l.pay * PARTNER_RATE)));
    expect(terms.bonus).toBe(Math.round(offer.bonus * PARTNER_RATE));
  });
});

describe('refits', () => {
  const jd = fresh().clock.jd;
  const at = (port: PortId, tweak: (c: Career) => Career = (c) => c) => tweak(docked(fresh(), port, jd));

  it('are sold at the yards, to captains the yard deals with', () => {
    expect(cannotFit(at('occator'), REFITS['point-defence'])).toMatch(/does not fit these/);
    expect(cannotFit(at('shackleton'), REFITS['point-defence'])).toBe('');
    expect(cannotFit(at('shackleton'), REFITS.sensors)).toMatch(/wants Trusted standing/);
    expect(cannotFit(at('shackleton', standing('selene', 30)), REFITS.sensors)).toBe('');
    expect(cannotFit(at('shackleton', standing('selene', -30)), REFITS['point-defence'])).toMatch(/will not work on your ship/);
    expect(cannotFit(at('shackleton', standing('selene', 30)), REFITS.missiles)).toMatch(/does not fit these/);
    expect(cannotFit(at('highport', (c) => ({ ...c, credits: 100 })), REFITS.armour)).toMatch(/Not enough credits/);
  });

  it('cost credits once and add to what the ship brings to a fight', () => {
    const career = at('shackleton');
    const desk = new ContractDesk(career);
    expect(captainStrength(career)).toBe(1);
    const { career: fitted, message } = desk.command(career, { kind: 'contract', action: 'refit', id: 'point-defence' });
    expect(message).toMatch(/Point-defence turrets fitted to/);
    expect(fitted.credits).toBe(career.credits - REFITS['point-defence'].price);
    expect(captainStrength(fitted)).toBe(1.5);
    expect(desk.command(fitted, { kind: 'contract', action: 'refit', id: 'point-defence' }).message).toBe('Fitted.');
    expect(desk.command(fitted, { kind: 'contract', action: 'refit', id: 'warp-drive' }).message).toBe('No such refit.');
  });

  it('go to sea with the captain: a patrol counts the ship as fitted, armour halves repairs', () => {
    const ship = fresh().ships[0].id;
    const armed = (c: Career): Career => ({ ...c, fitted: { [ship]: ['point-defence', 'armour'] } });
    const { career } = signed('occator', 'patrol', armed);
    expect(career.contracts!.duties[0].strength).toBe(2);
    expect(repairsFor(career, REPAIRS)).toBe(REPAIRS / 2);
    expect(repairsFor(fresh(), REPAIRS)).toBe(REPAIRS);
  });

  it('and charters survive a save; a refit fitted twice does not', () => {
    const { career } = signed('shackleton', 'charter', standing('selene', 30));
    const ship = career.ships[0].id;
    const saved = { ...career, trade: undefined, fitted: { [ship]: ['sensors'] } };
    const parsed = parseCareer(JSON.parse(JSON.stringify(saved)));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.career.contracts).toEqual(career.contracts);
      expect(parsed.career.fitted).toEqual({ [ship]: ['sensors'] });
    }
    expect(parseCareer(JSON.parse(JSON.stringify({ ...saved, fitted: { [ship]: ['sensors', 'sensors'] } }))).ok).toBe(false);
    const lost = JSON.parse(JSON.stringify(saved));
    lost.contracts.jobs[0].leg = 5;
    expect(parseCareer(lost).ok).toBe(false);
  });
});
