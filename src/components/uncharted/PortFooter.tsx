import type { JSX } from '@solidjs/web';
import { For, Show, createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import { ClockFace } from '~/components/ship/FlightTime';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { Glyph, PauseIcon, PlayIcon } from '~/components/ui/icons';
import { hasStarports } from '~/engine/starport-traffic';
import { unixMsFromJd } from '~/lib/astro/time';
import type { ShoreAdvice } from '~/lib/uncharted/highport';
import { portStop, portTime, remaining, skipSeconds } from '~/lib/uncharted/port-clock';
import { runsOf } from '~/lib/uncharted/shuttle-roster';
import { accepting, convoyReminder } from '~/lib/uncharted/convoys';
import { ShorePip } from './Pip';
import { usePlay, type Ui } from './play';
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
  const { game } = usePlay(() => props.deck, () => props.ui);
  const advice = createMemo(() => {
    const convoy = game().convoy;
    const reminder = convoyReminder(game());
    if (convoy && reminder && !accepting(convoy, game().at)) return { text: reminder };
    const report = game().log[0];
    if (!convoy && report?.who === 'Pip' && report.at === game().at) return { text: report.text };
    const work = game().busy;
    if (work) return { text: work.what + '. ' + (props.ui.skip() ? 'I’ll pause at the end of the skip.' :
      portStop(game())?.until === work.until ? 'Use Skip ahead to finish.' : 'Skip ahead to the next event.') };
    return props.advice ?? (reminder ? { text: reminder } : undefined);
  });
  return (
    <footer class="uc-port-foot">
      <ShorePip advice={advice()} fallback={props.fallback} onGuide={props.onGuide} />
      {props.children}
      <PortClock deck={props.deck} ui={props.ui} room={props.room} />
    </footer>
  );
}

function DayMarkers(props: { turn: number }) {
  return (
    <svg class="uc-day-markers" viewBox="-50 -50 100 100" aria-hidden="true">
      <g transform={`rotate(${props.turn})`}>
        <g transform="translate(0 39)">
          <circle r="10" fill="#281e14" stroke="#996936" />
          <circle r="4" fill="#ffce65" />
          <path d="M0 -7.5v1.6M0 7.5V5.9M-7.5 0h1.6M7.5 0H5.9M-5.3 -5.3l1.2 1.2M5.3 -5.3 4.1 -4.1M-5.3 5.3l1.2 -1.2M5.3 5.3 4.1 4.1"
            stroke="#ffda82" stroke-width="1.5" stroke-linecap="round" />
        </g>
        <g transform={`translate(0 -39) rotate(${-props.turn})`}>
          <circle r="10" fill="#101e36" stroke="#587fa5" />
          <path d="M6 2A6.4 6.4 0 1 1-2 -6A6.2 6.2 0 0 0 6 2Z" fill="#c7e5ff" />
          <circle cx="3.5" cy="-3.5" r="1.2" fill="#e1f3ff" />
        </g>
      </g>
    </svg>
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
  const left = () => remaining(((skip() ?? stop())?.until ?? 0) - now());
  const [hours, setHours] = createSignal(1);
  const [minutes, setMinutes] = createSignal(0);
  const duration = () => skipSeconds(hours(), minutes());
  let menu!: HTMLDialogElement;
  let orbit!: HTMLDialogElement;
  // A transparent modal leaves the room mounted at its current scroll position.
  // Its controls take focus until the clock stops or the captain returns.
  createEffect(() => !!skip(), active => {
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
  function chooseDuration() {
    if (skip()) {
      props.ui.setSkip(undefined);
      orbit.close();
    }
    menu.showModal();
  }
  const readout = () => (
    <button class="uc-time" aria-label="Choose skip duration" aria-haspopup="dialog"
      aria-description={clock().label + ' UTC'} title={clock().iso.slice(0, 10) + ' · UTC · Choose skip duration'}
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
  return (
    <div class="uc-port-clock" role="group" aria-label="Port clock" data-running={running()}>
      {readout()}
      <button class="uc-skip" aria-label={shortcut()} aria-haspopup={!stop() ? 'dialog' : undefined}
        title={stop()?.label ?? 'Choose skip duration'} onClick={finish}>
        <span><Glyph name="faster" size={15} />{shortcut()}</span>
        <Show when={stop()}><b>{left()}</b></Show>
      </button>
      {dial()}
      <dialog class="uc-skip-view" ref={orbit} aria-label="Skipping ahead"
        onCancel={() => props.ui.setSkip(undefined)} onKeyDown={e => e.stopPropagation()}>
        <Show when={skip()}>{jump => (
          <>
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
                <span><PauseIcon />Pause skip</span><b>{left()}</b>
              </button>
              {dial()}
            </div>
            <button class="uc-restore" data-orbit-control aria-label={'Restore ' + props.room + ' and pause skip'} onClick={toggle}>
              <span><Glyph name="expand" size={16} />{props.room}</span>
            </button>
          </>
        )}</Show>
      </dialog>
      <dialog class="uc-skip-menu" ref={menu} aria-label="Skip ahead">
        <header><strong>Skip ahead</strong>
          <button aria-label="Close" onClick={() => menu.close()}><Glyph name="close" /></button>
        </header>
        <Show when={stop()}>{next => (
          <button class="uc-to-stop" onClick={finish}>
            <span>{next().label}</span><b>{remaining(next().until - now())}</b><Glyph name="faster" />
          </button>
        )}</Show>
        <p>{stop() ? 'I’ll pause at the next event, even if you choose a longer time.' : 'The clock will pause after this much time passes.'}</p>
        <div class="uc-intervals">
          <For each={[15, 60, 360]}>{n => <button onClick={() => start(n * 60)}>{remaining(n * 60)}</button>}</For>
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
