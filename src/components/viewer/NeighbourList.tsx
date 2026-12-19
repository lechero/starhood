import { For, Show } from 'solid-js';

import { LY_AU } from '~/lib/astro/constants';
import { formatLightTime, formatNumber } from '~/lib/astro/format';
import type { Neighbour } from './neighbours';

/** The star systems nearest the one being viewed. Shown in place of the body list once the view is out among them. */
export function NeighbourList(props: {
  systemName: string;
  lightTime: boolean;
  stars: Neighbour[];
  /** How many systems are drawn, and how many the catalog can place in all. */
  shown: number;
  catalogued: number;
  bundled: boolean;
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Go back in to the system itself. */
  onHome: () => void;
}) {
  return (
    <nav
      class="panel sh-appear pointer-events-auto flex max-h-full w-56 flex-col overflow-hidden"
      aria-label="Nearest star systems"
    >
      <div class="border-b border-line px-3 py-2">
        <h2 class="text-[11px] font-medium tracking-wide text-subtle uppercase">Nearest systems</h2>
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
        <For each={props.stars}>
          {(star) => (
            <button
              type="button"
              aria-current={props.selectedId === star.id ? 'true' : undefined}
              class={[
                'flex w-full items-center gap-2 rounded-sm py-1 pr-2 pl-2 text-left text-[13px] transition-colors',
                {
                  'bg-hover text-fg': props.selectedId === star.id,
                  'text-muted hover:bg-raised hover:text-fg': props.selectedId !== star.id,
                },
              ]}
              onClick={() => props.onSelect(star.id)}
            >
              <span class="h-2 w-2 flex-none rounded-full" style={{ background: star.color }} aria-hidden="true" />
              <span class="flex-1 truncate">{star.name}</span>
              <Show when={star.planets > 0}>
                <span class="tabular text-[10px] text-accent" title={`${star.planets} known planets`}>
                  {star.planets}
                </span>
              </Show>
              <span class="tabular min-w-12 flex-none text-right text-[10px] text-subtle">
                {props.lightTime ? formatLightTime(star.distanceLy * LY_AU) : formatNumber(star.distanceLy) + ' ly'}
              </span>
            </button>
          )}
        </For>
      </div>
      <p class="border-t border-line px-3 py-2 text-[10px] leading-snug text-subtle">
        <Show when={!props.bundled} fallback={`Showing ${props.shown} nearby systems from the bundled sky map.`}>
          The {formatNumber(props.shown)} nearest of {formatNumber(props.catalogued)} catalogued systems are drawn.
          Every known star is included out to about 80 light years from Sol; farther out, only stars with known planets.
        </Show>
      </p>
    </nav>
  );
}
