import { armoury, turnRound, type TurnStep } from './aurora/turn-round';
import { transfer } from './aurora/live-sortie';
import { releaseTime } from './aurora/catapult';
import { craftDrive, gravity } from './aurora/flight-physics';
import { organisation, tubeCycle } from './aurora/squadrons';
import { fighterHp, flightName, homeward, pattern, type AdmiralDeck, type FlightId, type Slot } from './admiral-deck';

// The flight deck as the controller reads it: every craft and what she is
// waiting for, and what each order of the deck costs in time. The deck itself
// keeps the state. Nothing here changes it.

export type DeckState = 'Ready' | 'Low fuel' | 'Turn-round' | 'Launching' | 'Out' | 'Homeward' | 'Landing' | 'Lost';
export interface DeckMark {
  /** Her number in the squadron, and her number on the plot while she is out. */
  number: number;
  id?: number;
  state: DeckState;
  step?: TurnStep;
  /** Until this state is over, where that can be told. */
  seconds?: number;
  /** From 0 to 1. */
  fuel: number;
  hull: number;
}
export interface DeckFlight extends FlightId {
  /** The same id as on the plot. */
  id: string;
  name: string;
  craft: DeckMark[];
  ready: number;
  out: number;
  living: number;
  state: DeckState | 'On alert';
  /** Until all who are aboard are ready, or until the last who comes home is below. */
  seconds?: number;
  alert: boolean;
  /** Until the last of her is away, if she were sent now. */
  away?: number;
  /** The same for a flight whose crews would have to stop, and the least fuel in her tanks by now. */
  early?: { craft: number; away: number; fuel: number };
  /** Until the last is below if she were called home now, and until all are ready again after that. */
  home?: number;
  again?: number;
}
export interface DeckLanding {
  id: number;
  name: string;
  flight: string;
  /** In the stack or on the way down, and no longer on the way home. */
  near: boolean;
  seconds: number;
}
export interface AirDeck {
  flights: DeckFlight[];
  /** Seconds until each launch tube is free, port to starboard, inner lane first. */
  tubes: number[];
  cycle: number;
  launching: number;
  landings: DeckLanding[];
  /** Why nobody comes down. */
  hold?: string;
  /** Launches are held. Seconds until the Petrels are out of the way, then 0. */
  clearing?: number;
  /** What a cleared deck would save those who are coming home. */
  saves: number;
  /** Fighters that are low and not yet on the way home, and seconds until the last of them would be below. */
  low: number[];
  lowHome?: number;
  crews: { busy: number; waiting: number };
}

/** A fighter with less than this to spare, in m/s, has to think of home. */
export const lowSpare = 400;

// What the recovery takes, read off the battle itself and held to it by a
// test: how long from the stack to below, and how soon the next one follows.
const recovery = { turn: 5, lift: 21, liftNext: 10.5, apron: 23, apronNext: 15.5 };

/** Seconds a craft needs to the stack over the carrier. */
export function timeHome(distance: number, deltaV = Infinity) {
  let seconds = Math.min(distance, pattern) / homeward('eagles', 0);
  // The speed she coasts at changes with the distance, so add it up in pieces.
  const pieces = 40;
  const piece = Math.max(0, distance - pattern) / pieces;
  for (let i = 0; i < pieces && piece; i++) seconds += piece / homeward('eagles', pattern + (i + 0.5) * piece, deltaV);
  return seconds + recovery.turn;
}
/** When each of these is below, if they reach the stack at those times. `lanes`
 * says for every lane of the apron in how many seconds it opens to them. */
export function landingTimes(arrivals: readonly number[], lifts: boolean, lanes: readonly number[]) {
  const ways = [
    ...Array.from({ length: lifts ? 2 : 0 }, () => ({ free: 0, takes: recovery.lift, next: recovery.liftNext })),
    ...lanes.map((free) => ({ free, takes: recovery.apron, next: recovery.apronNext })),
  ];
  if (!ways.length) return arrivals.map(() => Infinity);
  return arrivals.map((arrival) => {
    const down = (way: (typeof ways)[number]) => Math.max(arrival, way.free) + way.takes;
    const best = ways.reduce((a, b) => (down(b) < down(a) ? b : a));
    const at = down(best);
    best.free = at - best.takes + best.next;
    return at;
  });
}

const full = craftDrive.eagles.deltaV;
const roll = transfer + releaseTime;
const far = (slot: Slot) => Math.hypot(...slot.rig.position);
// She has to lose the speed she flies away with before she comes any nearer.
const reach = (slot: Slot) => {
  const { position: p, velocity: v } = slot.rig;
  const away = (p[0] * v[0] + p[1] * v[1] + p[2] * v[2]) / Math.max(1, far(slot));
  return timeHome(far(slot), slot.unit!.deltaV) + Math.max(0, (2 * away) / (craftDrive.eagles.g * gravity));
};

export function deckBoard(deck: AdmiralDeck, now: number): AirDeck {
  const { turn } = deck;
  const inbound = deck.landing;
  const open = (count: number, cleared = false) => {
    if (!deck.power.locks) return [];
    if (!cleared && !deck.apronOpen() && count <= organisation.flight) return [];
    // A Petrel gives up her stand once she is towed inside.
    const towed = cleared ? turnRound.clear : deck.clearIn;
    return deck.lanes.flatMap((lane) => (lane === 'open' ? 0 : lane === 'standing' ? (towed ?? []) : []));
  };
  const near = (slot: Slot) => ['Holding', 'Descent', 'Lift down', 'Strike below'].includes(slot.rig.stage);
  const left = (slot: Slot) => {
    const { rig } = slot;
    // Those on the last few metres have the longest part behind them.
    if (rig.stage === 'Lift down' || rig.stage === 'Strike below') return -recovery.lift + 6;
    if (rig.stage === 'Descent') return -recovery.lift + 11;
    return rig.stage === 'Holding' ? 0 : reach(slot);
  };
  const arrivals = inbound.map(left);
  const down = landingTimes(arrivals, deck.power.lifts, open(inbound.length));
  const below = new Map(inbound.map((slot, i) => [slot, Math.max(1, down[i])]));
  // If these were called home too, when would each of them be below?
  const called = (slots: Slot[]) => {
    const all = [
      ...inbound.map((slot, i) => ({ slot, at: arrivals[i] })),
      ...slots.map((slot) => ({ slot, at: reach(slot) })),
    ];
    all.sort((a, b) => a.at - b.at);
    const times = landingTimes(
      all.map(({ at }) => at),
      deck.power.lifts,
      open(all.length),
    );
    return slots.map((slot) => times[all.findIndex((other) => other.slot === slot)]);
  };
  // And when would they be ready again? She lands with what the way home leaves her.
  const again = (slots: Slot[], home: number[]) =>
    Math.max(
      ...turn.quote(
        slots.map(({ index, rig, unit }, i) => ({
          slot: index,
          bay: rig.side,
          landed: now + home[i],
          from: Math.max(0, unit!.deltaV - 2 * homeward('eagles', Math.hypot(...rig.position), unit!.deltaV) - 125),
          to: full,
          arms: armoury.seconds(unit!),
          holes: fighterHp - unit!.hp,
        })),
        now,
      ),
    ) - now;
  const away = (slots: Slot[]) => (slots.length ? Math.max(...deck.schedule(slots)) + roll : undefined);

  const mark = (slot: Slot): DeckMark => {
    const { unit, rig, seat } = slot;
    const base = {
      number: seat!.number,
      id: unit?.id,
      fuel: deck.tank(slot) / full,
      hull: Math.max(0, unit?.hp ?? slot.hp) / fighterHp,
    };
    if (unit) {
      if (slot.returning) return { ...base, state: near(slot) ? 'Landing' : 'Homeward', seconds: below.get(slot) };
      if (rig.launching) return { ...base, state: 'Launching', seconds: Math.max(0, unit.ignition - unit.age) };
      return { ...base, state: 'Out' };
    }
    if (!slot.hp) return { ...base, state: 'Lost', fuel: 0 };
    const step = turn.step(slot.index, now);
    if (step) return { ...base, state: 'Turn-round', step: step.step, seconds: turn.readyAt(slot.index)! - now };
    return { ...base, state: base.fuel * full < deck.leastFuel('eagles') ? 'Low fuel' : 'Ready' };
  };

  const flights = deck.plan.squadrons.flatMap((squadron) =>
    squadron.flights.map((seats, flight): DeckFlight => {
      const id = { squadron: squadron.index, flight };
      const slots = deck.flight(id);
      const craft = slots.map(mark);
      const of = (...states: DeckState[]) => craft.filter((c) => states.includes(c.state));
      const last = (list: DeckMark[]) => (list.length ? Math.max(...list.map((c) => c.seconds ?? 0)) : undefined);
      const ready = slots.filter((_, i) => craft[i].state === 'Ready');
      const free = slots.filter((s) => s.unit?.hp && !s.returning && !s.rig.launching);
      const alert = !!deck.alert && deck.alert.squadron === id.squadron && deck.alert.flight === flight;
      // What most of them are about, the busiest first.
      const state = (
        ['Launching', 'Landing', 'Homeward', 'Out', 'Turn-round', 'Ready', 'Low fuel', 'Lost'] as const
      ).find((s) => of(s).length)!;
      const hoses = slots.filter((s) => turn.stowed(s.index, now) && deck.tank(s) >= deck.leastFuel('eagles'));
      const home = free.length ? called(free) : undefined;
      return {
        ...id,
        id: 'S' + squadron.index + '-' + flight,
        name: flightName(id),
        craft,
        ready: ready.length,
        out: slots.filter((s) => s.unit).length,
        living: craft.filter((c) => c.state !== 'Lost').length,
        state: alert && state === 'Ready' ? 'On alert' : state,
        seconds:
          state === 'Landing' || state === 'Homeward'
            ? last(of('Landing', 'Homeward'))
            : state === 'Turn-round' || state === 'Launching'
              ? last(of(state))
              : alert && state === 'Ready'
                ? Math.max(0, deck.alertAt - now)
                : undefined,
        alert,
        away: away(ready),
        early: hoses.length
          ? {
              craft: ready.length + hoses.length,
              away: away(slots.filter((s) => ready.includes(s) || hoses.includes(s)))!,
              fuel: Math.min(...hoses.map((s) => deck.tank(s))) / full,
            }
          : undefined,
        home: home && Math.max(...home),
        again: home && again(free, home),
      };
    }),
  );
  const low = deck.active.filter(
    (s) =>
      s.seat && s.unit!.hp > 0 && !s.returning && !s.rig.launching && s.unit!.deltaV - deck.bingo(s.unit!) < lowSpare,
  );
  const coming = Math.max(0, ...down);
  const sides = [-1, 1].flatMap((side) => [0, 1].map((lane) => ({ side, lane })));
  return {
    flights,
    tubes: sides.map((tube) => deck.tubeFree(tube)),
    cycle: tubeCycle,
    launching: deck.active.filter((s) => s.seat && s.rig.launching).length,
    landings: inbound.map((slot, i) => ({
      id: slot.unit!.id,
      name: slot.rig.name,
      flight: flightName(slot.seat!),
      near: near(slot),
      seconds: Math.max(1, down[i]),
    })),
    hold: deck.recoveryHold,
    clearing: deck.clearIn,
    saves: inbound.length
      ? Math.max(
          0,
          coming -
            Math.max(
              ...landingTimes(
                arrivals.map((at) => Math.max(at, 0)),
                deck.power.lifts,
                open(0, true),
              ),
            ),
        )
      : 0,
    low: low.map((s) => s.unit!.id),
    lowHome: low.length ? Math.max(...called(low)) : undefined,
    crews: turn.load(now),
  };
}
/** What the alert costs: seconds until she stands ready, and what every other launch has to wait for her. */
export const alertCost = (flown: boolean) => ({
  ready: flown ? turnRound.man : turnRound.swap,
  others: turnRound.swap,
});
