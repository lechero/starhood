import { For, Show } from 'solid-js';

import { Glyph, PauseIcon, PlayIcon } from '~/components/ui/icons';
import { formatJd, formatRate } from '~/lib/astro/format';

/** Simulated seconds per real second. */
export const RATES = [
  1, 60, 3_600, 21_600, 86_400, 604_800, 2_629_800, 31_557_600, 315_576_000, 3_155_760_000,
] as const;
export const DEFAULT_RATE_INDEX = 4;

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
  const run = (reverse: boolean) => {
    props.onReverse(reverse);
    props.onPlaying(true);
  };
  return (
    <div class="panel sh-time">
      <span class="sh-date tabular">
        <Glyph name="calendar" size={16} />
        {props.jd === null ? '—' : formatJd(props.jd)}
      </span>
      <button type="button" class="sh-now" title="Jump to now" onClick={() => props.onNow()}>
        Now
      </button>
      <span class="sh-divider" />
      <button
        type="button"
        class="sh-icon"
        aria-pressed={props.reverse ? 'true' : 'false'}
        title="Run backwards"
        aria-label="Run backwards"
        onClick={() => run(true)}
      >
        <Glyph name="back" />
      </button>
      <button
        type="button"
        class="sh-play"
        title={props.playing ? 'Pause' : 'Play'}
        aria-label={props.playing ? 'Pause' : 'Play'}
        onClick={() => props.onPlaying(!props.playing)}
      >
        <Show when={props.playing} fallback={<PlayIcon />}>
          <PauseIcon />
        </Show>
      </button>
      <button
        type="button"
        class="sh-icon"
        aria-pressed={!props.reverse ? 'true' : 'false'}
        title="Run forwards"
        aria-label="Run forwards"
        onClick={() => run(false)}
      >
        <Glyph name="forward" />
      </button>
      <span class="sh-divider" />
      <label class="sh-select">
        <span>{formatRate(RATES[props.rateIndex] * (props.reverse ? -1 : 1))}</span>
        <Glyph name="down" size={15} />
        <select
          aria-label="Simulation speed"
          value={props.rateIndex}
          onChange={(e) => props.onRateIndex(Number(e.currentTarget.value))}
        >
          <For each={RATES}>{(rate, i) => <option value={i()}>{formatRate(rate)}</option>}</For>
        </select>
      </label>
    </div>
  );
}
