import { For, createMemo } from 'solid-js';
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
  const bands = createMemo(() => {
    const counts = { ship: 0, tactical: 0, navigation: 0, solar: 0 };
    for (const level of scale().levels) counts[level.zone]++;
    return counts;
  });
  const max = () => scale().levels.length - 1;
  const index = () => scale().position;
  const level = () => scale().current;
  const percent = (n: number) => (100 * n) / max() + '%';
  return (
    <div class="sd-ruler ad-ruler" data-zone={level().zone}>
      <label class="ad-reading" title="Choose a zoom level">
        <b>{level().name}</b>
        <em>{level().range}</em>
        <Glyph name="down" size={13} />
        <select
          aria-label="Zoom level"
          value={level() === scale().levels[index()] ? String(index()) : ''}
          onChange={(event) => props.seek(Number(event.currentTarget.value))}
        >
          <option value="" disabled hidden>
            {level().name} · {level().range}
          </option>
          <For each={scale().levels} keyed={false}>
            {(item, i) => (
              <option value={String(i)}>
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
          aria-valuetext={level().name + ' · ' + level().range}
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
          <b data-zone="ship" style={{ flex: bands().ship }}>
            Ship
          </b>
          <b data-zone="tactical" style={{ flex: bands().tactical }}>
            Tac
          </b>
          <b data-zone="navigation" style={{ flex: bands().navigation }} hidden={!bands().navigation}>
            Nav
          </b>
          <b data-zone="solar" style={{ flex: bands().solar }}>
            Sol
          </b>
        </div>
      </div>
    </div>
  );
}
