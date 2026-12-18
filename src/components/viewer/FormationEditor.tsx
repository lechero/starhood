import { For, createSignal } from 'solid-js';
import type { FlightControls, FlightSnapshot } from '~/engine/flight';
import { FORMATIONS, type Shape } from '~/lib/flight/controls';

export function Shapes(props: { current: Shape; onChoose: (shape: Shape) => void; disabled?: boolean }) {
  return (
    <div class="formation-shapes" role="group" aria-label="Formation shape">
      <For each={FORMATIONS}>
        {(shape) => (
          <button
            type="button"
            aria-pressed={props.current === shape ? 'true' : 'false'}
            disabled={props.disabled}
            onClick={() => props.onChoose(shape)}
          >
            <svg width="26" height="19" viewBox="0 0 26 19" fill="currentColor" aria-hidden="true">
              <For each={[-1, 0, 1]}>
                {(side) => (
                  <path
                    d="M0 -3 3 3 0 2 -3 3Z"
                    transform={
                      'translate(' +
                      (13 + (shape === 'Column' ? 0 : side * 9)) +
                      ' ' +
                      (shape === 'Wedge' ? 5 + Math.abs(side) * 9 : shape === 'Column' ? 9.5 + side * 6.4 : 9.5) +
                      ')'
                    }
                  />
                )}
              </For>
            </svg>
            {shape}
          </button>
        )}
      </For>
    </div>
  );
}

export function FormationEditor(props: {
  status: FlightSnapshot;
  onForm: FlightControls['form'];
  onClose: () => void;
}) {
  const [picked, setPicked] = createSignal<number[]>([]);
  const [name, setName] = createSignal('');
  const [shape, setShape] = createSignal<Shape | undefined>(undefined);
  const chosen = () => shape() ?? props.status.formation?.shape ?? 'Wedge';
  const fixed = (id: number) =>
    props.status.selected === id ||
    (!!props.status.formation && props.status.ships[id - 1].fleet === props.status.formation?.id);
  const included = (id: number) => fixed(id) || picked().includes(id);
  const toggle = (id: number) => setPicked((ids) => (ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]));
  const selected = () => props.status.ships.filter((s) => !s.joinBlock && included(s.id));
  return (
    <div class="formation-editor">
      <input
        type="text"
        aria-label="Fleet name"
        placeholder={props.status.formation?.name ?? 'Fleet name (optional)'}
        maxlength={18}
        value={name()}
        onInput={(e) => setName(e.currentTarget.value)}
      />
      <div class="fleet-list">
        <For each={props.status.ships} keyed={false}>
          {(ship) => (
            <button
              type="button"
              class="formation-member"
              aria-label={'Include ' + ship().name + ' in fleet'}
              aria-pressed={included(ship().id) ? 'true' : 'false'}
              disabled={fixed(ship().id) || !!ship().joinBlock}
              onClick={() => toggle(ship().id)}
            >
              <span style={{ color: ship().colour }}>
                {included(ship().id) ? '✓ ' : '+ '}
                {ship().name}
              </span>
              <small>
                {ship().joinBlock ||
                  (ship().id === (props.status.formation?.leader ?? props.status.selected) ? 'Flagship' : 'Escort')}
              </small>
            </button>
          )}
        </For>
      </div>
      <Shapes current={chosen()} onChoose={setShape} />
      <p>Assemble in orbit, then fly one route. This clears member drafts and refuels docked ships.</p>
      <div class="formation-actions">
        <button type="button" onClick={() => props.onClose()}>
          Cancel
        </button>
        <button
          type="button"
          class="formation-confirm"
          disabled={selected().length <= (props.status.formation?.count ?? 1)}
          aria-label={props.status.formation ? 'Confirm escorts' : 'Create fleet'}
          onClick={() => {
            props.onForm(
              selected().map((s) => s.id),
              chosen(),
              name(),
            );
            props.onClose();
          }}
        >
          {props.status.formation ? 'Confirm' : 'Create fleet'} · {selected().length}
        </button>
      </div>
    </div>
  );
}
