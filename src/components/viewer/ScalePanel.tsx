import { For } from 'solid-js';

import { Segmented } from '~/components/ui/Segmented';
import { Toggle } from '~/components/ui/Toggle';
import type { DistanceMode, Layers, SizeMode } from '~/engine';

export interface ViewPreset {
  label: string;
  /** True radius the view should take in, AU. */
  au: number;
  /** A view of the neighbouring stars, which choosing it should make sure are shown. */
  stars?: boolean;
}

const DISTANCE = [
  { value: 'linear', label: 'Linear' },
  { value: 'log', label: 'Logarithmic' },
] as const;

const SIZE = [
  { value: 'true', label: 'True' },
  { value: 'enlarged', label: 'Enlarged' },
] as const;

const LAYERS: { key: keyof Layers; label: string }[] = [
  { key: 'orbits', label: 'Orbits' },
  { key: 'labels', label: 'Labels' },
  { key: 'regions', label: 'Belts and clouds' },
  { key: 'minor', label: 'Dwarfs and comets' },
  { key: 'grid', label: 'Distance rings' },
  { key: 'stars', label: 'Neighbouring stars' },
];

export function ScalePanel(props: {
  distance: DistanceMode;
  size: SizeMode;
  layers: Layers;
  presets: ViewPreset[];
  onDistance: (mode: DistanceMode) => void;
  onSize: (mode: SizeMode) => void;
  onLayer: (key: keyof Layers, on: boolean) => void;
  onPreset: (preset: ViewPreset) => void;
}) {
  return (
    <section class="panel pointer-events-auto w-60 p-3" aria-label="Scale and layers">
      <Field label="Distances">
        <Segmented label="Distance scale" value={props.distance} options={DISTANCE} onChange={props.onDistance} />
        <Hint>
          {props.distance === 'log'
            ? 'True near the star, compressed outward: each ring is ten times farther than the last.'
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
        <div class="flex flex-wrap gap-1">
          <For each={props.presets}>
            {(preset) => (
              <button
                type="button"
                class="rounded-full border border-line px-2 py-0.5 text-[11px] text-muted transition-colors hover:border-line-strong hover:text-fg"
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
            <Toggle
              label={layer.label}
              checked={props.layers[layer.key]}
              onChange={(on) => props.onLayer(layer.key, on)}
            />
          )}
        </For>
      </div>
    </section>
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
