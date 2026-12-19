import { Show } from 'solid-js';

import { LY_AU } from '~/lib/astro/constants';
import { formatLightTime, formatNumber } from '~/lib/astro/format';
import type { MapLayers } from '~/engine/layers';
import { ShellDetails } from './ShellDetails';
import { systemHref, type Neighbour } from './neighbours';

/** A neighbouring star system that has been picked on the map, and the way to go there. */
export function StarCard(props: {
  star: Neighbour;
  layers: MapLayers;
  /** The system the distances are measured from. */
  systemName: string;
  travelling: boolean;
  bundled: boolean;
  separate: boolean;
  onTravel: () => void;
  onClose: () => void;
}) {
  const sol = () => props.star.id === 'sol';
  const distance = (ly: number) => props.layers.lightTime ? formatLightTime(ly * LY_AU) : formatNumber(ly) + ' ly';
  return (
    <section class="panel sh-appear pointer-events-auto w-60 p-3" aria-label="Selected star system">
      <header class="flex items-baseline justify-between gap-2">
        <h2 class="flex min-w-0 items-center gap-2 text-base font-semibold tracking-tight">
          <span
            class="h-2.5 w-2.5 flex-none rounded-full"
            style={{ background: props.star.color, 'box-shadow': `0 0 10px 1px ${props.star.color}` }}
            aria-hidden="true"
          />
          <span class="truncate">{props.star.name}</span>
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
      <p class="text-[11px] text-subtle">{sol() ? 'Our own system' : 'Star system'}</p>

      <dl class="mt-2.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
        <dt class="text-subtle">From {props.systemName}</dt>
        <dd class="tabular text-right text-fg">{distance(props.star.distanceLy)}</dd>
        <Show when={!sol() && Number.isFinite(props.star.fromSolLy) && props.star.fromSolLy !== props.star.distanceLy}>
          <dt class="text-subtle">From Sol</dt>
          <dd class="tabular text-right text-fg">{distance(props.star.fromSolLy)}</dd>
        </Show>
        <dt class="text-subtle">Stars</dt>
        <dd class="tabular text-right text-fg">{props.star.stars}</dd>
        <dt class="text-subtle">Known planets</dt>
        <dd class="tabular text-right text-fg">{props.star.planets || 'None'}</dd>
      </dl>

      <ShellDetails id={props.star.id} name={props.star.name} stars={props.star.stars}
        mass={props.star.mass} clouds={props.layers.mapClouds} wind={props.layers.mapWind} lightTime={props.layers.lightTime} />

      <Show
        when={!props.bundled}
        fallback={
          <p class="mt-3 text-xs text-muted">Nearby map preview. System visits unlock when the catalog loads.</p>
        }
      >
        <a
          target={props.separate ? '_blank' : undefined}
          rel={props.separate ? 'noopener' : undefined}
          href={systemHref(props.star.id)}
          aria-disabled={props.travelling ? 'true' : undefined}
          class={[
            'mt-3 flex items-center justify-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors pointer-coarse:py-3 pointer-coarse:text-sm',
            {
              'border-line text-subtle': props.travelling,
              'border-line-strong bg-fg text-bg hover:bg-fg/90': !props.travelling,
            },
          ]}
          onClick={(event) => {
            // A plain click flies there; a modified one opens the link as usual.
            if (props.separate || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
            event.preventDefault();
            if (!props.travelling) props.onTravel();
          }}
        >
          {props.separate ? 'Open in new tab' : props.travelling ? 'On the way…' : `Go to ${props.star.name}`}
          <Show when={!props.travelling}>
            <span aria-hidden="true">→</span>
          </Show>
        </a>
      </Show>
    </section>
  );
}
