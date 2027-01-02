import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';
import { firstWatch, follow } from '~/engine/cac/lesson';
import type { CacDesk } from './desk';

// Who has been let off the lesson, by fight.
const skipped = new WeakSet<object>();

/** Lt. Park shows a new controller round the view while the first fight is
 * on. The part a step is about is marked, and nothing is locked. */
export function Lesson(props: { desk: CacDesk }) {
  let root!: HTMLElement;
  const desk = () => props.desk;
  const on = () => !!desk().game().raid?.plan.lesson;
  const [off, setOff] = createSignal(false);
  const course = createMemo<{ at: number; time: number }>((last) => {
    const { air, flight, track, controls } = desk();
    const now = air();
    return follow(firstWatch, last, {
      air: now,
      flight: flight()?.id,
      track: track()?.id,
      running: controls().running(),
    });
  });
  const at = createMemo(() => course().at);
  const shown = () => on() && !off() && !skipped.has(desk().game()) && !desk().air().result;
  const step = () => firstWatch[at()];
  createEffect(
    () => (shown() ? step().region : ''),
    (region) => {
      const dialog = root.closest('dialog');
      if (!dialog) return;
      if (region) dialog.dataset.lesson = region;
      else delete dialog.dataset.lesson;
    },
  );
  function skip() {
    skipped.add(desk().game());
    setOff(true);
  }
  return (
    <aside ref={root} class="cac-lesson" aria-label="First watch" aria-live="polite" data-over-plot hidden={!shown()}>
      <Show when={shown()}>
        <p>
          <b>Park</b> {step().text}
        </p>
        <footer>
          <span class="cac-steps" role="img" aria-label={'Step ' + (at() + 1) + ' of ' + firstWatch.length}>
            <For each={firstWatch}>{(_, i) => <i data-done={i() < at() ? 'yes' : i() === at() ? 'now' : 'no'} />}</For>
          </span>
          <button onClick={skip}>Skip the lesson</button>
        </footer>
      </Show>
    </aside>
  );
}
