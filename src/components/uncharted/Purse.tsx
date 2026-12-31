import { Show, createEffect, createSignal } from 'solid-js';
import { cr } from '~/lib/uncharted/types';
import './purse.css';

const COUNT = 900;

/** The purse. When she is paid it counts up, with what came in beside it. */
export function Purse(props: { credits: number }) {
  const [shown, setShown] = createSignal<number>();
  const [gain, setGain] = createSignal<number>();
  createEffect(
    () => props.credits,
    (now, before) => {
      const still = before === undefined || now <= before || matchMedia('(prefers-reduced-motion: reduce)').matches;
      setShown(still ? undefined : before);
      setGain(before !== undefined && now > before ? now - before : undefined);
      let frame = 0;
      const start = performance.now();
      const count = (at: number) => {
        const t = Math.min(1, Math.max(0, at - start) / COUNT);
        setShown(t < 1 ? Math.round(before! + (now - before!) * (1 - (1 - t) ** 3)) : undefined);
        if (t < 1) frame = requestAnimationFrame(count);
      };
      if (!still) frame = requestAnimationFrame(count);
      const done = setTimeout(() => { setGain(undefined); }, 2200);
      return () => {
        cancelAnimationFrame(frame);
        clearTimeout(done);
      };
    },
  );
  return (
    <b class="uc-purse" data-paid={!!gain()}>
      {cr(shown() ?? props.credits)}
      <Show when={gain()} keyed>{(sum) => <i aria-hidden="true">+{cr(sum)}</i>}</Show>
    </b>
  );
}
