import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { fighterGroups, priorities, selectedFlight, threatClass, type Priority } from '~/engine/fighter-command';
import type { Instruction } from '~/engine/fleet-orders';
import { clock, isRound, metresPerSecond as speed } from '~/engine/vessel-battle';
import { useDeckWord } from './deck-words';
import { AdmiralOrders, ReconOrders, OrderPrompt } from './AdmiralOrders';
import { BattleIcon, contactClass } from './BattleIcon';
import type { createBattleControls } from './VesselBattle';

const stations = [
  { name: 'Helm', label: 'Helm', color: '#ffca80', icon: 'compass', officer: 'Lt. Imani', duty: 'Ship handling' },
  { name: 'Navigation', label: 'Nav', color: '#8ac3ff', icon: 'route', officer: 'Ens. Chen', duty: 'Course plot' },
  { name: 'Sensors', label: 'Sensors', color: '#67eac6', icon: 'radar', officer: 'Lt. Okafor', duty: 'Track watch' },
  { name: 'Tactical', label: 'Tactical', color: '#ff907d', icon: 'focus', officer: 'Cmdr. Reyes', duty: 'Fire control' },
  { name: 'CAC', label: 'Air wing', color: '#c4a4ff', icon: 'ship', officer: 'Lt. Park', duty: 'Combat air control' },
  { name: 'Comms', label: 'Fleet', color: '#80dcff', icon: 'layers', officer: 'Lt. Sato', duty: 'Fleet control' },
] as const;
type Controls = ReturnType<typeof createBattleControls>;
type Station = (typeof stations)[number]['name'];
type Group = 'solo' | 'pair' | 'squadron';

// A new exercise may reuse every pilot ID. A clock tick or a visit to
// another station, on the other hand, must leave an unsent order alone.
export function createFlightDraft(ops: () => Controls) {
  const assignment = createMemo(
    () => {
      ops().hud();
      const game = ops().game();
      return { game, flight: game && selectedFlight(game) };
    },
    {
      equals: (a, b) =>
        a?.game === b.game &&
        a?.flight?.lead === b.flight?.lead &&
        a?.flight?.size === b.flight?.size &&
        a?.flight?.guard === b.flight?.guard,
    },
  );
  const assigned = () => assignment().flight;
  const [pilot, setPilot] = createSignal(() => assigned()?.lead.id);
  const [group, setGroup] = createSignal<Group>(() => assigned()?.size ?? 'squadron');
  const [guard, setGuard] = createSignal(() => assigned()?.guard?.target);
  const [priority, setPriority] = createSignal<Priority>(() => assigned()?.guard?.priority ?? 'Ordnance');
  return { pilot, setPilot, group, setGroup, guard, setGuard, priority, setPriority };
}

// The inspected track is shared across desks. Looking at a new contact
// never gives a ship new orders or transfers its weapons lock.
export function BattleBridge(props: {
  controls: Controls;
  station?: Station;
  close?: () => void;
  /** Open the air plot. */
  air: () => void;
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
  // Only a new hull briefing resets the desk. Acknowledging an alert or
  // receiving a guided-fire warning keeps the captain's current choices.
  const report = createMemo<number[] | undefined>(previous => ops().briefing() ?? previous);
  const [station, setStation] = createSignal<Station>(() => report() ? 'Sensors' : props.station ?? 'Sensors');
  const perReport = <T,>(initial: T) => createSignal<T>(() => {
    report();
    return initial;
  });
  const [full, setFull] = perReport(false);
  const [visible, setVisible] = perReport(true);
  const expanded = () => props.expanded ?? visible();
  const [category, setCategory] = perReport<Priority>('Any');
  const [receipt, say] = perReport('');
  const [intercepting, setIntercepting] = createSignal(false);
  const { pilot, setPilot, group, setGroup, guard, setGuard, priority, setPriority } = createFlightDraft(ops);
  const [ships, setShips] = createSignal<number[]>();
  const friendlies = createMemo(() => fleet().roster.filter(u => u.kind === 'Ship'));
  const detail = () => stations.find(s => s.name === station())!;
  const contacts = createMemo(() => hud().contacts.filter(u => !u.friendly)
    .sort((a, b) => Number(b.held) - Number(a.held) || a.range - b.range));
  // Keep the full set of individual rounds in All tracks. At a station
  // represent each stream by its next arrival, or the round being inspected.
  const streams = createMemo(() => {
    const chosen = ops().inspected();
    const leads = new Map<number, string>();
    for (const f of hud().incoming) {
      const id = chosen !== undefined && f.ids.includes(chosen) ? chosen : f.id;
      leads.set(id, f.label);
    }
    return leads;
  });
  const plotted = createMemo(() => contacts().filter(u => !isRound(u) || streams().has(u.id) ||
    u.id === ops().inspected() || (u.held && !u.target)));
  const covers = createMemo(() => {
    const rows = new Map<number, { name: string; count: number; eta?: number }>();
    for (const f of hud().incoming) {
      if (f.kind === 'Slug' || !friendlies().some(u => u.id === f.target)) continue;
      const row = rows.get(f.target);
      if (row) row.count += f.ids.length;
      else rows.set(f.target, { name: f.name, count: f.ids.length, eta: f.eta });
    }
    return [...rows].map(([id, row]) => ({ id, ...row }));
  });
  function cover(id: number) {
    change('CAC');
    setGuard(id);
    setPriority('Ordnance');
  }
  // Inspecting a round on Sensors must not turn it into a ship's attack order.
  const filtered = createMemo(() => plotted().filter(u => {
    switch (station()) {
      case 'Sensors': return category() === 'Any' || threatClass(u) === category();
      case 'CAC': return u.held && u.kind !== 'Slug';
      case 'Navigation': return u.held;
      default: return u.held && !isRound(u);
    }
  }));
  const threat = createMemo(() => {
    const id = ops().inspected() ?? ops().briefing()?.[0];
    return filtered().find(u => u.id === id) ?? filtered().find(u => u.id === hud().target?.id) ?? filtered()[0];
  });
  const distance = (m: number) => ops().distance(m);
  const pilots = createMemo(() => fleet().roster.filter(u => u.kind === 'Fighter' && !u.returning));
  const lead = () => pilots().find(u => u.id === pilot()) ?? pilots()[0];
  const flight = createMemo(() => {
    const first = lead();
    return first ? fighterGroups(ops().game()!, first.id) : undefined;
  });
  const escorts = () => friendlies().filter(u => (ships() ?? [flag()]).includes(u.id)).map(u => u.id);
  const objective = () => friendlies().find(u => u.name === hud().protect);
  const protectedShip = () => friendlies().find(u => u.id === (guard() ?? objective()?.id ?? flag()));
  const inbound = () => covers().find(row => row.id === protectedShip()?.id);
  // The chosen group is a pending selection. Its lead's current order
  // is independent until the captain explicitly sends a new one.
  const which = () => flight()?.[group()].map(u => u.id) ?? [];
  const ready = () => hud().squadrons?.some(s => s.ready > 0);
  const toShip = () => fleet().roster.find(u => u.id === flag());
  const attackable = () => threat()?.held && threatClass(threat()!) !== 'Ordnance';
  const attackBlock = createMemo(() => {
    const track = threat();
    if (!expanded() || !track?.held || full()) return '';
    switch (station()) {
      case 'CAC': return intercepting() ? ops().attackBlock(which(), track.id) : '';
      case 'Tactical': return ops().attackBlock(hud().gunnerIds, track.id);
      case 'Comms': return ops().attackBlock(escorts(), track.id);
      default: return '';
    }
  });
  const solution = createMemo(() => {
    const target = hud().target;
    if (!target || station() !== 'Tactical' || threat()?.id !== target.id) return;
    const { quotes, ready, time } = hud();
    const weapons = (['Slugs', 'Missiles', 'Torpedoes', 'Drones'] as const)
      .filter(key => quotes[key] && ready[key] <= time)
      .sort((a, b) => quotes[b]!.chance - quotes[a]!.chance || quotes[a]!.seconds - quotes[b]!.seconds);
    const key = weapons[0];
    if (!key) return;
    const quote = quotes[key]!;
    return { name: key === 'Slugs' ? hud().gun : key, hits: Math.round(quote.chance * quote.count), time: clock(quote.seconds) };
  });
  const inspect = (id: number) => {
    ops().inspect(id);
    say('');
  };
  function filter(kind: Priority) {
    setCategory(kind);
    const first = plotted().find(u => kind === 'Any' || threatClass(u) === kind);
    if (first) inspect(first.id);
  }
  function change(name: Station) {
    setStation(name);
    if (name === 'CAC') setIntercepting(false);
    say('');
  }
  function expand(value: boolean) {
    if (props.expanded === undefined) setVisible(value);
    else props.onExpand(value);
  }
  // A new drill can reuse the same numeric hull and flight IDs.
  createEffect(() => hud() && ops().game(), (game, previous) => {
    if (game === previous) return;
    setShips(undefined);
    say('');
    setIntercepting(false);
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
  // The list of all orders says it itself.
  useDeckWord('orders', () => !full() && expanded());
  return (
    <Show when={!full()} fallback={
      <AdmiralOrders controls={ops()} fit={props.overview} standDown={props.standDown} expanded={props.expanded} onExpand={props.onExpand} crew={() => setFull(false)} />
    }>
      <aside class="ad-orders bb-crew" aria-label="Bridge crew" data-open={expanded()} data-contact={!!ops().alert()}>
        <Show when={props.close}>
          <button class="bb-close" aria-label="Close bridge crew" onClick={() => props.close?.()}><Glyph name="close" /></button>
        </Show>
        <button class="ao-title" aria-expanded={expanded() ? 'true' : 'false'} onClick={() => expand(!expanded())}>
          <Glyph name="compass" size={16} /><strong>Bridge crew</strong>
          <Show when={plotted().length}><b title="Hostile tracks and salvos">{plotted().length}</b></Show><Glyph name="down" size={14} />
        </button>
        <Show when={expanded()}>
          <div class="bb-body" data-station={station()} style={{ '--station': detail().color }}>
            <nav aria-label="Bridge stations">
              <For each={stations}>{item => (
                <button aria-label={item.name} aria-pressed={station() === item.name ? 'true' : 'false'}
                  style={{ '--station': item.color }} title={item.name + ' · ' + item.duty} onClick={() => change(item.name)}>
                  <Glyph name={item.icon} size={19} />{item.label}
                </button>
              )}</For>
            </nav>
            <header><strong>{detail().name} · {detail().officer}</strong><span>{detail().duty}</span></header>
            <Show when={station() === 'Tactical' || station() === 'Comms' || station() === 'Sensors'}>
              <Show when={covers().length}>
                <div class="bb-salvos" aria-label="Incoming guided fire">
                  <For each={covers()} keyed={false}>{row => (
                    <button class="bb-cover" aria-label={'Cover ' + row().name} title="Prepare air cover against incoming ordnance"
                      onClick={() => cover(row().id)}>
                      <Glyph name="shield" size={16} />
                      <span>Cover {row().name}<small>{row().count} inbound</small></span>
                      <Show when={row().eta !== undefined}><time>{clock(row().eta!)}</time></Show>
                      <Glyph name="right" size={13} />
                    </button>
                  )}</For>
                </div>
              </Show>
            </Show>
            <Show when={station() !== 'Helm' && station() !== 'CAC'}>
              <Show when={threat()} fallback={<p>{hud().incoming.length && (station() !== 'Sensors' || category() === 'Ships')
                ? 'Searching for launchers' : plotted().length ? 'No matching tracks' : 'Scanning · No hostile tracks'}</p>}>
                {track => (
                  <div class="bb-track">
                    <BattleIcon model={track().model} size={28} hostile />
                    <div><strong>{streams().get(track().id) ?? track().name}</strong>
                      <small>{track().held ? distance(track().range) + ' · ' + (track().target ? '→ ' + track().target : contactClass(track())) : 'Lost · last estimate'}</small>
                    </div>
                    <Show when={station() !== 'Sensors' && filtered().length > 1}>
                      <Glyph name="down" size={14} />
                      <select aria-label="Threat" value={track().id} onChange={e => inspect(+e.currentTarget.value)}>
                        <For each={filtered()} keyed={false}>{u => <option value={u().id}>{streams().get(u().id) ?? u().name} · {distance(u().range)}</option>}</For>
                      </select>
                    </Show>
                  </div>
                )}
              </Show>
            </Show>
            <Show when={station() === 'Sensors'}>
              <Show when={threat()?.observer}><p>{threat()?.stage} · {threat()?.observer}</p></Show>
              <ReconOrders controls={ops()} close={() => expand(false)} />
              <div class="bb-split">
                <select aria-label="Filter tracks" value={category()} onChange={e => filter(e.currentTarget.value as Priority)}>
                  <For each={priorities}>{kind => <option value={kind}>{kind === 'Any' ? 'All tracks' : kind}</option>}</For>
                </select>
                <button disabled={!threat()} onClick={() => ops().focus(threat()!.id, false)}>Follow</button>
              </div>
              <div class="bb-list">
                <For each={filtered()} keyed={false}>{u => (
                  <button aria-pressed={threat()?.id === u().id ? 'true' : 'false'} onClick={() => inspect(u().id)}>
                    <BattleIcon model={u().model} size={19} hostile /><span>{streams().get(u().id) ?? u().name}{u().target && ' → ' + u().target}</span>
                    <Show when={!isRound(u())}><small>{u().held ? distance(u().range) : 'Lost'}</small></Show>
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
              <Show when={threat()?.held}><button onClick={fly}>Go to track position</button></Show>
              <div class="bb-split">
                <For each={['Easy', 'Hard'] as const}>{mode =>
                  <button aria-pressed={fleet().pace === mode ? 'true' : 'false'} onClick={() => ops().pace(mode)}>{mode} burn</button>
                }</For>
              </div>
              <button onClick={() => props.overview()}>Flagship overview</button>
              <Show when={hud().events[0]}>{event => <p>{event().text} · {clock(event().time - hud().time)}</p>}</Show>
            </Show>
            <Show when={station() === 'Tactical'}>
              <div class="bb-reach">
                <div class="ao-label">{hud().gunner} <span>{hud().selection > 1 ? 'Longest reach' : 'Weapon reach'}</span></div>
                <For each={['Slugs', 'Missiles', 'Torpedoes', 'Drones'] as const}>{key => (
                  <div data-ready={!!hud().quotes[key] && hud().ready[key] <= hud().time}>
                    <span>{key === 'Slugs' ? hud().gun : key === 'Drones' ? 'Strike drones' : key}</span>
                    <b>{hud().reaches[key] ? distance(hud().reaches[key]) : '—'}</b>
                    <Show when={hud().blocked[key] && hud().blocked[key] !== 'No target'}>
                      <span>{hud().blocked[key]}</span>
                    </Show>
                    <Show when={hud().quotes[key] && hud().ready[key] > hud().time}>
                      <span>Ready in {clock(hud().ready[key] - hud().time)}</span>
                    </Show>
                  </div>
                )}</For>
              </div>
            </Show>
            <Show when={station() === 'Tactical' && attackable()}>
              <button onClick={() => { ops().select(hud().gunnerIds); ops().lock(threat()!.id); }}>Lock for {hud().gunner}</button>
              <button disabled={!!attackBlock()} onClick={() => intercept(hud().gunnerIds)}>Pursue and attack</button>
              <p>{hud().target ? 'Lock · ' + hud().target!.name + ' · ' + hud().target!.stage : 'No weapons lock'}</p>
              <Show when={solution()}>{best => (
                <p class="bb-solution">{best().hits ? best().name + ' · ~' + best().hits + ' through in ' + best().time : 'Low odds · Hold fire or increase salvo'}</p>
              )}</Show>
            </Show>
            <Show when={station() === 'CAC'}>
              <Show when={hud().shared}>
                <button onClick={() => props.air()}><Glyph name="radar" size={16} /> Open the air plot</button>
                <div class="bb-split">
                  <Show when={ready()}><button onClick={() => ops().deploy('eagles', false)}>Launch flight</button></Show>
                  <Show when={pilots().length}><button onClick={() => ops().recall('eagles')}>Recall all</button></Show>
                </div>
              </Show>
              <Show when={lead()} fallback={<p>No fighters on station</p>}>
                <label>Lead<select aria-label="Flight lead" value={lead()?.id} onChange={e => setPilot(+e.currentTarget.value)}>
                  <For each={pilots()} keyed={false}>{u => <option value={u().id}>{u().name}</option>}</For>
                </select></label>
                <p>{lead()?.action} · {which().length} selected</p>
                <div class="bb-split">
                  <For each={['solo','pair','squadron'] as const}>{size =>
                    <button disabled={!flight()?.[size].length} aria-pressed={group() === size ? 'true' : 'false'} onClick={() => setGroup(size)}>
                      {size === 'solo' ? 'Solo' : size === 'pair' ? 'Pair' : 'Squadron'}
                    </button>
                  }</For>
                </div>
                <div class="bb-split bb-mission">
                  <button aria-pressed={intercepting() ? 'false' : 'true'} onClick={() => setIntercepting(false)}>Protect ship</button>
                  <button aria-pressed={intercepting() ? 'true' : 'false'} onClick={() => setIntercepting(true)}>Intercept</button>
                </div>
                <Show when={!intercepting()} fallback={
                  <Show when={threat()} fallback={<p>No interceptable tracks</p>}>
                    <select aria-label="Threat" value={threat()?.id} onChange={e => inspect(+e.currentTarget.value)}>
                      <For each={filtered()} keyed={false}>{u => <option value={u().id}>{streams().get(u().id) ?? u().name} · {distance(u().range)}{u().target && ' → ' + u().target}</option>}</For>
                    </select>
                    <button disabled={!which().length || !threat()?.held || !!attackBlock()} onClick={() => intercept(which())}>Attack · {threat()?.name}</button>
                  </Show>
                }>
                  <div class="bb-guard">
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
                  </div>
                  <Show when={inbound()}>{row => (
                    <p class="bb-inbound">{row().count} inbound → {row().name}
                      {row().eta !== undefined && ' · ' + clock(row().eta!)}</p>
                  )}</Show>
                  <div class="bb-split">
                    <button disabled={!hud().fighting || !which().length || !protectedShip()} onClick={() => defend('Defend')}>Defend</button>
                    <button disabled={!hud().fighting || !which().length || !protectedShip()} onClick={() => defend('Patrol')}>Patrol</button>
                  </div>
                </Show>
              </Show>
            </Show>
            <Show when={station() === 'Comms'}>
              <div class="bb-list">
                <For each={friendlies()} keyed={false}>{u => (
                  <button aria-pressed={escorts().includes(u().id) ? 'true' : 'false'} onClick={() => {
                    const id = u().id;
                    setShips(escorts().includes(id) ? escorts().filter(x => x !== id) : [...escorts(), id]);
                  }}>
                    <BattleIcon model={u().model} size={22} /><span>{u().name}</span><small>{u().name === hud().protect ? 'Protect' : u().action}</small>
                  </button>
                )}</For>
              </div>
              <button onClick={() => setShips(friendlies().filter(u => u.name !== hud().protect).map(u => u.id))}>{hud().protect ? 'Select combat ships' : 'Select all ships'}</button>
              <div class="bb-split">
                <For each={['Screen', 'Line'] as const}>{shape =>
                  <button aria-pressed={fleet().formation === shape ? 'true' : 'false'} onClick={() => ops().formation(shape)}>{shape}</button>
                }</For>
              </div>
              <Show when={attackable()}>
                <button disabled={!escorts().length || !!attackBlock()} onClick={() => intercept(escorts())}>Attack · {escorts().length} selected</button>
              </Show>
              <Show when={escorts().some(id => id !== flag())}><button onClick={() => send(escorts().filter(id => id !== flag()), { kind: 'Form up' })}>Form on {hud().flagship}</button></Show>
            </Show>
            <Show when={attackBlock()}>{why => (
              <p class="bb-inbound">{why()}{why().includes('Only a bearing') && ' · Wait for range'}</p>
            )}</Show>
            <Show when={receipt() || fleet().warning}><p role="status">{receipt() || fleet().warning}</p></Show>
            <Show when={props.battle}>
              <button onClick={() => props.battle?.()}>Battle stations</button>
              <button onClick={() => props.standDown?.()}>Stand down</button>
            </Show>
            <button class="bb-orders" onClick={() => setFull(true)}>Full fleet orders <Glyph name="right" size={13} /></button>
          </div>
        </Show>
        <OrderPrompt controls={ops()} />
      </aside>
    </Show>
  );
}
