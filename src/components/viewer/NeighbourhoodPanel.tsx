import { For, Show } from 'solid-js';

import { Segmented } from '~/components/ui/Segmented';
import { Toggle } from '~/components/ui/Toggle';
import type { MapLayers } from '~/engine/layers';
import { WIND_ENLARGEMENT } from '~/lib/astro/stellar-shells';
import type { StarMass } from '~/lib/astro/types';
import { ShellDetails } from './ShellDetails';
import type { ViewPreset } from './ScalePanel';

const WIND_SIZES = [
  { value: 'true', label: 'True size' },
  { value: 'large', label: '×' + WIND_ENLARGEMENT },
] as const;

export function NeighbourhoodPanel(props: {
  id: string;
  name: string;
  stars: number;
  mass: StarMass | null;
  layers: MapLayers;
  onLayer: (key: keyof MapLayers, value: boolean) => void;
  presets: ViewPreset[];
  onPreset: (preset: ViewPreset) => void;
  onHome: () => void;
}) {
  return (
    <section class="panel pointer-events-auto" aria-label="Neighbourhood layers">
      <header class="flex items-center justify-between gap-2">
        <h2 class="text-sm font-semibold">Stellar neighbourhood</h2>
        <button type="button" class="truncate text-xs text-accent hover:underline pointer-coarse:py-2 pointer-coarse:text-[13px]" onClick={() => props.onHome()}>
          ← {props.name}
        </button>
      </header>
      <div class="mt-3 flex gap-1.5">
        <For each={props.presets.filter((p) => p.stars || p.galaxy === 'galaxy')}>
          {(preset) => (
            <button type="button" class="flex-1 rounded-md border border-line bg-raised py-1.5 text-xs text-muted hover:bg-hover hover:text-fg pointer-coarse:py-2.5 pointer-coarse:text-[13px]"
              onClick={() => props.onPreset(preset)}>
              {preset.label}
            </button>
          )}
        </For>
      </div>
      <div class="mt-3 border-y border-line py-2">
        <Toggle label="Light travel time" checked={props.layers.lightTime} onChange={(on) => props.onLayer('lightTime', on)} />
        <Toggle label="Star names" checked={props.layers.mapNames} onChange={(on) => props.onLayer('mapNames', on)} />
        <Toggle label="Distance rings" checked={props.layers.mapRings} onChange={(on) => props.onLayer('mapRings', on)} />
        <Toggle label="Height lines" checked={props.layers.mapStalks} onChange={(on) => props.onLayer('mapStalks', on)} />
        <Show when={props.id !== 'sol'}>
          <Toggle label="Line to Sol" checked={props.layers.mapSolLine} onChange={(on) => props.onLayer('mapSolLine', on)} />
        </Show>
      </div>
      <Toggle label="Show modelled surroundings" checked={props.layers.galaxyModel}
        onChange={on => props.onLayer('galaxyModel', on)} />
      <Show when={props.layers.galaxyModel}>
        <div class="mt-2">
          <div class="flex items-center gap-2">
            <span class="size-3 shrink-0 rounded-full border border-sky-300 bg-sky-400/20" aria-hidden="true" />
            <Toggle label="Oort clouds" checked={props.layers.mapClouds} onChange={(on) => props.onLayer('mapClouds', on)} />
          </div>
          <div class="flex items-center gap-2">
            <span class="size-3 shrink-0 rounded-full border border-amber-300 bg-amber-400/20" aria-hidden="true" />
            <Toggle label="Astrospheres" checked={props.layers.mapWind} onChange={(on) => props.onLayer('mapWind', on)} />
          </div>
          <Show when={props.layers.mapWind}>
            <div class="mt-1 ml-5">
              <Segmented label="Astrosphere size" value={props.layers.mapWindEnlarged ? 'large' : 'true'}
                options={WIND_SIZES} onChange={(size) => props.onLayer('mapWindEnlarged', size === 'large')} />
              <p class="mt-1.5 text-[11px] text-subtle">
                {props.layers.mapWindEnlarged ? 'Only stellar wind bubbles are enlarged.' : 'At true size most wind bubbles are smaller than a pixel.'}
              </p>
            </div>
          </Show>
          <Show when={props.layers.mapClouds || props.layers.mapWind}>
            <p class="mt-2 text-[11px] text-muted">
              Solid edges show estimates. Dashed edges use Sol’s cloud or wind radius for comparison. Select a star for details.
            </p>
          </Show>
        </div>
        <ShellDetails id={props.id} name={props.name} stars={props.stars}
          mass={props.mass} clouds={props.layers.mapClouds} wind={props.layers.mapWind} lightTime={props.layers.lightTime} />
      </Show>
    </section>
  );
}
