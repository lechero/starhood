import { For, Show } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { bearing } from '~/engine/scope';
import { SEPARATIONS, predict, type Prediction } from '~/lib/flight/prediction';
import type { Course } from '~/lib/flight/navigation';
import './intercept.css';

export function InterceptPanel(props: {
  number: number;
  force: string;
  motion: Prediction | null;
  drive?: number;
  separation: number;
  error: string;
  course?: Course;
  eta: number;
  clock: (s: number) => string;
  canObserve: boolean;
  onObserve: () => void;
  onPlan: (separation: number, drive?: number) => void;
  onCommit: () => void;
  onCancel: () => void;
}) {
  return (
    <section class="intercept-panel" aria-label="Intercept planner">
      <div class="intercept-heading">
        <Glyph name="route" size={16} />
        <strong>Intercept {props.number ? 'H' + props.number : ''}</strong>
        <span title={props.force}>{props.force}</span>
        <button type="button" class="dismiss-intercept" aria-label="Cancel intercept" onClick={() => props.onCancel()}>
          <Glyph name="close" size={16} />
        </button>
      </div>
      <div class="intercept-settings">
        <div role="group" aria-label="Intercept separation">
          <small>Lead pass · km</small>
          <For each={SEPARATIONS}>
            {(km) => (
              <button
                type="button"
                aria-label={km + ' km separation'}
                aria-pressed={props.separation === km ? 'true' : 'false'}
                onClick={() => props.onPlan(km, props.drive)}
              >
                {km / 1000}k
              </button>
            )}
          </For>
        </div>
        <Show when={props.drive}>
          <div role="group" aria-label="Intercept drive">
            <small>Drive</small>
            <For each={[1, 2, 3]}>
              {(g) => (
                <button
                  type="button"
                  aria-pressed={props.drive === g ? 'true' : 'false'}
                  onClick={() => props.onPlan(props.separation, g)}
                >
                  {g} G
                </button>
              )}
            </For>
          </div>
        </Show>
      </div>
      <div class="intercept-message" aria-live="polite">
        <Show when={!props.error} fallback={<span class="intercept-error">{props.error}</span>}>
          <strong>ETA {props.clock(props.eta)}</strong>
          <Show when={props.course}>
            {(course) => (
              <span>
                {course().deltaV.toFixed(1)} km/s Δv · {Math.ceil(course().fuelUsed).toLocaleString('en-US')} kg fuel
              </span>
            )}
          </Show>
        </Show>
        <Show when={props.motion && !props.error}>
          <span class="estimate">
            <i /> Est. {bearing(props.motion!.position, predict(props.motion!, 1))} · {props.motion!.speed.toFixed(1)}{' '}
            km/s · {Math.floor(props.motion!.span)}s observed
          </span>
        </Show>
        <Show when={props.canObserve && props.drive}>
          <span>Advances the fleet and clears unconfirmed plans.</span>
        </Show>
      </div>
      <div class="intercept-commit">
        <Show
          when={!props.canObserve}
          fallback={
            <button type="button" onClick={() => props.onObserve()}>
              Observe 10s <Glyph name="forward" size={14} />
            </button>
          }
        >
          <button type="button" disabled={!!props.error} onClick={() => props.onCommit()}>
            Execute intercept <Glyph name="right" size={15} />
          </button>
        </Show>
      </div>
    </section>
  );
}
