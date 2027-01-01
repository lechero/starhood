import { For, Show, createMemo, createSignal, onSettled } from 'solid-js';
import { metresPerSecond as speed } from '~/engine/vessel-battle';
import { byTouch, type Instruction } from '~/engine/fleet-orders';
import { Glyph } from '~/components/ui/icons';
import { clock } from '~/engine/vessel-battle';
import { useDeckWord } from './deck-words';
import type { createBattleControls } from './VesselBattle';
import { BattleIcon } from './BattleIcon';

type Controls = ReturnType<typeof createBattleControls>;
type Row = NonNullable<ReturnType<Controls['hud']>['fleet']>['roster'][number];
type Squadron = NonNullable<ReturnType<Controls['hud']>['squadrons']>[number];

export function ReconOrders(props: { controls: Controls; close: () => void }) {
  const ops = () => props.controls;
  const hud = () => ops().hud();
  const drones = createMemo(() => hud().fleet!.roster.filter(u => u.kind === 'Scout' || u.kind === 'Sensor'));
  const current = createMemo(() => drones().find(u => u.selected));
  function point(mode: 'Scout' | 'Sensor' | 'Patrol' | 'Move' | 'Shadow') {
    ops().arm(mode === 'Shadow' ? 'Attack' : 'Move', mode === 'Move' || mode === 'Shadow' ? undefined : mode);
    props.close();
  }
  return (
    <Show when={!ops().remote()}>
      <section class="ao-recon" aria-label="Reconnaissance">
        <div class="ao-label">Recon <span>{hud().recon} aboard · {drones().length} out</span></div>
        <div class="ao-split">
          <button disabled={!hud().recon} onClick={() => point('Scout')} title="Fast scout · Radar on in flight">
            <Glyph name="compass" size={14} /> Scout
          </button>
          <button disabled={!hud().recon} onClick={() => point('Sensor')} title="Longer radar reach · Passive until on station">
            <Glyph name="radar" size={14} /> Sensor
          </button>
        </div>
        <Show when={!hud().recon && !drones().length}><p>Build recon drones in Industry.</p></Show>
        <Show when={drones().length}>
          <div class="ao-pickets">
            <For each={drones()} keyed={false}>{u =>
              <button aria-pressed={u().selected ? 'true' : 'false'} onClick={() => ops().select([u().id])}>
                <span>{u().name}</span><span>{u().linked ? u().action : 'Link lost'}</span>
              </button>
            }</For>
          </div>
        </Show>
        <Show when={current()}>{u => (
          <>
            <p>{u().name} · {u().posture === 'radar' ? 'Radar' : 'Passive'} · Δv {speed(u().dv)}
              {u().eta ? ' · ' + clock(u().eta!) : ''}</p>
            <div class="ao-split">
              <button onClick={() => point('Move')}>Move</button>
              <button onClick={() => point('Patrol')}>Patrol</button>
              <button disabled={!hud().raiders} onClick={() => point('Shadow')}>Shadow</button>
            </div>
            <div class="ao-split">
              <button onClick={() => ops().issue({ kind: 'Hold' })}>Hold</button>
              <button onClick={() => ops().issue({ kind: 'Form up' })}>Recall</button>
            </div>
          </>
        )}</Show>
      </section>
    </Show>
  );
}

export function OrderPrompt(props: { controls: Controls }) {
  return <Show when={props.controls.armed()}>
    <button class="ao-prompt" aria-label="Cancel order" onClick={() => props.controls.arm()}>
      {props.controls.draft()?.said && !props.controls.hud().patrolling ? 'Cancel order' :
        props.controls.draft()?.said ?? props.controls.prompt()} <Glyph name="close" size={14} />
    </button>
  </Show>;
}

function readout(unit: Row) {
  if (unit.drift !== undefined) return unit.drift.toFixed(2) + ' m';
  if (!unit.dv) return '';
  return unit.eta ? clock(Math.ceil(unit.eta)) : unit.g + ' g';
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

const orderNotes: Record<'Hold' | 'Form up' | 'Break off', Instruction['kind'] | string> = {
  Hold: 'One burn into a round orbit where she is',
  'Form up': 'Join the flagship and keep station on her',
  'Break off': 'Burn away, behind the world if she can',
};
const postures = [
  { posture: 'link', name: 'Link', note: 'Fleet link on, radar off. Heard within 9,000 km' },
  { posture: 'silent', name: 'Silent', note: 'Radiators shut and nothing sent. Hard to find while she coasts' },
  { posture: 'radar', name: 'Radar', note: 'Search radar on. Exact ranges, and heard 90,000 km away' },
] as const;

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
          (props.unit.cost !== undefined ? ' · Planned Δv ' + speed(props.unit.cost) : '') +
          (props.unit.exit ? ' · Needs ' + speed(props.unit.exit) + ' to leave' : '')
        }
        onClick={(event) => props.controls.select([props.unit.id], props.patrol || props.unit.kind !== 'Fighter' || event.shiftKey)}
      >
        <BattleIcon model={props.unit.model} size={24} />
        <span>
          {props.unit.name}
          <b data-warning={!!props.unit.exit && props.unit.dv < props.unit.exit}>{speed(props.unit.dv)}</b>
          <small data-warning={!props.unit.dv}>
            {props.unit.dv === 0
              ? 'Drift · Δv spent'
              : props.unit.eta
                ? props.unit.action + (props.unit.leg ? (props.unit.leg.burning ? ' · Burning' : ' · Coasting') : '')
                : props.unit.action}
            {props.unit.evading ? ' · Evading' : ''}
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
  crew?: () => void;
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
  const singles = createMemo(() => fleet().roster.filter((unit) => unit.squadron === undefined && unit.linked === undefined));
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
  const commandable = () => selected().length > 0 && !selected().some((u) => u.returning);
  const onTarget = (): Instruction | undefined => {
    const target = actions().hud().target;
    return target && { kind: 'Attack', target: target.id };
  };
  // A mouse that rests on an order, or a key that lands on it, shows what it
  // costs. A finger has to ask first: the second tap gives the order.
  function look(order: Instruction | undefined, event: PointerEvent | FocusEvent) {
    const touch = 'pointerType' in event && event.pointerType === 'touch';
    const passing = event.type === 'focus' && !(event.currentTarget as Element).matches(':focus-visible');
    if (order && commandable() && !touch && !passing) actions().quote(order);
  }
  function leave(event: PointerEvent) {
    if (event.pointerType !== 'touch') actions().quote();
  }
  function give(order: Instruction, event: MouseEvent) {
    if (byTouch(event) && !actions().asked(order)) return actions().ask(order, 'Tap again');
    actions().issue(order);
  }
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
  useDeckWord('orders', open);
  return (
    <aside aria-label="Fleet orders" class="ad-orders" data-open={open()}>
      <button class="ao-title" aria-expanded={open() ? 'true' : 'false'} onClick={() => expand(!open())}>
        <Glyph name="layers" size={16} /> <strong>{patrol() ? 'Fleet orders' : 'Orders'}</strong>
        <b>{selected().length}</b>
        <Glyph name="down" size={13} />
      </button>
      <Show when={open()}>
        <div class="ao-body">
          <Show when={props.crew}>
            <button class="ao-fit" onClick={() => props.crew?.()}><Glyph name="left" size={14} /> Bridge crew</button>
          </Show>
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
                          .roster.filter((u) => !u.returning && u.linked === undefined && (name === 'All' || u.kind + 's' === name))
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
          <ReconOrders controls={actions()} close={() => { if (compact()) expand(false); }} />
          <Show when={actions().hud().squadrons}>
            <div class="ao-label">
              Squadrons <span>Fit to launch</span>
            </div>
            <For each={actions().hud().squadrons} keyed={false}>
              {(sq) => {
                const members = () => fleet().roster.filter((unit) => unit.squadron === sq().index);
                const available = () => members().filter((u) => !u.returning);
                const allSelected = () => available().length > 0 && available().every((u) => u.selected);
                function toggleSquadron() {
                  // Add the missing seats to a partial selection. Toggle the whole
                  // squadron off only when all available pilots were selected.
                  const clear = allSelected();
                  const changes = members().filter((u) => (u.returning || clear ? u.selected : !u.selected));
                  actions().select(changes.map((u) => u.id), true);
                }
                const lead = () => members()[0];
                return (
                  <div class="ao-squadron">
                    <div class="ao-row">
                      <button
                        class="ao-unit"
                        aria-label={'Select ' + sq().name}
                        aria-pressed={allSelected() ? 'true' : 'false'}
                        disabled={!available().length}
                        title={sq().name + ' · ' + muster(sq())}
                        onClick={toggleSquadron}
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
              <button onClick={() => actions().select(singles().filter((u) => !u.returning).map((u) => u.id))}>Select all</button>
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
            <p>Time to arrival. Ships sent together arrive together.</p>
          </Show>
          <Show when={coasting()}>
            <p>Coast shows the offset from straight flight after 30 s under local gravity.</p>
          </Show>
          <Show when={!selected().some(u => u.linked !== undefined)}>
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
                onPointerEnter={(e) => look(onTarget(), e)}
                onFocus={(e) => look(onTarget(), e)}
                onPointerLeave={(e) => leave(e)}
                onClick={() => arm('Attack')}
              >
                <Glyph name="focus" size={14} />
                Attack
              </button>
              <Show when={actions().hud().target}>
                {(target) => (
                  <button
                    disabled={!commandable() || selected().some((u) => u.kind === 'Shuttle')}
                    aria-label={'Attack ' + target().name}
                    title={'Close on ' + target().name + ' at ' + props.controls.distance(target().range) + ' and match her speed'}
                    onPointerEnter={(e) => look(onTarget(), e)}
                    onFocus={(e) => look(onTarget(), e)}
                    onPointerLeave={(e) => leave(e)}
                    onClick={(e) => give({ kind: 'Attack', target: target().id }, e)}
                  >
                    → {target().name}
                  </button>
                )}
              </Show>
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
          <Show when={selected().some((u) => u.kind === 'Ship')}>
            <div class="ao-split ao-actions">
              <For each={['Hold', 'Form up', 'Break off'] as const}>
                {(kind) => (
                  <Show when={kind !== 'Break off' || !patrol()}>
                    <button
                      disabled={!commandable()}
                      title={orderNotes[kind]}
                      onPointerEnter={(e) => look({ kind }, e)}
                      onFocus={(e) => look({ kind }, e)}
                      onPointerLeave={(e) => leave(e)}
                      onClick={(e) => give({ kind }, e)}
                    >
                      {kind}
                    </button>
                  </Show>
                )}
              </For>
            </div>
            <div class="ao-label">
              Burn <span>Time against Δv</span>
            </div>
            <div class="ao-split">
              <For each={['Easy', 'Hard'] as const}>
                {(pace) => (
                  <button
                    aria-pressed={fleet().pace === pace ? 'true' : 'false'}
                    title={pace === 'Easy' ? 'Spend at most 8 km/s on an order' : 'As fast as the Δv allows'}
                    onClick={() => actions().pace(pace)}
                  >
                    {pace}
                  </button>
                )}
              </For>
            </div>
            <div class="ao-label">
              Emissions <span>What gives her away</span>
            </div>
            <div class="ao-split">
              <For each={postures}>
                {(item) => (
                  <button
                    aria-pressed={
                      selected()
                        .filter((u) => u.kind === 'Ship')
                        .every((u) => (u.posture ?? 'link') === item.posture)
                        ? 'true'
                        : 'false'
                    }
                    title={item.note}
                    onClick={() => actions().posture(item.posture)}
                  >
                    {item.name}
                  </button>
                )}
              </For>
            </div>
          </Show>
          </Show>
          <Show when={actions().draft()}>
            {(draft) => (
              <div class="ao-quote" role="status" data-warning={!!draft().blocked}>
                <strong>{draft().order.kind}</strong>
                <Show when={!draft().blocked} fallback={<p>{draft().blocked}</p>}>
                  <For each={draft().rows} keyed={false}>
                    {(row) => (
                      <p>
                        {row().name}
                        <Show when={row().dv} fallback=" · No burn needed">
                          {' · '}
                          {clock(row().seconds ?? 0)} · Δv {speed(row().dv!)} · {speed(row().left ?? 0)} left
                          {draft().order.kind === 'Attack' &&
                            ((row().closing ?? 0) > 1 ? ' · arrives at ' + speed(row().closing!) : ' · speeds matched')}
                          <Show when={(row().left ?? 0) < (row().exit ?? 0)}>
                            <em> · Not enough to leave after</em>
                          </Show>
                        </Show>
                      </p>
                    )}
                  </For>
                </Show>
              </div>
            )}
          </Show>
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
      <OrderPrompt controls={actions()} />
    </aside>
  );
}
