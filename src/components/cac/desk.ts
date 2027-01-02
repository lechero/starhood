import { createMemo, createSignal } from 'solid-js';
import type { createBattleControls } from '~/components/ship/VesselBattle';
import type { Priority } from '~/engine/fighter-command';
import type { Instruction } from '~/engine/fleet-orders';
import { airPicture } from '~/engine/cac/picture';
import type { AirFlight, AirPlan, AirTrack } from '~/engine/cac/types';
import type { Vec3 } from '~/lib/astro/kepler';
import {
  closest,
  fit,
  keepUp,
  nearby,
  openingView,
  stances,
  zoom,
  type PlotView,
  type Screen,
  type Stance,
} from '~/engine/cac/view';

type Controls = ReturnType<typeof createBattleControls>;
/** A finger on something that a layer of the plot lets you drag. */
export interface PlotGrip {
  handle: string;
  phase: 'down' | 'move' | 'up' | 'cancel';
  x: number;
  y: number;
  /** The point of the carrier's plane under the finger. */
  at: Vec3;
}
export type Mission = 'Attack' | 'Defend' | 'Patrol';

/** The controller's desk: what is chosen, what is about to be ordered and
 * where the plot looks. Every panel gets this one object and keeps nothing
 * of its own that another panel needs. */
export function createDesk(controls: () => Controls, watch: (pilot: number) => void) {
  const game = () => controls().game()!;
  // The readings come about fourteen times a second while the clock runs.
  const air = createMemo(() => {
    controls().hud();
    return airPicture(game());
  });
  const [flightId, chooseId] = createSignal<string>();
  const [trackId, markId] = createSignal<number>();
  const [mission, setMission] = createSignal<Mission>('Attack');
  const [priority, setPriority] = createSignal<Priority>('Any');
  const [receipt, say] = createSignal('');
  const flight = createMemo(() => air().flights.find((f) => f.id === flightId()));
  const track = createMemo(() => air().tracks.find((t) => t.id === trackId()));
  // Members on the catapult or on the way home take no orders.
  const able = (f: AirFlight) => f.members.filter((t) => !t.returning).map((t) => t.id);

  const plan = createMemo<AirPlan | undefined>(() => {
    const f = flight();
    if (!f || f.status === 'Returning') return;
    const ids = able(f);
    const kind = mission();
    const picked = track();
    if (kind === 'Attack') {
      if (!picked || picked.friendly) return;
      const same = f.order?.kind === 'Attack' && f.order.target === picked.id;
      if (same) return;
      const order: Instruction = { kind, target: picked.id };
      return { flight: f.id, ids, kind, target: picked.id, blocked: controls().refusal(ids, order) || undefined };
    }
    const target = picked?.friendly && picked.kind === 'Ship' ? picked.id : air().carrier.id;
    const first = priority();
    const task = f.order && game().commands.tasks.get(f.lead.id);
    if (task?.kind === kind && task.target === target && task.priority === first) return;
    const order: Instruction = { kind, target, priority: first };
    return { flight: f.id, ids, kind, target, priority: first, blocked: controls().refusal(ids, order) || undefined };
  });
  const nameOf = (id?: number) =>
    id === air().carrier.id ? air().carrier.name : (air().tracks.find((t) => t.id === id)?.name ?? '');

  /** Give the order that is on the plot. */
  function send() {
    const order = plan();
    if (!order || order.blocked || order.target === undefined) return false;
    const { kind, target, priority: first = 'Any' } = order;
    if (kind === 'Move') return false;
    const sent = controls().direct(order.ids, kind === 'Attack' ? { kind, target } : { kind, target, priority: first });
    say(sent ? flight()!.name + ' · ' + kind + ' ' + nameOf(target) : game().commands.warning);
    return !!sent;
  }
  function command(ids: number[], order: Instruction | 'Recall') {
    game().commands.select(ids);
    if (order === 'Recall') controls().recall('selected');
    else controls().direct(ids, order);
  }

  // The camera moves many times a second, so it is no signal. Whoever draws
  // the plot is told when it has changed. Only what its buttons show is one.
  let goal: PlotView = openingView;
  let changed = () => {};
  let grip: ((grip: PlotGrip) => void) | undefined;
  const [stance, showStance] = createSignal<Stance | undefined>('Tilted');
  const [toScale, showScale] = createSignal(false);
  const look = {
    get goal() {
      return goal;
    },
    /** Move the camera: at once for a finger, or smoothly on the way to the goal. */
    set(next: PlotView, now = false) {
      // Whoever zooms or carries the plot has a view of their own, and keeps it.
      if (next.reach !== goal.reach || next.follow !== goal.follow || next.center !== goal.center) look.framing = false;
      if (next.pitch !== goal.pitch)
        showStance((Object.keys(stances) as Stance[]).find((name) => Math.abs(stances[name] - next.pitch) < 0.01));
      if (next.near !== goal.near) showScale(!next.near);
      goal = next;
      look.jump ||= now;
      changed();
    },
    jump: false,
    /** The plot keeps the whole battle on it until somebody takes the camera. */
    framing: true,
    /** How large the plot is, and what of it no panel covers. The painter says. */
    screen: undefined as Screen | undefined,
    /** The goal has moved along with her. The painter knows already. */
    keep(next: PlotView) {
      goal = next;
    },
    /** Put somebody in the middle. The battle about her stays on the plot, if it was. */
    follow(id: number) {
      const { framing } = look;
      look.set(keepUp({ ...goal, follow: id }, air()));
      if (!framing) return;
      look.set(look.whole(true));
      look.framing = true;
    },
    /** Go close to somebody, near enough to have these metres about her on the plot. */
    visit(id: number, metres: number) {
      look.set(keepUp({ ...goal, follow: id, reach: Math.max(3 * closest, metres) }, air()));
    },
    zoom: (factor: number) => look.set(zoom(goal, factor)),
    stance,
    stand: (name: Stance) => look.set({ ...goal, pitch: stances[name] }),
    toScale,
    /** Draw every distance to scale, or squeeze the far ones so that near and far are both on the plot. */
    scale(all: boolean) {
      const { framing } = look;
      look.set({ ...goal, near: all ? undefined : nearby });
      if (!framing) return;
      look.set(look.whole(goal.follow !== undefined));
      look.framing = true;
    },
    /** The view with everything that matters for the wing: nobody's courier on the far side of the Moon. */
    whole(along = false) {
      const { tracks } = air();
      const foes = tracks.filter((t) => !t.friendly && !t.lost);
      const near = tracks.filter((t) => t.flight || (t.friendly && t.kind === 'Ship' && t.range < 100_000));
      return fit(goal, foes.length || near.length ? [...foes, ...near] : tracks, look.screen, along);
    },
    fit() {
      look.set(look.whole());
      look.framing = true;
    },
    /** The next of our flights, or of their groups, and the one before. */
    flight(step: number) {
      const { flights } = air();
      const at = flights.findIndex((f) => f.id === flightId());
      const next = flights[(at + step + flights.length + Number(at < 0 && step < 0)) % flights.length];
      if (!next) return;
      chooseId(next.id);
      say('');
      look.follow(next.lead.id);
    },
    group(step: number) {
      const groups = air().groups.filter((g) => g.kind !== 'Ordnance');
      const at = groups.findIndex((g) => g.id === track()?.group);
      const next = groups[(at + step + groups.length + Number(at < 0 && step < 0)) % groups.length];
      if (!next) return;
      markId(next.members[0].id);
      setMission('Attack');
      say('');
      changed();
    },
    onChange(listener: () => void) {
      changed = listener;
    },
    /** A layer that puts a handle on the plot hears here how it is dragged. */
    onHandle(listener: (grip: PlotGrip) => void) {
      grip = listener;
    },
    drag: (held: PlotGrip) => grip?.(held),
  };

  return {
    controls,
    game,
    air,
    flight,
    track,
    mission,
    setMission,
    priority,
    setPriority,
    /** Fly beside the lead. The camera follows only who is selected. */
    chase(f: AirFlight) {
      game().commands.select(able(f));
      watch(f.lead.id);
    },
    plan,
    send,
    command,
    nameOf,
    receipt,
    say,
    look,
    distance: (metres: number) => controls().distance(metres),
    choose(id?: string) {
      chooseId(id);
      say('');
    },
    mark(id?: number) {
      markId(id);
      // A hostile is somebody to go after, a ship of ours somebody to guard.
      const t: AirTrack | undefined = air().tracks.find((other) => other.id === id);
      if (t) setMission(t.friendly ? 'Defend' : 'Attack');
      say('');
    },
  };
}
export type CacDesk = ReturnType<typeof createDesk>;
