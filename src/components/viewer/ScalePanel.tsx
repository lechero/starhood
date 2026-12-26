import { For, Show, createMemo } from 'solid-js';

import { Segmented } from '~/components/ui/Segmented';
import { Toggle } from '~/components/ui/Toggle';
import type { DistanceMode, GalaxyPreset, Layers, SizeMode } from '~/engine';
import { SOLAR_WIND_KM_S } from '~/lib/astro/constants';
import { formatJd, formatLightTime } from '~/lib/astro/format';
import { firstSolarJd, lastSolarJd, solarConditions } from '~/lib/astro/solar-history';
import { jdFromIso } from '~/lib/astro/time';
import type { StarField, StarSystem } from '~/lib/astro/types';
import { ShellDetails } from './ShellDetails';

export interface ViewPreset {
  label: string;
  /** True radius the view should take in, AU. */
  au: number;
  /** A view of the neighbouring stars, which choosing it should make sure are shown. */
  stars?: boolean;
  /** The shell layer to reveal, including when a close pair shares the view. */
  shell?: 'regions' | 'mapClouds' | 'currentSheet';
  /** A view of the Galaxy beyond the catalogued stars, framed by the engine. */
  galaxy?: GalaxyPreset;
}

const DISTANCE = [
  { value: 'linear', label: 'Linear' },
  { value: 'log', label: 'Logarithmic' },
] as const;

const SIZE = [
  { value: 'true', label: 'True' },
  { value: 'enlarged', label: 'Enlarged' },
] as const;

const LAYERS: { key: Exclude<keyof Layers, 'sheetTiltDeg'>; label: string }[] = [
  { key: 'orbits', label: 'Orbits' },
  { key: 'labels', label: 'Labels' },
  { key: 'regions', label: 'Belts and clouds' },
  { key: 'currentSheet', label: 'Heliospheric current sheet' },
  { key: 'minor', label: 'Dwarfs and comets' },
  { key: 'mapRings', label: 'Distance rings' },
  { key: 'stars', label: 'Neighbouring stars' },
];

export function ScalePanel(props: {
  system: StarSystem;
  field: StarField | null;
  jd: number | null;
  onSeek: (jd: number) => void;
  distance: DistanceMode;
  size: SizeMode;
  layers: Layers;
  presets: ViewPreset[];
  onDistance: (mode: DistanceMode) => void;
  onSize: (mode: SizeMode) => void;
  onLayer: <K extends keyof Layers>(key: K, value: Layers[K]) => void;
  onPreset: (preset: ViewPreset) => void;
}) {
  return (
    <section class="panel pointer-events-auto w-60 p-3" aria-label="Scale and layers">
      <Field label="Distances">
        <Segmented label="Distance scale" value={props.distance} options={DISTANCE} onChange={props.onDistance} />
        <Toggle label="Light travel time" checked={props.layers.lightTime} onChange={(on) => props.onLayer('lightTime', on)} />
        <Hint>
          {props.layers.lightTime
            ? 'Dotted rings mark one-way light time from the star, and from any body you pick. 1 AU = ' +
              formatLightTime(1) +
              '.'
            : props.distance === 'log'
            ? 'Distances compress within a system. Nearby stars keep their relative spacing.'
            : 'To scale. The outer system is vast, so zoom out to find it.'}
        </Hint>
      </Field>

      <Field label="Sizes">
        <Segmented label="Size scale" value={props.size} options={SIZE} onChange={props.onSize} />
        <Hint>
          {props.size === 'enlarged'
            ? 'Bodies and moon orbits are enlarged. At wide zoom, planets act as map symbols.'
            : 'Real radii. At this scale bodies are specks, so each is marked with a dot.'}
        </Hint>
      </Field>

      <Field label="Go to">
        <div class="flex flex-wrap gap-1 pointer-coarse:gap-2">
          <For each={props.presets}>
            {(preset) => (
              <button
                type="button"
                class="rounded-full border border-line px-2 py-0.5 text-[11px] text-muted transition-colors hover:border-line-strong hover:text-fg pointer-coarse:px-3 pointer-coarse:py-2 pointer-coarse:text-[13px]"
                onClick={() => props.onPreset(preset)}
              >
                {preset.label}
              </button>
            )}
          </For>
        </div>
      </Field>

      <div class="mt-3 border-t border-line pt-2">
        <For each={LAYERS}>
          {(layer) => (
            <Show when={props.system.id === 'sol' || (layer.key !== 'currentSheet' && layer.key !== 'minor')}>
              <Toggle
                label={layer.key === 'regions' && props.system.id !== 'sol' && props.field
                  ? 'Astrosphere and Oort cloud' : layer.label}
                checked={props.layers[layer.key]}
                onChange={(on) => props.onLayer(layer.key, on)}
              />
              <Show when={layer.key === 'currentSheet' && props.layers.currentSheet}>
                <SheetControls
                  jd={props.jd}
                  history={props.layers.sheetHistory}
                  tilt={props.layers.sheetTiltDeg}
                  onHistory={(enabled) => props.onLayer('sheetHistory', enabled)}
                  onTilt={(deg) => props.onLayer('sheetTiltDeg', deg)}
                  onSeek={props.onSeek}
                />
              </Show>
            </Show>
          )}
        </For>
      </div>
      <Show when={props.system.id !== 'sol' && props.layers.regions && props.field}>
        {(field) => (
          <ShellDetails id={props.system.id} name={props.system.name} stars={props.system.starCount ?? 1}
            mass={field().focusMass} lightTime={props.layers.lightTime} clouds wind />
        )}
      </Show>
    </section>
  );
}

const MODES = [
  { value: 'history', label: 'Solar history' },
  { value: 'manual', label: 'Manual' },
] as const;

function SheetControls(props: {
  jd: number | null;
  history: boolean;
  tilt: number;
  onHistory: (enabled: boolean) => void;
  onTilt: (degrees: number) => void;
  onSeek: (jd: number) => void;
}) {
  const conditions = createMemo(() => (props.jd === null ? null : solarConditions(props.jd)));
  const cursor = () => Math.max(firstSolarJd, Math.min(lastSolarJd, props.jd ?? lastSolarJd));
  const covered = () => props.jd !== null && props.jd >= firstSolarJd && props.jd <= lastSolarJd;
  const jump = (date: string) => props.onSeek(jdFromIso(date + 'T12:00:00Z'));
  return (
    <div class="mt-1 mb-2 border-l-2 border-pink-400/60 pl-2.5">
      <p class="mb-2 text-[11px] text-pink-200">
        Two spirals trace one sheet. Beyond the termination shock, the model slows the wind to 40% of its speed.
      </p>
      <Segmented
        label="Current sheet model"
        value={props.history ? 'history' : 'manual'}
        options={MODES}
        onChange={(mode) => props.onHistory(mode === 'history')}
      />
      <Show when={props.history} fallback={<SheetTilt value={props.tilt} onChange={props.onTilt} />}>
        <div class="tabular mt-2 flex justify-between text-[11px] text-pink-200">
          <span>{props.jd === null ? '—' : formatJd(props.jd).slice(0, 10)}</span>
          <Show when={conditions()} fallback={<span>Manual model</span>}>
            {(sample) => (
              <span>{sample().limited ? '≥70' : sample().tilt.toFixed(1)}° · {Math.round(sample().wind)} km/s</span>
            )}
          </Show>
        </div>
        <input
          type="range"
          class="block h-6 w-full accent-pink-300 pointer-coarse:h-10"
          aria-label="Solar history date"
          aria-valuetext={formatJd(cursor())}
          min={firstSolarJd}
          max={lastSolarJd}
          step="any"
          value={cursor()}
          onInput={(event) => props.onSeek(event.currentTarget.valueAsNumber)}
        />
        <div class="flex justify-between text-[11px] text-accent">
          <button type="button" class="py-1 hover:underline pointer-coarse:py-2.5" onClick={() => jump('2019-12-15')}>Min · Dec 2019</button>
          <button type="button" class="py-1 hover:underline pointer-coarse:py-2.5" onClick={() => jump('2024-05-15')}>Max · May 2024</button>
        </div>
        <Hint>
          <Show
            when={conditions()}
            fallback={
              <>
                {covered() ? 'Wind data gap.' : 'Outside the 1976–2025 archive.'} Using {props.tilt}° and{' '}
                {SOLAR_WIND_KM_S} km/s. Pick a date to explore the cycle.
              </>
            }
          >
            WSO tilt estimates and NASA OMNI wind speeds, interpolated between rotations. Outer folds show earlier conditions.
          </Show>
        </Hint>
      </Show>
    </div>
  );
}

function SheetTilt(props: { value: number; onChange: (degrees: number) => void }) {
  return (
    <div class="mt-1">
      <label class="flex items-center justify-between text-xs text-muted">
        Magnetic tilt
        <input
          class="h-5 w-28 accent-pink-300 pointer-coarse:h-10"
          type="range"
          min="0"
          max="60"
          value={props.value}
          aria-label="Magnetic tilt"
          aria-valuetext={props.value + ' degrees'}
          onInput={(event) => props.onChange(event.currentTarget.valueAsNumber)}
        />
        <span class="tabular w-7 text-right text-pink-200">{props.value}°</span>
      </label>
      <Hint>
        Magnetic polarity reverses across this sheet. The model starts the wind at {SOLAR_WIND_KM_S} km/s.
      </Hint>
    </div>
  );
}

function Field(props: { label: string; children: import('@solidjs/web').JSX.Element }) {
  return (
    <div class="mb-3 last:mb-0">
      <h3 class="mb-1.5 text-[11px] font-medium tracking-wide text-subtle uppercase">{props.label}</h3>
      {props.children}
    </div>
  );
}

function Hint(props: { children: import('@solidjs/web').JSX.Element }) {
  return <p class="mt-1.5 text-[11px] leading-snug text-subtle">{props.children}</p>;
}
