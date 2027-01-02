import { lightRanges, distanceUnit, type DistanceUnit } from '~/lib/astro/admiral-distance';
import { For, Show, createMemo, createSignal, onSettled } from 'solid-js';
import {
  admiralPosition,
  admiralRange,
  admiralTick,
  fitLabels,
  nextSmartFit,
  pressed,
  smartBand,
  stopFit,
  type AdmiralScale,
  type RailStop,
  type SmartFit,
} from '~/engine/admiral-zoom';
import { Says } from './deck-words';
import { DeckIcon } from './deck-icons';
import { viewFace, type ViewKey, type ViewTools } from './view-tools';
import { Glyph } from '~/components/ui/icons';
import { AU_KM } from '~/lib/astro/constants';
import { trueToScale } from '~/lib/uncharted/star-scale';
import './admiral-ruler.css';

const views = {
  Ship: { icon: 'ship', zone: 'ship', title: 'Follow the selected ship' },
  Fleet: { icon: 'fleet', zone: 'tactical', title: 'Frame the formation or engagement' },
  Orbit: { icon: 'orbit', zone: 'navigation', title: 'Show the station ring or local system' },
  Local: { icon: 'cube', zone: 'local', title: 'Center the heaviest body on a 3D grid' },
  Leg: { icon: 'route', zone: 'solar', title: 'Frame this leg on the solar chart' },
  Route: { icon: 'route', zone: 'route', title: 'Fit departure and arrival' },
  Reach: { icon: 'focus', zone: 'solar', title: 'The rocks beside the buoys' },
  Arm: { icon: 'route', zone: 'solar', title: 'One way round from Ceres' },
  Belt: { icon: 'orbit', zone: 'solar', title: 'The long belt, both ways round from Ceres' },
  Far: { icon: 'stars', zone: 'solar', title: 'Out past Neptune, and what falls from there' },
  Sol: { icon: 'stars', zone: 'solar', title: 'See the solar system on a logarithmic scale beyond 1 AU' },
  Edge: { icon: 'orbit', zone: 'solar', title: 'The far planets, and where the wind of the Sun ends' },
  Cloud: { icon: 'orbit', zone: 'solar', title: 'Where the long comets come from' },
  Stars: { icon: 'stars', zone: 'solar', title: 'The nearest stars, true to scale' },
} as const;
/** The icon the rail draws beside a view, for a key that has no room for its name. */
export const viewIcon = (view: keyof typeof views) => views[view].icon;

export function AdmiralRuler(props: {
  scale: AdmiralScale;
  units: DistanceUnit;
  changeUnits: (unit: DistanceUnit) => void;
  battleRadius?: number;
  vertical?: boolean;
  /** The View menu of a frame: a fan of the captain's own keys round the exact zoom level. */
  camera?: {
    open: boolean;
    menu: readonly ViewKey[];
    tools: ViewTools;
    /** All of them, and the choice of these. */
    more: () => void;
  };
  canRoute: boolean;
  /** Stops of a view that the frame draws itself. */
  stops?: readonly RailStop[];
  /** That view is on screen, and the ruler stands for it. */
  visit?: boolean;
  toggleGrid?: () => void;
  gridHold?: string;
  route: boolean;
  frame: (view: SmartFit) => void;
  fit: () => void;
  next?: string;
  /** What Back returns to. Without it there is nothing to go back to. */
  back?: string;
  goBack?: () => void;
  /** The zoom is about to jump away from the view on screen. */
  leave?: () => void;
  seek: (position: number) => void;
  step: (direction: 'in' | 'out', repeat: boolean) => void;
}) {
  const scale = () => props.scale;
  // Touch browsers can drop :active while the native slider is still moving.
  const [touching, setTouching] = createSignal(false);
  const bands = createMemo(() => {
    const counts = { ship: 0, tactical: 0, navigation: 0, local: 0, solar: 0 };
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
  let track!: HTMLDivElement;
  const [height, setHeight] = createSignal(220);
  onSettled(() => {
    const observer = new ResizeObserver(([entry]) => setHeight(entry.contentRect.height));
    observer.observe(track);
    return () => observer.disconnect();
  });
  // Grid is an overlay and route length changes in flight. Neither is a distance stop.
  const fits = createMemo(() => {
    const own = scale().fits.filter(fit => fit.name !== 'Route' && !(props.visit && fit.name === 'Leg'));
    if (!props.stops?.length) return own;
    return [...own, ...props.stops.map(stop => stopFit(scale(), stop, props.units))].sort((a, b) => a.log - b.log);
  });
  const frame = (fit: SmartFit) => {
    const stop = props.stops?.find(({ name }) => name === fit.name);
    return stop ? stop.press() : props.frame(fit);
  };
  const title = (fit: SmartFit) => {
    const { near, name, range } = fit;
    const what = near ? 'Plot what is around her' : props.stops?.find((stop) => stop.name === name)?.title ?? views[name].title;
    return what + ' · ' + range + (near ? ' · Press again for the ships beside her, ' + near.range : '');
  };
  const routeFit = () => props.canRoute && scale().fits.find(fit => fit.name === 'Route');
  const labels = createMemo(() => fitLabels(fits(), height(), scale().levels.at(-1)!.log));
  const index = () => scale().position;
  const level = () => scale().current;
  const active = () => smartBand(scale(), props.route);
  // A view of its own is framed by eye, so it is at a stop when it is about there.
  const fitted = () => fits().find((fit) => fit.name === (props.visit ? level().name : active()) && (Math.abs(fit.position - index()) < 1e-6 || !!props.visit && Math.abs(fit.log - tick()) < 0.06));
  const nextView = () => nextSmartFit(fits(), index(), props.route && !!props.camera);
  const advance = () => 'Smart zoom · ' + (props.vertical ? nextView().name : props.next);
  const name = () => (props.visit ? level().name : props.vertical ? active() === 'Local' ? 'Grid' : active() : level().name);
  const selection = () => {
    const fit = props.vertical && fitted();
    if (fit) return fit.name;
    const light = lightRanges.find(item => Math.abs(item.km / scale().place.km - 1) < 1e-6);
    if (!props.route && light) return 'km:' + light.km;
    return !props.route && level() === scale().levels[index()] ? String(index()) : '';
  };
  const range = () => props.battleRadius ? admiralRange(props.battleRadius, props.units) : level().range;
  const past = () => ['Edge', 'Cloud', 'Stars'].includes(level().name);
  const scaleNote = () => props.visit || past() && trueToScale(scale().place.km / AU_KM) ? 'Drawn to scale' : past() ? 'Closes up towards the edge' : level().zone === 'solar' ? 'Compressed beyond 1 AU' : 'Ship icons enlarged';
  const reading = () => name() + ' · ' + range();
  const percent = (n: number) => (100 * n) / max() + '%';
  const unitsKey = () => (
    <label class="ad-units" title="Distance units · A light-month is one twelfth of a light-year">
      {props.units === 'auto' ? 'Auto' : props.units === 'light' ? 'Light' : props.units === 'au' ? 'AU' : props.units}
      <Glyph name="down" size={11} />
      <select aria-label="Distance units" value={props.units} onChange={event => props.changeUnits(distanceUnit(event.currentTarget.value))}>
        <option value="auto">Auto · metric and AU</option>
        <option value="light">Auto · light travel</option>
        <option value="km">Kilometres</option>
        <option value="au">Astronomical units</option>
        <For each={lightRanges}>{item => <option value={item.unit}>{item.name}s · {item.unit}</option>}</For>
      </select>
    </label>
  );
  return (
    <div class="sd-ruler ad-ruler" data-zone={props.route ? 'route' : level().zone}>
      <div class="ad-options" data-open={props.camera?.open} data-full={props.camera && props.camera.menu.length > 5}
        style={props.camera && { '--keys': props.camera.menu.length + 1 }}>
        <Show when={props.vertical && !props.camera}>
          <div class="ad-layers">
            <button title={props.gridHold ?? 'Toggle grid at this range'} aria-label="Grid"
              aria-pressed={active() === 'Local' ? 'true' : 'false'}
              aria-disabled={props.gridHold ? 'true' : 'false'} onClick={() => props.toggleGrid?.()}>
              <Glyph name="cube" size={16}/> Grid
            </button>
            <Show when={routeFit()}>{fit => (
              <button title="Fit departure and arrival" onClick={() => frame(fit())}>
                <Glyph name="route" size={16}/> Fit route
              </button>
            )}</Show>
            <small>{scaleNote()}</small>
          </div>
        </Show>
        <div class="ad-presets">
          <Show when={props.back}>
            <Says word="back" />
            <button
              class="ad-back"
              aria-label={props.back}
              aria-keyshortcuts="Backspace"
              title={props.back + ' · Backspace'}
              onClick={() => props.goBack?.()}
            >
              <Glyph name="back" size={16} />
            </button>
          </Show>
          <label class="ad-reading" title={props.camera ? 'Choose a zoom level · ' + scaleNote() : 'Choose a zoom level'}>
            <b>
              {name()}
              {props.vertical && level().zone === 'solar' && !props.route && !props.visit && !past() ? ' · log' : ''}
            </b>
            <em>{range()}</em>
            <Glyph name="down" size={13} />
            <select
              aria-label="Zoom level"
              value={selection()}
              onChange={(event) => {
                const value = event.currentTarget.value;
                const fit = value === 'Local' ? scale().localFit : value === 'Route' ? routeFit() : fits().find((item) => item.name === value);
                if (fit) return frame(fit);
                props.leave?.();
                if (value.startsWith('km:')) {
                  const km = Number(value.slice(3));
                  const log = admiralTick(scale(), 'log') + Math.log(km / scale().place.km);
                  props.seek(admiralPosition(scale().levels, log, 'log'));
                } else props.seek(Number(value));
              }}
            >
              <option value="" disabled hidden>
                {reading()}
              </option>
              <Show when={props.vertical} fallback={<option value="Local">Local · 3D grid</option>}>
                <optgroup label="Views">
                  <For each={fits()} keyed={false}>
                    {(fit) => (
                      <option value={fit().name}>
                        {fit().name} · {fit().range}
                      </option>
                    )}
                  </For>
                  <Show when={props.camera && routeFit()}>{fit => <option value="Route">Route · {fit().range}</option>}</Show>
                </optgroup>
              </Show>
              <optgroup label="Detailed ranges">
                <For each={scale().levels.filter(item => !item.name.startsWith('Light-'))} keyed={false}>
                  {(item, i) => (
                    <option value={String(i)}>
                      {item().name} · {item().range}
                    </option>
                  )}
                </For>
              </optgroup>
              <optgroup label="Light travel">
                <For each={lightRanges}>{item => (
                  <option value={'km:' + item.km}>{item.name} · {admiralRange(item.km, props.units)}</option>
                )}</For>
              </optgroup>
            </select>
          </label>
          <Show when={!props.camera}>{unitsKey()}</Show>
          <button
            class="ad-advance"
            aria-label={advance()}
            title={advance()}
            onClick={() => (props.vertical ? frame(nextView()) : props.fit())}
          >
            <Glyph name="forward" size={16} />
          </button>
        </div>
        <Show when={props.camera}>
          {(camera) => (
            <div id="ad-camera" class="ad-camera" role="group" aria-label="View menu" inert={!camera().open}>
              <For each={camera().menu}>
                {(key, i) => {
                  const face = viewFace(key);
                  const tool = () => camera().tools[key];
                  return (
                    <button class="ad-tool" data-view={key} style={{ '--i': i(), '--ink': face.ink }}
                      title={tool().hold ?? face.word} aria-label={key === 'angle' ? (tool().on ? 'Top down · Switch to perspective' : 'Tilted · Switch to top down') : face.name(tool().on)}
                      aria-pressed={face.once ? undefined : tool().on ? 'true' : 'false'}
                      aria-disabled={tool().hold ? 'true' : 'false'} onClick={() => tool().press()}>
                      {face.icon(() => tool().on, 20)}
                      <span>{face.name(tool().on)}</span>
                    </button>
                  );
                }}
              </For>
              <button class="ad-tool ad-more" style={{ '--i': camera().menu.length }} title="Every view setting, and the choice of these keys" onClick={() => camera().more()}>
                <DeckIcon name="layers" size={20} />
                <span>More</span>
              </button>
            </div>
          )}
        </Show>
      </div>
      <div class="ad-track" ref={(el) => (track = el)}>
        <div
          class="ad-ticks"
          aria-hidden="true"
          data-reading={props.vertical ? reading() : undefined}
          style={{ '--progress': percent(tick()), '--tick': percent(props.vertical ? Math.LN2 / 2 : 1) }}
        >
          <Show when={props.vertical}>
            <For each={fits()} keyed={false}>
              {(fit) => (
                <i
                  class="ad-fit"
                  data-zone={views[fit().name].zone}
                  data-current={fit().name === fitted()?.name}
                  style={{ 'inset-inline-start': percent(fit().log) }}
                />
              )}
            </For>
          </Show>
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
          onPointerDown={() => props.leave?.()}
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
            <svg class="ad-guides" width="18" aria-hidden="true">
              <For each={fits()} keyed={false}>
                {(fit, i) => (
                  <line
                    data-zone={views[fit().name].zone}
                    x1="0"
                    x2="16"
                    y1={labels()[i].center}
                    y2={labels()[i].mark}
                  />
                )}
              </For>
            </svg>
            <For each={fits()} keyed={false}>
              {(fit, i) => (
                <button
                  title={title(fit())}
                  aria-label={'Zoom to ' + fit().name}
                  aria-pressed={fitted()?.name === fit().name ? 'true' : 'false'}
                  data-zone={views[fit().name].zone}
                  style={{ top: labels()[i].center + 'px', height: labels()[i].gap + 'px' }}
                  onClick={() => frame(pressed(fit(), index()))}
                >
                  <span>
                    {fit().name}
                    <Glyph name={views[fit().name].icon} size={15} />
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
