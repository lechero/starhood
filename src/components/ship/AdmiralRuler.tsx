import { For, Show, createMemo, createSignal } from 'solid-js';
import {
  admiralPosition,
  admiralTick,
  SMART_VIEWS,
  smartBand,
  type AdmiralScale,
  type SmartView,
} from '~/engine/admiral-zoom';
import { Glyph } from '~/components/ui/icons';
import './admiral-ruler.css';

const views = {
  Ship: { icon: 'ship', zone: 'ship', title: 'Follow the selected ship' },
  Fleet: { icon: 'fleet', zone: 'tactical', title: 'Frame the formation or engagement' },
  Orbit: { icon: 'orbit', zone: 'navigation', title: 'Show the station ring or local system' },
  Route: { icon: 'route', zone: 'route', title: 'Fit departure and arrival' },
  Sol: { icon: 'stars', zone: 'solar', title: 'See the whole solar system' },
} as const;

export function AdmiralRuler(props: {
  scale: AdmiralScale;
  vertical?: boolean;
  canRoute: boolean;
  route: boolean;
  frame: (view: SmartView) => void;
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
  const axis = () => (props.vertical ? 'log' : 'tick');
  const max = () => scale().levels.at(-1)![axis()];
  const tick = () => admiralTick(scale(), axis());
  const active = () => smartBand(scale(), props.route);
  const nextView = () => {
    const next = SMART_VIEWS[(SMART_VIEWS.indexOf(active()) + 1) % SMART_VIEWS.length];
    return next === 'Route' && !props.canRoute ? 'Sol' : next;
  };
  const advance = () => 'Smart zoom · ' + (props.vertical ? nextView() : props.next);
  const index = () => scale().position;
  const level = () => scale().current;
  const name = () => (props.route ? 'Route' : level().name);
  const reading = () => name() + ' · ' + level().range;
  const percent = (n: number) => (100 * n) / max() + '%';
  return (
    <div class="sd-ruler ad-ruler" data-zone={props.route ? 'route' : level().zone}>
      <div class="ad-presets">
        <label class="ad-reading" title="Choose a zoom level">
          <b>{name()}</b>
          <em>{level().range}</em>
          <Glyph name="down" size={13} />
          <select
            aria-label="Zoom level"
            value={!props.route && level() === scale().levels[index()] ? String(index()) : ''}
            onChange={(event) => props.seek(Number(event.currentTarget.value))}
          >
            <option value="" disabled hidden>
              {reading()}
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
          aria-label={advance()}
          title={advance()}
          onClick={() => (props.vertical ? props.frame(nextView()) : props.fit())}
        >
          <Glyph name="forward" size={16} />
        </button>
      </div>
      <div class="ad-track">
        <div
          class="ad-ticks"
          aria-hidden="true"
          data-reading={props.vertical ? reading() : undefined}
          style={{ '--progress': percent(tick()), '--tick': percent(props.vertical ? Math.LN2 / 2 : 1) }}
        >
          <For each={scale().levels} keyed={false}>
            {(item, i) => (
              <i
                data-zone={item().zone}
                data-current={i === index()}
                style={{ 'inset-inline-start': percent(item()[axis()]) }}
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
            if (props.vertical) return props.seek(admiralPosition(scale().levels, value, 'log'));
            // The compact battle ruler keeps its snap targets.
            const preset = scale().levels.findIndex((level) => Math.abs(level.tick - value) < 0.4);
            props.seek(preset < 0 ? admiralPosition(scale().levels, value) : preset);
          }}
        />
        <Show
          when={props.vertical}
          fallback={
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
          }
        >
          <div class="ad-views" role="group" aria-label="Smart zoom">
            <For each={SMART_VIEWS}>
              {(view) => (
                <button
                  hidden={view === 'Route' && !props.canRoute}
                  title={views[view].title}
                  aria-label={'Zoom to ' + view}
                  aria-pressed={active() === view ? 'true' : 'false'}
                  data-zone={views[view].zone}
                  onClick={() => props.frame(view)}
                >
                  <span>
                    {view}
                    <Glyph name={views[view].icon} size={15} />
                  </span>
                </button>
              )}
            </For>
          </div>
        </Show>
      </div>
    </div>
  );
}
