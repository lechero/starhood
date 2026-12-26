import { For, Show } from 'solid-js';

import { Toggle } from '~/components/ui/Toggle';
import { ARMS } from '~/data/galaxy-arms';
import type { GalaxyPreset } from '~/engine';
import type { MapLayers } from '~/engine/layers';

const VIEWS: { view: GalaxyPreset; label: string }[] = [
  { view: 'bubble', label: 'Local Bubble' },
  { view: 'arm', label: 'Orion Arm' },
  { view: 'galaxy', label: 'Milky Way' },
];

/** Arms that are drawn with a name, in the order they are met going outward from the centre. */
const NAMED = ARMS.filter((arm) => arm.labels.length > 0 && arm.widthKpc !== null);

/** Layers and a key for the view of the Galaxy. */
export function GalaxyPanel(props: {
  name: string;
  layers: MapLayers;
  onLayer: (key: keyof MapLayers, value: boolean) => void;
  onView: (view: GalaxyPreset) => void;
  onHome: () => void;
}) {
  return (
    <section class="panel pointer-events-auto w-60 p-3" aria-label="Galaxy layers">
      <header class="flex items-center justify-between gap-2">
        <h2 class="text-sm font-semibold">Milky Way</h2>
        <button
          type="button"
          class="truncate text-xs text-accent hover:underline pointer-coarse:py-2 pointer-coarse:text-[13px]"
          onClick={() => props.onHome()}
        >
          ← {props.name}
        </button>
      </header>
      <div class="mt-3 flex gap-1.5">
        <For each={VIEWS}>
          {(item) => (
            <button
              type="button"
              class="flex-1 rounded-md border border-line bg-raised py-1.5 text-[11px] text-muted hover:bg-hover hover:text-fg pointer-coarse:py-2.5 pointer-coarse:text-[13px]"
              onClick={() => props.onView(item.view)}
            >
              {item.label}
            </button>
          )}
        </For>
      </div>
      <div class="mt-3 border-y border-line py-2">
        <Toggle
          label="Modelled stars and inferred arms"
          checked={props.layers.galaxyModel}
          onChange={(on) => props.onLayer('galaxyModel', on)}
        />
        <Toggle
          label="Spiral arms"
          checked={props.layers.galaxyArms}
          onChange={(on) => props.onLayer('galaxyArms', on)}
        />
        <Toggle
          label="Landmarks"
          checked={props.layers.galaxyPlaces}
          onChange={(on) => props.onLayer('galaxyPlaces', on)}
        />
        <Toggle label="Names" checked={props.layers.mapNames} onChange={(on) => props.onLayer('mapNames', on)} />
        <Toggle
          label="Distance rings"
          checked={props.layers.mapRings}
          onChange={(on) => props.onLayer('mapRings', on)}
        />
        <Show when={props.layers.galaxyModel}>
          <Toggle
            label="Sun’s orbit, bubble and wave"
            checked={props.layers.galaxyGuides}
            onChange={(on) => props.onLayer('galaxyGuides', on)}
          />
        </Show>
      </div>
      <ul class="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-muted">
        <For each={NAMED}>
          {(arm) => (
            <li class="flex items-center gap-1.5 truncate">
              <span class="h-0.5 w-3 flex-none rounded-full" style={{ background: arm.color }} aria-hidden="true" />
              <span class="truncate">{arm.name.replace(' Arm', '')}</span>
            </li>
          )}
        </For>
      </ul>
      <p class="mt-2 text-[11px] leading-snug text-muted">
        <span class="text-fg">Solid</span> arm lines follow distance measurements for about 200 star-forming regions.
        <Show when={props.layers.galaxyModel} fallback=" Gaps show where the arm paths are uncertain.">
          {' '}<span class="text-fg">Dashed</span> lines fill in the gaps. A model supplies the background stars and dust.
        </Show>
      </p>
    </section>
  );
}
