import { Show } from 'solid-js';

import { pastAt } from '~/data/light-past';
import { UNIVERSE_KIND, UNIVERSE_SOURCES, type UniversePlace } from '~/data/universe-places';
import { MPC_LY, lightYearsAgo } from '~/lib/astro/cosmology';
import { formatBig } from '~/lib/astro/format';

const ly = (mpc: number, sig = 3) => formatBig(mpc * MPC_LY, sig) + ' ly';

/** A place beyond the Milky Way that has been picked: how far it is now, and how old its light is. */
export function UniverseCard(props: { place: UniversePlace; anchored: boolean; onGo: () => void; onClose: () => void }) {
  const kind = () => UNIVERSE_KIND[props.place.kind];
  const years = () => lightYearsAgo(props.place.mpc * MPC_LY);
  return (
    <section class="panel sh-appear pointer-events-auto w-64 p-3" aria-label="Selected place">
      <header class="flex items-baseline justify-between gap-2">
        <h2 class="flex min-w-0 items-center gap-2 text-base font-semibold tracking-tight">
          <span
            class="h-2.5 w-2.5 flex-none rounded-full"
            style={{ background: kind().color, 'box-shadow': `0 0 10px 1px ${kind().color}` }}
            aria-hidden="true"
          />
          <span class="truncate">{props.place.name}</span>
        </h2>
        <button
          type="button"
          class="flex-none rounded-sm px-1 text-sm leading-none text-subtle hover:text-fg"
          aria-label="Clear selection"
          onClick={() => props.onClose()}
        >
          ×
        </button>
      </header>
      <p class="text-[11px] text-subtle">
        {kind().label} · {props.place.part}
      </p>
      <p class="mt-2 text-xs leading-snug text-muted">{props.place.note}</p>

      <dl class="mt-2.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
        <dt class="text-subtle">Its light left</dt>
        <dd class="tabular text-right text-accent">{formatBig(years())} years ago</dd>
        <dt class="text-subtle">Distance today</dt>
        <dd class="tabular text-right text-fg">{ly(props.place.mpc)}</dd>
        {/* Space was smaller by 1 + z when the light set out, so the place was that much nearer. */}
        <Show when={(props.place.z ?? 0) > 0.1}>
          <dt class="text-subtle">Distance back then</dt>
          <dd class="tabular text-right text-fg">{ly(props.place.mpc / (1 + props.place.z!))}</dd>
        </Show>
        <Show when={props.place.sizeMpc}>
          {(size) => (
            <>
              <dt class="text-subtle">Across</dt>
              <dd class="tabular text-right text-fg">{ly(size(), 2)}</dd>
            </>
          )}
        </Show>
        <Show when={props.place.z}>
          {(z) => (
            <>
              <dt class="text-subtle">Redshift</dt>
              <dd class="tabular text-right text-fg">{z() > 100 ? Math.round(z()).toLocaleString('en-US') : z()}</dd>
            </>
          )}
        </Show>
      </dl>
      <Show when={pastAt(years())}>
        {(past) => <p class="mt-2 rounded-md bg-raised px-2 py-1.5 text-[11px] leading-snug text-fg">{past()}</p>}
      </Show>
      <p class="mt-2 text-[11px] leading-snug text-subtle">
        Distance: {UNIVERSE_SOURCES[props.place.source]}.
        <Show when={props.place.contested}>{(doubt) => <span class="text-amber-300"> {doubt()}</span>}</Show>
      </p>
      <button
        type="button"
        disabled={props.anchored}
        class={[
          'mt-3 flex w-full items-center justify-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors pointer-coarse:py-3 pointer-coarse:text-sm',
          {
            'border-line text-subtle': props.anchored,
            'border-line-strong bg-fg text-bg hover:bg-fg/90': !props.anchored,
          },
        ]}
        onClick={() => props.onGo()}
      >
        {props.anchored ? 'View is centred here' : 'Centre the view here'}
      </button>
    </section>
  );
}
