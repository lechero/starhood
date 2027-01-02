import { createMemo, createSignal } from 'solid-js';
import type { createBattleControls } from '~/components/ship/VesselBattle';
import type { Priority } from '~/engine/fighter-command';
import type { Instruction } from '~/engine/fleet-orders';
import { airPicture } from '~/engine/cac/picture';
import type { AirFlight, AirPlan, AirTrack } from '~/engine/cac/types';
import { fit, keepUp, openingView, zoom, type PlotView } from '~/engine/cac/view';
import { createWeaponHand } from './weapon-hand';

type Controls = ReturnType<typeof createBattleControls>;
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
  const weapon = createWeaponHand(game, air, flight, track, () => controls().publish());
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
  // the plot is told when it has changed.
  let goal: PlotView = openingView;
  let changed = () => {};
  const look = {
    get goal() {
      return goal;
    },
    /** Move the camera: at once for a finger, or smoothly on the way to the goal. */
    set(next: PlotView, now = false) {
      goal = next;
      look.jump ||= now;
      changed();
    },
    jump: false,
    /** The goal has moved along with her. The painter knows already. */
    keep(next: PlotView) {
      goal = next;
    },
    follow(id: number) {
      look.set(keepUp({ ...goal, follow: id }, air()));
    },
    zoom: (factor: number) => look.set(zoom(goal, factor)),
    /** Everything that matters for the wing: nobody's courier on the far side of the Moon. */
    fit() {
      const { tracks } = air();
      const foes = tracks.filter((t) => !t.friendly && !t.lost);
      const near = tracks.filter((t) => t.flight);
      look.set(fit(goal, foes.length || near.length ? [...foes, ...near] : tracks));
    },
    onChange(listener: () => void) {
      changed = listener;
    },
  };

  return {
    controls,
    game,
    air,
    flight,
    track,
    weapon,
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
