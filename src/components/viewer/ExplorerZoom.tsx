import { For, createMemo, createSignal, onSettled } from 'solid-js';

import { Glyph } from '~/components/ui/icons';
import type { EngineSnapshot } from '~/engine';
import { zoomPosition, zoomRadius } from '~/engine/explorer-scale';
import { LY_AU } from '~/lib/astro/constants';
import { LAST_SCATTERING_MPC, MPC_LY } from '~/lib/astro/cosmology';
import { formatDistance, formatLightDuration } from '~/lib/astro/format';
import type { ViewPreset } from './ScalePanel';
import './explorer-zoom.css';

const marks = [
  { label: 'Inner planets', icon: 'focus', color: '#ffcb82' },
  { label: 'Planets', icon: 'orbit', color: '#ffda96' },
  { label: 'Oort cloud', icon: 'signal', color: '#8de8eb' },
  { label: 'Nearest stars', icon: 'stars', color: '#80ddff' },
  { label: 'Local Bubble', icon: 'compass', color: '#86c6ff' },
  { label: 'Orion Arm', icon: 'route', color: '#b5baff' },
  { label: 'Milky Way', icon: 'galaxy', color: '#d8b5ff' },
  { label: 'Local Group', icon: 'people', color: '#f0b2f2' },
  { label: 'Local Supercluster', icon: 'dots', color: '#ffb0d6' },
  { label: 'Laniakea', icon: 'trends', color: '#ffb1b4' },
  { label: 'Cosmic web', icon: 'layers', color: '#ffb794' },
  { label: 'Observable universe', icon: 'radar', color: '#ff9d7a' },
] as const;

/** Where a long zoom out turns into a long zoom home, AU. */
const FAR_OUT_AU = LAST_SCATTERING_MPC * MPC_LY * LY_AU * 0.8;

/** A logarithmic ruler of true view radii. Presets can also change the camera's bearing and focus. */
export function ExplorerZoom(props: {
  snapshot: EngineSnapshot;
  presets: ViewPreset[];
  light: boolean;
  rings: boolean;
  origin: string;
  /** The room it takes. On a phone the reading sits outside the panel. */
  onBounds: (rects: DOMRect[]) => void;
  onRings: () => void;
  onLight: () => void;
  /** One long zoom to the edge of the universe, or home from it. */
  onVoyage: (home: boolean) => void;
  onHome: () => void;
  onPreset: (preset: ViewPreset) => void;
  onZoom: (factor: number) => void;
  onSeek: (au: number) => void;
}) {
  let panel!: HTMLElement;
  let track!: HTMLDivElement;
  let reading!: HTMLLabelElement;
  const [height, setHeight] = createSignal(320);
  const [drag, setDrag] = createSignal<number | null>(null);
  const stops = createMemo(() =>
    marks.flatMap((mark) => {
      const preset = props.presets.find((p) => p.label === mark.label);
      return preset ? [{ ...mark, preset }] : [];
    }),
  );
  onSettled(() => {
    const observer = new ResizeObserver(() => {
      setHeight(track.clientHeight);
      props.onBounds([panel.getBoundingClientRect(), reading.getBoundingClientRect()]);
    });
    observer.observe(track);
    observer.observe(reading);
    observer.observe(document.documentElement);
    return () => {
      observer.disconnect();
      props.onBounds([]);
    };
  });
  const minAu = createMemo(() => props.snapshot.minAu);
  const maxAu = createMemo(() => props.snapshot.maxAu);
  const bounds = createMemo(() => ({ minAu: minAu(), maxAu: maxAu() }));
  const viewAu = createMemo(() => props.snapshot.viewAu);
  const position = () => drag() ?? zoomPosition(viewAu(), bounds());
  const radius = createMemo(() => formatDistance(viewAu(), props.light));
  // From a light year to a million the two are the same number, and a distance reads better.
  const asTime = createMemo(() => props.light && (viewAu() < LY_AU || viewAu() >= 1e6 * LY_AU));
  const farOut = createMemo(() => viewAu() > FAR_OUT_AU);
  // Guide lines keep the ticks exact when labels need to move apart for touch.
  const layout = createMemo(() => {
    const h = height();
    const count = stops().length;
    const gap = Math.min(42, h / count);
    let next = gap / 2;
    return stops().map(({ preset }, i) => {
      const tick = 8 + zoomPosition(preset.au, bounds()) * (h - 16);
      const y = Math.min(h - gap * (count - i - 0.5), Math.max(tick, next));
      next = y + gap;
      return { tick, y, gap };
    });
  });
  const nearest = createMemo(() => {
    if (props.snapshot.anchored) return undefined;
    const distance = (au: number) => Math.abs(Math.log(au / props.snapshot.viewAu));
    let closest = stops()[0];
    for (const stop of stops()) {
      if (distance(stop.preset.au) < distance(closest.preset.au)) closest = stop;
    }
    return closest;
  });
  const release = () => setDrag(null);
  return (
    <section
      class="panel ex-zoom"
      ref={(el) => (panel = el)}
      aria-label="Explorer zoom"
      data-far={viewAu() > 40_000 * LY_AU ? '' : undefined}
    >
      <label class="ex-reading" title="Choose a view" ref={(el) => (reading = el)}>
        <span>{asTime() ? 'Light time' : 'View radius'}</span>
        <strong>{asTime() ? formatLightDuration(viewAu()) : radius()}</strong>
        <Glyph name="down" size={13} />
        <select
          aria-label="Zoom presets"
          value=""
          onChange={(event) => {
            const preset = props.presets[event.currentTarget.selectedIndex - 1];
            event.currentTarget.selectedIndex = 0;
            if (preset) props.onPreset(preset);
          }}
        >
          <option value="" disabled hidden>
            {radius()}
          </option>
          <For each={props.presets}>
            {(p) => (
              <option value={p.label}>
                {p.label} · {formatDistance(p.au, props.light)}
              </option>
            )}
          </For>
        </select>
      </label>
      <button
        type="button"
        class="sh-icon ex-in"
        aria-label="Zoom in"
        title="Zoom in"
        onClick={() => props.onZoom(0.7)}
      >
        <Glyph name="plus" />
      </button>
      <div class="ex-track" ref={(el) => (track = el)}>
        <div class="ex-axis" aria-hidden="true">
          <i style={{ top: position() * 100 + '%' }} class={{ 'is-dragging': drag() !== null }} />
        </div>
        <input
          type="range"
          min="0"
          max="1"
          step="0.0001"
          value={position()}
          aria-label="View radius"
          aria-valuetext={radius()}
          aria-orientation="vertical"
          onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerUp={release}
          onLostPointerCapture={release}
          onPointerCancel={release}
          onBlur={release}
          onKeyDown={(e) => {
            if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
            e.preventDefault();
            props.onZoom(e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? 0.7 : 1 / 0.7);
          }}
          onInput={(e) => {
            const value = e.currentTarget.valueAsNumber;
            if (e.currentTarget.matches(':active')) setDrag(value);
            props.onSeek(zoomRadius(value, bounds()));
          }}
        />
        <div class="ex-stops">
          <svg width="20" aria-hidden="true">
            <For each={stops()}>
              {(stop, i) => (
                <line
                  visibility={stop.preset.au < minAu() ? 'hidden' : 'visible'}
                  x1="0"
                  x2="20"
                  y1={layout()[i()].y}
                  y2={layout()[i()].tick}
                  stroke={stop.color}
                />
              )}
            </For>
          </svg>
          <For each={stops()}>
            {(stop, i) => (
              <button
                type="button"
                title={stop.label + ' · ' + formatDistance(stop.preset.au, props.light)}
                aria-label={
                  stop.preset.stars
                    ? 'View nearby systems'
                    : stop.preset.galaxy === 'galaxy'
                      ? 'View the Milky Way'
                      : 'Zoom to ' + stop.label
                }
                data-stop={stop.preset.galaxy ?? (stop.preset.stars ? 'stars' : 'system')}
                aria-current={nearest() === stop ? 'true' : undefined}
                style={{ top: layout()[i()].y + 'px', height: layout()[i()].gap + 'px', '--stop': stop.color }}
                onClick={() => props.onPreset(stop.preset)}
              >
                <span>{stop.label}</span>
                <Glyph name={stop.icon} size={15} />
              </button>
            )}
          </For>
        </div>
      </div>
      <button
        type="button"
        class="sh-icon ex-out"
        title="Zoom out"
        aria-label="Zoom out"
        onClick={() => props.onZoom(1 / 0.7)}
      >
        <Glyph name="minus" />
      </button>
      <div class="ex-actions">
        <button type="button" class="sh-icon" title="Reset view" aria-label="Reset view" onClick={() => props.onHome()}>
          <Glyph name="focus" />
        </button>
        <button
          type="button"
          class="sh-icon"
          title={'Distance rings from ' + props.origin}
          aria-label={'Distance rings from ' + props.origin}
          aria-pressed={props.rings ? 'true' : 'false'}
          onClick={() => props.onRings()}
        >
          <Glyph name="signal" />
        </button>
        <button
          type="button"
          class="sh-icon"
          title="Measure in light travel time"
          aria-label="Measure in light travel time"
          aria-pressed={props.light ? 'true' : 'false'}
          onClick={() => props.onLight()}
        >
          <Glyph name="clock" />
        </button>
        <button
          type="button"
          class="sh-icon"
          title="Toggle fullscreen"
          aria-label="Toggle fullscreen"
          onClick={() =>
            void (document.fullscreenElement
              ? document.exitFullscreen()
              : document.documentElement.requestFullscreen?.())
          }
        >
          <Glyph name="expand" size={16} />
        </button>
      </div>
      <button
        type="button"
        class="ex-voyage"
        title={farOut() ? 'One long zoom back home' : 'One long zoom out to the edge of the observable universe'}
        onClick={() => props.onVoyage(farOut())}
      >
        <Glyph name={farOut() ? 'collapse' : 'forward'} size={15} />
        {farOut() ? 'Fall back home' : 'Zoom to the edge'}
      </button>
    </section>
  );
}
