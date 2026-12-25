import { Show } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import type { ZoomHint, ZoomSelection } from '~/engine/ship-zoom';
import { vesselStops } from '~/engine/vessel-zoom';

export function zoomPrompt(hint: ZoomHint) {
  if (!hint.destination) return hint.direction === 'out' ? 'Widest view' : 'Closest view';
  return hint.stopped ? 'Zoom ' + hint.direction + ' again' : 'Next view';
}

export function ZoomButton(props: { direction: 'in' | 'out'; zoom: (direction: 'in' | 'out') => void }) {
  return (
    <button
      aria-label={'Zoom ' + props.direction}
      title={'Zoom ' + props.direction}
      onKeyDown={(event) => {
        // A held Enter synthesizes a fresh click on every key repeat.
        if (event.key === 'Enter' && event.repeat) event.preventDefault();
      }}
      onClick={() => props.zoom(props.direction)}
    >
      <Glyph name={props.direction === 'in' ? 'plus' : 'minus'} />
    </button>
  );
}

export function ZoomNotice(props: { hint?: ZoomHint; note?: string }) {
  return (
    <div role="status" aria-atomic="true" class="sd-zoom-notice">
      <Show when={props.note}>
        <span class="sd-zoom-hint" data-stop>
          {props.note}
        </span>
      </Show>
      <Show when={!props.note && props.hint}>
        {(hint) => (
          <span class="sd-zoom-hint" data-stop={hint().stopped || undefined}>
            <Glyph name={hint().direction === 'out' ? 'minus' : 'plus'} size={16} />
            {zoomPrompt(hint())}
            <Show when={hint().destination}>
              <b>{hint().destination}</b>
            </Show>
          </span>
        )}
      </Show>
    </div>
  );
}

const percent = (index: number, count: number) => (100 * index) / (count - 1) + '%';
const boundaries = {
  '--tactical': percent(vesselStops.tactical, vesselStops.count),
  '--nav-step': percent(vesselStops.navigation, vesselStops.count),
  '--solar': percent(vesselStops.solar, vesselStops.count),
};

export function ZoomRuler(props: {
  step: ZoomSelection;
  hint?: ZoomHint;
  lens?: string;
  zoom: (direction: 'in' | 'out', repeat: boolean) => void;
  seek: (index: number) => void;
  fit?: () => void;
}) {
  const step = () => props.step;
  const title = () =>
    props.lens
      ? props.lens.charAt(0).toUpperCase() + props.lens.slice(1) + ' zoom'
      : 'Step ' + (step().index + 1) + ' / ' + step().count;
  return (
    <div
      class="sd-ruler"
      title={
        props.fit
          ? 'Wheel, pinch or drag to zoom. Smart zoom frames the next scale.'
          : props.lens
            ? 'Continuous zoom from Aurora through Tactical and Navigation to the outer planets'
            : 'Drag to change zoom within this view'
      }
    >
      <Show
        when={props.fit && step().nextFit}
        fallback={
          <span>
            <Show
              when={props.hint}
              fallback={
                <>
                  <em>{title()}</em>
                  {step().label}
                </>
              }
            >
              {(hint) => (
                <>
                  <em>{zoomPrompt(hint())}</em>
                  {hint().destination ?? step().label}
                </>
              )}
            </Show>
          </span>
        }
      >
        {(fit) => (
          <button
            class="ad-step"
            aria-label={'Smart zoom · ' + fit().name}
            title={'Smart zoom · ' + fit().name}
            onClick={() => props.fit?.()}
          >
            <em>
              Smart zoom <Glyph name="forward" size={11} />
            </em>
            {step().label}
          </button>
        )}
      </Show>
      <span class="vs-scale" style={props.lens ? boundaries : undefined}>
        <input
          type="range"
          aria-label="View zoom"
          aria-valuetext={step().label + ' · ' + (step().index + 1) + ' of ' + step().count}
          min="0"
          max={step().count - 1}
          step="1"
          value={step().index}
          style={{
            '--progress': percent(step().index, step().count),
            '--interval': percent(Math.ceil((step().count - 1) / 18), step().count),
          }}
          onKeyDown={(event) => {
            // Arrow keys and the +/− controls use the same camera steps.
            const inward = event.key === 'ArrowLeft' || event.key === 'ArrowDown';
            const outward = event.key === 'ArrowRight' || event.key === 'ArrowUp';
            if (inward || outward) {
              event.preventDefault();
              props.zoom(inward ? 'in' : 'out', event.repeat);
            }
          }}
          onInput={(event) =>
            props.seek(
              step().landmarks?.[event.currentTarget.valueAsNumber]?.index ?? event.currentTarget.valueAsNumber,
            )
          }
        />
      </span>
    </div>
  );
}
