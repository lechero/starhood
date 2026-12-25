import { For, Show, createMemo, createSignal, onSettled } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import type { InteriorFocus } from '~/engine/aurora/interior/navigation';
import { decks } from '~/engine/aurora/interior/layout';
import { weapons, type Weapon } from '~/engine/aurora/exercise';
import { battery, locationOf, weaponHold } from '~/engine/aurora/systems';
import { manifest, systems, groups, sources, requires, banks, type SystemId } from '~/lib/flight/aurora/manifest';
import {
  configure,
  event,
  departureHold,
  jumpProfiles,
  type JumpProfile,
  incidents,
  presets,
  jumpHold,
  testJump,
  type Grid,
  type Distribution,
  type Incident,
  type Strike,
  switchShield,
  teamNames,
} from '~/lib/flight/aurora/grid';
import { assign, drill, orderRepair, teamOn, teamReport } from '~/engine/aurora/damage';
import { AuroraLore } from './AuroraLore';
import { SystemsMap } from './SystemsMap';
import './systems.css';

type Props = {
  start: SystemId;
  notice?: string;
  speed: number;
  heading: number;
  transit?: number;
  state: Grid;
  grid: Distribution;
  locked?: string;
  update: (g: Grid) => void;
  viewStrike: (kind: Strike, before: Distribution, review?: boolean) => void;
  close: () => void;
  inspect: (target: InteriorFocus) => void;
  fire: (w: Weapon) => void;
  // Opens the damage control plot over the console.
  damage?: () => void;
};
const percent = (value: number) => Math.floor(value) + '%';
const filters = ['All', 'Alerts', ...groups];
const deck = (id: SystemId) => {
  const f = locationOf(id);
  return f.level === 'room' ? decks[f.deck].id : 'A';
};
function Meter(props: { value: number; tint?: string }) {
  return (
    <span class="as-meter">
      <i style={{ width: percent(props.value), background: props.tint }} />
    </span>
  );
}

export function SystemsConsole(props: Props) {
  let dialog!: HTMLDialogElement, list!: HTMLDivElement, details!: HTMLDivElement;
  const [choice, select] = createSignal<SystemId>();
  const [filter, setFilter] = createSignal('All');
  const [search, setSearch] = createSignal('');
  const [profile, setProfile] = createSignal<JumpProfile>('Long jump');
  const [interlock, setInterlock] = createSignal('');
  const [incident, setIncident] = createSignal<Incident>('Missile salvo');
  const [tab, setTab] = createSignal<'Systems' | 'Inspect' | 'Drills' | 'Lore'>('Systems');
  const [flash, setFlash] = createSignal(false);
  const [changed, setChanged] = createSignal(false);
  const current = () => choice() ?? props.start;
  const info = () => manifest[current()];
  const row = () => props.grid.rows[current()];
  const lore = () => sources[info().source];
  const generator = () => info().rating < 0;
  const modes = createMemo(() => weapons.filter((w) => battery[w] === current()));
  const firingHold = () => {
    const w = modes()[0];
    return w && weaponHold(props.state, { burn: props.transit }, w);
  };
  const isolated = () => props.state.off.includes(current());
  const charging = () => props.state.charging;
  const party = () => teamOn(props.state, { system: current() });
  const repairing = () => party() >= 0;
  const working = () => props.state.teams.filter((t) => t.job).length;
  const jump = () => jumpHold(props.state, props.grid, profile());
  const ready = createMemo(() => [3, 2.5, 2, 1.5, 1].find((burn) => !departureHold(props.state, burn)) ?? 0);
  const visible = createMemo(() => {
    const q = search().toLowerCase().trim();
    return systems.filter((id) => {
      const item = manifest[id];
      return (
        (filter() === 'All' || item.group === filter() || (filter() === 'Alerts' && props.grid.faults.includes(id))) &&
        (!q || [item.name, item.room, item.group, item.role].join(' ').toLowerCase().includes(q))
      );
    });
  });
  let pulse: number;
  function reveal(id: SystemId) {
    requestAnimationFrame(() => list?.querySelector('[data-id="' + id + '"]')?.scrollIntoView({ block: 'nearest' }));
  }
  onSettled(() => {
    dialog.showModal();
    reveal(props.start);
    if (props.notice || props.start !== 'r1') setTab('Inspect');
    return () => {
      clearTimeout(pulse);
      dialog.close();
    };
  });
  function pick(id: SystemId) {
    select(id);
    setTab('Inspect');
    details.scrollTop = 0;
    if (!visible().includes(id)) {
      setSearch('');
      setFilter('All');
    }
    reveal(id);
  }
  function commit(g: Grid) {
    if (props.locked) return;
    const hold = props.transit && departureHold(g, props.transit);
    if (hold) {
      setInterlock('Course protected • ' + hold.reason);
      return;
    }
    setInterlock('');
    setChanged(true);
    props.update(g);
    return true;
  }
  function toggle() {
    if (current() === 'shield') {
      commit(switchShield(props.state, isolated()));
      return;
    }
    const off = isolated() ? props.state.off.filter((s) => s !== current()) : [...props.state.off, current()];
    commit(event({ ...props.state, off }, info().name + (isolated() ? ' connected.' : ' isolated.')));
  }
  function priority() {
    const priority = props.state.priority === current() ? null : current();
    commit(
      event(
        { ...props.state, priority },
        priority ? info().name + ' has first call after essential loads.' : 'Standard load order restored.',
      ),
    );
  }
  // The damage control officer would send a stood-down party straight
  // back, so holding a repair also takes the parties onto manual orders.
  function repair() {
    if (!repairing()) return commit(orderRepair(props.state, current()));
    const held = assign(props.state, party(), null);
    commit(held.auto ? event({ ...held, auto: false }, 'Parties on manual orders.') : held);
  }
  function run() {
    if (jump() || props.locked) return;
    commit(testJump(props.state, profile(), props.speed, props.heading));
    setFlash(true);
    clearTimeout(pulse);
    pulse = window.setTimeout(() => setFlash(false), 1600);
  }
  function hit() {
    const kind = incident(),
      before = props.grid;
    if (props.transit || !commit(drill(props.state, kind, current()))) return;
    if (kind === 'System fault' || kind === 'Coolant leak') pick(kind === 'System fault' ? current() : 'cooling');
    else props.viewStrike(kind, before, true);
  }
  return (
    <dialog
      class="as-console"
      ref={dialog}
      aria-label="Aurora systems"
      onCancel={(e) => {
        e.preventDefault();
        props.close();
      }}
      data-tab={tab()}
    >
      <header class="as-top">
        <div>
          <small>UES Aurora · CV-01</small>
          <h2>Ship systems</h2>
        </div>
        <div class="as-presets" role="group" aria-label="Power presets">
          <For each={presets}>
            {(p) => (
              <button disabled={!!props.locked} onClick={() => commit(configure(props.state, p))}>
                {p}
              </button>
            )}
          </For>
        </div>
        <button
          class="as-guide"
          aria-pressed={tab() === 'Lore' ? 'true' : 'false'}
          onClick={() => {
            setTab(tab() === 'Lore' ? 'Inspect' : 'Lore');
            details.scrollTop = 0;
          }}
        >
          <Glyph name="compass" /> {tab() === 'Lore' ? 'Controls' : 'Lore'}
        </button>
        <button class="as-close" aria-label="Close systems" onClick={() => props.close()}>
          <Glyph name="close" />
        </button>
      </header>
      <Show when={props.locked || interlock() || (!changed() && props.notice) || !props.grid.air}>
        <div class="as-notice" role="status">
          {!props.grid.air ? 'Emergency • restore atmosphere or oxygen reserve. ' : ''}
          {props.locked || interlock() || (!changed() ? props.notice : '')}
        </div>
      </Show>
      <nav class="as-tabs">
        <For each={['Systems', 'Inspect', 'Drills', 'Lore'] as const}>
          {(name) => (
            <button
              aria-pressed={tab() === name ? 'true' : 'false'}
              onClick={() => {
                setTab(name);
                details.scrollTop = 0;
              }}
            >
              {name}
            </button>
          )}
        </For>
      </nav>
      <div class="as-columns">
        <section class="as-ship">
          <div class="as-vitals">
            <div>
              <small>Grid load</small>
              <b>
                {props.grid.used} <em>/ {props.grid.capacity} PU</em>
              </b>
              <Meter
                value={props.grid.capacity ? (props.grid.used * 100) / props.grid.capacity : 0}
                tint={props.grid.spare < 30 ? '#ffbb6c' : undefined}
              />
            </div>
            <div>
              <small>Hull</small>
              <b>{percent(props.grid.rows.armor.health)}</b>
              <Meter value={props.grid.rows.armor.health} tint="#65e7b5" />
            </div>
            <div>
              <small>Shields</small>
              <b>{percent(props.grid.shield)}</b>
              <Meter value={props.grid.shield} tint="#6eb5ff" />
            </div>
            <div>
              <small>O₂ reserve</small>
              <b>{percent(props.state.oxygen)}</b>
              <Meter value={props.state.oxygen} />
            </div>
          </div>
          <SystemsMap grid={props.grid} selected={current()} pick={pick} flash={flash()} />
          <div class="as-scope">
            <div>
              <strong>{props.grid.spare} PU</strong> spare · {props.grid.requested} requested
            </div>
            <span>{ready() ? ready().toFixed(1) + ' G drive' : 'Departure held'}</span>
          </div>
          <div class="as-filter">
            <label>
              <Glyph name="focus" />
              <input
                type="search"
                aria-label="Find system"
                placeholder="Find system or room"
                value={search()}
                onInput={(e) => {
                  setSearch(e.currentTarget.value);
                  list.scrollTop = 0;
                }}
              />
            </label>
            <select
              aria-label="System group"
              value={filter()}
              onChange={(e) => {
                setFilter(e.currentTarget.value);
                list.scrollTop = 0;
              }}
            >
              <For each={filters}>{(key) => <option value={key}>{key === 'All' ? 'All systems' : key}</option>}</For>
            </select>
            <button
              data-hot={!!props.grid.faults.length}
              onClick={() => {
                setFilter(filter() === 'Alerts' ? 'All' : 'Alerts');
                setSearch('');
                list.scrollTop = 0;
              }}
            >
              {props.grid.faults.length} {props.grid.faults.length === 1 ? 'alert' : 'alerts'}
            </button>
          </div>
          <div class="as-row as-caption">
            <span>System · {visible().length}</span>
            <span>Health</span>
            <span>State</span>
            <span>Draw / need</span>
          </div>
          <div class="as-list" ref={list} aria-label="Systems directory">
            <For
              each={visible()}
              fallback={
                <p>{filter() === 'Alerts' && !search() ? 'No active alerts.' : 'No systems match this filter.'}</p>
              }
            >
              {(id) => {
                const r = () => props.grid.rows[id];
                const gen = manifest[id].rating < 0;
                return (
                  <button
                    class="as-row"
                    data-id={id}
                    aria-current={id === current() ? 'true' : undefined}
                    data-status={r().status}
                    onClick={() => pick(id)}
                  >
                    <span>
                      <i>{deck(id)}</i>
                      {manifest[id].name}
                      {props.state.priority === id ? ' ↑' : ''}
                    </span>
                    <span>
                      {percent(r().health)}
                      <Meter value={r().health} tint={r().health < 100 ? '#ffae65' : '#65dcb1'} />
                    </span>
                    <span>{r().status}</span>
                    <span>{gen ? '+' + r().power + ' PU' : r().power + ' / ' + r().need}</span>
                  </button>
                );
              }}
            </For>
          </div>
        </section>
        <div class="as-side" ref={details}>
          <Show when={tab() === 'Lore'}>
            <AuroraLore pick={pick} />
          </Show>
          <section class="as-detail">
            <div class="as-line">
              <small>
                {info().group} · Deck {deck(current())}
              </small>
              <strong data-status={row().status}>
                {props.state.priority === current() ? 'Priority · ' : ''}
                {row().status}
              </strong>
            </div>
            <h3>{info().name}</h3>
            <div class="as-readings">
              <div>
                <small>Health</small>
                <b>{percent(row().health)}</b>
              </div>
              <div>
                <small>{generator() ? 'Available' : 'Drawing'}</small>
                <b>{row().power} PU</b>
              </div>
              <div>
                <small>{generator() ? 'Rated' : 'Required'}</small>
                <b>{generator() ? -info().rating : row().need} PU</b>
              </div>
            </div>
            <p>{info().role}</p>
            <Show when={row().reason}>
              <p class="as-fault">{row().reason}</p>
            </Show>
            <Show when={requires[current()]}>
              {(deps) => (
                <div class="as-links">
                  <span>Needs</span>
                  <For each={deps()}>
                    {(dep) => (
                      <button data-hot={!props.grid.rows[dep].online} onClick={() => pick(dep)}>
                        {manifest[dep].name}
                      </button>
                    )}
                  </For>
                </div>
              )}
            </Show>
            <div class="as-buttons">
              <button disabled={!!props.locked} onClick={toggle}>
                {isolated() ? 'Connect' : 'Isolate'}
              </button>
              <Show when={!generator() && info().priority > 0}>
                <button disabled={!!props.locked || isolated()} onClick={priority}>
                  {props.state.priority === current() ? 'Clear priority' : 'Prioritize'}
                </button>
              </Show>
              <Show when={row().health < 100}>
                <button class="as-gold" disabled={!!props.locked} onClick={repair}>
                  {repairing()
                    ? 'Hold repair · ' + teamNames[party()]
                    : working() === teamNames.length
                      ? 'Reassign a party'
                      : 'Repair'}
                </button>
              </Show>
              <Show when={current() === 'shield'}>
                <button class="as-primary" onClick={() => props.viewStrike('Plasma hit', props.grid)}>
                  Shield drill
                </button>
              </Show>
              <For each={modes()}>
                {(w) => (
                  <button class="as-primary" disabled={!!props.locked || !!firingHold()} onClick={() => props.fire(w)}>
                    {w === 'Flak' ? 'Flak drill' : 'Fire drill'}
                  </button>
                )}
              </For>
            </div>
            <Show when={firingHold() && row().online}>
              <p class="as-fault">Drill held · {firingHold()?.reason}</p>
            </Show>
            <button class="as-location" onClick={() => props.inspect(locationOf(current()))}>
              <Glyph name="layers" /> {info().room}
              <Glyph name="right" />
            </button>
            <details class="as-lore">
              <summary>Field manual · {lore()[0]}</summary>
              <p>{lore()[2]}</p>
              <Show when={lore()[1]}>
                {(href) => (
                  <a target="_blank" rel="noopener noreferrer" href={href()}>
                    Frontiers Saga reference ↗
                  </a>
                )}
              </Show>
              <p>PU are Starhood power units. Ratings, damage and repair times are gameplay values.</p>
            </details>
          </section>
          <section class="as-drills">
            <div class="as-line">
              <h4>Jump drive</h4>
              <small>{flash() ? 'Test passed' : charging() ? 'Charging' : jump() ? 'Standby' : 'Pair ready'}</small>
            </div>
            <For each={banks}>
              {(id) => (
                <button class="as-bank" onClick={() => pick(id)}>
                  <span>{id}</span>
                  <Meter value={props.state[id]} />
                  <b>{percent(props.state[id])}</b>
                  <em>
                    {props.grid.rows[id].charger
                      ? manifest[props.grid.rows[id].charger!].name
                      : props.grid.rows[id].reason
                        ? 'Hold'
                        : 'Bank'}
                  </em>
                </button>
              )}
            </For>
            <div class="as-trial">
              <select
                aria-label="Jump simulation"
                value={profile()}
                onChange={(e) => setProfile(e.currentTarget.value as JumpProfile)}
              >
                <For each={Object.keys(jumpProfiles)}>{(key) => <option>{key}</option>}</For>
              </select>
              <span>
                {jumpProfiles[profile()].range.toLocaleString('en-US')} km · {jumpProfiles[profile()].cost}% per bank
              </span>
            </div>
            <p>{jump()?.reason ?? 'Virtual corridor clear. Sol position stays fixed.'}</p>
            <div class="as-buttons">
              <button
                disabled={!!props.locked || (props.state.port === 100 && props.state.starboard === 100)}
                onClick={() =>
                  commit(
                    event(
                      { ...props.state, charging: !charging() },
                      charging() ? 'Charging stopped.' : 'Jump bank charging requested.',
                    ),
                  )
                }
              >
                {charging() ? 'Stop charging' : 'Charge banks'}
              </button>
              <button class="as-primary" disabled={!!props.locked || !!jump()} onClick={run}>
                Test jump
              </button>
            </div>
          </section>
          <section class="as-drills">
            <div class="as-line">
              <h4>Damage control</h4>
              <small>
                {props.state.casualties.length
                  ? props.state.casualties.length + (props.state.casualties.length === 1 ? ' casualty' : ' casualties')
                  : working()
                    ? working() + ' of ' + teamNames.length + ' at work'
                    : 'Parties ready'}
              </small>
            </div>
            <For each={teamNames}>
              {(name, i) => {
                const report = () => teamReport(props.state, props.grid, i());
                return (
                  <button
                    class="as-bank as-party"
                    data-state={report().state}
                    onClick={() => {
                      const job = report().job;
                      if (job && 'system' in job) pick(job.system);
                      else props.damage?.();
                    }}
                  >
                    <span>{name}</span>
                    <i>{report().target ? report().state + ' · ' + report().target : report().state}</i>
                    <b>{report().eta === undefined ? '' : Math.ceil(report().eta!) + ' s'}</b>
                  </button>
                );
              }}
            </For>
            <div class="as-buttons">
              <button
                aria-pressed={props.state.auto ? 'true' : 'false'}
                disabled={!!props.locked}
                title="The damage control officer sends idle parties to the worst casualty"
                onClick={() =>
                  commit(
                    event(
                      { ...props.state, auto: !props.state.auto },
                      props.state.auto ? 'Parties on manual orders.' : 'Damage control officer has the parties.',
                    ),
                  )
                }
              >
                Auto {props.state.auto ? 'on' : 'off'}
              </button>
              <Show when={props.damage}>
                <button class="as-gold" onClick={() => props.damage?.()}>
                  Damage plot
                </button>
              </Show>
            </div>
            <p>
              {props.transit
                ? 'Damage drills are available at berth.'
                : incident() === 'System fault'
                  ? 'Trip ' + info().name + ' and remove 80 health. Repair to restore it.'
                  : 'Drill damage stays on your ship until repaired.'}
            </p>
            <div class="as-buttons">
              <select
                aria-label="Incident"
                value={incident()}
                onChange={(e) => setIncident(e.currentTarget.value as Incident)}
              >
                <For each={incidents}>{(item) => <option>{item}</option>}</For>
              </select>
              <button class="as-gold" disabled={!!props.locked || !!props.transit} onClick={hit}>
                Run drill
              </button>
            </div>
          </section>
          <section class="as-log">
            <small>Engineering log</small>
            <For
              each={props.state.log.slice(0, 3)}
              fallback={<p>Watch established. Monitoring {systems.length} systems.</p>}
            >
              {(entry) => <p>{entry}</p>}
            </For>
          </section>
        </div>
      </div>
    </dialog>
  );
}
