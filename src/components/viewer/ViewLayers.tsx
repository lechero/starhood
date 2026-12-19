import { For, Show } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { swipeToClose } from '~/components/ui/sheet';
import { defaultLayers, type ViewLayers } from '~/engine/view-layers';
import { historyWindows } from '~/lib/flight/history';
import './view-layers.css';

export function LayerControl(props: {
  value: ViewLayers;
  onChange: (value: ViewLayers) => void;
  perspective?: boolean;
  forecast?: boolean;
}) {
  let dialog!: HTMLDialogElement;
  const toggle = (key: Exclude<keyof ViewLayers, 'duration'>, name: string) => (
    <button
      type="button"
      class={'layer-row layer-' + key}
      aria-pressed={props.value[key] ? 'true' : 'false'}
      onClick={() => props.onChange({ ...props.value, [key]: !props.value[key] })}
    >
      <i aria-hidden="true" />
      {name}
      <span aria-hidden="true" />
    </button>
  );
  return (
    <>
      <button
        type="button"
        class="layer-trigger panel"
        aria-label="Map layers"
        title="Map layers"
        aria-haspopup="dialog"
        onClick={() => dialog.showModal()}
      >
        <Glyph name="layers" size={17} />
        <span>Layers</span>
      </button>
      <dialog
        class="view-layers"
        data-sheet
        ref={(el) => (dialog = el)}
        aria-label="Map layers"
        onClick={(e) => {
          if (e.target === dialog) dialog.close();
        }}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <div>
          <header ref={swipeToClose(() => dialog.close())}>
            <Glyph name="layers" size={16} />
            Map layers
            <button type="button" aria-label="Close map layers" onClick={() => dialog.close()}>
              <Glyph name="close" />
            </button>
          </header>
          <h3>Track history</h3>
          <div class="history-window" role="group" aria-label="History window">
            <For each={historyWindows}>
              {(t) => (
                <button
                  type="button"
                  aria-pressed={t === props.value.duration ? 'true' : 'false'}
                  onClick={() => props.onChange({ ...props.value, duration: t })}
                >
                  {t < 3600 ? t / 60 + ' min' : t / 3600 + ' h'}
                </button>
              )}
            </For>
          </div>
          {toggle('friendly', 'Friendly trails')}
          {toggle('contacts', 'Contact trails')}
          <p>
            {props.forecast
              ? 'History returns when you exit the preview.'
              : 'Tap a trail to see when a vessel passed. Dashed amber shows estimated motion. A lost contact stays at its last fix.'}
          </p>
          <h3>Overlays</h3>
          {toggle('predictions', 'Contact predictions')}
          {toggle('courses', 'Planned courses')}
          <Show when={props.perspective}>{toggle('labels', 'Vessel labels')}</Show>
          <Show when={!props.perspective}>
            {toggle('orbits', 'Orbit lines')}
            {toggle('defense', 'Defense ranges')}
            {toggle('models', 'Ship models')}
          </Show>
          <footer>
            <button type="button" onClick={() => props.onChange(defaultLayers)}>
              Reset layers
            </button>
            <button type="button" onClick={() => dialog.close()}>
              Done
            </button>
          </footer>
        </div>
      </dialog>
    </>
  );
}
