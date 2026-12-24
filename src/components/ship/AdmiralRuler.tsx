import { For, createMemo, createSignal } from 'solid-js';
import { admiralPosition, admiralTick, type AdmiralScale } from '~/engine/admiral-zoom';
import { Glyph } from '~/components/ui/icons';
import './admiral-ruler.css';

export function AdmiralRuler(props: {
  scale: AdmiralScale;
  vertical?: boolean;
  fit: () => void;
  next?: string;
  seek: (position: number) => void;
  step: (direction: 'in' | 'out', repeat: boolean) => void;
}) {
  const scale = () => props.scale;
  // Touch browsers can drop :active while the native slider is still moving.
  const [touching, setTouching] = createSignal(false);
  const bands = createMemo(() => {
    const counts = { ship: 0, tactical: 0, navigation: 0, solar: 0 };
    const levels = scale().levels;
    for (let i = 1; i < levels.length; i++) {
      const left = levels[i - 1],
        right = levels[i];
      const half = (right.tick - left.tick) / 2;
      counts[left.zone] += half;
      counts[right.zone] += half;
    }
    return counts;
  });
  const max = () => scale().levels.at(-1)!.tick;
  const tick = () => admiralTick(scale());
  const index = () => scale().position;
  const level = () => scale().current;
  const reading = () => level().name + ' · ' + level().range;
  const percent = (n: number) => (100 * n) / max() + '%';
  return (
    <div class="sd-ruler ad-ruler" data-zone={level().zone}>
      <div class="ad-presets">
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
      </div>
      <div class="ad-track">
        <div
          class="ad-ticks"
          aria-hidden="true"
          data-reading={props.vertical ? reading() : undefined}
          style={{ '--progress': percent(tick()), '--tick': percent(1) }}
        >
          <For each={scale().levels} keyed={false}>
            {(item, i) => (
              <i
                data-zone={item().zone}
                data-current={i === index()}
                style={{ 'inset-inline-start': percent(item().tick) }}
              />
            )}
          </For>
        </div>
        <input
          aria-label="View zoom"
          aria-orientation={props.vertical ? 'vertical' : 'horizontal'}
          type="range"
          min="0"
          max={max()}
          step="any"
          value={tick()}
          title="Drag for fine zoom or use the arrow keys to step"
          aria-valuetext={reading()}
          data-touching={touching()}
          onTouchStart={() => setTouching(true)}
          onTouchEnd={() => setTouching(false)}
          onTouchCancel={() => setTouching(false)}
          onKeyDown={(event) => {
            // The closest stop is at the top of the rail and the left of the battle ruler.
            const { key } = event;
            if (key !== 'ArrowUp' && key !== 'ArrowDown' && key !== 'ArrowLeft' && key !== 'ArrowRight') return;
            event.preventDefault();
            const inward = key === 'ArrowLeft' || key === (props.vertical ? 'ArrowUp' : 'ArrowDown');
            props.step(inward ? 'in' : 'out', event.repeat);
          }}
          onInput={(event) => {
            const value = event.currentTarget.valueAsNumber;
            // Keep a narrow snap area so all named marks remain pickable.
            const preset = scale().levels.findIndex((level) => Math.abs(level.tick - value) < 0.4);
            props.seek(preset < 0 ? admiralPosition(scale().levels, value) : preset);
          }}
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
