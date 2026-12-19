import { For, createMemo, createSignal, onSettled } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import type { FlightControls, FlightSnapshot } from '~/engine/flight';
import { formatNumber } from '~/lib/astro/format';
import { HullDrawing, HullIcon } from './HullView';
import {
  BATTERIES,
  HULLS,
  MODULES,
  blueprint,
  equipment,
  type Design,
  type Hull,
  type Module,
} from '~/lib/flight/shipyard';
import './shipyard.css';

export function Shipyard(props: {
  status: FlightSnapshot;
  controls: FlightControls;
  onCard: (fit: Design) => void;
  close: () => void;
}) {
  const [draft, setDraft] = createSignal<Design | null>(null);
  const design = () => draft() ?? props.status.combat.fit.design;
  const fit = createMemo(() => equipment(design()));
  const hull = () => HULLS[design().hull];
  const ship = () => props.status.ships.find((s) => s.id === props.status.selected)!;
  let dialog!: HTMLDialogElement;
  onSettled(() => {
    dialog.showModal();
    return () => dialog.close();
  });
  return (
    <dialog
      ref={(el) => {
        dialog = el;
      }}
      class="shipyard"
      aria-label="Shipyard"
      onCancel={() => props.close()}
    >
      <div class="yard-heading">
        <Glyph name="layers" size={18} /> Shipyard <span>/</span> {ship().name}
        <button class="view-fit" aria-label="Preview ship card" type="button" onClick={() => props.onCard(design())}>
          <Glyph name="info" size={14} />
          Ship card
        </button>
        <button type="button" aria-label="Close shipyard" onClick={() => props.close()}>
          <Glyph name="close" />
        </button>
      </div>
      <div class="yard-body">
        <div class="yard-preview">
          <div class="yard-grid">
            <small>
              {hull().code}–{String(ship().id).padStart(2, '0')} · {hull().role}
            </small>
            <h2>{design().hull}</h2>
            <HullDrawing interactive design={design()} accent={ship().colour} />
            <div class="yard-guide">
              Drag to rotate
              <i />
              {design().module}
            </div>
          </div>
          <dl>
            <div>
              <dt>Missiles</dt>
              <dd>{fit().magazine}</dd>
            </div>
            <div>
              <dt>PD bursts</dt>
              <dd>{fit().bursts}</dd>
            </div>
            <div>
              <dt>Decoys</dt>
              <dd>{fit().packs}</dd>
            </div>
            <div>
              <dt>Armor</dt>
              <dd>{fit().armor}%</dd>
            </div>
          </dl>
          <p>
            Detectable at <b>{formatNumber(fit().quiet)} km</b> while coasting silent. Armor reduces damage per hit.
          </p>
        </div>
        <div class="yard-fitting">
          <h3>01 / Hull class</h3>
          <div class="yard-choices">
            <For each={Object.keys(HULLS) as Hull[]}>
              {(name) => (
                <button
                  type="button"
                  aria-pressed={name === design().hull ? 'true' : 'false'}
                  onClick={() => {
                    if (name !== design().hull) setDraft({ ...blueprint(name), module: design().module });
                  }}
                >
                  <HullIcon design={blueprint(name)} accent={ship().colour} />
                  {name}
                </button>
              )}
            </For>
          </div>
          <h3>02 / Special weapon</h3>
          <div class="yard-choices">
            <For each={hull().mounts}>
              {(key) => (
                <button
                  type="button"
                  aria-pressed={key === design().battery ? 'true' : 'false'}
                  onClick={() => setDraft({ ...design(), battery: key })}
                >
                  {BATTERIES[key].name}
                </button>
              )}
            </For>
          </div>
          <div class="yard-stats">
            {fit().gun.rounds} {fit().gun.count > 1 ? 'wings' : 'shots'} · {fit().gun.count > 1 ? '3 × ' : ''}
            {fit().gun.damage} DMG · {formatNumber(fit().gun.range)} km · {fit().gun.reload}s
          </div>
          <p>{fit().gun.text}</p>
          <h3>03 / Support module</h3>
          <div class="yard-choices yard-modules">
            <For each={Object.keys(MODULES) as Module[]}>
              {(name) => (
                <button
                  type="button"
                  title={MODULES[name]}
                  aria-pressed={name === design().module ? 'true' : 'false'}
                  onClick={() => setDraft({ ...design(), module: name })}
                >
                  {name}
                </button>
              )}
            </For>
          </div>
          <p>{MODULES[design().module]}</p>
        </div>
      </div>
      <div class="yard-footer">
        <span>{props.status.refitBlock || 'Rearms weapons and defenses. Keeps orders and hull damage.'}</span>
        <button
          type="button"
          disabled={!!props.status.refitBlock}
          onClick={() => {
            props.controls.refit(design());
            props.close();
          }}
        >
          Apply refit <Glyph name="right" size={15} />
        </button>
      </div>
    </dialog>
  );
}
