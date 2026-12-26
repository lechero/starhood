import { For, Show, createMemo } from 'solid-js';

import {
  duration,
  formatAngle,
  formatDistance,
  formatJd,
  formatLightDuration,
  formatNumber,
  formatPeriod,
} from '~/lib/astro/format';
import { LIGHT_SECOND_AU, SECONDS_PER_DAY } from '~/lib/astro/constants';
import { type Approach, createMeasure } from '~/lib/astro/relation';
import type { Body, StarSystem } from '~/lib/astro/types';

/** How long light takes, as a wait: seconds to the Moon, minutes to Mars, days to the comets. */
function wait(seconds: number): string {
  if (seconds < 60) return `${formatNumber(seconds)} s`;
  if (seconds < 2 * SECONDS_PER_DAY) return duration(seconds);
  return formatLightDuration(seconds * LIGHT_SECOND_AU);
}

/** How fast the gap changes: a moon's drift in metres a second, a planet's in kilometres. */
function speed(kmS: number): string {
  return kmS < 1 ? `${formatNumber(kmS * 1000)} m/s` : `${formatNumber(kmS)} km/s`;
}

const BUTTON =
  'rounded-md border border-line px-2.5 py-1 text-[11px] font-medium text-muted transition-colors hover:border-line-strong hover:text-fg pointer-coarse:px-3 pointer-coarse:py-2 pointer-coarse:text-xs';

/**
 * One body measured from another: how far, how long light takes, whether they
 * are closing, when they next come closest, and where the other stands in this
 * one's sky. Also where the measuring starts: the button that asks for a target.
 */
export function TargetFacts(props: {
  system: StarSystem;
  from: Body;
  aimId: string | null;
  /** True while the next body picked becomes the target. */
  aiming: boolean;
  jd?: number;
  lightTime: boolean;
  onAiming: (on: boolean) => void;
  onClear: () => void;
  onSwap: () => void;
}) {
  const measure = createMemo(() => createMeasure(props.system));
  const target = createMemo(() => props.system.bodies.find((b) => b.id === props.aimId && b.id !== props.from.id));
  const primary = createMemo(() => props.system.bodies.find((b) => b.parentId === null));
  const relation = createMemo(() => {
    const to = target();
    return to && props.jd !== undefined ? measure().relation(props.from.id, to.id, props.jd) : null;
  });
  // The coming approach is worked out again only once the clock has moved a little way through the cycle.
  const since = createMemo(() => {
    const days = relation()?.cycleDays;
    if (!days || props.jd === undefined) return null;
    const step = days / 240;
    return Math.floor(props.jd / step) * step;
  });
  const coming = createMemo(() => {
    const to = target();
    const from = since();
    return to && from !== null ? measure().approaches(props.from.id, to.id, from) : null;
  });

  const rows = createMemo(() => {
    const r = relation();
    if (!r) return [];
    const out: [string, string, string?][] = [
      ['Distance', formatDistance(r.distanceAu)],
      ['Light time', wait(r.lightSeconds)],
      ['There and back', wait(2 * r.lightSeconds)],
      [r.rangeRateKmS < 0 ? 'Closing at' : 'Drawing apart at', speed(Math.abs(r.rangeRateKmS))],
    ];
    const when = (name: string, approach: Approach): [string, string, string] => [
      name,
      formatJd(approach.jd).slice(0, 10),
      formatDistance(approach.au, props.lightTime),
    ];
    const next = coming();
    if (next) {
      // Whichever comes first is listed first.
      const pair = [when('Next closest', next.closest), when('Next farthest', next.farthest)];
      out.push(...(next.closest.jd <= next.farthest.jd ? pair : pair.reverse()));
    }
    if (r.cycleDays) out.push(['Comes round every', formatPeriod(r.cycleDays)]);
    if (r.planesDeg !== null) out.push(['Between their orbits', formatAngle(r.planesDeg)]);
    if (r.elongationDeg !== null)
      out.push([`Angle from the ${primary()?.name ?? 'star'}`, formatAngle(r.elongationDeg)]);
    if (r.latitudeDeg !== null) {
      const side = r.latitudeDeg >= 0 ? 'north' : 'south';
      out.push([`Off ${props.from.name}’s orbit plane`, `${formatAngle(Math.abs(r.latitudeDeg))} ${side}`]);
    }
    if (r.lit !== null) out.push(['Lit side showing', `${Math.round(r.lit * 100)}%`]);
    return out;
  });

  const startAiming = () => props.onAiming(true);
  const stopAiming = () => props.onAiming(false);

  return (
    <div class="mt-3 border-t border-line pt-2.5" data-target-facts>
      <Show
        when={target()}
        fallback={
          <Show
            when={props.aiming}
            fallback={
              <button type="button" class={[BUTTON, 'w-full']} onClick={startAiming}>
                Measure to another body
              </button>
            }
          >
            <p class="text-[11px] leading-snug text-amber-200">
              Pick the body to measure to, in the view or in the list.
            </p>
            <button type="button" class={[BUTTON, 'mt-2']} onClick={stopAiming}>
              Cancel
            </button>
          </Show>
        }
      >
        {(to) => (
          <>
            <div class="flex items-baseline justify-between gap-2">
              <h3 class="min-w-0 truncate text-xs font-semibold text-amber-200">
                <span class="font-normal text-subtle">{props.from.name} → </span>
                {to().name}
              </h3>
              <button
                type="button"
                class="flex-none rounded-sm px-1 text-sm leading-none text-subtle hover:text-fg"
                aria-label="Stop measuring"
                title="Stop measuring"
                onClick={props.onClear}
              >
                ×
              </button>
            </div>
            <dl class="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
              <For each={rows()} keyed={(row) => row[0]}>
                {(row) => (
                  <>
                    <dt class="text-subtle">{row()[0]}</dt>
                    <dd class="tabular text-right whitespace-nowrap text-fg">
                      {row()[1]}
                      <Show when={row()[2]}>
                        <span class="block text-[11px] text-subtle">{row()[2]}</span>
                      </Show>
                    </dd>
                  </>
                )}
              </For>
            </dl>
            <Show
              when={props.aiming}
              fallback={
                <div class="mt-2.5 flex gap-1.5">
                  <button type="button" class={BUTTON} onClick={props.onSwap}>
                    Swap
                  </button>
                  <button type="button" class={BUTTON} onClick={startAiming}>
                    Another target
                  </button>
                </div>
              }
            >
              <p class="mt-2.5 text-[11px] leading-snug text-amber-200">
                Pick the body to measure to, in the view or in the list.
              </p>
              <button type="button" class={[BUTTON, 'mt-2']} onClick={stopAiming}>
                Cancel
              </button>
            </Show>
          </>
        )}
      </Show>
    </div>
  );
}
