import { Show } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import type { ZoomHint } from '~/engine/ship-zoom';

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

export function ZoomNotice(props: { hint?: ZoomHint }) {
  return (
    <div role="status" aria-atomic="true" class="sd-zoom-notice">
      <Show when={props.hint}>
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
