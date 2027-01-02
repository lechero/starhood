import type { JSX } from '@solidjs/web';
import { For, Show, createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import { ClockFace, DayMarkers } from '~/components/ship/FlightTime';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { useDeckWord } from '~/components/ship/deck-words';
import { Glyph, PauseIcon, PlayIcon } from '~/components/ui/icons';
import { hasStarports } from '~/engine/starport-traffic';
import { unixMsFromJd } from '~/lib/astro/time';
import type { ShoreAdvice } from '~/lib/uncharted/highport';

import { forHere, freeCabins, jobSpace } from '~/lib/uncharted/jobs';
import { loadingLine } from '~/lib/uncharted/moments';
import { pipPortrait } from '~/lib/uncharted/faces';
import { portStop, skipSeconds } from '~/lib/uncharted/port-clock';
import { runsOf } from '~/lib/uncharted/shuttle-roster';
import { accepting, convoyReminder } from '~/lib/uncharted/convoys';
import { freePods, usedPods } from '~/lib/uncharted/goods';
import { daysAboard } from '~/lib/uncharted/harbour';
import { WORN_HULL } from '~/lib/uncharted/port-step';
import type { Door } from '~/lib/uncharted/stations';
import { cr, daysOf } from '~/lib/uncharted/types';
import { sheet } from '~/lib/uncharted/upgrades';
import { beside } from './held-dialog';
import { Icon } from './icons';
import { ShorePip } from './Pip';
import { Purse } from './Purse';
import { usePlay, type Ui } from './play';
import { left, portTime, spoken, tonnes } from '~/lib/uncharted/readings';
import './port-clock.css';

/** Outside the scrolling counter, including when you use a station lift or hard dock. */
export function PortFooter(props: {
  deck: DeckFrame;
  ui: Ui;
  room: string;
  advice?: ShoreAdvice;
  onGuide?: () => void;
  fallback: string;
  children: JSX.Element;
}) {
  const { game, now, skipOn } = usePlay(() => props.deck, () => props.ui);
  // The game's own time moves on in steps. The clock on the wall does not wait for it.
  const toGo = createMemo(() => (game().busy ? spoken(game().busy!.until - now()) : ''));
  const advice = createMemo((): ShoreAdvice | undefined => {
    const convoy = game().convoy;
    const reminder = convoyReminder(game());
    if (convoy && reminder && !accepting(convoy, game().at)) return { text: reminder };
    const report = game().log[0];
    if (!convoy && report?.who === 'Pip' && report.at === game().at) return { text: report.text };
    const work = game().busy;
    // We are paid first. The crew can mend her meanwhile.
    if (work && !(props.advice && forHere(game()).length)) return { text: work.what + (props.ui.skip() ? '. I’ll pause at the end of the skip.' : ', ' + toGo() + ' to go.'), skip: !props.ui.skip() };
    return props.advice ?? (reminder ? { text: reminder } : undefined);
  });
  const guide = () => {
    if (!advice()?.skip || !skipOn()) props.onGuide?.();
  };
  return (
    <footer class="uc-port-foot">
      <ShorePip advice={advice()} fallback={props.fallback} town={game().call?.town} onGuide={guide} />
      {props.children}
      <PortClock deck={props.deck} ui={props.ui} room={props.room} />
    </footer>
  );
}

/** The counters that put something in the hold. */
const trades: readonly Door[] = ['exchange', 'office', 'lounge', 'claims', 'jobs'];
/** The purse, and what this place asks about. A counter with its own gauges is not repeated here,
 * and passengers, a worn hull and unpaid wages come up only when there are any. */
export function ShipState(props: { deck: DeckFrame; ui: Ui; room?: Door }) {
  const { game, fuel } = usePlay(() => props.deck, () => props.ui);
  const s = () => sheet(game());
  const space = createMemo(() => props.room === 'jobs' ? jobSpace(game()) : { pods: freePods(game()), cabins: freeCabins(game()) });
  const guests = () => s().cabins - freeCabins(game());
  const free = (n: number, one: string) => Math.max(0, n) + ' ' + one + (n === 1 ? '' : 's') + ' free';
  return (
    <div class="uc-ship-status">
      <span title="Purse"><Icon name="purse" /> <Purse credits={game().purse} /></span>
      <Show when={props.room} fallback={
        <>
          <span title="Fuel"><Icon name="fuel" /> {tonnes(fuel(), 'down')}<i> of {tonnes(s().tankKg)}</i></span>
          <span title="Provisions"><Icon name="provisions" /> {daysOf(Math.floor(daysAboard(game())))}</span>
          <span title="Hold"><Icon name="hold" /> {usedPods(game())} of {s().pods} pods</span>
          <Show when={guests()}><span title="Cabins"><Icon name="cabins" /> {guests()} of {s().cabins}</span></Show>
        </>
      }>
        {room => (
          <>
            <Show when={trades.includes(room())}><span title="Hold"><Icon name="hold" /> {free(space().pods, 'pod')}</span></Show>
            <Show when={room() === 'jobs'}><span title="Cabins"><Icon name="cabins" /> {free(space().cabins, 'cabin')}</span></Show>
          </>
        )}
      </Show>
      <Show when={props.room !== 'yard' && game().hull < s().hullPoints * WORN_HULL}>
        <span title="Hull" data-owed="true"><Icon name="hull" /> {game().hull} of {s().hullPoints}</span>
      </Show>
      <Show when={props.room !== 'harbour' && game().owed >= 1}>
        <span title={'Crew of ' + game().crew.length} data-owed="true"><Icon name="crew" /> {cr(game().owed)} owed</span>
      </Show>
    </div>
  );
}

/** Skip to the next event or pick a duration. The readout always opens the picker. */
export function PortClock(props: { deck: DeckFrame; ui: Ui; room: string }) {
  const { game, now, skipAhead } = usePlay(() => props.deck, () => props.ui);
  const stop = createMemo(() => portStop(game()));
  const shuttle = () => runsOf(game()).length > 0;
  const skip = () => props.ui.skip();
  const shortcut = () => stop()?.label === 'Convoy leaves' ? 'Miss convoy' : 'Skip ahead';
  const running = () => !!skip() || (shuttle() ? !props.ui.shuttlePaused() : !props.deck.status().paused);
  const ms = () => unixMsFromJd(props.deck.status().jd);
  const seconds = createMemo(() => Math.round(ms() / 1000));
  const clock = createMemo(() => portTime(seconds()));
  const toStop = () => left(((skip() ?? stop())?.until ?? 0) - now());
  const [hours, setHours] = createSignal(1);
  const [minutes, setMinutes] = createSignal(0);
  const duration = () => skipSeconds(hours(), minutes());
  let menu!: HTMLDialogElement;
  let orbit!: HTMLDialogElement;
  // A transparent modal leaves the room mounted at its current scroll position.
  // Its controls take focus until the clock stops or the captain returns.
  // The prospecting desk plays its own hours, and lies over all of this.
  const playing = () => props.ui.prospect() ? undefined : skip();
  createEffect(() => !!playing(), active => {
    if (active) orbit.showModal();
    else orbit.close();
  });
  const body = createMemo(() => {
    const status = props.deck.status();
    return status.orbitFor(status.local?.port.id ?? status.reference).host;
  });
  const toggle = () => {
    if (skip()) props.ui.setSkip(undefined);
    else if (shuttle()) props.ui.pauseShuttle(!props.ui.shuttlePaused());
    else props.deck.toggleOrbit();
  };
  /** Enough seen: the same hours go by in a blink. */
  const hasten = () => {
    const jump = skip();
    if (jump) props.ui.setSkip({ ...jump, speed: Math.max(jump.speed, (jump.until - now()) / 0.3) });
  };
  function chooseDuration() {
    if (skip()) {
      props.ui.setSkip(undefined);
      orbit.close();
    }
    menu.showModal();
  }
  const readout = () => (
    <button class="uc-time" aria-label="Choose skip duration" aria-haspopup="dialog"
      aria-description={clock().date + ' ' + clock().label} title={clock().date + ' · Choose how long to skip'}
      onClick={chooseDuration}>
      <time datetime={clock().iso}>{clock().label}</time>
      <Glyph name="down" size={12} />
    </button>
  );
  const dial = () => (
    <button class="uc-play" aria-label={running() ? 'Pause clock' : 'Play clock'} aria-keyshortcuts="Space"
      title={running() ? 'Pause clock' : 'Play clock'} onClick={toggle}>
      <ClockFace ms={ms()} notches={12} lit={skip() ? 12 : running() ? 3 : 0} />
      <DayMarkers turn={clock().turn} />
      <i>{running() ? <PauseIcon /> : <PlayIcon />}</i>
    </button>
  );
  function start(seconds: number) {
    if (skipAhead(seconds)) menu.close();
  }
  const finish = () => {
    const next = stop();
    if (next) start(next.until - now());
    else menu.showModal();
  };
  onSettled(() => {
    const keys = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey ||
          document.querySelector('dialog[open]') || (e.target as Element)?.closest?.('button,input,textarea,select')) return;
      e.preventDefault();
      e.stopPropagation();
      toggle();
    };
    window.addEventListener('keydown', keys, true);
    return () => {
      window.removeEventListener('keydown', keys, true);
      props.ui.setSkip(undefined);
      props.ui.pauseShuttle(false);
    };
  });
  useDeckWord('filmed', () => playing()?.scene);
  useDeckWord('skip-view', () => playing() && !playing()!.scene);
  return (
    <div class="uc-port-clock" data-over-chart role="group" aria-label="Port clock" data-running={running()}>
      {readout()}
      <button class="uc-skip" data-idle={!stop()} aria-label={shortcut()} aria-haspopup={!stop() ? 'dialog' : undefined}
        title={stop()?.label ?? 'Choose skip duration'} onClick={finish}>
        <span><Glyph name="faster" size={15} />{shortcut()}</span>
        <Show when={stop()}><b>{toStop()}</b></Show>
      </button>
      {dial()}
      <dialog class={skip()?.scene ? 'uc-filmed' : 'uc-skip-view'} ref={orbit} aria-label="Skipping ahead"
        onCancel={event => {
          if (!skip()?.scene) return props.ui.setSkip(undefined);
          event.preventDefault();
          hasten();
        }} onKeyDown={e => e.stopPropagation()}>
        <Show when={skip()}>{jump => (
          <Show when={!jump().scene} fallback={
            <section class="uc-loading">
              <img src={pipPortrait} alt="" width="58" height="58" />
              <small>{game().busy?.what ?? 'All aboard'}<b>{toStop()}</b></small>
              <p>{loadingLine(game())}</p>
              <button autofocus onClick={hasten}>Skip<Glyph name="faster" size={15} /></button>
              <progress aria-label="Loading" max={jump().until - jump().from} value={now() - jump().from} />
            </section>
          }>
            <header data-orbit-control>
              <small><Glyph name="orbit" size={18} />{body().name} orbit</small>
              <strong>{stop()?.until === jump().until ? stop()?.label : 'Skipping ahead'}</strong>
              <progress aria-label="Skip progress" max={jump().until - jump().from} value={now() - jump().from} />
              <Show when={hasStarports(body().id)}>
                <div class="uc-traffic-key">
                  <span>Starport</span><span>Launch</span><span>Landing</span>
                </div>
              </Show>
            </header>
            <div class="uc-port-clock" data-running data-orbit-control>
              {readout()}
              <button class="uc-skip" aria-label="Pause skip" autofocus onClick={toggle}>
                <span><PauseIcon />Pause skip</span><b>{toStop()}</b>
              </button>
              {dial()}
            </div>
            <button class="uc-restore" data-orbit-control aria-label={'Restore ' + props.room + ' and pause skip'} onClick={toggle}>
              <span><Glyph name="expand" size={16} />{props.room}</span>
            </button>
          </Show>
        )}</Show>
      </dialog>
      <dialog class="uc-skip-menu" ref={menu} aria-label="Skip ahead" onClick={e => { if (beside(menu, e)) menu.close(); }}>
        <header><strong>Skip ahead</strong>
          <button aria-label="Close" onClick={() => menu.close()}><Glyph name="close" /></button>
        </header>
        <Show when={stop()}>{next => (
          <button class="uc-to-stop" onClick={finish}>
            <span>{next().label}</span><b>{left(next().until - now())}</b><Glyph name="faster" />
          </button>
        )}</Show>
        <p>{stop() && !stop()!.soft ? 'I’ll pause at the next event, even if you choose a longer time.' : 'The clock will pause after this much time passes.'}</p>
        <div class="uc-intervals">
          <For each={game().company ? [60, 1_440, 10_080] : [15, 60, 360]}>{n => <button onClick={() => start(n * 60)}>{left(n * 60)}</button>}</For>
        </div>
        <form onSubmit={event => { event.preventDefault(); start(duration()); }}>
          <label>Hours<input type="number" inputmode="numeric" min="0" max="99" value="1" onInput={e => setHours(e.currentTarget.valueAsNumber || 0)} /></label>
          <label>Minutes<input type="number" inputmode="numeric" min="0" max="59" value="0" onInput={e => setMinutes(e.currentTarget.valueAsNumber || 0)} /></label>
          <button type="submit" disabled={!duration()}>Skip ahead</button>
        </form>
      </dialog>
    </div>
  );
}
