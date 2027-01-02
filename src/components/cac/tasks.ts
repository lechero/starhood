import { createMemo, createSignal, type Accessor } from 'solid-js';
import type { createBattleControls } from '~/components/ship/VesselBattle';
import type { Vec3 } from '~/lib/astro/kepler';
import type { Instruction } from '~/engine/fleet-orders';
import type { Priority } from '~/engine/fighter-command';
import { flyerOf, readyFlight, watchAt } from '~/engine/cac/intercept';
import {
  able,
  arcOf,
  axesOf,
  barrage,
  coverOf,
  fanned,
  groupOf,
  guardFor,
  offersFor,
  opensIn,
  postOn,
  prospect,
  stateOf,
  swing,
  type Axis,
} from '~/engine/cac/tasking';
import type { AirFlight, AirGroup, AirPicture, AirPlan, AirTrack } from '~/engine/cac/types';

type Controls = ReturnType<typeof createBattleControls>;
export type Mission = 'Attack' | 'Defend' | 'Patrol' | 'Station';
/** What one tap on a group does: send somebody, launch somebody or screen the axis. */
export interface Deed {
  verb: 'Send' | 'Launch' | 'Screen' | 'Launch to screen';
  who: string;
  seconds?: number;
  why: string;
  warning?: string;
  run: () => boolean;
}
interface Needs {
  controls: () => Controls;
  air: Accessor<AirPicture>;
  hand: Accessor<AirFlight[]>;
  track: Accessor<AirTrack | undefined>;
  mission: Accessor<Mission>;
  priority: Accessor<Priority>;
  say: (text: string) => void;
}
const idsOf = (f: AirFlight) => able(f).map((t) => t.id);
const listed = (names: string[]) =>
  names.length < 3 ? names.join(' and ') : names[0] + ' and ' + (names.length - 1) + ' more';
// Who meets whom is worked out again this often, in milliseconds, or as soon
// as an order, a flight or a group changes. Where the sums take long, on an old
// phone, they are done less often, so that they never take more than a tenth.
const pace = 250;

/** The part of the desk that gives out the work: who is on what, who should go
 * where, what an order would come to, and the giving of it. */
export function createTasks({ controls, air, hand, track, mission, priority, say }: Needs) {
  const [placed, place] = createSignal<Vec3>();
  // Flights that have had their order since they were taken in hand. They stay
  // in sight, but the next tap on a group is for somebody else.
  const [served, serve] = createSignal<readonly string[]>([]);
  const game = () => controls().game()!;
  const names = (flights: AirFlight[]) => (flights.length > 1 ? flights.length + ' flights' : (flights[0]?.name ?? ''));

  // ── The brief ─────────────────────────────────────────────────────────
  let last: { key: string; at: number; took: number; brief: ReturnType<typeof write> } | undefined;
  function write(a: AirPicture, flights: AirFlight[]) {
    const cover = coverOf(a);
    const axes = axesOf(a);
    const own = new Map<string, ReturnType<typeof prospect>>();
    // What the flights in hand could do about each group, by the first of them.
    const lead = flights.find((f) => f.status !== 'Returning');
    if (lead)
      for (const g of a.groups)
        if (!opensIn(g, a)) {
          const craft = flights.reduce((sum, f) => sum + able(f).length, 0);
          const others = cover.get(g.id)!.on.filter((f) => !flights.includes(f));
          own.set(g.id, prospect(flyerOf(lead, a), craft, g, a, others.flatMap(able).length));
        }
    return {
      cover,
      axes,
      own,
      offers: offersFor(a, cover),
      opens: new Map(a.groups.map((g) => [g.id, opensIn(g, a)])),
      states: new Map(a.flights.map((f) => [f.id, stateOf(f, a, cover)])),
    };
  }
  const brief = createMemo(() => {
    const a = air();
    const flights = hand();
    const key = [
      a.result,
      ...flights.map((f) => f.id),
      ...a.flights.map((f) =>
        [f.id, f.status, f.members.length, f.order?.kind, f.order?.target, f.order?.at?.[0]].join(),
      ),
      ...a.groups.map((g) => g.id + g.members.length),
      ...a.squadrons.map((s) => s.ready),
    ].join('/');
    const at = performance.now();
    if (last?.key === key && at - last.at < Math.max(pace, 10 * last.took)) return last.brief;
    const brief = write(a, flights);
    last = { key, at, took: performance.now() - at, brief };
    return brief;
  });

  // ── What is about to be ordered ───────────────────────────────────────
  /** The axis in question: that of the marked contact, or the first one that nobody screens. */
  const axis = (): Axis | undefined => {
    const group = groupOf(air(), track()?.id);
    const { axes } = brief();
    return axes.find((x) => group && x.groups.some((g) => g.id === group.id)) ?? axes.find((x) => !x.held) ?? axes[0];
  };
  /** Where the station would be: where it was put, or half-way to the threat. */
  const post = createMemo((): Vec3 => {
    const put = placed();
    if (put) return put;
    const threat = axis();
    return threat ? postOn(threat) : (air().carrier.nose.map((x) => x * 120_000) as Vec3);
  });
  const anchor = () => {
    const t = track();
    return t?.friendly && t.kind === 'Ship' ? t : undefined;
  };
  function attackOn(group: AirGroup, named?: number): Extract<Instruction, { kind: 'Attack' }> {
    const target = named ?? group.members[0].id;
    const shared = group.kind !== 'Ordnance' && group.members.length > 1;
    return { kind: 'Attack', target, among: shared ? group.members.map((t) => t.id) : undefined };
  }
  function station(at: Vec3): Extract<Instruction, { kind: 'Patrol' | 'Defend' }> {
    const guarded = anchor();
    const from: Vec3 = guarded?.at ?? [0, 0, 0];
    return {
      kind: 'Patrol',
      target: guarded?.id ?? air().carrier.id,
      priority: priority(),
      post: [at[0] - from[0], at[1] - from[1], at[2] - from[2]],
    };
  }
  function planFor(f: AirFlight, i: number, flights: AirFlight[]): AirPlan | undefined {
    if (f.status === 'Returning') return;
    const a = air();
    const ids = idsOf(f);
    const kind = mission();
    const refused = (order: Instruction) => controls().refusal(ids, order) || undefined;
    if (kind === 'Attack') {
      const picked = track();
      const group = groupOf(a, picked?.id);
      if (!picked || picked.friendly || !group) return;
      const order = attackOn(group, picked.id);
      const same = f.order?.kind === 'Attack' && f.order.target !== undefined;
      if (same && (f.order!.target === picked.id || order.among?.includes(f.order!.target!))) return;
      const blocked = refused(order);
      const plan: AirPlan = { flight: f.id, ids, kind, target: picked.id, among: order.among as number[], blocked };
      if (blocked) return plan;
      const others = new Set([...flights, ...(brief().cover.get(group.id)?.on ?? [])]);
      others.delete(f);
      const craft = [...others].filter((o) => o.id !== f.id).flatMap(able).length;
      const p = prospect(flyerOf(f, a), ids.length, group, a, craft, group.kind === 'Ordnance' ? picked : undefined);
      const { seconds, cost, spare } = p.intercept;
      return { ...plan, intercept: p.intercept, seconds, cost, spare, warning: p.warning };
    }
    if (kind === 'Station') {
      const at = swing(post(), fanned(i));
      const order = station(at);
      const watch = watchAt(flyerOf(f, a), at, a);
      const warning =
        watch.spare <= 0
          ? 'Too far. The fuel would not bring her home'
          : watch.hold < 1200
            ? 'She can hold it for only ' + Math.round(watch.hold / 60) + ' min'
            : undefined;
      const { target, post: from } = order;
      return {
        flight: f.id,
        ids,
        kind: 'Patrol',
        target,
        priority: order.priority,
        at,
        post: from,
        ...watch,
        warning,
        blocked: refused(order),
      };
    }
    const target = anchor()?.id ?? a.carrier.id;
    const first = priority();
    const now = f.order;
    if (now?.kind === kind && now.target === target && now.priority === first && !now.at) return;
    return { flight: f.id, ids, kind, target, priority: first, blocked: refused({ kind, target, priority: first }) };
  }
  const plan = createMemo<AirPlan | undefined>(() => {
    const flights = hand();
    const plans = flights.flatMap((f, i) => planFor(f, i, flights) ?? []);
    // One that can be given goes first, so that the others do not hide it.
    const at = Math.max(
      0,
      plans.findIndex((p) => !p.blocked),
    );
    const [first] = plans.splice(at, 1);
    return first && { ...first, also: plans.length ? plans : undefined };
  });
  /** What the order is about, by name. */
  function aim(p: AirPlan) {
    const a = air();
    if (p.at) return 'station';
    if (p.target === a.carrier.id) return a.carrier.name;
    const group = p.among && groupOf(a, p.target);
    return group ? group.name : (a.tracks.find((t) => t.id === p.target)?.name ?? '');
  }

  // ── Giving it ─────────────────────────────────────────────────────────
  function give(ids: number[], order: Instruction, said: string) {
    const sent = ids.length > 0 && controls().direct(ids, order);
    if (sent) serve(hand().map((f) => f.id));
    say(sent ? said : controls().refusal(ids, order) || game().commands.warning || 'They cannot do that');
    return !!sent;
  }
  function send() {
    const first = plan();
    if (!first) return false;
    const plans = [first, ...(first.also ?? [])].filter((p) => !p.blocked);
    if (!plans.length || first.target === undefined) return false;
    const who = listed(plans.map((p) => air().flights.find((f) => f.id === p.flight)?.name ?? ''));
    const { kind, target, among, priority: rank = 'Any' } = first;
    const said = who + ' · ' + (first.at ? 'To station' : kind + ' ' + aim(first));
    if (kind === 'Move') return false;
    if (first.at) {
      const sent = plans.filter((p) => give(p.ids, { kind: 'Patrol', target, priority: rank, post: p.post }, said));
      if (sent.length) place(undefined);
      return sent.length > 0;
    }
    const ids = plans.flatMap((p) => p.ids);
    return give(ids, kind === 'Attack' ? { kind, target, among } : { kind, target, priority: rank }, said);
  }
  /** Launch a flight of a squadron, or all of it, and give this order on the catapult. */
  function launch(squadron: number, order: Instruction, said: string, all = false) {
    const aboard = new Set(game().units.map((u) => u.id));
    controls().deploy('eagles', all, squadron);
    const ids = game().units.flatMap((u) => (u.deck && !aboard.has(u.id) ? [u.id] : []));
    if (!ids.length) say('Nobody is ready to launch');
    return ids.length > 0 && give(ids, order, said);
  }

  // ── One tap ───────────────────────────────────────────────────────────
  const fresh = () => hand().filter((f) => f.status !== 'Returning' && !served().includes(f.id));
  /** Put somebody on station against an axis. */
  function screen(threat: Axis, flights: AirFlight[], busy?: ReadonlySet<string>): Deed | undefined {
    const a = air();
    const at = postOn(threat);
    const order: Instruction = { kind: 'Patrol', target: a.carrier.id, priority: 'Any', post: at };
    const chosen = flights[0] ?? guardFor(a, at, busy)?.flight;
    const why = 'covers ' + Math.round((arcOf(at).half * 360) / Math.PI) + '°';
    if (chosen) {
      const watch = watchAt(flyerOf(chosen, a), at, a);
      const who = flights.length ? names(flights) : chosen.name;
      return {
        verb: 'Screen',
        who,
        seconds: watch.seconds,
        why,
        warning: watch.spare <= 0 ? 'fuel is short' : undefined,
        run: () =>
          (flights.length ? flights : [chosen])
            .map((f, i) => give(idsOf(f), { ...order, post: swing(at, fanned(i)) }, who + ' · To station'))
            .some(Boolean),
      };
    }
    const deck = a.squadrons.find((s) => s.ready > 0 && !busy?.has('deck' + s.index));
    if (!deck || a.result) return;
    const { seconds } = watchAt(readyFlight(a, deck.index), at, a);
    return {
      verb: 'Launch to screen',
      who: deck.call,
      seconds,
      why,
      run: () => launch(deck.index, order, deck.call + ' · Launching to station'),
    };
  }
  /** Guns for the rounds that those in the air would let through. */
  function wall(group: AirGroup): Deed | undefined {
    const a = air();
    const more = barrage(group, a, brief().cover.get(group.id)!);
    if (!more) return;
    const order: Instruction = { kind: 'Defend', target: a.carrier.id, priority: 'Ordnance' };
    return {
      verb: 'Launch',
      who: more.name,
      seconds: more.seconds,
      why: 'stops about ' + Math.round(more.more) + (brief().cover.get(group.id)!.stops >= 1 ? ' more' : ''),
      run: () => launch(more.squadron, order, more.name + ' · Against the salvo', true),
    };
  }
  /** What one tap on this group does. The flights in hand go before anybody else. */
  function deed(group: AirGroup): Deed | undefined {
    const { cover, own, offers, axes, opens } = brief();
    const mine = fresh().filter((f) => !cover.get(group.id)?.on.some((o) => o.id === f.id && o.order));
    const more = mine.length ? undefined : wall(group);
    if (more) return more;
    if (opens.get(group.id) !== 0) {
      const threat = axes.find((x) => x.groups.some((g) => g.id === group.id));
      return threat && (mine.length || !threat.held) ? screen(threat, mine) : undefined;
    }
    const order = attackOn(group);
    const p = own.get(group.id);
    if (mine.length && p) {
      const who = names(mine);
      const { seconds } = p.intercept;
      return {
        verb: 'Send',
        who,
        seconds,
        why: p.why,
        warning: p.warning,
        run: () => give(mine.flatMap(idsOf), order, who + ' · Attack ' + group.name),
      };
    }
    const offer = offers.find((o) => o.group === group.id);
    if (!offer) return;
    const { name: who, seconds, why, warning, flight, squadron, all } = offer;
    const said = who + ' · Attack ' + group.name;
    if (squadron !== undefined)
      return { verb: 'Launch', who, seconds, why, warning, run: () => launch(squadron, order, said, all) };
    const f = air().flights.find((other) => other.id === flight);
    return f && { verb: 'Send', who, seconds, why, warning, run: () => give(idsOf(f), order, said) };
  }
  /** The best thing the flight in hand can do, for one more tap beside her strip. */
  function bestFor() {
    if (!fresh().length || air().result) return;
    const { own } = brief();
    let best: { group: AirGroup; deed: Deed; score: number } | undefined;
    for (const group of air().groups) {
      if (group.kind === 'Ordnance' || !own.has(group.id)) continue;
      const one = deed(group);
      if (one?.verb !== 'Send' || one.seconds === undefined) continue;
      // Somebody else is on it already, or it is a bad idea.
      const score = one.seconds + (one.warning ? 900 : 0) + 120 * (brief().cover.get(group.id)?.on.length ?? 0);
      if (!best || score < best.score) best = { group, deed: one, score };
    }
    return best;
  }
  const carryOut = (one: Deed) => one.run();
  /** Every open group gets the flight that suits it best. */
  function sendAll() {
    const { offers } = brief();
    const done = offers.filter((o) => {
      const group = air().groups.find((g) => g.id === o.group);
      if (!group) return false;
      const order = attackOn(group);
      const f = air().flights.find((other) => other.id === o.flight);
      return o.squadron !== undefined ? launch(o.squadron, order, '', o.all) : !!f && give(idsOf(f), order, '');
    });
    if (done.length) say(listed(done.map((o) => o.name)) + ' · On their way');
    return done.length > 0;
  }
  const openAxes = () => brief().axes.filter((x) => !x.held);
  /** A flight on every axis that nobody screens. */
  function screenAll() {
    const busy = new Set<string>();
    let count = 0;
    for (const threat of openAxes()) {
      const flight = guardFor(air(), postOn(threat), busy)?.flight;
      const one = screen(threat, flight ? [flight] : [], busy);
      if (!one?.run()) continue;
      busy.add(flight ? flight.id : 'deck' + air().squadrons.find((s) => s.call === one.who)?.index);
      count++;
    }
    if (count) say(count + (count > 1 ? ' axes' : ' axis') + ' screened');
    return count > 0;
  }

  return { brief, plan, post, place, serve, aim, send, deed, bestFor, carryOut, sendAll, screenAll, openAxes };
}
