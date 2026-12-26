import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { fighterGroups, priorities, threatClass, type Priority } from '~/engine/fighter-command';
import type { Instruction } from '~/engine/fleet-orders';
import { clock, km, metresPerSecond as speed } from '~/engine/vessel-battle';
import { AdmiralOrders } from './AdmiralOrders';
import { BattleIcon, contactClass } from './BattleIcon';
import type { createBattleControls } from './VesselBattle';
import './battle-bridge.css';

const stations = [
  { name: 'Helm', icon: 'compass', officer: 'Lt. Imani', duty: 'Ship handling' },
  { name: 'Navigation', icon: 'route', officer: 'Ens. Chen', duty: 'Course plot' },
  { name: 'Sensors', icon: 'radar', officer: 'Lt. Okafor', duty: 'Track watch' },
  { name: 'Tactical', icon: 'focus', officer: 'Cmdr. Reyes', duty: 'Fire control' },
  { name: 'CAC', icon: 'ship', officer: 'Lt. Park', duty: 'Combat air control' },
  { name: 'Comms', icon: 'layers', officer: 'Lt. Sato', duty: 'Fleet control' },
] as const;
type Controls = ReturnType<typeof createBattleControls>;
type Station = (typeof stations)[number]['name'];
type Group = 'solo' | 'pair' | 'squadron';

// The inspected track is shared across desks. Looking at a new contact
// never gives a ship new orders or transfers its weapons lock.
export function BattleBridge(props: {
  controls: Controls;
  overview: () => void;
  standDown?: () => void;
  battle?: () => void;
  expanded?: boolean;
  onExpand: (value: boolean) => void;
}) {
  const ops = () => props.controls;
  const hud = () => ops().hud();
  const fleet = () => hud().fleet!;
  const flag = () => hud().flagId;
  const [station, setStation] = createSignal<Station>('Sensors');
  const [full, setFull] = createSignal(false);
  const [visible, setVisible] = createSignal(true);
  const expanded = () => props.expanded ?? visible();
  const [category, setCategory] = createSignal<Priority>('Any');
  const [receipt, say] = createSignal('');
  const [priority, setPriority] = createSignal<Priority>('Ordnance');
  const [guard, setGuard] = createSignal<number>();
  const [pilot, setPilot] = createSignal<number>();
  const [group, setGroup] = createSignal<Group>('squadron');
  const [ships, setShips] = createSignal<number[]>();
  const friendlies = createMemo(() => fleet().roster.filter(u => u.kind === 'Ship'));
  const detail = () => stations.find(s => s.name === station())!;
  const contacts = createMemo(() => hud().contacts.filter(u => !u.friendly)
    .sort((a, b) => Number(b.held) - Number(a.held) || a.range - b.range));
  const threat = createMemo(() => {
    const id = ops().inspected() ?? ops().alert()?.[0] ?? hud().target?.id;
    return contacts().find(u => u.id === id) ?? contacts().find(u => u.held);
  });
  const filtered = createMemo(() => contacts().filter(u => category() === 'Any' || threatClass(u) === category()));
  const pilots = createMemo(() => fleet().roster.filter(u => u.kind === 'Fighter' && !u.returning));
  const lead = () => pilots().find(u => u.id === pilot()) ?? pilots()[0];
  const flight = createMemo(() => {
    const first = lead();
    return first ? fighterGroups(ops().game()!, first.id) : undefined;
  });
  const escorts = () => friendlies().filter(u => (ships() ?? [flag()]).includes(u.id)).map(u => u.id);
  const protectedShip = () => friendlies().find(u => u.id === (guard() ?? flag()));
  const which = () => flight()?.[group()].map(u => u.id) ?? [];
  const ready = () => hud().squadrons?.some(s => s.ready > 0);
  const toShip = () => fleet().roster.find(u => u.id === flag());
  const attackable = () => threat()?.held && threatClass(threat()!) !== 'Ordnance';
  const inspect = (id: number) => {
    ops().inspect(id);
    say('');
  };
  function filter(kind: Priority) {
    setCategory(kind);
    const first = contacts().find(u => kind === 'Any' || threatClass(u) === kind);
    if (first) inspect(first.id);
  }
  function change(name: Station) {
    setStation(name);
    say('');
  }
  function expand(value: boolean) {
    if (props.expanded === undefined) setVisible(value);
    else props.onExpand(value);
  }
  createEffect(() => ops().alert(), ids => {
    if (!ids?.length) return;
    change('Sensors');
    setVisible(true);
    setFull(false);
    setCategory('Any');
  });
  function send(ids: number[], order: Instruction) {
    const failure = ops().refusal(ids, order);
    if (failure || !ops().direct(ids, order)) return say(failure || 'Order unavailable');
    const target = 'target' in order && hud().contacts.find(u => u.id === order.target);
    say(order.kind + (target ? ' ' + target.name : '') + ' · ' + ids.length + (ids.length === 1 ? ' unit' : ' units'));
  }
  function intercept(ids: number[]) {
    const track = threat();
    if (track?.held) send(ids, { kind: 'Attack', target: track.id });
  }
  function defend(kind: 'Patrol' | 'Defend') {
    const ship = protectedShip();
    if (ship) send(which(), { kind, target: ship.id, priority: priority() });
  }
  function fly() {
    const game = ops().game()!;
    const to = game.get(threat()!.id);
    if (to && game.tracks.holds(to)) send([flag()], { kind: 'Move', point: [...game.tracks.estimate(to).position] });
  }
  function point() {
    ops().select([flag()]);
    ops().arm('Move');
    if (props.expanded !== undefined) expand(false);
  }
  return (
    <Show when={!full()} fallback={
      <AdmiralOrders controls={ops()} fit={props.overview} standDown={props.standDown} expanded={props.expanded} onExpand={props.onExpand} crew={() => setFull(false)} />
    }>
      <aside class="ad-orders bb-crew" aria-label="Bridge crew" data-open={expanded()} data-contact={!!ops().alert()}>
        <button class="ao-title" aria-expanded={expanded() ? 'true' : 'false'} onClick={() => expand(!expanded())}>
          <Glyph name="compass" size={16} /><strong>Bridge crew</strong>
          <Show when={contacts().length}><b>{contacts().length}</b></Show><Glyph name="down" size={14} />
        </button>
        <Show when={expanded()}>
          <div class="bb-body">
            <nav aria-label="Bridge stations">
              <For each={stations}>{item => (
                <button aria-pressed={station() === item.name ? 'true' : 'false'} title={item.duty} onClick={() => change(item.name)}>
                  <Glyph name={item.icon} size={15} />{item.name}
                </button>
              )}</For>
            </nav>
            <header><strong>{detail().officer}</strong><span>{detail().duty}</span></header>
            <Show when={station() !== 'Helm'}>
              <Show when={threat()} fallback={<p>Scanning · No hostile tracks</p>}>
                {track => (
                  <div class="bb-track">
                    <BattleIcon model={track().model} size={29} hostile />
                    <div><strong>{track().name}</strong> · {km(track().range)}
                      <small>{track().held ? contactClass(track()) + ' · ' + track().stage : 'Lost · last estimate'}</small>
                    </div>
                  </div>
                )}
              </Show>
              <Show when={station() !== 'Sensors' && contacts().length > 1}>
                <select aria-label="Threat" value={threat()?.id} onChange={e => inspect(+e.currentTarget.value)}>
                  <For each={contacts()} keyed={false}>{u => <option value={u().id}>{u().name} · {km(u().range)}</option>}</For>
                </select>
              </Show>
            </Show>
            <Show when={station() === 'Sensors'}>
              <div class="bb-split">
                <select aria-label="Filter tracks" value={category()} onChange={e => filter(e.currentTarget.value as Priority)}>
                  <For each={priorities}>{kind => <option value={kind}>{kind === 'Any' ? 'All tracks' : kind}</option>}</For>
                </select>
                <button disabled={!threat()} onClick={() => ops().focus(threat()!.id, false)}>Follow</button>
              </div>
              <Show when={category() !== 'Any' && !filtered().length}><p>No tracks in this class</p></Show>
              <div class="bb-list">
                <For each={filtered()} keyed={false}>{u => (
                  <button aria-pressed={threat()?.id === u().id ? 'true' : 'false'} onClick={() => inspect(u().id)}>
                    <BattleIcon model={u().model} size={19} hostile /><span>{u().name}</span><small>{u().held ? km(u().range) : 'Lost'}</small>
                  </button>
                )}</For>
              </div>
              <div class="bb-split">
                <For each={['link', 'silent', 'radar'] as const}>{mode => (
                  <button aria-pressed={hud().posture === mode ? 'true' : 'false'} onClick={() => { ops().select([flag()]); ops().posture(mode); }}>
                    {mode[0].toUpperCase() + mode.slice(1)}
                  </button>
                )}</For>
              </div>
              <p>{hud().posture === 'radar' ? 'Active search · Reveals our position' : hud().posture === 'silent' ? 'Emissions off · Passive watch' : 'Sharing tracks · Radar off'}</p>
            </Show>
            <Show when={station() === 'Helm'}>
              <p>{hud().flagship} · {toShip()?.action}<br />{speed(hud().velocity)} · Δv {speed(hud().deltaV)}</p>
              <button onClick={point}>Plot a move on chart</button>
              <div class="bb-split">
                <button onClick={() => send([flag()], { kind: 'Coast' })}>Coast</button>
                <button onClick={() => send([flag()], { kind: 'Hold' })}>Hold orbit</button>
              </div>
              <div class="bb-split">
                <button aria-pressed={toShip()?.evading ? 'true' : 'false'} onClick={() => { ops().select([flag()]); ops().order('Evade'); }}>Evade</button>
                <button onClick={() => send([flag()], { kind: 'Break off' })}>Break off</button>
              </div>
            </Show>
            <Show when={station() === 'Navigation'}>
              <p>{hud().flagship} · {toShip()?.action} {toShip()?.eta ? '· ETA ' + clock(toShip()!.eta!) : ''}</p>
              <button disabled={!threat()?.held} onClick={fly}>Go to track position</button>
              <div class="bb-split">
                <For each={['Easy', 'Hard'] as const}>{mode =>
                  <button aria-pressed={fleet().pace === mode ? 'true' : 'false'} onClick={() => ops().pace(mode)}>{mode} burn</button>
                }</For>
              </div>
              <button onClick={() => props.overview()}>Flagship overview</button>
              <Show when={hud().events[0]}>{event => <p>{event().text} · {clock(event().time - hud().time)}</p>}</Show>
            </Show>
            <Show when={station() === 'Tactical'}>
              <button disabled={!attackable()} onClick={() => { ops().select([flag()]); ops().lock(threat()!.id); }}>Lock for {hud().flagship}</button>
              <button disabled={!attackable()} onClick={() => intercept([flag()])}>Pursue and attack</button>
              <p>{hud().target ? 'Weapons lock · ' + hud().target!.name : 'No weapons lock'}</p>
              <div class="bb-split">
                <For each={['Missiles', 'Torpedoes'] as const}>{weapon =>
                  <button title={hud().blocked[weapon]} disabled={!hud().target || hud().target!.id !== threat()?.id || !!hud().blocked[weapon]} onClick={() => ops().order(weapon)}>
                    {weapon} · {hud().ammo[weapon]}
                  </button>
                }</For>
              </div>
            </Show>
            <Show when={station() === 'CAC'}>
              <Show when={hud().shared}>
                <div class="bb-split">
                  <button disabled={!ready()} onClick={() => ops().deploy('eagles', false)}>Launch flight</button>
                  <button disabled={!pilots().length} onClick={() => ops().recall('eagles')}>Recall all</button>
                </div>
              </Show>
              <Show when={lead()} fallback={<p>No fighters on station</p>}>
                <select aria-label="Flight lead" value={lead()?.id} onChange={e => setPilot(+e.currentTarget.value)}>
                  <For each={pilots()} keyed={false}>{u => <option value={u().id}>{u().name} · {u().action}</option>}</For>
                </select>
                <div class="bb-split">
                  <For each={['solo','pair','squadron'] as const}>{size =>
                    <button disabled={!flight()?.[size].length} aria-pressed={group() === size ? 'true' : 'false'} onClick={() => setGroup(size)}>
                      {size === 'solo' ? 'Solo' : size === 'pair' ? 'Pair' : 'Squadron'}
                    </button>
                  }</For>
                </div>
                <label>Protect
                  <select value={protectedShip()?.id ?? ''} onChange={e => setGuard(+e.currentTarget.value)}>
                    <Show when={!protectedShip()}><option value="" disabled>Choose ship</option></Show>
                    <For each={friendlies()} keyed={false}>{u => <option value={u().id}>{u().name}</option>}</For>
                  </select>
                </label>
                <label>Priority
                  <select value={priority()} onChange={e => setPriority(e.currentTarget.value as Priority)}>
                    <For each={priorities}>{kind => <option>{kind}</option>}</For>
                  </select>
                </label>
                <div class="bb-split">
                  <button disabled={!hud().fighting || !which().length || !protectedShip()} onClick={() => defend('Defend')}>Defend</button>
                  <button disabled={!hud().fighting || !which().length || !protectedShip()} onClick={() => defend('Patrol')}>Patrol</button>
                </div>
                <button disabled={!which().length || !threat()?.held} onClick={() => intercept(which())}>Intercept · {which().length} fighters</button>
              </Show>
            </Show>
            <Show when={station() === 'Comms'}>
              <div class="bb-list">
                <For each={friendlies()} keyed={false}>{u => (
                  <button aria-pressed={escorts().includes(u().id) ? 'true' : 'false'} onClick={() => {
                    const id = u().id;
                    setShips(escorts().includes(id) ? escorts().filter(x => x !== id) : [...escorts(), id]);
                  }}>
                    <BattleIcon model={u().model} size={22} /><span>{u().name}</span><small>{u().action}</small>
                  </button>
                )}</For>
              </div>
              <button onClick={() => setShips(friendlies().map(u => u.id))}>Select all ships</button>
              <div class="bb-split">
                <For each={['Screen', 'Line'] as const}>{shape =>
                  <button aria-pressed={fleet().formation === shape ? 'true' : 'false'} onClick={() => ops().formation(shape)}>{shape}</button>
                }</For>
              </div>
              <button disabled={!escorts().length || !attackable()} onClick={() => intercept(escorts())}>Attack · {escorts().length} selected</button>
              <button disabled={!escorts().some(id => id !== flag())} onClick={() => send(escorts().filter(id => id !== flag()), { kind: 'Form up' })}>Form on {hud().flagship}</button>
            </Show>
            <Show when={receipt() || fleet().warning}><p role="status">{receipt() || fleet().warning}</p></Show>
            <Show when={props.battle}>
              <button onClick={() => props.battle?.()}>Battle stations</button>
              <button onClick={() => props.standDown?.()}>Stand down</button>
            </Show>
            <button class="bb-orders" onClick={() => setFull(true)}>Full fleet orders <Glyph name="right" size={13} /></button>
          </div>
        </Show>
      </aside>
    </Show>
  );
}
