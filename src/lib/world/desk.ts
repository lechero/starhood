// The contract desk: takes and settles a captain's jobs against what the
// ship actually did. It watches the career between steps of the exchange
// (when the ship leaves a port, where it arrives, how long it stayed) and
// pays, fails or extends each job from those facts and from the raids.
import { SECONDS_PER_DAY as DAY } from '../astro/constants';
import { type Career, addLog, adjustStanding } from './career';
import type { Class } from '../flight/registry';
import {
  type Intel,
  ESCORT_WAIT_DAYS,
  INTEL_DAYS,
  type Job,
  type JobOutcome,
  type Offer,
  PARTNER_RATE,
  REPAIRS,
  TURNAROUND_DAYS,
  board,
  cannotTake,
  emptyBook,
  legOf,
  raidEffects,
  title,
  trimBook,
} from './contracts';
import { FACTIONS, FACTION_IDS, type FactionId, relation, standingTier } from './factions';
import { ForceSchedule, SQUADRON_BY_ID, type Squadron, inSentence } from './forces';
import { PORTS, type PortId } from './ports';
import { random } from './random';
import {
  PATROL_EYES,
  RaidLog,
  type RaidOutcome,
  guardStrength,
  squadronStrength,
  strengthOf,
  strikeOdds,
} from './raids';
import { REFITS, REFIT_IDS, type RefitId, cannotFit, captainStrength, fittedTo, repairsFor } from './refits';

/** Contract work, and the yard work that fits a ship for it: `id` is the offer, the job or the refit. */
export type ContractCommand = { kind: 'contract'; action: 'accept' | 'abandon' | 'hunt' | 'refit'; id: string };

/** Standing a finished job earns with its client. */
const GAIN = { courier: 2, escort: 4, patrol: 4, bounty: 6, charter: 8 } as const;
/** Standing lost for letting a client down, and for walking away. */
const LETDOWN = 3;
const WALKOUT = 4;

/** Where the captain's ship is: docked, or on a trip between two dates. */
export interface Where {
  docked: PortId | null;
  trip: { from: PortId; to: PortId; drive: number; left: number; arrival: number } | null;
}

export function whereIs(career: Career): Where {
  const trade = career.trade;
  // The captain flies the first ship of the fleet; the others run their own routes.
  const trip = trade?.fleet[0]?.trip;
  return {
    docked: career.ships[0].dockedAt,
    trip: trip
      ? {
          from: trip.from,
          to: trip.to,
          drive: trip.drive,
          left: trade.epoch + trip.at / DAY,
          arrival: trade.epoch + trip.arrival / DAY,
        }
      : null,
  };
}

export interface ConvoyStrike {
  outcome: RaidOutcome | 'clear';
  crew: Squadron | null;
}

export interface Settled {
  career: Career;
  /** What happened to the captain's jobs, for the page to say. */
  notes: string[];
}

export class ContractDesk {
  readonly raids: RaidLog;
  private last: Where;
  private lastJd: number;

  constructor(career: Career, schedule = new ForceSchedule()) {
    this.raids = new RaidLog(schedule, raidEffects(career.contracts, career.relations));
    this.last = whereIs(career);
    this.lastJd = career.clock.jd;
  }

  intel(jd: number): Intel {
    return { reported: this.raids.reported(jd, INTEL_DAYS) };
  }

  board(port: PortId, jd: number) {
    return board(port, jd, this.intel(jd));
  }

  /** Bring the raids in line with what the career's book says the captain did. */
  sync(career: Career) {
    const effects = raidEffects(career.contracts, career.relations);
    if (!this.raids.sameEffects(effects)) this.raids.reset(effects);
  }

  /**
   * Whether raiders strike a convoy the captain brings into port at `jd`, and
   * how it goes: an escort's convoy, or a charter's current leg. `own` is what
   * the captain's ship brings to the fight.
   */
  convoyStrike(job: Job, jd: number, own = strengthOf('Courier')): ConvoyStrike {
    const { offer } = job;
    if (offer.kind === 'charter') {
      const leg = legOf(job);
      return this.strike(leg.to, leg.leadHull, `convoy:${offer.id}:${job.leg ?? 0}`, jd, own);
    }
    return this.strike(offer.to, offer.leadHull ?? 'Hauler', `convoy:${offer.id}`, jd, own);
  }

  private strike(port: PortId, hull: Class, seed: string, jd: number, own: number): ConvoyStrike {
    const crews = this.raids.lurkers(port, jd);
    if (!crews.length) return { outcome: 'clear', crew: null };
    const crew = crews.reduce((a, b) => (squadronStrength(b) > squadronStrength(a) ? b : a));
    const attack = squadronStrength(crew);
    const defence = guardStrength(this.raids.guardsAt(port, jd)) * PATROL_EYES + own + strengthOf(hull);
    if (attack < defence) return { outcome: 'deterred', crew };
    const roll = random(seed)();
    return { outcome: roll < strikeOdds(attack, defence) ? 'taken' : 'repelled', crew };
  }

  /** Settle every job against what happened since the last look. */
  settle(career: Career): Settled {
    this.sync(career);
    const jd = career.clock.jd;
    const now = whereIs(career);
    const before = this.last;
    const since = this.lastJd;
    this.last = now;
    this.lastJd = jd;
    const arrived =
      before.trip && (!now.trip || now.trip.left !== before.trip.left) && before.trip.arrival <= jd + 1e-9
        ? { port: before.trip.to, jd: before.trip.arrival }
        : null;
    const departed = now.trip && (!before.trip || before.trip.left !== now.trip.left) ? now.trip : null;
    const book = career.contracts;
    if (!book?.jobs.length) return { career, notes: [] };

    const notes: string[] = [];
    let next = career;
    const keep: Job[] = [];
    for (const job of book.jobs) {
      const offer = job.offer;
      const done = (outcome: JobOutcome, credits: number, note: string, at = jd) => {
        next = this.close(next, job, outcome, credits, note, at);
        notes.push(note);
      };
      switch (offer.kind) {
        case 'courier': {
          if (arrived?.port === offer.to) {
            if (arrived.jd <= offer.deadline)
              done('completed', offer.pay, `Delivered the parcel to ${PORTS[offer.to].name}.`, arrived.jd);
            else done('failed', 0, `The parcel reached ${PORTS[offer.to].name} too late.`, arrived.jd);
          } else if (jd > offer.deadline) done('failed', 0, `The parcel for ${PORTS[offer.to].name} missed its deadline.`, offer.deadline);
          else keep.push(job);
          break;
        }
        case 'escort': {
          if (job.started === null) {
            if (departed && departed.left > offer.deadline) {
              done('failed', 0, `The ${offer.lead} sailed without you.`, offer.deadline);
            } else if (departed) {
              const together =
                departed.from === offer.port &&
                departed.to === offer.to &&
                departed.drive === offer.drive &&
                departed.left <= offer.deadline;
              if (together) {
                keep.push({ ...job, started: departed.left });
                next = addLog(next, departed.left, `Left ${PORTS[offer.port].name} in formation with the ${offer.lead}.`);
              } else done('failed', 0, `You left ${PORTS[offer.port].name} without the ${offer.lead}.`, departed.left);
            } else if (jd > offer.deadline) done('failed', 0, `The ${offer.lead} sailed without you.`, offer.deadline);
            else keep.push(job);
          } else if (arrived?.port === offer.to) {
            const strike = this.convoyStrike(job, arrived.jd, captainStrength(next));
            const crew = strike.crew?.name;
            const into = PORTS[offer.to].name;
            if (strike.outcome === 'taken')
              done('failed', -repairsFor(next, REPAIRS), `${crew} struck as the ${offer.lead} braked into ${into} and took her cargo.`, arrived.jd);
            else if (strike.outcome === 'repelled')
              done('completed', offer.pay + offer.bonus, `${crew} struck the ${offer.lead} off ${into}. You beat them off.`, arrived.jd);
            else
              done(
                'completed',
                offer.pay,
                strike.outcome === 'deterred'
                  ? `Brought the ${offer.lead} into ${into}. ${crew} watched and let her pass.`
                  : `Brought the ${offer.lead} safely into ${into}.`,
                arrived.jd,
              );
          } else keep.push(job);
          break;
        }
        case 'patrol': {
          if (job.started === null) {
            const there = arrived?.port === offer.to ? arrived.jd : null;
            if (there !== null && there <= offer.deadline) {
              keep.push({ ...job, started: there });
              next = this.onDuty(next, offer.to, there, there + offer.days);
              next = addLog(next, there, `On station at ${PORTS[offer.to].name} for ${offer.days} days.`);
            } else if (jd > offer.deadline || there !== null)
              done('failed', 0, `Never reached station at ${PORTS[offer.to].name} in time.`, Math.min(jd, offer.deadline));
            else keep.push(job);
          } else {
            const end = job.started + offer.days;
            if (departed && departed.left < end) {
              next = this.offDuty(next, offer.to, job.started, departed.left);
              done('abandoned', 0, `Left the patrol at ${PORTS[offer.to].name} early.`, departed.left);
            } else if (jd >= end) {
              const repelled = this.watched(offer.to, job.started, end).filter((r) => r.outcome === 'repelled').length;
              const pay = offer.pay + repelled * offer.bonus;
              done(
                'completed',
                pay,
                `Finished ${offer.days} days on patrol at ${PORTS[offer.to].name}` +
                  (repelled ? `, with ${repelled} raid${repelled > 1 ? 's' : ''} beaten off.` : '.'),
                end,
              );
            } else keep.push(job);
          }
          break;
        }
        case 'charter': {
          const k = job.leg ?? 0;
          const leg = legOf(job);
          const due = k === 0 ? offer.deadline : job.due!;
          const of = `${k + 1} of ${offer.legs!.length}`;
          if (job.started === null) {
            if (departed && departed.left > due) done('failed', 0, `The ${leg.lead} sailed without you. The charter is over.`, due);
            else if (departed) {
              const together = departed.from === leg.from && departed.to === leg.to && departed.drive === offer.drive;
              if (together) {
                keep.push({ ...job, started: departed.left });
                next = addLog(next, departed.left, `Charter leg ${of}: left ${PORTS[leg.from].name} in formation with the ${leg.lead}.`);
              } else done('failed', 0, `You left ${PORTS[leg.from].name} without the ${leg.lead}. The charter is over.`, departed.left);
            } else if (jd > due) done('failed', 0, `The ${leg.lead} sailed without you. The charter is over.`, due);
            else keep.push(job);
          } else if (arrived?.port === leg.to) {
            const strike = this.convoyStrike(job, arrived.jd, captainStrength(next));
            const crew = strike.crew?.name;
            const into = PORTS[leg.to].name;
            if (strike.outcome === 'taken') {
              done('failed', -repairsFor(next, REPAIRS), `${crew} struck as the ${leg.lead} braked into ${into} and took her cargo. The charter is over.`, arrived.jd);
              break;
            }
            const beaten = strike.outcome === 'repelled';
            const legPay = leg.pay + (beaten ? Math.round(leg.pay / 2) : 0);
            const how = beaten ? `${crew} struck the ${leg.lead} off ${into}. You beat them off.` : `Brought the ${leg.lead} into ${into}.`;
            if (k + 1 === offer.legs!.length) {
              done('completed', legPay + offer.bonus, `${how} The ${FACTIONS[offer.client].name} charter is done.`, arrived.jd);
            } else {
              const nextLeg = offer.legs![k + 1];
              const by = arrived.jd + TURNAROUND_DAYS;
              next = { ...next, credits: next.credits + legPay };
              const line = `Charter leg ${of}: ${how} +${legPay.toLocaleString('en-US')} cr. The ${nextLeg.lead} leaves for ${PORTS[nextLeg.to].name} within ${TURNAROUND_DAYS} days.`;
              next = addLog(next, arrived.jd, line);
              notes.push(line);
              keep.push({ ...job, leg: k + 1, started: null, due: by, earned: (job.earned ?? 0) + legPay });
            }
          } else keep.push(job);
          break;
        }
        case 'bounty': {
          const crew = SQUADRON_BY_ID.get(offer.crew)!;
          if (jd > offer.deadline)
            done('withdrawn', 0, `The bounty on ${inSentence(crew.name)} was withdrawn.`, offer.deadline);
          else if (!this.raids.lurkers(offer.to, jd).includes(crew))
            done('withdrawn', 0, `${crew.name} went home before anyone found them. The bounty is withdrawn.`);
          else keep.push(job);
          break;
        }
      }
    }
    // Raids on the captain's watch go in the log as they happen, and count toward the bonus.
    this.sync({ ...next, contracts: { ...next.contracts!, jobs: keep } });
    for (const [i, job] of keep.entries()) {
      if (job.offer.kind !== 'patrol' || job.started === null) continue;
      const watched = this.watched(job.offer.to, job.started, jd);
      for (const r of watched) {
        if (r.jd <= since) continue;
        const line =
          r.outcome === 'repelled'
            ? `${r.crew.name} struck off ${PORTS[r.port].name}. With you on watch, the guards drove them off.`
            : `${r.crew.name} took the ${r.victim.name} off ${PORTS[r.port].name}, patrol or no patrol.`;
        next = addLog(next, r.jd, line);
        notes.push(line);
      }
      keep[i] = { ...job, repelled: watched.filter((r) => r.outcome === 'repelled').length };
    }
    next = { ...next, contracts: trimBook({ ...next.contracts!, jobs: keep }) };
    this.sync(next);
    return { career: next, notes };
  }

  /** Raids at a port that the captain was on watch for. */
  private watched(port: PortId, from: number, until: number) {
    return this.raids
      .recent(until, until - from, port)
      .filter((r) => r.withPlayer && r.jd >= from && r.jd <= until)
      .reverse();
  }

  private onDuty(career: Career, port: PortId, from: number, until: number): Career {
    const book = career.contracts ?? emptyBook();
    const strength = captainStrength(career);
    return { ...career, contracts: { ...book, duties: [...book.duties, { port, from, until, strength }] } };
  }

  private offDuty(career: Career, port: PortId, from: number, until: number): Career {
    const book = career.contracts!;
    const duties = book.duties.map((d) => (d.port === port && d.from === from ? { ...d, until } : d));
    return { ...career, contracts: { ...book, duties } };
  }

  /**
   * Pay, standing, the log and the record for a job that is over. `credits`
   * is paid now; the record also counts what a charter paid leg by leg.
   */
  private close(career: Career, job: Job, outcome: JobOutcome, credits: number, note: string, at: number): Career {
    const { offer } = job;
    let next: Career = { ...career, credits: career.credits + credits };
    const total = credits + (job.earned ?? 0);
    const client = offer.client;
    if (outcome === 'completed') {
      next = adjustStanding(next, client, GAIN[offer.kind]);
      for (const id of FACTION_IDS)
        if (id !== client && id !== 'raiders' && relation(next.relations, client, id).stance === 'rival')
          next = adjustStanding(next, id, -1);
    } else if (outcome === 'failed') next = adjustStanding(next, client, -LETDOWN);
    else if (outcome === 'abandoned' && offer.kind !== 'bounty') next = adjustStanding(next, client, -WALKOUT);
    if (offer.kind === 'bounty' && outcome === 'completed') next = adjustStanding(next, 'raiders', -5);
    const paid = credits > 0 ? ` +${credits.toLocaleString('en-US')} cr.` : credits < 0 ? ` Repairs: ${(-credits).toLocaleString('en-US')} cr.` : '';
    next = addLog(next, at, note + paid);
    const book = next.contracts ?? emptyBook();
    const result = { id: offer.id, kind: offer.kind, client, title: title(offer), jd: at, outcome, credits: total, note };
    return { ...next, contracts: trimBook({ ...book, results: [...book.results, result] }) };
  }

  // ── Commands ────────────────────────────────────────────────────────────

  command(career: Career, command: ContractCommand): { career: Career; message: string } {
    const jd = career.clock.jd;
    const book = career.contracts ?? emptyBook();
    const docked = career.ships[0].dockedAt;
    if (command.action === 'refit') return this.refit(career, command.id);
    if (command.action === 'accept') {
      const offer = docked ? this.board(docked, jd).find((o) => o.id === command.id) : undefined;
      if (!offer) return { career, message: 'That offer is no longer posted here.' };
      const why = cannotTake(offer, book, career.standing, docked, jd);
      if (why) return { career, message: why };
      let job: Job = { offer: terms(offer, career, jd), accepted: jd, started: null, repelled: 0 };
      let next: Career = { ...career, contracts: trimBook({ ...book, jobs: [...book.jobs, job], seen: [...book.seen, offer.id] }) };
      if (offer.kind === 'patrol' && docked === offer.to) {
        job = { ...job, started: jd };
        next = { ...next, contracts: { ...next.contracts!, jobs: [...book.jobs, job] } };
        next = this.onDuty(next, offer.to, jd, jd + offer.days);
      }
      next = addLog(next, jd, `Signed with ${clientName(offer.client)}: ${title(offer)}.`);
      this.sync(next);
      return { career: next, message: `Signed: ${title(offer)}.` };
    }
    const job = book.jobs.find((j) => j.offer.id === command.id);
    if (!job) return { career, message: 'That job is not on your books.' };
    if (command.action === 'abandon') {
      let next = career;
      if (job.offer.kind === 'patrol' && job.started !== null) next = this.offDuty(next, job.offer.to, job.started, jd);
      next = this.close(next, job, 'abandoned', 0, `Gave up the job: ${title(job.offer)}.`, jd);
      next = { ...next, contracts: { ...next.contracts!, jobs: book.jobs.filter((j) => j !== job) } };
      this.sync(next);
      return { career: next, message: `Gave up: ${title(job.offer)}.` };
    }
    // A hunt: find the crew off the port you are docked at and make it fight or run.
    const crew = SQUADRON_BY_ID.get(job.offer.crew);
    if (job.offer.kind !== 'bounty' || !crew) return { career, message: 'There is nobody to hunt on that job.' };
    if (!docked) return { career, message: 'Dock first: a hunt starts from a port.' };
    if (!this.raids.lurkers(docked, jd).includes(crew))
      return { career, message: `No sign of ${inSentence(crew.name)} off ${PORTS[docked].name}. They work ${PORTS[job.offer.to].name}.` };
    const hunters = captainStrength(career) + guardStrength(this.raids.guardsAt(docked, jd)) * PATROL_EYES;
    const strength = squadronStrength(crew);
    const roll = random(`hunt:${job.offer.id}:${Math.floor(jd * 4)}`)();
    const fled = hunters > strength;
    const won = fled || roll < hunters / (hunters + strength);
    let next = career;
    const at = PORTS[docked].name;
    if (won) {
      const book2 = next.contracts!;
      next = { ...next, contracts: { ...book2, scattered: [...book2.scattered, { crew: crew.id, at: jd }] } };
      next = this.close(
        next,
        job,
        'completed',
        job.offer.pay,
        fled
          ? `${crew.name} saw the hunt coming off ${at} and ran for Pallas.`
          : `Fought ${inSentence(crew.name)} off ${at} and drove them away.`,
        jd,
      );
    } else next = this.close(next, job, 'failed', -repairsFor(next, REPAIRS), `${crew.name} beat off the hunt off ${at}.`, jd);
    next = { ...next, contracts: { ...next.contracts!, jobs: next.contracts!.jobs.filter((j) => j.offer.id !== job.offer.id) } };
    this.sync(next);
    return { career: next, message: next.log.at(-1)!.text };
  }

  /** Have a refit fitted to the captain's ship at the yard it is docked at. */
  private refit(career: Career, id: string): { career: Career; message: string } {
    if (!(REFIT_IDS as readonly string[]).includes(id)) return { career, message: 'No such refit.' };
    const refit = REFITS[id as RefitId];
    const why = cannotFit(career, refit);
    if (why) return { career, message: why };
    const ship = career.ships[0];
    const fitted = { ...career.fitted, [ship.id]: [...fittedTo(career), refit.id] };
    const at = PORTS[ship.dockedAt!].name;
    const line = `${refit.name} fitted to ${ship.name} at ${at}. −${refit.price.toLocaleString('en-US')} cr.`;
    const next = addLog({ ...career, credits: career.credits - refit.price, fitted }, career.clock.jd, line);
    return { career: next, message: line };
  }
}

/**
 * The terms a captain signs: the offer as posted, except that an escort's
 * lead holds her departure a little while for them, and a company pays its
 * Partners more for a charter.
 */
function terms(offer: Offer, career: Career, jd: number): Offer {
  let held = offer;
  if (offer.kind === 'escort' || offer.kind === 'charter')
    held = { ...held, deadline: Math.max(offer.deadline, jd + ESCORT_WAIT_DAYS) };
  if (offer.kind === 'charter' && standingTier(career.standing[offer.client]) === 'Partner') {
    const legs = offer.legs!.map((l) => ({ ...l, pay: Math.round(l.pay * PARTNER_RATE) }));
    held = { ...held, legs, pay: legs.reduce((s, l) => s + l.pay, 0), bonus: Math.round(offer.bonus * PARTNER_RATE) };
  }
  return held;
}

/** A client's name as it reads in a sentence. */
export const clientName = (id: FactionId) => {
  const names: Record<FactionId, string> = {
    'earth-accord': 'the Earth Accord',
    'mars-commonwealth': 'the Mars Commonwealth',
    meridian: 'Meridian Lines',
    selene: 'the Selene Combine',
    halden: 'Halden Ore',
    occator: 'the Occator Water Company',
    ironvale: 'Ironvale Security',
    raiders: 'the raiders',
    independents: 'an independent client',
  };
  return names[id];
};
