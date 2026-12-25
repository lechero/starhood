import { For, Show, createMemo, createSignal, onSettled } from 'solid-js';
import { battleLimit } from '~/engine/vessel-battle';
import { Glyph } from '~/components/ui/icons';
import type { createBattleControls } from './VesselBattle';
import './admiral-orders.css';

type Controls = ReturnType<typeof createBattleControls>;
type Row = NonNullable<ReturnType<Controls['hud']>['fleet']>['roster'][number];
type Squadron = NonNullable<ReturnType<Controls['hud']>['squadrons']>[number];

function readout(unit: Row) {
  if (unit.drift !== undefined) return unit.drift.toFixed(2) + ' m';
  if (!unit.dv) return '';
  return unit.eta ? Math.ceil(unit.eta) + ' s' : unit.g + ' g';
}
// One line for a squadron: where she is, and how many of her.
function muster(sq: Squadron) {
  if (!sq.out) {
    const gone = sq.lost ? ' · ' + sq.lost + ' lost' : '';
    return sq.stage === 'Ready' ? 'Aboard' + gone : sq.stage === 'Lost' ? 'Lost' : 'Refuel at berth' + gone;
  }
  return (
    sq.stage +
    ' · ' +
    sq.out +
    ' out' +
    (sq.returning && sq.returning < sq.out ? ' · ' + sq.returning + ' inbound' : '') +
    (sq.lost ? ' · ' + sq.lost + ' lost' : '')
  );
}

// A ship, a Petrel or one fighter of an opened squadron.
function UnitRow(props: { unit: Row; controls: Controls; patrol: boolean; following: boolean }) {
  return (
    <div class="ao-row">
      <button
        class="ao-unit"
        aria-label={'Select ' + props.unit.name}
        aria-pressed={props.unit.selected ? 'true' : 'false'}
        title={
          props.unit.name +
          ' · ' +
          props.unit.g +
          ' g · ' +
          props.unit.action +
          (props.unit.cost !== undefined ? ' · Planned Δv ' + Math.round(props.unit.cost) + ' m/s' : '')
        }
        onClick={(event) => props.controls.select([props.unit.id], props.patrol || props.unit.kind !== 'Fighter' || event.shiftKey)}
      >
        <Glyph
          name={props.unit.kind === 'Fighter' ? 'rocket' : props.unit.name === 'Aurora' ? 'flag' : 'ship'}
          size={15}
        />
        <span>
          {props.unit.name}
          <b>{Math.round(props.unit.dv)}</b>
          <small data-warning={!props.unit.dv}>
            {props.unit.dv === 0
              ? 'Drift · Δv spent'
              : props.unit.eta
                ? 'Move · Δv ' + Math.round(props.unit.cost!)
                : props.unit.action}
            <em>{readout(props.unit)}</em>
          </small>
        </span>
      </button>
      <Show when={props.patrol}>
        <button
          class="ao-follow"
          aria-label={'Follow ' + props.unit.name}
          aria-pressed={props.following ? 'true' : 'false'}
          title={'Follow ' + props.unit.name}
          onClick={() => props.controls.focus(props.unit.id, false, 'follow')}
        >
          <Glyph name="focus" size={15} />
        </button>
      </Show>
    </div>
  );
}

export function AdmiralOrders(props: {
  controls: ReturnType<typeof createBattleControls>;
  local?: boolean;
  fit?: () => void;
  standDown?: () => void;
  expanded?: boolean;
  onExpand?: (open: boolean) => void;
}) {
  const actions = () => props.controls;
  const patrol = () => actions().patrol();
  const remote = () => !!actions().remote();
  const fleet = () => actions().hud().fleet!;
  const field = () => fleet().field;
  const selected = createMemo(() => fleet().roster.filter((unit) => unit.selected));
  // Fighters are listed under their squadron, so forty-eight of them stay four rows.
  const singles = createMemo(() => fleet().roster.filter((unit) => unit.squadron === undefined));
  const [opened, setOpened] = createSignal<number>();
  const recovery = () => actions().hud().recovery;
  const landing = () => {
    const r = recovery();
    if (!r?.pattern) return r?.spots.length ? 'Striking below · ' + r.spots.length + ' on the apron' : '';
    const ways = r.combat ? 'Combat recovery · Lock doors down' : r.apron ? 'Lifts and apron' : 'Lifts';
    return r.hold ?? 'Recovering ' + r.pattern + ' · ' + ways;
  };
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
    !patrol() &&
    !actions().hud().closing &&
    selected().some((unit) => unit.eta && unit.eta + actions().hud().elapsed > battleLimit);
  const commandable = () => selected().length > 0 && !selected().some((u) => u.returning);
  const canRecall = () => selected().some((u) => u.deck && !u.returning);
  const coasting = () => selected().some((unit) => unit.drift !== undefined);
  const moving = () => selected().some((unit) => unit.eta);
  const open = () => props.expanded ?? toggle() ?? (patrol() || !compact());
  function expand(value: boolean) {
    if (props.expanded === undefined) setToggle(value);
    else props.onExpand?.(value);
  }
  function fit() {
    props.fit?.();
    if (matchMedia('(max-width: 700px)').matches) expand(false);
  }
  function arm(kind: 'Move' | 'Attack') {
    const next = actions().armed() === kind ? undefined : kind;
    if (next && patrol() && !props.local) props.fit?.();
    actions().arm(next);
    if (next && (patrol() ? matchMedia('(max-width: 700px)').matches : compact())) expand(false);
  }
  return (
    <aside aria-label="Fleet orders" class="ad-orders" data-open={open()}>
      <button class="ao-title" aria-expanded={open() ? 'true' : 'false'} onClick={() => expand(!open())}>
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
          <Show when={!remote()}>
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
                  aria-label="Launch squadron"
                  title="Launch the next ready squadron"
                  disabled={!actions().hud().ammo.Wing}
                  onClick={() => actions().deploy('eagles')}
                >
                  <Glyph name="rocket" size={14} /> Squadron · {actions().hud().ammo.Wing}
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
                <button
                  disabled={!fleet().roster.some((u) => u.deck && !u.returning)}
                  onClick={() => actions().recall()}
                >
                  Recall all
                </button>
              </Show>
            </div>
          </Show>
          <Show when={actions().hud().squadrons}>
            <div class="ao-label">
              Squadrons <span>Fit to launch</span>
            </div>
            <For each={actions().hud().squadrons} keyed={false}>
              {(sq) => {
                const members = () => fleet().roster.filter((unit) => unit.squadron === sq().index);
                const lead = () => members()[0];
                return (
                  <div class="ao-squadron">
                    <div class="ao-row">
                      <button
                        class="ao-unit"
                        aria-label={'Select ' + sq().name}
                        aria-pressed={members().length && members().every((u) => u.selected) ? 'true' : 'false'}
                        disabled={!members().length}
                        title={sq().name + ' · ' + muster(sq())}
                        onClick={() =>
                          actions().select(
                            members().map((u) => u.id),
                            true,
                          )
                        }
                      >
                        <Glyph name="rocket" size={15} />
                        <span>
                          {sq().call}
                          <b>
                            {sq().ready}/{sq().total}
                          </b>
                          <small data-warning={sq().stage === 'Refuel' || sq().stage === 'Lost'}>
                            {muster(sq())}
                            <em>{sq().fuel === undefined ? '' : Math.round(sq().fuel!)}</em>
                          </small>
                        </span>
                      </button>
                      <Show when={members().length}>
                        <button
                          class="ao-follow"
                          aria-label={(opened() === sq().index ? 'Hide ' : 'List ') + sq().name}
                          aria-expanded={opened() === sq().index ? 'true' : 'false'}
                          title={'Fighters of ' + sq().name}
                          onClick={() => setOpened(opened() === sq().index ? undefined : sq().index)}
                        >
                          <Glyph name="down" size={13} />
                        </button>
                      </Show>
                    </div>
                    <div class="ao-split ao-wing">
                      <button
                        aria-label={'Launch ' + sq().name}
                        title={'Launch every ready fighter of ' + sq().name}
                        disabled={!sq().ready}
                        onClick={() => actions().deploy('eagles', true, sq().index)}
                      >
                        Launch {sq().ready || ''}
                      </button>
                      <button
                        aria-label={'Launch a flight of ' + sq().name}
                        title="Launch her next flight of four"
                        disabled={!sq().ready}
                        onClick={() => actions().deploy('eagles', false, sq().index)}
                      >
                        Flight
                      </button>
                      <button
                        aria-label={'Recall ' + sq().name}
                        disabled={sq().out === sq().returning}
                        onClick={() => actions().recall({ squadron: sq().index })}
                      >
                        Recall
                      </button>
                    </div>
                    <Show when={opened() === sq().index}>
                      <For each={members()} keyed={false}>
                        {(u) => (
                          <UnitRow
                            unit={u()}
                            controls={actions()}
                            patrol={patrol()}
                            following={actions().hud().focus.id === u().id}
                          />
                        )}
                      </For>
                    </Show>
                    <Show when={patrol() && lead() && opened() !== sq().index}>
                      <button
                        class="ao-lead"
                        aria-label={'Follow ' + sq().name}
                        aria-pressed={members().some((u) => u.id === actions().hud().focus.id) ? 'true' : 'false'}
                        onClick={() => actions().focus(lead().id, false, 'follow')}
                      >
                        <Glyph name="focus" size={13} /> Follow {lead().name}
                      </button>
                    </Show>
                  </div>
                );
              }}
            </For>
            <Show when={landing()}>
              <p class="ao-landing" data-warning={!!recovery()?.hold} role="status">
                {landing()}
              </p>
            </Show>
            <For each={recovery()?.spots ?? []}>{(line) => <p class="ao-landing">{line}</p>}</For>
          </Show>
          <Show when={remote() && singles().length > 1}>
            <div class="ao-split ao-fleet">
              <button onClick={() => actions().select(singles().map((unit) => unit.id))}>Select all</button>
              <button onClick={() => actions().select([])}>Clear</button>
            </div>
          </Show>
          <div class="ao-label">
            {remote() ? 'Interceptors' : 'Allies'} <span>Δv left · m/s</span>
          </div>
          <For each={singles()} keyed={false}>
            {(u) => (
              <UnitRow
                unit={u()}
                controls={actions()}
                patrol={patrol()}
                following={actions().hud().focus.id === u().id}
              />
            )}
          </For>
          <Show when={moving()}>
            <p data-warning={late()}>{late() ? 'ETA exceeds hold time.' : 'Planned Δv · Time to arrival'}</p>
          </Show>
          <Show when={coasting()}>
            <p>Coast shows the offset from straight flight after 30 s under local gravity.</p>
          </Show>
          <Show when={!remote() || selected().length > 1}>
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
            <Show when={!remote()}>
              <p>
                {fleet().formation === 'Line'
                  ? 'Move abreast. Arrive together.'
                  : 'Fighters screen the flanks. Petrels trail the ships.'}
              </p>
            </Show>
          </Show>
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
          <Show when={!actions().armed() && !remote()}>
            <p class="ao-tip">
              {patrol()
                ? 'Right-click to move. Burns change your orbit. Coast to cut thrust.'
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
            <Show when={field().gravity} fallback={<p>Deep space · Coasting under system gravity.</p>}>
              <p>
                {Math.round(field().altitude).toLocaleString('en-US')} km altitude · {field().speed.toFixed(2)} km/s{' '}
                {field().period ? ' · ' + (field().period / 3600).toFixed(2) + ' h orbit' : ''}
              </p>
              <p>
                {selected().length === 1 ? selected()[0].name : actions().hud().flagship} · Burns change the orbit and
                spend Δv.
              </p>
            </Show>
          </Show>
          <Show when={patrol()}>
            <button
              class="ao-end"
              disabled={!!actions().hud().deployed}
              title="Return to voyage time and coast from the current orbit"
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
