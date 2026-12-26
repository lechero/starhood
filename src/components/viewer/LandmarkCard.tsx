import { Show } from 'solid-js';

import { MILKY_WAY } from '~/data/galaxy-arms';
import { KIND_COLOR, KIND_LABEL, type Landmark, sourceName } from '~/data/galaxy-landmarks';
import { PC_LY } from '~/lib/astro/constants';
import { formatNumber } from '~/lib/astro/format';
import { galacticLonLat, toDisc } from '~/lib/astro/galaxy';

const ly = (pc: number, sig = 3) => formatNumber(Number((pc * PC_LY).toPrecision(sig))) + ' ly';

/** A landmark of the Galaxy that has been picked, and the way to centre the view on it. */
export function LandmarkCard(props: { place: Landmark; anchored: boolean; onGo: () => void; onClose: () => void }) {
  const disc = () => toDisc(MILKY_WAY, galacticLonLat(props.place.l, props.place.b, props.place.pc));
  const height = () => Math.round((disc().z * PC_LY) / 10) * 10;
  return (
    <section class="panel sh-appear pointer-events-auto w-60 p-3" aria-label="Selected landmark">
      <header class="flex items-baseline justify-between gap-2">
        <h2 class="flex min-w-0 items-center gap-2 text-base font-semibold tracking-tight">
          <span
            class="h-2.5 w-2.5 flex-none rounded-full"
            style={{
              background: KIND_COLOR[props.place.kind],
              'box-shadow': `0 0 10px 1px ${KIND_COLOR[props.place.kind]}`,
            }}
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
        {KIND_LABEL[props.place.kind]} · {props.place.part}
      </p>
      <p class="mt-2 text-xs leading-snug text-muted">{props.place.note}</p>

      <dl class="mt-2.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
        <dt class="text-subtle">From the Sun</dt>
        <dd class="tabular text-right text-fg">{ly(props.place.pc)}</dd>
        <dt class="text-subtle">From the centre</dt>
        <dd class="tabular text-right text-fg">{ly(Math.hypot(disc().r * 1000, disc().z), 2)}</dd>
        <dt class="text-subtle">{height() < 0 ? 'Below the plane' : 'Above the plane'}</dt>
        <dd class="tabular text-right text-fg">{formatNumber(Math.abs(height()))} ly</dd>
        <Show when={props.place.sizePc}>
          {(size) => (
            <>
              <dt class="text-subtle">Across</dt>
              <dd class="tabular text-right text-fg">{ly(size(), 2)}</dd>
            </>
          )}
        </Show>
        <dt class="text-subtle">Galactic l, b</dt>
        <dd class="tabular text-right text-fg">
          {props.place.l.toFixed(1)}°, {props.place.b > 0 ? '+' : ''}
          {props.place.b.toFixed(1)}°
        </dd>
      </dl>
      <p class="mt-2 text-[11px] leading-snug text-subtle">
        Distance: {sourceName(props.place)}.
        <Show when={props.place.contested}>{(range) => <span class="text-amber-300"> {range()}</span>}</Show>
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
