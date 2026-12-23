import { For, Show, createMemo, createSignal, onSettled } from 'solid-js';
import { battleLimit } from '~/engine/vessel-battle';
import { Glyph } from '~/components/ui/icons';
import type { createBattleControls } from './VesselBattle';
import './admiral-orders.css';

export function AdmiralOrders(props: {
  controls: ReturnType<typeof createBattleControls>;
  local?: boolean;
  fit?: () => void;
  standDown?: () => void;
}) {
  const actions = () => props.controls;
  const patrol = () => actions().patrol();
  const fleet = () => actions().hud().fleet!;
  const field = () => fleet().field;
  const selected = createMemo(() => fleet().roster.filter((unit) => unit.selected));
  function readout(unit: ReturnType<typeof fleet>['roster'][number]) {
    if (unit.drift !== undefined) return unit.drift.toFixed(2) + ' m';
    if (!unit.dv) return '';
    return unit.eta ? Math.ceil(unit.eta) + ' s' : unit.g + ' g';
  }
  const [toggle, setToggle] = createSignal<boolean>();
  const [details, setDetails] = createSignal(false);
  const [compact, setCompact] = createSignal(true);
  onSettled(() => {
    const media = matchMedia('(max-width: 1270px), (max-height: 610px)');
    const update = () => {
      setCompact(media.matches);
      setToggle(undefined);
    };
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  });
  const late = () =>
    !patrol() && selected().some((unit) => unit.eta && unit.eta + actions().hud().elapsed > battleLimit);
  const commandable = () => selected().length > 0 && !selected().some((u) => u.returning);
  const canRecall = () => selected().some((u) => u.deck && !u.returning);
  const coasting = () => selected().some((unit) => unit.drift !== undefined);
  const moving = () => selected().some((unit) => unit.eta);
  const open = () => toggle() ?? (patrol() || !compact());
  function fit() {
    props.fit?.();
    if (matchMedia('(max-width: 700px)').matches) setToggle(false);
  }
  function arm(kind: 'Move' | 'Attack') {
    const next = actions().armed() === kind ? undefined : kind;
    if (next && patrol() && !props.local) props.fit?.();
    actions().arm(next);
    if (next && (patrol() ? matchMedia('(max-width: 700px)').matches : compact())) setToggle(false);
  }
  return (
    <aside aria-label="Fleet orders" class="ad-orders" data-open={open()}>
      <button class="ao-title" aria-expanded={open() ? 'true' : 'false'} onClick={() => setToggle(!open())}>
        <Glyph name="layers" size={16} /> <strong>{patrol() ? 'Fleet orders' : 'Orders'}</strong>
        <b>{selected().length}</b>
        <Glyph name="down" size={13} />
      </button>
      <Show when={open()}>
        <div class="ao-body">
          <Show when={patrol()}>
            <button class="ao-fit" onClick={fit} title="Top down · Frame all units">
              <Glyph name="radar" size={15} /> Fit fleet
              <span>Top down</span>
            </button>
          </Show>
          <div class="ao-split ao-groups">
            <For each={['All', 'Ships', 'Fighters', 'Shuttles']}>
              {(name) => (
                <button
                  aria-label={'Select ' + name.toLowerCase()}
                  onClick={() =>
                    actions().select(
                      fleet()
                        .roster.filter((u) => name === 'All' || u.kind + 's' === name)
                        .map((u) => u.id),
                    )
                  }
                >
                  {name}
                </button>
              )}
            </For>
          </div>
          <div class="ao-deck">
            <Show when={patrol()}>
              <button
                aria-label="Launch fighter"
                disabled={!actions().hud().ammo.Wing}
                onClick={() => actions().deploy('eagles', false)}
              >
                <Glyph name="rocket" size={14} /> Fighter · {actions().hud().ammo.Wing}
              </button>
            </Show>
            <button
              aria-label={patrol() ? 'Launch shuttle' : undefined}
              disabled={!actions().hud().shuttles}
              onClick={() => actions().deploy('petrels', false)}
            >
              <Glyph name={patrol() ? 'ship' : 'rocket'} size={14} />
              {patrol() ? 'Shuttle' : 'Launch shuttle'} · {actions().hud().shuttles}
            </button>
            <Show when={actions().hud().deployed}>
              <button disabled={!canRecall()} onClick={() => actions().recall('selected')}>
                Recall selected
              </button>
              <button disabled={!fleet().roster.some((u) => u.deck && !u.returning)} onClick={() => actions().recall()}>
                Recall all
              </button>
            </Show>
          </div>
          <div class="ao-label">
            Allies <span>Δv left · m/s</span>
          </div>
          <For each={fleet().roster} keyed={false}>
            {(u) => (
              <div class="ao-row">
                <button
                  class="ao-unit"
                  aria-label={'Select ' + u().name}
                  aria-pressed={u().selected ? 'true' : 'false'}
                  title={
                    u().name +
                    ' · ' +
                    u().g +
                    ' g · ' +
                    u().action +
                    (u().cost !== undefined ? ' · Planned Δv ' + Math.round(u().cost!) + ' m/s' : '')
                  }
                  onClick={() => actions().select([u().id], true)}
                >
                  <Glyph name={u().kind === 'Fighter' ? 'rocket' : u().name === 'Aurora' ? 'flag' : 'ship'} size={15} />
                  <span>
                    {u().name}
                    <b>{Math.round(u().dv)}</b>
                    <small data-warning={!u().dv}>
                      {u().dv === 0 ? 'Drift · Δv spent' : u().eta ? 'Move · Δv ' + Math.round(u().cost!) : u().action}
                      <em>{readout(u())}</em>
                    </small>
                  </span>
                </button>
                <Show when={patrol()}>
                  <button
                    class="ao-follow"
                    aria-label={'Follow ' + u().name}
                    aria-pressed={actions().hud().focus.id === u().id ? 'true' : 'false'}
                    title={'Follow ' + u().name}
                    onClick={() => actions().focus(u().id, false, 'follow')}
                  >
                    <Glyph name="focus" size={15} />
                  </button>
                </Show>
              </div>
            )}
          </For>
          <Show when={moving()}>
            <p data-warning={late()}>{late() ? 'ETA exceeds hold time.' : 'Planned Δv · Time to arrival'}</p>
          </Show>
          <Show when={coasting()}>
            <p>Coast shows the offset from straight flight after 30 s under local gravity.</p>
          </Show>
          <div class="ao-label">Move formation</div>
          <div class="ao-split">
            <For each={['Screen', 'Line'] as const}>
              {(name) => (
                <button
                  aria-pressed={fleet().formation === name ? 'true' : 'false'}
                  onClick={() => actions().formation(name)}
                >
                  {name}
                </button>
              )}
            </For>
          </div>
          <p>
            {fleet().formation === 'Line'
              ? 'Move abreast. Arrive together.'
              : 'Fighters screen the flanks. Petrels trail the ships.'}
          </p>
          <div class="ao-split ao-actions">
            <button
              disabled={!commandable()}
              aria-pressed={actions().armed() === 'Move' ? 'true' : 'false'}
              onClick={() => arm('Move')}
            >
              <Glyph name="compass" size={14} />
              Move
            </button>
            <Show when={!patrol()}>
              <button
                disabled={!commandable() || selected().some((u) => u.kind === 'Shuttle')}
                title="Petrels are unarmed"
                aria-pressed={actions().armed() === 'Attack' ? 'true' : 'false'}
                onClick={() => arm('Attack')}
              >
                <Glyph name="focus" size={14} />
                Attack
              </button>
            </Show>
            <button
              disabled={!commandable()}
              title="Cut thrust and show 30 s of drift"
              onClick={() => actions().issue({ kind: 'Coast' })}
            >
              Coast
            </button>
            <button
              disabled={!commandable()}
              title="Resume autonomous flight"
              aria-label="Resume autonomous flight"
              onClick={() => actions().issue({ kind: 'Auto' })}
            >
              Auto
            </button>
          </div>
          <Show when={!actions().armed()}>
            <p class="ao-tip">
              {patrol()
                ? 'Right-click to move. Drag in Top down to select a group.'
                : 'Drag to select. Shift-click to toggle. Right-click to move or attack.'}
            </p>
          </Show>
          <Show when={!patrol() && fleet().warning}>
            <p data-warning role="status">
              {fleet().warning}
            </p>
          </Show>
          <button class="ao-field" aria-expanded={details() ? 'true' : 'false'} onClick={() => setDetails(!details())}>
            <Glyph name="orbit" size={15} />
            {field().name}
            <b>{field().gravity ? field().gravity.toFixed(2) + ' m/s²' : 'Drift'}</b>
            <Glyph name="down" size={12} />
          </button>
          <Show when={details()}>
            <Show when={field().gravity} fallback={<p>Inertial flight. No local gravity.</p>}>
              <p>
                {Math.round(field().altitude).toLocaleString('en-US')} km altitude · {field().speed.toFixed(2)} km/s{' '}
                {field().period ? ' · ' + (field().period / 3600).toFixed(2) + ' h orbit' : ''}
              </p>
              <p>Shared free fall. Only the difference in gravity changes relative motion.</p>
            </Show>
            <Show when={!patrol() && actions().localBody()}>
              <button class="ao-restart" onClick={() => actions().restart(true)}>
                Restart in {field().gravity ? 'open space' : actions().localBody() + ' orbit'}
              </button>
            </Show>
          </Show>
          <Show when={patrol()}>
            <button
              class="ao-end"
              disabled={!!actions().hud().deployed}
              title="End local maneuvers and return to voyage time"
              onClick={() => props.standDown?.()}
            >
              {actions().hud().deployed ? 'Recover craft to stand down' : 'Stand down'}
            </button>
          </Show>
        </div>
      </Show>
      <Show when={(patrol() || !open()) && fleet().warning}>
        <p class="ao-warning" role="status">
          {fleet().warning}
        </p>
      </Show>
      <Show when={actions().armed()}>
        <button class="ao-prompt" aria-label="Cancel order" onClick={() => actions().arm()}>
          {actions().armed() === 'Move' ? 'Pick a destination' : 'Pick a hostile'}
          <Glyph name="close" size={14} />
        </button>
      </Show>
    </aside>
  );
}
