import { For } from 'solid-js';

import { Toggle } from '~/components/ui/Toggle';
import type { GalaxyPreset } from '~/engine';
import type { MapLayers } from '~/engine/layers';
import { UNIVERSE_VIEWS } from './UniverseList';

const LAYERS: { key: keyof MapLayers; label: string }[] = [
  { key: 'lightTime', label: 'Light travel time' },
  { key: 'universeGalaxies', label: 'Galaxies' },
  { key: 'universeQuasars', label: 'Quasars' },
  { key: 'universeBackground', label: 'First light' },
  { key: 'universeFlows', label: 'Drift of the galaxies' },
  { key: 'universePlaces', label: 'Places' },
  { key: 'mapNames', label: 'Names' },
  { key: 'mapRings', label: 'Distance rings' },
];

/** Layers and a key for the view beyond the Galaxy. */
export function UniversePanel(props: {
  name: string;
  layers: MapLayers;
  onLayer: (key: keyof MapLayers, value: boolean) => void;
  onView: (view: GalaxyPreset) => void;
  onHome: () => void;
}) {
  return (
    <section class="panel pointer-events-auto w-64 p-3" aria-label="Universe layers">
      <header class="flex items-center justify-between gap-2">
        <h2 class="text-sm font-semibold">Universe</h2>
        <button
          type="button"
          class="truncate text-xs text-accent hover:underline pointer-coarse:py-2 pointer-coarse:text-[13px]"
          onClick={() => props.onHome()}
        >
          ← {props.name}
        </button>
      </header>
      <div class="mt-3 grid grid-cols-2 gap-1.5">
        <For each={UNIVERSE_VIEWS}>
          {(item) => (
            <button
              type="button"
              class="rounded-md border border-line bg-raised py-1.5 text-[11px] text-muted hover:bg-hover hover:text-fg pointer-coarse:py-2.5 pointer-coarse:text-[13px]"
              onClick={() => props.onView(item.view)}
            >
              {item.label}
            </button>
          )}
        </For>
      </div>
      <div class="mt-3 border-y border-line py-2">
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
      <p class="mt-2 text-[11px] leading-snug text-muted">
        <span class="text-fg">Every dot is real.</span> 44,000 galaxies and 44,000 quasars stand at their measured
        redshifts, and the glow behind them is NASA’s map of the oldest light. The gaps are dust in our own Galaxy, and
        sky nobody has surveyed.
      </p>
      <p class="mt-2 text-[11px] leading-snug text-muted">
        <span class="text-fg">Modelled:</span> the look of a galaxy up close, and the drift, worked out from how the
        mapped galaxies pull on each other.
      </p>
    </section>
  );
}
