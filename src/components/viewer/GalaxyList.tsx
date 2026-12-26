import { For } from 'solid-js';

import { KIND_COLOR, LANDMARKS, TIER_LABEL, type Landmark, type LandmarkTier } from '~/data/galaxy-landmarks';
import type { GalaxyPreset } from '~/engine';
import { PC_LY } from '~/lib/astro/constants';
import { formatNumber } from '~/lib/astro/format';

const TIERS: LandmarkTier[] = ['near', 'arm', 'arms', 'centre', 'halo', 'satellite'];
const BY_TIER = TIERS.map((tier) => ({
  tier,
  places: LANDMARKS.filter((landmark) => landmark.tier === tier).sort((a, b) => a.rank - b.rank),
}));

const VIEWS: { view: GalaxyPreset; label: string; hint: string }[] = [
  { view: 'bubble', label: 'Local Bubble', hint: '1,500 ly' },
  { view: 'arm', label: 'Orion Arm', hint: '10,000 ly' },
  { view: 'galaxy', label: 'Milky Way', hint: '62,000 ly' },
  { view: 'group', label: 'Local Group', hint: '2.8 M ly' },
];

/** Two significant figures: few of these distances are known better. */
const distance = (landmark: Landmark) => formatNumber(Number((landmark.pc * PC_LY).toPrecision(2))) + ' ly';

/** The Galaxy's landmarks, nearest first. Shown in place of the star list once the view is out beyond the catalogued stars. */
export function GalaxyList(props: {
  systemName: string;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onView: (view: GalaxyPreset) => void;
  /** Go back in to the system itself. */
  onHome: () => void;
}) {
  return (
    <nav
      class="panel sh-appear pointer-events-auto flex max-h-full w-56 flex-col overflow-hidden"
      aria-label="The Milky Way"
    >
      <div class="border-b border-line px-3 py-2">
        <h2 class="text-[11px] font-medium tracking-wide text-subtle uppercase">Milky Way</h2>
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
        <For each={VIEWS}>
          {(item) => (
            <button
              type="button"
              class="flex w-full items-center gap-2 rounded-sm py-1 pr-2 pl-2 text-left text-[13px] text-fg transition-colors hover:bg-raised"
              onClick={() => props.onView(item.view)}
            >
              <span class="flex-1 truncate">{item.label}</span>
              <span class="tabular flex-none text-[10px] text-subtle">{item.hint}</span>
            </button>
          )}
        </For>
        <For each={BY_TIER}>
          {(group) => (
            <>
              <h3 class="mt-2 px-2 pb-0.5 text-[10px] font-medium tracking-wide text-subtle uppercase">
                {TIER_LABEL[group.tier]}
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
                      style={{ background: KIND_COLOR[place.kind] }}
                      aria-hidden="true"
                    />
                    <span class="flex-1 truncate">{place.name}</span>
                    <span class="tabular min-w-12 flex-none text-right text-[10px] text-subtle">{distance(place)}</span>
                  </button>
                )}
              </For>
            </>
          )}
        </For>
      </div>
      <p class="border-t border-line px-3 py-2 text-[10px] leading-snug text-subtle">
        List distances are from Sol. Rings measure from your selection. Solid lines trace measured arms.
        Known + model adds dashed extensions, stars and dust.
      </p>
    </nav>
  );
}
