import { Show } from 'solid-js';

import type { EngineSnapshot } from '~/engine';
import { formatDistance } from '~/lib/astro/format';

/** The on-screen scale: a measured bar where one applies, a plain statement where it cannot. */
export function ScaleBar(props: { snapshot: EngineSnapshot | null; logarithmic: boolean; lightTime?: boolean }) {
  return (
    <div class="tabular pointer-events-none flex flex-col items-start gap-1 text-[11px] text-muted">
      <Show
        when={props.snapshot?.scaleBar}
        fallback={
          <Show when={props.snapshot}>
            <span>Logarithmic scale</span>
          </Show>
        }
      >
        {(bar) => (
          <>
            <span>{formatDistance(bar().au, props.lightTime)}</span>
            <span
              class="block h-1.5 border-x border-b border-fg/70"
              style={{ width: `${bar().px.toFixed(1)}px` }}
            />
          </>
        )}
      </Show>
      <Show when={props.snapshot}>
        {(s) => (
          <span class="text-subtle">
            View radius · {formatDistance(s().viewAu, props.lightTime)}
            {s().galaxyActive
              ? ' · galaxy'
              : s().neighbourhood >= 1
                ? ' · systems'
                : props.logarithmic && s().scaleBar
                  ? ' · log'
                  : ''}
          </span>
        )}
      </Show>
    </div>
  );
}
