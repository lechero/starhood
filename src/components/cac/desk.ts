import { createMemo, createSignal, onCleanup } from 'solid-js';
import type { createBattleControls } from '~/components/ship/VesselBattle';
import type { Priority } from '~/engine/fighter-command';
import type { Instruction } from '~/engine/fleet-orders';
import type { Vec3 } from '~/lib/astro/kepler';
import { airPicture } from '~/engine/cac/picture';
import { able, arcOf } from '~/engine/cac/tasking';
import type { AirFlight, AirTrack, PlotHit } from '~/engine/cac/types';
import { fit, keepUp, openingView, zoom, type PlotView } from '~/engine/cac/view';

import { createTasks, type Mission } from './tasks';

type Controls = ReturnType<typeof createBattleControls>;
export type { Mission };
export const panels = ['Flights', 'Contacts', 'Deck'] as const;
export type Panel = (typeof panels)[number];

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
  // The flights in hand, the first one first. She is the one the plot flies with.
  const [handIds, hold] = createSignal<readonly string[]>([]);
  const [trackId, markId] = createSignal<number>();
  const [panel, show] = createSignal<Panel>('Flights');
  const [mission, turnTo] = createSignal<Mission>('Attack');
  const [priority, setPriority] = createSignal<Priority>('Any');
  const [receipt, print] = createSignal('');
  let fades = 0;
  /** What came of the last tap, for a few seconds. */
  function say(text: string) {
    print(text);
    clearTimeout(fades);
    if (text) fades = window.setTimeout(() => void print(''), 7000);
  }
  onCleanup(() => clearTimeout(fades));
  const hand = createMemo(() => handIds().flatMap((id) => air().flights.find((f) => f.id === id) ?? []));
  const flight = () => hand()[0] as AirFlight | undefined;
  const track = createMemo(() => air().tracks.find((t) => t.id === trackId()));
  const tasks = createTasks({ controls, air, hand, track, mission, priority, say });
  const nameOf = (id?: number) =>
    id === air().carrier.id ? air().carrier.name : (air().tracks.find((t) => t.id === id)?.name ?? '');

  function take(ids: string[]) {
    hold(ids);
    tasks.serve([]);
    say('');
  }
  function setMission(kind: Mission) {
    turnTo(kind);
    if (kind !== 'Station') return void tasks.place(undefined);
    // All that guns on the station can reach has to be in sight to put it right.
    look.set({ ...look.goal, follow: undefined, center: [0, 0, 0], reach: 1.05 * arcOf(tasks.post()).far });
  }
  /** Give the order that is on the plot. */
  function send() {
    const sent = tasks.send();
    if (sent && mission() === 'Station') turnTo('Attack');
    return sent;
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
    hand,
    track,
    panel,
    show,
    mission,
    setMission,
    priority,
    setPriority,
    /** Fly beside the lead. The camera follows only who is selected. */
    chase(f: AirFlight) {
      game().commands.select(able(f).map((t) => t.id));
      watch(f.lead.id);
    },
    ...tasks,
    send,
    command,
    nameOf,
    receipt,
    say,
    look,
    distance: (metres: number) => controls().distance(metres),
    choose(id?: string) {
      take(id ? [id] : []);
    },
    /** Take another flight in hand, or let go of her. One order then goes to all of them. */
    toggle(id: string) {
      take(handIds().includes(id) ? handIds().filter((other) => other !== id) : [...handIds(), id]);
    },
    /** Take every flight in hand that can still be sent, or let go of them all. */
    chooseAll() {
      const all = air()
        .flights.filter((f) => f.status !== 'Returning' && f.lead.kind === 'Fighter')
        .map((f) => f.id);
      take(handIds().length > 1 ? [] : all);
    },
    mark(id?: number) {
      markId(id);
      // A hostile is somebody to go after, a ship of ours somebody to guard.
      // While a station is being placed she says which way it should look.
      const t: AirTrack | undefined = air().tracks.find((other) => other.id === id);
      if (mission() === 'Station') tasks.place(undefined);
      else if (t) turnTo(t.friendly ? 'Defend' : 'Attack');
      say('');
    },
    /** What fingers on the plot can do besides turning it. */
    tool: {
      /** Metres above the plane of the carrier at which a finger points. */
      height: () => tasks.post()[2],
      grips: (handle?: string) => handle === 'station',
      drag(_handle: string, at: Vec3) {
        tasks.place(at);
      },
      /** A tap on the open plot puts the station there. Says whether it was for the tool. */
      tap(hit: PlotHit | undefined, at: Vec3) {
        if (mission() !== 'Station' || !flight() || (hit && !hit.handle)) return false;
        if (!hit) tasks.place(at);
        return true;
      },
    },
  };
}
export type CacDesk = ReturnType<typeof createDesk>;
