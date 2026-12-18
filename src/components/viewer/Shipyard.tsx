import { For, Show, createMemo, createSignal, onSettled } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import type { FlightControls, FlightSnapshot } from '~/engine/flight';
import { formatNumber } from '~/lib/astro/format';
import { outline } from '~/lib/flight/hulls';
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

export function HullDrawing(props: { design: Design }) {
  const silhouette = () => outline(props.design.hull);
  return (
    <svg viewBox="-16 -64 270 128" class="ship-profile" aria-hidden="true">
      <polygon points={silhouette()} stroke="currentColor" fill="#204051" stroke-width="1.2" />
      <polygon points={silhouette()} transform="translate(9 0) scale(.91 .77)" stroke="#83afc1" fill="#608096" />
      <polygon points={silhouette()} transform="translate(14 0) scale(.82 .54)" fill="#b3d2db" />
      <path d="M32 -8H117L156 -5H203V5H156L117 8H32Z" fill="#2a495f" />
      <For each={[-1, 1]}>
        {(side) => (
          <g transform={'scale(1 ' + side + ')'}>
            <rect x="3" y="6" width="31" height="13" fill="#0c2532" stroke="#688499" />
            <path d="M2 7V18" stroke="currentColor" stroke-width="4" />
            <path d="M-12 9H0M-6 13H0M-9 16H0" stroke="currentColor" opacity=".6" />
            <Show
              when={props.design.hull === 'Carrier'}
              fallback={
                <g>
                  <path d="M38 10H78L73 19H38Z" fill="#1e3c50" />
                  <path d="M42 12H72M42 16H72" stroke="#d4e4ed" stroke-width="2" stroke-dasharray="4 2" />
                  <path d="M24 24H30" stroke="#ffa663" stroke-width="4" />
                </g>
              }
            >
              <rect x="14" y="19" width="194" height="24" rx="3" fill="#132f41" stroke="#c3e6ee" />
              <path d="M20 24H202" stroke="#ffb778" stroke-width="2" />
              <path d="M26 33H195" stroke="currentColor" stroke-dasharray="6 5" stroke-width="2" />
            </Show>
            <Show when={props.design.battery === 'mac'}>
              <path d="M112 4H217" stroke="#122d42" stroke-width="5" />
              <path d="M141 4H208" stroke="currentColor" stroke-width="1.8" />
            </Show>
            <Show when={props.design.battery === 'torpedo'}>
              <path d="M119 6H170" stroke="#0f2231" stroke-width="9" stroke-dasharray="14 4" />
              <path d="M123 6H170" stroke="#ffad6e" stroke-width="5" stroke-dasharray="3 15" />
            </Show>
          </g>
        )}
      </For>
      <path d="M77 -11H99L115 0 99 11H77Z" fill="#132f42" stroke="#d5ebf6" />
      <path d="M81 -6H95L103 0 95 6H81Z" fill="#80c2d2" />
      <path d="M96 -6L103 0 96 6" fill="none" stroke="currentColor" stroke-width="3" />
    </svg>
  );
}

export function Shipyard(props: { status: FlightSnapshot; controls: FlightControls; close: () => void }) {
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
            <HullDrawing design={design()} />
            <div class="yard-guide">
              AFT <i /> BOW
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
                  <svg viewBox="0 -53 240 106" aria-hidden="true">
                    <polygon points={outline(name)} fill="currentColor" />
                  </svg>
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
