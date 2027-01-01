import { For, Show, createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { useDeckWord } from '~/components/ship/deck-words';
import { shuttleFlight, watchSeconds } from '~/lib/uncharted/shuttle-flight';
import { pilotName, runsOf } from '~/lib/uncharted/shuttle-roster';
import { flightPlan, planFor } from '~/lib/uncharted/shuttle-plan';
import { HOUR } from '~/lib/uncharted/types';
import { portStop } from '~/lib/uncharted/port-clock';
import { Icon } from './icons';
import { ShorePip } from './Pip';
import { PortClock } from './PortFooter';
import { useOutlook } from './ShuttleRuns';
import { usePlay, type Ui } from './play';
import './shuttle-watch.css';

// One hour of voyage time takes 36 seconds. Changing the camera must never
// change the speed of another boat or stop the clock in a station room.
const rate = HOUR / watchSeconds;
export function ShuttleWatch(props: { deck: DeckFrame; ui: Ui; ashore: () => void; more: boolean; onMore: () => void }) {
  const { game, now } = usePlay(() => props.deck, () => props.ui);
  const runs = createMemo(() => runsOf(game()));
  const trip = createMemo(() => runs().find((r) => r.cradle === props.ui.selected()) ?? runs()[0]);
  const stage = createMemo(() => {
    const run = props.ui.watching() && trip();
    return run && shuttleFlight(run, now());
  });
  const outlook = useOutlook(props);
  /** The load that waits where this one goes. The boat takes it without coming home. */
  const next = createMemo(() => {
    const run = trip();
    return run && props.ui.watching() && game().plan?.length
      ? flightPlan(game(), planFor(game(), outlook.here())).flights.find((f) => f.linked && f.cradle === run.cradle && f.since < run.until)?.run : undefined;
  });
  const [focus, setFocus] = createSignal(true);
  /** With a course on the table the clock waits: the burn it was reckoned for must not slip away under it. */
  const charting = () => props.ui.charting() || (props.deck.status().planning && (props.deck.sheet() === 'course' || props.deck.picking()));
  const paused = () => props.ui.shuttlePaused() || charting();
  /** With nothing in the air the wait for a burn is over in seconds. It holds for a captain at the shuttle desk. */
  const choosing = () => game().leaves !== undefined && props.ui.board() === 'earn' && !props.deck.preview();
  const close = () => props.ui.watch(undefined);
  const select = (i: number) => {
    props.ui.watch(i);
    setFocus(true);
  };
  // The shared deck owns elapsed time. Only one bounded playback may drive it.
  const skip = () => props.ui.skip();
  // Keep the new deadline even once the game removes the completed work.
  createEffect(
    () => {
      const request = skip();
      const next = request && portStop(game(), request.past);
      if (request && next && next.until < request.until) return { ...request, until: next.until };
    },
    sooner => { if (sooner) props.ui.setSkip(sooner); },
  );
  // Stop on the same live clock tick as muster or departure.
  const finishSkip = () => props.ui.setSkip(undefined);
  createEffect(() => props.deck.preview(), preview => { if (preview) finishSkip(); });
  createEffect(
    () => {
      const first = runs()[0];
      const watching = props.ui.watching();
      const jump = skip();
      if (!jump && !first && !choosing()) return;
      return {
        until: jump?.until ?? first?.until ?? game().leaves!, speed: jump?.speed ?? (paused() || !first ? 0 : rate), watching,
        finishSkip: jump ? finishSkip : undefined, filmed: !!jump?.scene,
        focus: watching && focus() ? trip()?.cradle : undefined,
      };
    },
    (view, previous) => {
      props.deck.watchBerth(view);
      if (!view) {
        close();
        props.ui.pauseShuttle(false);
      }
      if (!view?.watching) {
        setFocus(true);
        if (previous?.watching) props.ui.pauseShuttle(false);
      }
    },
  );
  onSettled(() => {
    const keys = (e: KeyboardEvent) => {
      if (!props.ui.watching() || e.code === 'Space' || document.querySelector('dialog[open]')) return;
      if (e.key === 'Escape') close();
      else if (e.key.toLowerCase() === 'f') setFocus((on) => !on);
      else if (/^[1-4]$/.test(e.key) && runs()[Number(e.key) - 1]) select(runs()[Number(e.key) - 1].cradle);
      else {
        if (!e.metaKey && !e.ctrlKey) e.stopPropagation();
        return;
      }
      e.stopPropagation();
      e.preventDefault();
    };
    window.addEventListener('keydown', keys, true);
    window.addEventListener('popstate', close);
    return () => {
      window.removeEventListener('keydown', keys, true);
      window.removeEventListener('popstate', close);
      props.deck.watchBerth();
    };
  });

  useDeckWord('watch', stage);
  return (
    <Show when={stage()}>
      {(leg) => (
        <section class="uc-watch" aria-label="Shuttle flight" data-phase={leg().phase} data-focus={focus()} data-cradle={trip().cradle}>
          <ShorePip fallback={'I’m tracking ' + game().craft[trip().cradle].name + '. Skip ahead to the next event or follow the flight here.'} />
          <PortClock deck={props.deck} ui={props.ui} room="Shuttle flight" />
          <div class="uc-watch-panel">
            <Show when={game().call && !props.ui.ashore()}>
              <button class="uc-watch-ashore" onClick={() => props.ashore()}>Go ashore <span>›</span></button>
            </Show>
            <Show when={runs().length > 1}>
              <nav class="uc-flight-switch" aria-label="Focus a shuttle">
                <For each={runs()}>{(run) => (
                  <button aria-pressed={focus() && run.cradle === trip().cradle ? 'true' : 'false'}
                    onClick={() => select(run.cradle)}>
                    <b>{game().craft[run.cradle].name}</b>
                    <small>{run.kind} · {Math.ceil((run.until - now()) / rate)}s</small>
                  </button>
                )}</For>
              </nav>
            </Show>
            <div class="uc-watch-info">
              <Icon name="wren" size={28} />
              <strong aria-live="polite">{leg().label}</strong>
              <span>{Math.ceil((trip().until - now()) / rate)}s</span>
              <small>
                {game().craft[trip().cradle].name} · {trip().load}
                {trip().manifest && (' × ' + (leg().heads || leg().pods))} · {pilotName(game(), trip().pilot)}
              </small>
              <Show when={next()}>{(run) => <em>Then straight on: {run().load} to {run().route.split(' → ')[1]}</em>}</Show>
            </div>
            <progress aria-label="Round trip" value={leg().progress} max="1" />
            <div class="uc-watch-keys">
              <button onClick={() => { if (props.more) props.onMore(); close(); }}>
                {props.ui.dispatch() ? 'Runs' : props.ui.ashore() ? 'Ashore' : props.more ? '+ Run' : 'Back'}
              </button>
              <button onClick={() => setFocus((on) => !on)} aria-keyshortcuts="F">
                {focus() ? 'View ship' : 'Focus shuttle'}
              </button>
            </div>
          </div>
        </section>
      )}
    </Show>
  );
}
