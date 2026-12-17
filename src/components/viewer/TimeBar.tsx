import { Show } from 'solid-js';

import { ClockIcon, PauseIcon, PlayIcon, ReverseIcon } from '~/components/ui/icons';
import { formatJd, formatRate } from '~/lib/astro/format';

/** Simulated seconds per real second. */
export const RATES = [1, 60, 3_600, 21_600, 86_400, 604_800, 2_629_800, 31_557_600, 315_576_000, 3_155_760_000] as const;
export const DEFAULT_RATE_INDEX = 4;

const button =
  'grid h-8 w-8 place-items-center rounded-md text-muted transition-colors hover:bg-hover hover:text-fg ' +
  'aria-pressed:bg-hover aria-pressed:text-fg';

export function TimeBar(props: {
  jd: number | null;
  playing: boolean;
  reverse: boolean;
  rateIndex: number;
  onPlaying: (playing: boolean) => void;
  onReverse: (reverse: boolean) => void;
  onRateIndex: (index: number) => void;
  onNow: () => void;
}) {
  const rate = () => RATES[props.rateIndex] * (props.reverse ? -1 : 1);
  return (
    <div class="panel pointer-events-auto flex items-center gap-1 px-2 py-1.5">
      <button
        type="button"
        class={button}
        aria-pressed={props.reverse ? 'true' : 'false'}
        title="Run time backwards"
        aria-label="Run time backwards"
        onClick={() => props.onReverse(!props.reverse)}
      >
        <ReverseIcon />
      </button>
      <button
        type="button"
        class={[button, 'bg-raised text-fg']}
        title={props.playing ? 'Pause' : 'Play'}
        aria-label={props.playing ? 'Pause' : 'Play'}
        onClick={() => props.onPlaying(!props.playing)}
      >
        <Show when={props.playing} fallback={<PlayIcon />}>
          <PauseIcon />
        </Show>
      </button>

      <label class="ml-2 flex items-center gap-2.5">
        <span class="sr-only">Speed</span>
        <input
          type="range"
          class="sh-range w-28 sm:w-40"
          min="0"
          max={RATES.length - 1}
          step="1"
          value={props.rateIndex}
          onInput={(e) => props.onRateIndex(Number(e.currentTarget.value))}
        />
        <span class="tabular w-20 text-xs text-fg">{formatRate(rate())}</span>
      </label>

      <span class="mx-1 hidden h-5 w-px bg-line sm:block" aria-hidden="true" />
      <span class="tabular hidden min-w-40 px-1 text-xs text-muted sm:block" aria-live="off">
        {props.jd === null ? '—' : formatJd(props.jd)}
      </span>
      <button type="button" class={button} title="Jump to now" aria-label="Jump to now" onClick={() => props.onNow()}>
        <ClockIcon />
      </button>
    </div>
  );
}
