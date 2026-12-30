import type { JSX } from '@solidjs/web';
import { For, Show, createMemo, createSignal, onSettled } from 'solid-js';
import { ClockFace } from '~/components/ship/FlightTime';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { Glyph, PauseIcon, PlayIcon } from '~/components/ui/icons';
import { unixMsFromJd } from '~/lib/astro/time';
import type { ShoreAdvice } from '~/lib/uncharted/highport';
import { portSkip, portStop, remaining, skipSeconds } from '~/lib/uncharted/port-clock';
import { runsOf } from '~/lib/uncharted/shuttle-roster';
import { ShorePip } from './Pip';
import { usePlay, type Ui } from './play';
import './port-clock.css';

/** Outside the scrolling counter, including when you use a station lift or hard dock. */
export function PortFooter(props: {
  deck: DeckFrame;
  ui: Ui;
  advice?: ShoreAdvice;
  onGuide?: () => void;
  fallback: string;
  children: JSX.Element;
}) {
  const { game, now } = usePlay(() => props.deck, () => props.ui);
  const stop = createMemo(() => portStop(game()));
  const shuttle = () => runsOf(game()).length > 0;
  const skip = () => props.ui.skip();
  const running = () => !!skip() || (shuttle() ? !props.ui.shuttlePaused() : !props.deck.status().paused);
  const ms = () => unixMsFromJd(props.deck.status().jd);
  const utc = createMemo(() => new Date(Math.round(ms() / 1000) * 1000).toISOString());
  const left = () => remaining(((skip() ?? stop())?.until ?? 0) - now());
  const [hours, setHours] = createSignal(1);
  const [minutes, setMinutes] = createSignal(0);
  const duration = () => skipSeconds(hours(), minutes());
  let menu!: HTMLDialogElement;
  const toggle = () => {
    if (skip()) props.ui.setSkip(undefined);
    else if (shuttle()) props.ui.pauseShuttle(!props.ui.shuttlePaused());
    else props.deck.toggleOrbit();
  };
  function start(seconds: number) {
    const jump = portSkip(now(), seconds, stop());
    if (!jump || props.deck.preview()) return;
    menu.close();
    props.deck.pause(true);
    if (shuttle()) props.ui.pauseShuttle(true);
    props.ui.setSkip(jump);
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
  const advice = createMemo(() => {
    const work = game().busy;
    if (work) return { text: work.what + '. ' + (skip() ? 'I’ll pause at the end of the skip.' :
      stop()?.until === work.until ? 'Use Skip ahead to finish.' : 'Skip ahead to the next event.') };
    return props.advice;
  });
  return (
    <footer class="uc-port-foot">
      <div class="uc-port-controls">
        <ShorePip advice={advice()} fallback={props.fallback} onGuide={() => props.onGuide?.()} />
        <div class="uc-port-clock" role="group" aria-label="Port clock" data-running={running()}>
          <button class="uc-time" aria-label="Choose skip duration" aria-haspopup="dialog"
            title={utc().slice(0, 10) + ' · UTC · Choose skip duration'} onClick={() => menu.showModal()}>
            <time datetime={utc()}>{utc().slice(11, 19)}</time>
            <small>{skip() ? 'Skipping' : running() ? 'Running' : 'Paused'} <Glyph name="down" size={12} /></small>
          </button>
          <button class="uc-play" aria-label={running() ? 'Pause clock' : 'Play clock'} aria-keyshortcuts="Space"
            title={running() ? 'Pause clock' : 'Play clock'} onClick={toggle}>
            <ClockFace ms={ms()} notches={12} lit={skip() ? 12 : running() ? 3 : 0} />
            <i>{running() ? <PauseIcon /> : <PlayIcon />}</i>
          </button>
          <button class="uc-skip" aria-label={skip() ? 'Pause skip' : 'Skip ahead'}
            title={skip() ? 'Pause skip' : stop()?.label ?? 'Choose skip duration'}
            onClick={() => skip() ? toggle() : finish()}>
            <span><Glyph name="faster" size={17} />{skip() ? 'Pause skip' : 'Skip ahead'}</span>
            <Show when={skip() || stop()}><b>{left()}</b></Show>
          </button>
        </div>
      </div>
      {props.children}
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
    </footer>
  );
}
