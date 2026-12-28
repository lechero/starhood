import { Show, createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { shuttleFlight, watchSeconds } from '~/lib/uncharted/shuttle-flight';
import { Icon } from './icons';
import { usePlay, type Ui } from './play';
import './shuttle-watch.css';

export function ShuttleWatch(props: { deck: DeckFrame; ui: Ui; ashore: () => void }) {
  const { game, now } = usePlay(() => props.deck, () => props.ui);
  const trip = createMemo(() => game().shuttle?.active);
  const stage = createMemo(() => {
    const run = trip();
    return run && shuttleFlight(run, now());
  });
  const [focus, setFocus] = createSignal(true);
  const [paused, setPaused] = createSignal(false);
  const close = () => props.ui.watch(false);
  const toggle = () => setPaused((on) => !on);
  createEffect(
    () => {
      const run = trip();
      return run && { until: run.until, speed: paused() ? 0 : (run.until - run.since) / watchSeconds, focus: focus() };
    },
    (view) => {
      if (view) props.deck.watchShuttle(view);
      else close();
    },
  );
  onSettled(() => {
    const keys = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      else if (e.key === ' ' && !(e.target instanceof HTMLButtonElement)) toggle();
      else if (e.key.toLowerCase() === 'f') setFocus((on) => !on);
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
      props.deck.watchShuttle();
    };
  });

  return (
    <Show when={stage()}>
      {(leg) => (
        <section class="uc-watch" aria-label="Shuttle flight" data-phase={leg().phase} data-focus={focus()}>
          <Show when={game().call}>
            <button class="uc-watch-ashore" onClick={() => props.ashore()}>
              Go ashore <span>›</span>
            </button>
          </Show>
          <div class="uc-watch-info">
            <Icon name="wren" size={28} />
            <strong aria-live="polite">{leg().label}</strong>
            <span>{Math.ceil((1 - leg().progress) * watchSeconds)}s</span>
            <small>
              {game().craft[trip()!.cradle].name} · {trip()!.load}
              {trip()!.manifest && (' × ' + (leg().heads || leg().pods))}
            </small>
          </div>
          <progress aria-label="Round trip" value={leg().progress} max="1" />
          <div class="uc-watch-keys">
            <button onClick={close}>Back</button>
            <button onClick={() => setFocus((on) => !on)} aria-keyshortcuts="F">
              {focus() ? 'View ship' : 'Focus Wren'}
            </button>
            <button onClick={toggle}>{paused() ? 'Resume' : 'Pause'}</button>
            <button onClick={() => props.deck.wait(trip()!.until - now())}>Finish</button>
          </div>
        </section>
      )}
    </Show>
  );
}
