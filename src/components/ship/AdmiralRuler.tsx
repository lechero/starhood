import { lightRanges, distanceUnit, type DistanceUnit } from '~/lib/astro/admiral-distance';
import { For, Show, createMemo, createSignal, onSettled } from 'solid-js';
import {
  admiralPosition,
  admiralRange,
  admiralTick,
  fitLabels,
  nextSmartFit,
  smartBand,
  type AdmiralScale,
  type SmartFit,
} from '~/engine/admiral-zoom';
import type { ShipPerspective } from '~/engine/ship-view';
import { DeckIcon } from './deck-icons';
import { RingSwitch } from './RingSwitch';
import { Glyph } from '~/components/ui/icons';
import './admiral-ruler.css';

const views = {
  Ship: { icon: 'ship', zone: 'ship', title: 'Follow the selected ship' },
  Fleet: { icon: 'fleet', zone: 'tactical', title: 'Frame the formation or engagement' },
  Orbit: { icon: 'orbit', zone: 'navigation', title: 'Show the station ring or local system' },
  Local: { icon: 'cube', zone: 'local', title: 'Center the heaviest body on a 3D grid' },
  Leg: { icon: 'route', zone: 'solar', title: 'Frame this leg on the solar chart' },
  Route: { icon: 'route', zone: 'route', title: 'Fit departure and arrival' },
  Sol: { icon: 'stars', zone: 'solar', title: 'See the solar system on a logarithmic scale beyond 1 AU' },
} as const;
/** The icon the rail draws beside a view, for a key that has no room for its name. */
export const viewIcon = (view: keyof typeof views) => views[view].icon;

export function AdmiralRuler(props: {
  scale: AdmiralScale;
  units: DistanceUnit;
  changeUnits: (unit: DistanceUnit) => void;
  battleRadius?: number;
  vertical?: boolean;
  camera?: {
    open: boolean;
    perspective: ShipPerspective;
    orient: (angle: 'top' | 'angled') => void;
    more: () => void;
    /** Looking from one place towards another. Without `look` this view has no room for it. */
    looking?: boolean;
    look?: () => void;
  };
  canRoute: boolean;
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
  const fits = createMemo(() => scale().fits.filter(fit => fit.name !== 'Route'));
  const routeFit = () => props.canRoute && scale().fits.find(fit => fit.name === 'Route');
  const labels = createMemo(() => fitLabels(fits(), height(), scale().levels.at(-1)!.log));
  const index = () => scale().position;
  const level = () => scale().current;
  const active = () => smartBand(scale(), props.route);
  const fitted = () => fits().find((fit) => fit.name === active() && Math.abs(fit.position - index()) < 1e-6);
  const nextView = () => nextSmartFit(fits(), index(), props.route && !!props.camera);
  const closeUp = () => fits().find(fit => fit.name === 'Ship');
  const advance = () => 'Smart zoom · ' + (props.vertical ? nextView().name : props.next);
  const name = () => (props.vertical ? active() === 'Local' ? 'Grid' : active() : level().name);
  const selection = () => {
    const fit = props.vertical && fitted();
    if (fit) return fit.name;
    const light = lightRanges.find(item => Math.abs(item.km / scale().place.km - 1) < 1e-6);
    if (!props.route && light) return 'km:' + light.km;
    return !props.route && level() === scale().levels[index()] ? String(index()) : '';
  };
  const range = () => props.battleRadius ? admiralRange(props.battleRadius, props.units) : level().range;
  const scaleNote = () => level().zone === 'solar' ? 'Compressed beyond 1 AU' : 'Ship icons enlarged';
  const reading = () => name() + ' · ' + range();
  const percent = (n: number) => (100 * n) / max() + '%';
  // In View's fan a name keeps its size while its key shrinks. Elsewhere it is plain text.
  const Name = (label: { children: string }) => (
    <Show when={props.camera} fallback={label.children}><span class="ring-name">{label.children}</span></Show>
  );
  return (
    <div class="sd-ruler ad-ruler" data-zone={props.route ? 'route' : level().zone}>
      <div class="ad-options" data-open={props.camera?.open}>
        <Show when={props.vertical}>
          <Show when={props.camera}>
            <RingSwitch open={!!props.camera?.open} inner="camera shortcuts" outer="view settings"
              controls="ad-camera ad-presets" />
            <div id="ad-camera" class="ad-camera" role="group" aria-label="View shortcuts" inert={!props.camera?.open}>
              <button title="Top down" aria-label="Top down" aria-pressed={props.camera?.perspective === 'top' ? 'true' : 'false'}
                onClick={() => props.camera?.orient('top')}>
                <DeckIcon name="above" size={20} /> Top
              </button>
              <button title="Perspective" aria-label="Tilt to perspective" aria-pressed={props.camera?.perspective === 'angled' ? 'true' : 'false'}
                onClick={() => props.camera?.orient('angled')}>
                <DeckIcon name="tilted" size={20} /> Tilt
              </button>
              <button title="Close up on the selected ship" aria-label="Ship close up" disabled={!closeUp()}
                onClick={() => { const ship = closeUp(); if (ship) props.frame(ship); }}>
                <DeckIcon name="ship" size={20} /> Ship
              </button>
              <button title={advance()} aria-label={advance()} onClick={() => props.frame(nextView())}>
                <Glyph name="forward" size={20} /> Smart
              </button>
              <button title={props.gridHold ?? 'Toggle grid at this range'} aria-pressed={active() === 'Local' ? 'true' : 'false'}
                aria-disabled={props.gridHold ? 'true' : 'false'} onClick={() => props.toggleGrid?.()}>
                <Glyph name="cube" size={20} /> Grid
              </button>
              <button class="ad-look" title={props.camera?.looking ? 'Back to her own chart' : 'Look from one place towards another'}
                aria-pressed={props.camera?.looking ? 'true' : 'false'} disabled={!props.camera?.look && !props.camera?.looking}
                onClick={() => props.camera?.look?.()}>
                <DeckIcon name="look" size={20} /> <Name>Look</Name>
              </button>
              <button class="ad-more" title="More camera and overlay controls" onClick={() => props.camera?.more()}>
                <DeckIcon name="layers" size={20} /> <Name>More</Name>
              </button>
              <strong class="ad-camera-reading">{name()}<em>{range()}</em></strong>
            </div>
          </Show>
          <div class="ad-layers">
            <button title={props.gridHold ?? 'Toggle grid at this range'} aria-label="Grid"
              aria-pressed={active() === 'Local' ? 'true' : 'false'}
              aria-disabled={props.gridHold ? 'true' : 'false'} onClick={() => props.toggleGrid?.()}>
              <Glyph name="cube" size={16}/> Grid
            </button>
            <Show when={routeFit()}>{fit => (
              <button title="Fit departure and arrival" onClick={() => props.frame(fit())}>
                <Glyph name="route" size={16}/> <Name>Fit route</Name>
              </button>
            )}</Show>
            <small>{scaleNote()}</small>
          </div>
        </Show>
        <div id={props.camera ? 'ad-presets' : undefined} class="ad-presets">
          <Show when={props.back}>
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
            <Show when={props.camera}><span class="ad-camera-level"><Glyph name={viewIcon(active())} size={20} /> <Name>Zoom</Name></span></Show>
            <b>
              {name()}
              {props.vertical && level().zone === 'solar' && !props.route ? ' · log' : ''}
            </b>
            <em>{range()}</em>
            <Glyph name="down" size={13} />
            <select
              aria-label="Zoom level"
              value={selection()}
              onChange={(event) => {
                const value = event.currentTarget.value;
                const fit = value === 'Local' ? scale().localFit : fits().find((item) => item.name === value);
                if (fit) return props.frame(fit);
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
          <label class="ad-units" title="Distance units · A light-month is one twelfth of a light-year">
            <Name>{props.units === 'auto' ? 'Auto' : props.units === 'light' ? 'Light' : props.units === 'au' ? 'AU' : props.units}</Name>
            <Glyph name="down" size={11} />
            <select aria-label="Distance units" value={props.units} onChange={event => props.changeUnits(distanceUnit(event.currentTarget.value))}>
              <option value="auto">Auto · metric and AU</option>
              <option value="light">Auto · light travel</option>
              <option value="km">Kilometres</option>
              <option value="au">Astronomical units</option>
              <For each={lightRanges}>{item => <option value={item.unit}>{item.name}s · {item.unit}</option>}</For>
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
                  title={views[fit().name].title + ' · ' + fit().range}
                  aria-label={'Zoom to ' + fit().name}
                  aria-pressed={fitted()?.name === fit().name ? 'true' : 'false'}
                  data-zone={views[fit().name].zone}
                  style={{ top: labels()[i].center + 'px', height: labels()[i].gap + 'px' }}
                  onClick={() => props.frame(fit())}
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
