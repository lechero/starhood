import { For } from 'solid-js';

import { UNIVERSE_KIND, UNIVERSE_PLACES, UNIVERSE_TIER, type UniversePlace, type UniverseTier } from '~/data/universe-places';
import { type GalaxyPreset, WIDE_VIEWS } from '~/engine/explorer-scale';
import { MPC_LY, lightYearsAgo } from '~/lib/astro/cosmology';
import { formatBig } from '~/lib/astro/format';

const BY_TIER = (Object.keys(UNIVERSE_TIER) as UniverseTier[]).map((tier) => ({
  tier,
  places: UNIVERSE_PLACES.filter((place) => place.tier === tier).sort((a, b) => a.mpc - b.mpc),
}));

export const UNIVERSE_VIEWS: { view: GalaxyPreset; label: string }[] = [
  { view: 'galaxy', label: 'Milky Way' },
  { view: 'group', label: 'Local Group' },
  { view: 'virgo', label: 'Local Supercluster' },
  { view: 'laniakea', label: 'Laniakea' },
  { view: 'web', label: 'Cosmic web' },
  { view: 'edge', label: 'Observable universe' },
];

/** `2.5 M`, `46 bn`: the column is narrow, and its heading says of what. */
const short = (x: number) =>
  formatBig(x, 2).replace(' million', ' M').replace(' billion', ' bn');

/** The places beyond the Milky Way, nearest first in each part. Shown once the view is out among the other galaxies. */
export function UniverseList(props: {
  systemName: string;
  selectedId: string | null;
  lightTime: boolean;
  onSelect: (id: string) => void;
  onView: (view: GalaxyPreset) => void;
  /** Go back in to the system itself. */
  onHome: () => void;
}) {
  const reading = (place: UniversePlace) => {
    const ly = place.mpc * MPC_LY;
    return short(props.lightTime ? lightYearsAgo(ly) : ly) + (props.lightTime ? ' yr' : ' ly');
  };
  return (
    <nav
      class="panel sh-appear pointer-events-auto flex max-h-full w-60 flex-col overflow-hidden"
      aria-label="The universe"
    >
      <div class="border-b border-line px-3 py-2">
        <h2 class="text-[11px] font-medium tracking-wide text-subtle uppercase">Beyond the Milky Way</h2>
        <button
          type="button"
          class="mt-0.5 flex items-center gap-1 truncate text-xs text-muted hover:text-fg"
          title={`Zoom back in to ${props.systemName}`}
          onClick={() => props.onHome()}
        >
          <span aria-hidden="true">←</span>
          <span class="truncate">{props.systemName}</span>
        </button>
      </div>
      <div class="overflow-y-auto p-1">
        <For each={UNIVERSE_VIEWS}>
          {(item) => (
            <button
              type="button"
              class="flex w-full items-center gap-2 rounded-sm py-1 pr-2 pl-2 text-left text-[13px] text-fg transition-colors hover:bg-raised"
              onClick={() => props.onView(item.view)}
            >
              <span class="flex-1 truncate">{item.label}</span>
              <span class="tabular flex-none text-[10px] text-subtle">{short(WIDE_VIEWS[item.view])} ly</span>
            </button>
          )}
        </For>
        <For each={BY_TIER}>
          {(group) => (
            <>
              <h3 class="mt-2 px-2 pb-0.5 text-[10px] font-medium tracking-wide text-subtle uppercase">
                {UNIVERSE_TIER[group.tier]}
              </h3>
              <For each={group.places}>
                {(place) => (
                  <button
                    type="button"
                    aria-current={props.selectedId === place.id ? 'true' : undefined}
                    class={[
                      'flex w-full items-center gap-2 rounded-sm py-1 pr-2 pl-2 text-left text-[13px] transition-colors',
                      {
                        'bg-hover text-fg': props.selectedId === place.id,
                        'text-muted hover:bg-raised hover:text-fg': props.selectedId !== place.id,
                      },
                    ]}
                    onClick={() => props.onSelect(place.id)}
                  >
                    <span
                      class="h-2 w-2 flex-none rounded-full"
                      style={{ background: UNIVERSE_KIND[place.kind].color }}
                      aria-hidden="true"
                    />
                    <span class="flex-1 truncate">{place.name}</span>
                    <span class="tabular flex-none text-right text-[10px] text-subtle">{reading(place)}</span>
                  </button>
                )}
              </For>
            </>
          )}
        </For>
      </div>
      <p class="border-t border-line px-3 py-2 text-[10px] leading-snug text-subtle">
        {props.lightTime
          ? 'How long ago the light we see left each place.'
          : 'How far away each place is today. Space has stretched since its light left.'}
      </p>
    </nav>
  );
}
