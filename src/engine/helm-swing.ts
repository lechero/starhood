import type { Vec3 } from '../lib/astro/kepler';
import { G } from '../lib/flight/controls';
import type { Course } from '../lib/flight/course-ahead';
import { availableDeltaV } from '../lib/flight/fuel';
import { HELM_BURN_RATE, burnNames, helmThrottles, type HandBurn, type Prediction } from '../lib/flight/hand-helm';
import type { Propagator } from '../lib/flight/propagator';
import type { FlightSimulation } from '../lib/flight/simulation';
import {
  DarkCoast,
  PASS_SLACK,
  correctSteps,
  departSteps,
  closeUp,
  passOf,
  swingWorlds,
  type PassRead,
  type PassSide,
  type PassSketch,
  type SwingAnswer,
  type SwingPlan,
} from '../lib/flight/slingshot';
import type { FrameShare, Steps } from '../lib/flight/steps';
import { courseInk, flybyWords, type CourseInk } from './helm-course';
import { helmDistance, helmTime, spoken } from './helm-words';

// A slingshot planned and flown from the helm. The captain asks for a pass,
// the helm works out the burn for it, and the captain flies that burn. From
// then on this keeps the count: how long to the burn, how much of it is left,
// where she goes by on the course she is really on, and the touch of the
// drive that brings her back to what was asked.

/** What is asked for, by the captain. */
export interface SwingAsk {
  /** The world to swing past, by its id. */
  world: string;
  side: PassSide;
  altitude: number;
  /** Which time round she leaves on, counted from now, and how long she burns. The helm's own choice where left out. */
  lap?: number;
  haste?: number;
}
/** Where the planning or the flight of it stands. */
export type SwingPhase =
  /** Being worked out, or there is none to be had. */
  | 'seek'
  | 'none'
  /** Shown, and not taken up. */
  | 'plan'
  /** Taken up: she waits for the burn, burns, or has a touch to give. */
  | 'wait'
  | 'burn'
  | 'touch'
  /** On her way to the pass that was asked for, and past it. */
  | 'set'
  | 'past';

export interface SwingPicture {
  world: { id: string; name: string };
  worlds: { id: string; name: string }[];
  ask: SwingAsk;
  phase: SwingPhase;
  /** Another plan is being worked out. The one shown is the last. */
  seeking: boolean;
  plan?: SwingPlan;
  close?: PassSketch;
  reason?: string;
  /** Which time round the plan is by now. */
  lap: number;
  /** The last burn was let go by, and this is the one after it. */
  missed: boolean;
  /** Seconds to the burn, seconds of thrust left of it at the throttle that is set, and how much of it is done, from 0 to 1. */
  toStart: number;
  left: number;
  done: number;
  /** The drive is lit, and she is still coming about. */
  lit: boolean;
  turning: boolean;
  /** The pass her own course makes, or while she burns, the one she comes to if she cuts on time. */
  real?: PassRead;
  /** How far that is from the plan, in km, and how far it may be and still be on it. */
  off?: number;
  slack: number;
}

/** The planned course as a chart draws it. */
export interface PlanInk {
  host: string;
  points: Vec3[];
  end: Prediction['end'];
  ahead: CourseInk;
  /** Where the drive is to be lit, until it is, with what to say there. */
  burn?: { at: Vec3; text: string; note: string };
  /** The burn is done: the course she is on is the one to read, and this is what it is held against. */
  flown: boolean;
}

// The clock leaves the captain this many real seconds before the burn, and lets the last of it go by slowly.
const BURN_WARNING = 6;
// While she plans, the days do not run away from under the plan.
const PLAN_RATE = 60;
const CUT_WARNING = 2.5;
// A touch is asked for with the pass at least this far off. The pass itself is
// what all of it was for, so the clock comes down to it and picks up after it.
const TOUCH_WARNING = 60;
const PASS_WARNING = 8;
const PASS_RATE = 600;
// A burn not lit this long after its time is let go, and so is one let go of before it was done.
const MISSED = 60;
const LAPSED = 100;

const JOB = 'swing';
// One flight of a burn and its coast, a few times over.
const LATE_STEPS = 1200;

export class HelmSwing {
  private ask?: SwingAsk;
  private plan?: SwingPlan;
  private planInk?: Omit<PlanInk, 'burn' | 'flown'>;
  private close?: PassSketch;
  private reason?: string;
  private armed = false;
  private missed = false;
  private settled = false;
  private over = false;
  // The coast the plan is for: a burn since then makes it another one.
  private seen = -1;
  private fuel = 0;
  private coast?: DarkCoast;
  // The last time a burn of the plan was seen lit.
  private litAt?: number;
  private real?: PassRead;

  constructor(
    private readonly on: {
      ship: () => FlightSimulation;
      look: () => Propagator;
      /** The way ahead of her with the drive dark, as it was last plotted. */
      course: () => Course | undefined;
      plots: FrameShare;
    },
  ) {}

  /** Ask for a pass, or for another one than was asked for. What is not said stays as it was. */
  set(patch: Partial<SwingAsk> & { best?: boolean }) {
    const { best, ...rest } = patch;
    const { plan } = this;
    const now = this.on.ship().state.elapsed;
    const before = this.ask ?? { world: 'moon', side: 'behind' as const, altitude: 10_000 };
    // Rounds are counted from now, and some may have gone by since the last count.
    const lap = before.lap === undefined || !plan ? before.lap : this.lapOf(plan, now);
    this.ask = { ...before, lap, ...rest };
    if (best) this.ask = { ...this.ask, lap: undefined, haste: undefined };
    if (best || (rest.world && rest.world !== before.world)) this.forget();
    const flown = this.armed;
    this.armed = this.missed = this.settled = this.over = false;
    this.litAt = undefined;
    // What is being worked out is nearly done, and shows how the course moves
    // while a slider is drawn along. The search takes up the new wish after it.
    if (flown || !this.plan || !this.seeking) this.seek();
  }
  /** Take the plan up: from now on the helm counts down to it. */
  fly() {
    if (this.ask && this.plan) this.armed = true;
  }
  /** Go back to the planning of it. */
  adjust() {
    if (this.ask) this.set({});
  }
  drop() {
    this.ask = undefined;
    this.armed = false;
    this.forget();
    this.on.plots.drop(JOB);
  }
  get open() {
    return !!this.ask;
  }
  get seeking() {
    return this.on.plots.has(JOB);
  }
  private forget() {
    this.plan = this.planInk = this.reason = this.real = undefined;
  }

  private lapOf(plan: SwingPlan, now: number) {
    return plan.every ? Math.max(0, Math.floor((plan.start - now - 120) / plan.every)) : 0;
  }

  // ── Working it out ────────────────────────────────────────────────────
  private seek(correct?: boolean) {
    this.on.plots.drop(JOB);
    // Under thrust she is somewhere else by the time it is done. It waits for the drive to go dark.
    if (this.on.ship().freeFlight?.burn) return void (this.seen = -1);
    this.on.plots.add(JOB, () => this.search(correct));
  }
  private *search(correct?: boolean): Steps<void> {
    for (let ask = this.ask; ask; ask = this.ask) {
      const work = this.workOut(ask, correct);
      // Asked for something else meanwhile, it is given a little longer and no more.
      for (let late = 0; !work.next().done && late < LATE_STEPS; late += this.ask === ask ? 0 : 1) yield;
      if (this.ask === ask) return;
    }
  }
  private *workOut(ask: SwingAsk, correct?: boolean): Steps<void> {
    const ship = this.on.ship();
    const look = this.on.look();
    const { maneuvers, fuel, mass, references } = ship;
    if (this.seen !== maneuvers) this.coast = undefined;
    this.seen = maneuvers;
    this.fuel = fuel;
    const world = look.layout.indexOf(ask.world);
    const wish = { world, side: ask.side, altitude: ask.altitude, lap: ask.lap, haste: ask.haste };
    const craft = { fuel, mass, bow: ship.attitude.forward.toArray() as Vec3, most: this.most };
    const now = ship.state.elapsed;
    let answer: SwingAnswer | undefined;
    const course = this.on.course();
    const own = course && passOf(course, world);
    const due = own?.elapsed ?? (correct ? this.plan?.pass.elapsed : undefined);
    if (due !== undefined && due > now)
      answer = yield* correctSteps(look, { ...craft, state: structuredClone(ship.state) }, wish, references, due);
    // Where a touch cannot bring her there, or she is not on her way at all, she leaves her orbit for it.
    if (!answer || 'reason' in answer) {
      this.coast ??= new DarkCoast(look, ship.state);
      const last = this.plan && { ...this.plan, lap: this.lapOf(this.plan, now) };
      answer = yield* departSteps(look, this.coast, craft, now, wish, references, last);
    }
    // Moved meanwhile, or of another world: it is worked out again from there.
    if (ship.maneuvers !== maneuvers || this.ask?.world !== ask.world) return;
    if ('reason' in answer) {
      this.plan = this.planInk = undefined;
      this.reason = answer.reason;
      this.armed = false;
      return;
    }
    if (this.armed && answer.kind === 'correct' && own && !own.hits) {
      // Not worth a burn that leaves her about where she was.
      const miss = (pass: PassRead) => Math.abs(pass.altitude - ask.altitude);
      if (miss(answer.pass) > 0.7 * miss(own)) return void (this.settled = true);
    }
    // Another burn out of her orbit is another decision.
    if (correct && answer.kind === 'depart') this.armed = false;
    this.reason = undefined;
    this.plan = answer;
    this.close = closeUp(look, answer, world);
    const [path] = answer.course.legs;
    this.planInk = {
      host: look.layout.nodes[path.host].body.id,
      points: [answer.from, ...path.points],
      end: path.end,
      ahead: courseInk(look.layout, answer.course),
    };
  }
  /** The hardest the plant lets her burn, in g. The deck knows. */
  most = Infinity;

  // ── Keeping the count ─────────────────────────────────────────────────

  // What is left of the burn in hand, in km/s.
  private leftOf(plan: SwingPlan) {
    const { fuel, mass } = this.on.ship();
    return plan.deltaV - (availableDeltaV(this.fuel, mass) - availableDeltaV(fuel, mass));
  }
  /** How long a burn that is lit is to be held to the end of the plan. Nothing for a burn that is not of it. */
  toCut(burn: HandBurn) {
    const { plan } = this;
    if (!this.armed || !plan || this.settled || burn.axis !== plan.burn.axis) return;
    const left = this.leftOf(plan) / (burn.g * G);
    return left > 0.02 ? left : undefined;
  }

  /** The fastest the clock may run, so that the burn is lit and let go of in time, and the pass is seen. */
  rate() {
    const { plan, real } = this;
    if (!this.ask) return Infinity;
    if (!plan || !this.armed) return plan || this.seeking ? PLAN_RATE : Infinity;
    const ship = this.on.ship();
    const burn = ship.freeFlight?.burn;
    const now = ship.state.elapsed;
    const flown = this.settled || this.over;
    if (burn) {
      if (flown || burn.axis !== plan.burn.axis) return Infinity;
      return Math.max(1, Math.min(HELM_BURN_RATE, this.leftOf(plan) / (burn.g * G) / CUT_WARNING));
    }
    if (flown) return real && !real.hits ? Math.max(PASS_RATE, Math.abs(real.elapsed - now) / PASS_WARNING) : Infinity;
    if (this.litAt !== undefined) return HELM_BURN_RATE;
    if (plan.kind === 'correct') return Math.max(HELM_BURN_RATE, (plan.pass.elapsed - now) / TOUCH_WARNING);
    return Math.max(HELM_BURN_RATE, (plan.start - now) / BURN_WARNING);
  }

  /** How it all stands. `course` is the way ahead of her with the drive dark,
   * and `cut` the one she comes to if the burn in hand is held to its end. */
  read(course: Course, cut?: Course): SwingPicture | undefined {
    const { ask } = this;
    const ship = this.on.ship();
    const flight = ship.freeFlight;
    if (!ask || !flight) return;
    const { nodes } = ship.gravity.layout;
    const world = ship.gravity.layout.indexOf(ask.world);
    const now = ship.state.elapsed;
    const { burn } = flight;
    const host = course.legs[0].host;
    const worlds = swingWorlds(ship.gravity, host, ship.references, course);
    const reach = worlds.includes(world) || host === world;
    const said = passOf(course, world);
    const bound = said && said.elapsed > now ? said : undefined;
    // Once she is in that world's hold the course no longer says what the pass gives her.
    const known = bound && this.real && !bound.hits ? { turn: this.real.turn, gain: this.real.gain } : {};
    const own = bound && { ...bound, turn: bound.turn ?? known.turn, gain: bound.gain ?? known.gain };

    if (this.armed && this.plan) this.track(this.plan, own, now, burn);
    else if (!burn && this.seen !== ship.maneuvers && !this.seeking) {
      // She was flown about by hand while a plan was looked at.
      this.real = own;
      this.settled = false;
      this.seek();
    } else if (!burn && !this.seeking && this.plan && reach && this.stale(this.plan, now)) this.seek();
    if (!this.armed && !this.over) this.real = own;

    const { plan } = this;
    const mine = !!burn && !!plan && this.armed && burn.axis === plan.burn.axis;
    const left = plan && (mine || this.litAt !== undefined) ? this.leftOf(plan) / ((burn ?? plan.burn).g * G) : (plan?.seconds ?? 0);
    let phase: SwingPhase;
    if (this.over) phase = 'past';
    else if (!reach && !this.armed) phase = 'none';
    else if (!plan) phase = this.seeking ? 'seek' : 'none';
    else if (!this.armed) phase = 'plan';
    else if (this.settled) phase = 'set';
    else if (mine || this.litAt !== undefined) phase = 'burn';
    else phase = plan.kind === 'correct' ? 'touch' : this.seeking ? 'seek' : 'wait';
    // Under way to the cut, the pass is the one she comes to by holding on to it.
    const real = phase === 'burn' ? ((left > 0 && cut && passOf(cut, world)) || own) : phase === 'past' ? this.real : own;
    const goal = phase === 'burn' ? plan!.pass.altitude : ask.altitude;
    const named = (i: number) => ({ id: nodes[i].body.id, name: nodes[i].body.name });
    return {
      world: named(world),
      worlds: [...new Set([...worlds, ...(reach ? [world] : [])])].map(named),
      ask,
      phase,
      seeking: this.seeking,
      plan,
      close: this.close,
      reason: phase === 'none' ? (reach ? (this.reason ?? 'She is past it') : this.outOfReach(host)) : undefined,
      lap: plan ? this.lapOf(plan, now) : 0,
      missed: this.missed,
      toStart: plan ? plan.start - now : 0,
      left,
      done: plan ? Math.max(0, Math.min(1, 1 - (left * (burn ?? plan.burn).g * G) / (plan.deltaV || 1))) : 0,
      lit: mine && !flight.turning && !ship.clock.paused,
      turning: mine && !!flight.turning,
      real,
      off: real && !real.hits ? real.altitude - goal : undefined,
      slack: this.slack(world),
    };
  }
  private outOfReach(host: number) {
    const { body } = this.on.ship().gravity.layout.nodes[host];
    return host
      ? 'No world goes round ' + spoken(body.name) + ' to swing past. Leave it first'
      : 'Round the Sun a pass is planned once her course meets a world';
  }
  // A touch is worked out for here and now, and she has gone on since.
  private stale(plan: SwingPlan, now: number) {
    if (plan.kind === 'depart') return now > plan.start - 30;
    return now - plan.start > Math.max(120, 0.03 * (plan.pass.elapsed - plan.start));
  }
  private track(plan: SwingPlan, own: PassRead | undefined, now: number, burn?: HandBurn) {
    const ship = this.on.ship();
    if (this.over) return;
    if (burn) {
      if (burn.axis === plan.burn.axis) this.litAt = now;
      return;
    }
    // She has gone by. A course that comes round to that world again is not this pass.
    if (this.real && !this.real.hits && now >= this.real.elapsed) {
      this.over = true;
      this.on.plots.drop(JOB);
      return;
    }
    if (own) this.real = own;
    if (this.seen !== ship.maneuvers) {
      const left = this.litAt === undefined ? 0 : this.leftOf(plan) / (plan.burn.g * G);
      const slip = 0.2 + Math.min(2, plan.seconds * 0.1);
      if (this.litAt !== undefined && left > slip && now - this.litAt < LAPSED) return;
      // The burn is over, however it was flown.
      const most = this.litAt !== undefined && left < plan.seconds / 2;
      this.litAt = undefined;
      this.missed = false;
      this.settle(own, !!own || plan.kind === 'correct' || most);
      return;
    }
    if (this.seeking || this.settled) return;
    if (plan.kind === 'depart') {
      if (now <= plan.start + MISSED) return;
      this.missed = true;
      this.seek();
    } else if (this.stale(plan, now)) this.settle(own, true);
  }
  // With the drive dark again: is she on her way to what was asked for?
  private settle(own: PassRead | undefined, correct: boolean) {
    const { ask, plan } = this;
    const ship = this.on.ship();
    const world = ship.gravity.layout.indexOf(ask!.world);
    this.seen = ship.maneuvers;
    this.coast = undefined;
    this.settled = !!own && !own.hits && Math.abs(own.altitude - ask!.altitude) <= this.slack(world);
    if (this.settled) this.on.plots.drop(JOB);
    else {
      this.real = own;
      // Hardly begun, it is planned afresh from the orbit it left her on.
      if (!correct) {
        this.armed = false;
        this.plan = plan && { ...plan, lap: 0 };
      }
      this.seek(correct);
    }
  }
  private slack(world: number) {
    return Math.max(250, PASS_SLACK * (this.on.ship().gravity.layout.nodes[world].body.radiusKm + this.ask!.altitude));
  }

  /** The planned course for the chart, with the place of the burn while it is still to come. */
  ink(picture: SwingPicture): PlanInk | undefined {
    const { plan, phase, toStart } = picture;
    if (!plan || !this.planInk || phase === 'past' || phase === 'none') return;
    const waits = plan.kind === 'depart' && (phase === 'plan' || phase === 'wait');
    return {
      ...this.planInk,
      flown: phase === 'set' || (phase === 'burn' && picture.left <= 0),
      burn: waits
        ? { at: plan.from, text: toStart > 0 ? 'Burn in ' + helmTime(toStart) : 'Burn now', note: burnWords(plan) }
        : undefined,
    };
  }
}

// ── In words, for the card ───────────────────────────────────────────────

/** A length of thrust: how long a button is held. */
export function burnTime(seconds: number) {
  const s = Math.max(0, seconds);
  if (s < 20) return s.toFixed(1) + ' s';
  if (s < 100) return Math.round(s) + ' s';
  const whole = Math.round(s);
  return Math.floor(whole / 60) + ' min ' + String(whole % 60).padStart(2, '0') + ' s';
}
/** A count down to a moment, as a clock shows it. */
export function countdown(seconds: number) {
  const s = Math.max(0, Math.ceil(seconds));
  const two = (n: number) => String(n).padStart(2, '0');
  const days = Math.floor(s / 86400);
  const hours = Math.floor((s % 86400) / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  if (days) return days + ' d ' + two(hours) + ':' + two(minutes);
  return (hours ? hours + ':' + two(minutes) : String(minutes)) + ':' + two(s % 60);
}
const throttleName = (g: number) => helmThrottles.find((step) => step.g === g)?.name ?? g + ' g';
export const burnWords = ({ burn, seconds }: Pick<SwingPlan, 'burn' | 'seconds'>) =>
  burnNames[burn.axis] + ' · ' + throttleName(burn.g) + ' · ' + burnTime(seconds);
const push = (deltaV: number) => (deltaV < 0.1 ? (deltaV * 1000).toFixed(deltaV < 0.01 ? 1 : 0) + ' m/s' : deltaV.toFixed(2) + ' km/s');

export type SwingTone = 'plan' | 'wait' | 'now' | 'burn' | 'good' | 'off' | 'bad';
export interface SwingCard {
  world: string;
  worldName: string;
  worlds: { id: string; name: string }[];
  side: PassSide;
  altitude: number;
  phase: SwingPhase;
  seeking: boolean;
  /** Still to be adjusted: the pass, when she leaves and how long she burns. */
  leave?: { lap: number; laps: number; text: string };
  burn?: { haste: number; text: string };
  /** What the plan gives, and what is to be known of it. */
  pass?: { text: string; detail?: string; tone: 'gain' | 'loss'; close?: PassSketch };
  note?: string;
  /** What taking it up costs. */
  go?: string;
  /** The flight of it: one thing to read first, what to do, and how the real course lies to the plan. */
  flight?: { tone: SwingTone; head: string; what?: string; part?: number; off?: string; offTone?: 'good' | 'off' | 'bad' };
}

/** The planner as the card on the helm shows it. */
export function swingCard(picture: SwingPicture, now: number): SwingCard {
  const { plan, phase, ask, real, off, seeking } = picture;
  const world = spoken(picture.world.name);
  const gives = (pass: PassRead) => (pass.turn === undefined || pass.gain === undefined ? undefined : flybyWords({ turn: pass.turn, gain: pass.gain }));
  const card: SwingCard = {
    world: picture.world.id,
    worldName: picture.world.name,
    worlds: picture.worlds,
    side: ask.side,
    altitude: ask.altitude,
    phase,
    seeking,
    note: picture.reason,
  };
  if (phase === 'plan' && plan) {
    if (plan.kind === 'depart') {
      card.leave = { lap: picture.lap, laps: plan.laps, text: 'in ' + helmTime(picture.toStart) };
      card.burn = { haste: plan.haste, text: burnTime(plan.seconds) };
    }
    card.pass = {
      text: 'Passes at ' + helmDistance(plan.pass.altitude) + ' in ' + helmTime(plan.pass.elapsed - now),
      detail: gives(plan.pass),
      tone: (plan.pass.gain ?? 0) >= 0 ? 'gain' : 'loss',
      close: picture.close,
    };
    const other = (plan.pass.gain ?? 0) < 0 === (ask.side === 'behind') && Math.abs(plan.pass.gain ?? 0) > 0.005;
    // What is still worked out has nothing to be said of it yet.
    if (seeking) card.note = undefined;
    else if (!plan.reached)
      card.note =
        plan.kind === 'depart'
          ? capital(world) + ' stands ' + helmDistance(plan.offPlane) + ' off her plane then. She comes no nearer on this burn'
          : 'As near as one burn brings her from here';
    else if (other)
      card.note =
        'So slow a pass ' + (ask.side === 'behind' ? 'loses' : 'gains') + ' on either side. Burn longer, or leave later';
    card.go = plan.kind === 'depart' ? push(plan.deltaV) : burnWords(plan);
  }
  // How her own course lies to the plan. Nobody flies to a tenth of a km.
  const apart = Math.abs(off ?? 0);
  const near = apart < Math.min(100, 10 + 0.02 * ask.altitude);
  let offLine: string | undefined;
  let offTone: 'good' | 'off' | 'bad' | undefined;
  if (real?.hits) {
    offLine = 'She strikes ' + world + ' in ' + helmTime(real.elapsed - now);
    offTone = 'bad';
  } else if (off !== undefined) {
    offTone = apart <= picture.slack ? 'good' : 'off';
    offLine =
      'Pass ' + helmDistance(real!.altitude) + ' · ' +
      (near ? 'on the plan' : (apart < 100 ? Math.round(apart) + ' km' : helmDistance(apart)) + (off > 0 ? ' too far out' : ' too close'));
  } else if (phase === 'burn' || phase === 'touch') {
    offLine = 'Misses ' + world + ' as she goes now';
    offTone = 'off';
  }
  if (phase === 'wait' && plan) {
    const now = picture.toStart <= 0;
    card.flight = {
      tone: now ? 'now' : 'wait',
      head: now ? 'Burn now' : countdown(picture.toStart),
      what: burnWords(plan),
      off: picture.missed ? 'The last one went by. This is the next' : gives(plan.pass),
    };
  } else if (phase === 'burn' && plan) {
    const { left } = picture;
    card.flight = {
      tone: left <= 0 ? 'now' : 'burn',
      head: left <= 0 ? 'Cut the drive' : picture.turning ? 'Coming about' : (picture.lit ? 'Cut in ' : 'Still to burn ') + burnTime(left),
      what: burnWords(plan),
      part: picture.done,
      off: offLine,
      offTone,
    };
  } else if (phase === 'touch' && plan)
    card.flight = { tone: 'off', head: 'Touch it up', what: burnWords(plan), off: offLine, offTone };
  else if (phase === 'seek' && picture.plan)
    card.flight = { tone: 'wait', head: 'Reading her course', off: offLine, offTone };
  else if (phase === 'set' && real)
    card.flight = { tone: 'good', head: 'Past ' + world + ' in ' + helmTime(real.elapsed - now), what: gives(real), off: offLine, offTone };
  else if (phase === 'past' && real)
    card.flight = { tone: 'good', head: 'Swung past ' + world, what: gives(real), off: 'Went by at ' + helmDistance(real.altitude), offTone: 'good' };
  return card;
}
const capital = (text: string) => text[0].toUpperCase() + text.slice(1);
