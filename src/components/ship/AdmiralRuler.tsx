import { For } from 'solid-js';
import type { AdmiralScale } from '~/engine/admiral-zoom';
import { Glyph } from '~/components/ui/icons';
import './admiral-ruler.css';

export function AdmiralRuler(props: {
  scale: AdmiralScale;
  fit: () => void;
  next?: string;
  seek: (position: number) => void;
  step: (direction: 'in' | 'out', repeat: boolean) => void;
}) {
  const scale = () => props.scale;
  const max = () => scale().levels.length - 1;
  const index = () => Math.round(scale().position);
  const level = () => scale().levels[index()];
  const percent = (n: number) => (100 * n) / max() + '%';
  return (
    <div class="sd-ruler ad-ruler" data-zone={level().zone}>
      <label class="ad-reading" title="Choose a zoom level">
        <b>{level().name}</b>
        <em>{scale().range}</em>
        <Glyph name="down" size={13} />
        <select aria-label="Zoom level" onChange={(event) => props.seek(Number(event.currentTarget.value))}>
          <For each={scale().levels} keyed={false}>
            {(item, i) => (
              <option selected={i === index()} value={String(i)}>
                {item().name} · {item().range}
              </option>
            )}
          </For>
        </select>
      </label>
      <button
        class="ad-advance"
        aria-label={'Smart zoom · ' + props.next}
        title={'Smart zoom · ' + props.next}
        onClick={() => props.fit()}
      >
        <Glyph name="forward" size={16} />
      </button>
      <div class="ad-track">
        <div class="ad-ticks" style={{ '--progress': percent(scale().position) }}>
          <For each={scale().levels} keyed={false}>
            {(item, i) => <i data-zone={item().zone} data-current={i === index()} style={{ left: percent(i) }} />}
          </For>
        </div>
        <input
          aria-label="View zoom"
          type="range"
          min="0"
          max={max()}
          step="1"
          value={scale().position}
          aria-valuetext={level().name + ' · ' + scale().range}
          onKeyDown={(event) => {
            const inward = event.key === 'ArrowLeft' || event.key === 'ArrowDown';
            if (inward || event.key === 'ArrowRight' || event.key === 'ArrowUp') {
              event.preventDefault();
              props.step(inward ? 'in' : 'out', event.repeat);
            }
          }}
          onInput={(event) => props.seek(event.currentTarget.valueAsNumber)}
        />
        <div class="ad-captions" aria-hidden="true">
          <b>Ship</b>
          <b>Orbit</b>
          <b>Sol</b>
        </div>
      </div>
    </div>
  );
}
