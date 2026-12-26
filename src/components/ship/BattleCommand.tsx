import { For, Show, createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import type { Instruction } from '~/engine/fleet-orders';
import {
  type fighterGroups,
  fighterViews,
  sortieView,
  flightTargets,
  priorities,
  stationDistance,
  threatClass,
  type Priority,
} from '~/engine/fighter-command';
import { FIGHTER_RANGE, SORTIE_RANGE } from '~/lib/flight/ranges';
import { isRound, metresPerSecond } from '~/engine/vessel-battle';
import { BattleIcon, contactClass } from './BattleIcon';
import { battlePicture, scopeHit, fighterReach, paintScope, degrees, type ScopeHit } from '~/engine/battle-scope';
import { BattleClock, NextEvent, orders, sources, type createBattleControls } from './VesselBattle';
import { modalBack } from './voyage-history';
import './battle-command.css';

type Controls = ReturnType<typeof createBattleControls>;
type Flight = NonNullable<ReturnType<typeof fighterGroups>>;
type Mission = 'Attack' | 'Defend' | 'Patrol';

function useModal(dismiss?: () => void) {
  let dialog!: HTMLDialogElement;
  onSettled(() => {
    dialog.showModal();
    const cleanup = dismiss && modalBack(dialog, dismiss);
    return () => {
      cleanup?.();
      dialog.close();
    };
  });
  return (element: HTMLDialogElement) => {
    dialog = element;
  };
}

const scopes = [...fighterViews, sortieView];
const guns = fighterViews[2].km;

const formationMarks = {
  solo: [[24, 10]],
  pair: [[17, 7], [30, 14]],
  squadron: [[24, 6], [15, 11], [33, 11], [6, 16], [42, 16]],
};

function FlightMark(props: { group: keyof Flight }) {
  return (
    <svg aria-hidden="true" width="48" height="24" viewBox="0 0 48 24" fill="currentColor">
      <For each={formationMarks[props.group]}>
        {([x, y]) => <path transform={'translate(' + x + ' ' + y + ')'} d="M0 -6 L5 6 L0 3 L-5 6 Z" />}
      </For>
    </svg>
  );
}

export function FighterOrders(props: {
  controls: Controls;
  flight: Flight & { inspected?: number };
  frame?: (id: number, km: number) => void;
}) {
  const modal = useModal(() => props.controls.dismissFlight());
  const c = () => props.controls;
  const hud = () => c().hud();
  const lead = () => props.flight.solo[0];
  const current = createMemo(() => c().game()!.commands.tasks.get(lead().id));
  const [size, setSize] = createSignal<keyof Flight>(() => {
    const selected = c().game()!.commands.selected;
    for (const key of ['pair', 'squadron'] as const) {
      const group = props.flight[key];
      if (group.length > 1 && group.length === selected.size && group.every((u) => selected.has(u.id))) return key;
    }
    return 'solo';
  });
  const picture = createMemo(() => battlePicture(c().game()!, lead().id));
  // Most raids are seen long before a fighter can reach them. Until then she
  // has the ship to look after.
  const near = () => picture().tracks.some((t) => !t.friendly && t.kind !== 'Slug' && t.range <= 1000 * SORTIE_RANGE);
  const [camera, setCamera] = createSignal(() => near() ? guns : fighterViews[1].km);
  const [picked, pickMission] = createSignal<Mission>();
  const mission = createMemo<Mission>(() => {
    const task = current();
    return picked() ?? (task && 'target' in task ? task.kind : near() ? 'Attack' : 'Defend');
  });
  const [priority, setPriority] = createSignal<Priority>(() => {
    const task = current();
    return task && 'priority' in task ? task.priority : 'Any';
  });
  const ids = createMemo(() => props.flight[size()].map((u) => u.id));
  const attack = () => mission() === 'Attack';
  const [chosen, setTarget] = createSignal<number | undefined>(() => {
    const task = current();
    return task && 'target' in task ? task.target : undefined;
  });
  const options = createMemo(() => {
    const tracks = picture().tracks.slice();
    if (attack()) tracks.sort((a, b) => a.range - b.range);
    return tracks;
  });
  const targets = createMemo(() =>
    flightTargets(
      options(),
      ids(),
      mission(),
      priority(),
      chosen(),
      attack() ? (props.flight.inspected ?? hud().target?.id) : c().game()?.flag.id,
    ),
  );
  const marked = () => targets().marked;
  // Patrol and Defend are two ways to look after the same ally. An attack
  // starts from a new list.
  function setMission(kind: Mission) {
    if (attack() !== (kind === 'Attack')) {
      setPriority('Any');
      setTarget(undefined);
    }
    pickMission(kind);
  }
  const order = createMemo<Instruction | undefined>(() => {
    const id = marked()?.id;
    const kind = mission();
    if (!id) return;
    return kind === 'Attack' ? { kind, target: id } : { kind, target: id, priority: priority() };
  });
  const refusal = createMemo(() => (hud(), order() ? c().refusal(ids(), order()!) : ''));
  function send(selectOnly = false) {
    const follow = props.frame && camera() ? props.frame : undefined;
    if (!selectOnly && (!order() || refusal())) return;
    if (c().assignFlight(ids(), selectOnly ? undefined : order(), !!follow)) follow?.(lead().id, camera());
  }
  return (
    <dialog ref={modal} class="bc bc-flight" aria-label="Fighter orders" onCancel={() => c().dismissFlight()}>
      <header>
        <div>
          <small>Flight control · Clock held</small>
          <h2>{lead().name} <span>{hud().fleet?.roster.find((u) => u.id === lead().id)?.action}</span></h2>
        </div>
        <button aria-label="Close fighter orders" onClick={() => c().dismissFlight()}>
          <Glyph name="close" />
        </button>
      </header>
      <section>
        <div>
          <h3>01　Select flight</h3>
          <div class="bc-choice">
            <For each={['solo', 'pair', 'squadron'] as const}>
              {(key) => (
                <button
                  aria-pressed={size() === key ? 'true' : 'false'}
                  disabled={!props.flight[key].length}
                  onClick={() => setSize(key)}
                >
                  <FlightMark group={key} />
                  <strong>{{ solo: 'Fighter only', pair: 'With wingman', squadron: 'Squadron' }[key]}</strong>
                  <small>
                    {key === 'pair'
                      ? (props.flight.pair[1]?.name ?? 'Unavailable')
                      : props.flight[key].length + (props.flight[key].length === 1 ? ' craft' : ' fighters')}
                  </small>
                </button>
              )}
            </For>
          </div>
          <h3>02　Mission</h3>
          <div class="bc-choice">
            <For each={['Attack', 'Patrol', 'Defend'] as const}>
              {(kind) => (
                <button aria-pressed={mission() === kind ? 'true' : 'false'} onClick={() => setMission(kind)}>
                  <Glyph name={kind === 'Attack' ? 'focus' : kind === 'Patrol' ? 'radar' : 'shield'} size={17} />
                  {kind}
                </button>
              )}
            </For>
          </div>
          <p>
            {attack()
              ? 'Guns within ' + c().distance(1000 * FIGHTER_RANGE) + ' · Pursuit up to ' + c().distance(1000 * SORTIE_RANGE) + '.'
              : mission() === 'Patrol'
                ? 'Circle ' + c().distance(stationDistance.Patrol) + ' beyond the hull and pursue nearby threats.'
                : 'Stay ' + c().distance(stationDistance.Defend) + ' off the hull and engage threats within gun range.'}
          </p>
        </div>
        <div>
          <h3>03　{attack() ? 'Attack a contact' : 'Protect an ally'}</h3>
          <div class="bc-priority" role="group" aria-label={attack() ? 'Filter targets' : 'Engage only'}>
            <For each={priorities}>
              {(kind) => (
                <button aria-pressed={priority() === kind ? 'true' : 'false'} onClick={() => setPriority(kind)}>
                  {kind === 'Ordnance' ? 'Missiles +' : kind}
                </button>
              )}
            </For>
          </div>
          <Show when={!attack()}>
            <p>
              {priority() === 'Any'
                ? 'Prioritize incoming rounds, then other threats.'
                : 'Engage only ' +
                  (priority() === 'Ordnance' ? 'missiles, torpedoes and drones' : priority().toLowerCase()) +
                  '.'}
            </p>
          </Show>
          <div class="bc-targets" data-hostile={attack()}>
            <For each={targets().options} fallback={<p>No contacts in this class.</p>}>
              {(t) => (
                <button aria-pressed={t.id === marked()?.id ? 'true' : 'false'} onClick={() => setTarget(t.id)}>
                  <BattleIcon model={t.model} hostile={!t.friendly} size={26} />
                  <strong>{t.name}</strong>
                  <Show when={attack()}>
                    <em data-near={fighterReach(t) === 'Gun range'}>{fighterReach(t)}</em>
                  </Show>
                  <span>
                    {t.lost || t.rough ? 'Est. ' : ''}
                    {degrees(t.azimuth)} · {c().distance(t.range)}
                  </span>
                </button>
              )}
            </For>
          </div>
          <Show when={props.frame}>
            <label class="bc-camera">
              <Glyph name="camera" size={16} /> Follow lead
              <select value={camera()} onChange={(e) => setCamera(Number(e.currentTarget.value))}>
                <option value="0">Keep view</option>
                <For each={fighterViews}>
                  {(level) => <option value={level.km}>{level.name} · {c().distance(1000 * level.km)}</option>}
                </For>
              </select>
            </label>
          </Show>
          <Show when={refusal()}>
            <p role="alert">{refusal()}</p>
          </Show>
        </div>
      </section>
      <footer>
        <button onClick={() => send(true)}>Select only</button>
        <button class="bc-primary" disabled={!order() || !!refusal()} onClick={() => send()}>
          {marked() ? mission() + ' ' + marked()!.name : attack() ? 'No target' : 'Choose another ally'} · {ids().length}
        </button>
      </footer>
    </dialog>
  );
}

export function BattleScope(props: {
  controls: Controls;
  fighters: boolean;
  projection: (mode: 'Fleet' | 'Grid' | 'Circular' | 'Fighters', pilot?: { id: number; km: number }) => void;
  close: () => void;
}) {
  const modal = useModal(() => props.close());
  const c = () => props.controls;
  const hud = () => c().hud();
  const roster = () => hud().fleet!.roster;
  const selected = createMemo(() => roster().filter((u) => u.selected));
  const [pin, setPin] = createSignal<number>();
  const [panel, setPanel] = createSignal<'Allies' | 'Threats'>();
  const [filter, setFilter] = createSignal<Priority>('Any');
  const pilots = createMemo(() => roster().filter((u) => u.kind === 'Fighter'));
  const listed = () => props.fighters ? pilots() : roster();
  const selectedFighters = () => selected().length > 0 && selected().every((u) => u.kind === 'Fighter');
  const available = () => selected().length > 0 && !selected().some((u) => u.returning || u.kind === 'Shuttle');
  const ready = () => selectedFighters() && available();
  const center = createMemo(() => {
    const pinned = roster().find((u) => u.id === pin());
    if (pinned) return pinned.id;
    const followed = selected().find((u) => u.id === hud().focus.id) ?? selected()[0];
    if (props.fighters && followed?.kind !== 'Fighter') return c().game()!.flag.id;
    return followed?.id ?? hud().focus.id;
  });
  // Only Fit changes radius when ships approach or leave the encounter.
  const [manual, setManual] = createSignal<number | undefined>(() => props.fighters ? guns * 1000 : undefined);
  const picture = createMemo(() => {
    hud();
    return battlePicture(c().game()!, center());
  });
  const lead = () => pilots().find((u) => u.id === picture().center.id);
  const orderPilot = () => (ready() && lead()) || pilots().find((u) => !u.returning);
  const reach = () => manual() ?? picture().radius;
  const enemies = createMemo(() => {
    const contacts = picture().tracks.filter((t) => !t.friendly);
    return props.fighters ? contacts.sort((a, b) => a.range - b.range) : contacts;
  });
  const shown = createMemo(() => enemies().filter((t) => filter() === 'Any' || threatClass(t) === filter()));
  const locked = () => enemies().find((t) => t.id === hud().target?.id);
  // An inspection lasts until the lead takes a new assignment. Unlike
  // the bearing plot, the assignment doesn't change on each clock tick.
  const assignment = createMemo(() => {
    hud();
    const pilot = lead();
    return props.fighters && pilot ? c().game()!.commands.tasks.get(pilot.id) : undefined;
  });
  const [inspect, setInspect] = createSignal<number | undefined>(() => {
    assignment();
    return undefined;
  });
  const mark = createMemo(() => {
    const tracks = shown();
    const inspected = tracks.find((t) => t.id === inspect());
    if (inspected) return inspected;
    if (!props.fighters) return tracks.find((t) => t.id === hud().target?.id) ?? tracks[0];
    const task = assignment();
    if (task?.kind === 'Attack') return tracks.find((t) => t.id === task.target) ?? tracks[0];
    if (task && 'priority' in task) {
      const match = tracks.find((t) => t.kind !== 'Slug' && threatClass(t) === task.priority);
      if (match) return match;
    }
    return tracks.find((t) => t.kind !== 'Slug') ?? tracks[0];
  });
  const block = createMemo(() => {
    const t = mark();
    if (!t) return 'No contact';
    if (t.kind === 'Slug') return 'Nothing stops a slug';
    if (props.fighters && !ready()) return 'Select a fighter';
    if (isRound(t) && !selectedFighters()) return 'Select fighters to intercept';
    if (!available()) return 'Select an armed unit';
    if (selectedFighters())
      return c().refusal(selected().map((u) => u.id), { kind: 'Attack', target: t.id });
    return '';
  });
  const aim = (id: number) => {
    const contact = hud().contacts.find((t) => t.id === id);
    if (!contact) return;
    setPanel(undefined);
    if (contact.friendly) {
      if (isRound(contact)) return;
      setPin(id);
      if (!props.fighters) setManual(contact.kind === 'Fighter' ? guns * 1000 : undefined);
      c().select([id], false, props.fighters ? inspect() : undefined);
    } else {
      setInspect(id);
      if (filter() !== 'Any' && threatClass(contact) !== filter()) setFilter('Any');
      if (!props.fighters && !isRound(contact)) c().lock(id);
    }
  };
  let canvas!: HTMLCanvasElement;
  let hits: ScopeHit[] = [];
  const [bounds, resize] = createSignal([0, 0]);
  onSettled(() => {
    const observer = new ResizeObserver(([entry]) => resize([entry.contentRect.width, entry.contentRect.height]));
    observer.observe(canvas);
    return () => observer.disconnect();
  });
  createEffect(
    () => ({ scene: picture(), marked: mark()?.id, size: bounds(), metres: reach(), fighters: props.fighters, units: c().units() }),
    ({ scene, marked, size, metres, fighters, units }) => {
      hits = paintScope(canvas, size, scene, marked, metres, fighters, units);
    },
  );
  const groupName = () => props.fighters && !selectedFighters()
    ? 'Select a fighter'
    : selected().length === 1 ? selected()[0].name : selected().length + ' selected';
  const scopeZoom = (factor: number) =>
    setManual(Math.min(Math.max(picture().radius, sortieView.km * 1000), Math.max(250, reach() / factor)));
  function project(mode: 'Fleet' | 'Grid') {
    const pilot = lead();
    // The local cameras stop short of the sortie overview.
    const km = Math.min(guns, Math.max(fighterViews[0].km, reach() / 1000));
    props.projection(mode, props.fighters && pilot && ready() ? { id: pilot.id, km } : undefined);
  }
  function launch() {
    const pilot = c().order('Wing');
    if (!pilot) return;
    setPin(pilot.id);
    setPanel(undefined);
    c().select([pilot.id], false, inspect());
  }
  const changePanel = (name: 'Allies' | 'Threats') => setPanel((v) => (v === name ? undefined : name));
  return (
    <dialog
      ref={modal}
      class="bc bc-scope"
      data-fighters={props.fighters}
      aria-label={props.fighters ? 'Fighter control' : 'Circular battle view'}
      onCancel={() => props.close()}
    >
      <header>
        <div class="bc-brand">
          <Glyph name="radar" size={23} />
          <div>
            <small>Admiral / Battle</small>
            <strong>{props.fighters ? 'Fighter control' : 'Circular'}</strong>
          </div>
        </div>
        <nav>
          <Show when={hud().shared}>
            <button onClick={() => {
              props.projection(props.fighters ? 'Circular' : 'Fighters');
              if (!lead()) setPin(undefined);
              setInspect(undefined);
              setPanel(undefined);
              setFilter('Any');
            }}>
              {props.fighters ? 'Circular' : 'Fighters'}
            </button>
          </Show>
          <button onClick={() => project('Fleet')}>Fleet</button>
          <Show when={!hud().intercept}>
            <button onClick={() => project('Grid')}>Grid</button>
          </Show>
        </nav>
        <BattleClock controls={c()} />
        <NextEvent controls={c()} />
        <button aria-label="Return to battle" onClick={() => props.close()}>
          <Glyph name="close" size={18} />
        </button>
      </header>
      <div class="bc-stage">
        <aside data-open={panel() === 'Allies'} aria-label="Command roster">
          <h3>
            {props.fighters ? 'Fighters' : 'Allies'} <span>{listed().length}</span>
          </h3>
          <div class="bc-list">
            <For each={listed()} keyed={false} fallback={<p>Launch a squadron to give your first order.</p>}>
              {(u) => (
                <button
                  aria-label={'Command ' + u().name}
                  aria-pressed={u().selected ? 'true' : 'false'}
                  disabled={props.fighters && u().returning}
                  onClick={() => aim(u().id)}
                >
                  <BattleIcon model={u().model} size={34} />
                  <div>
                    <strong>{u().name}</strong>
                    <small>{u().action}</small>
                  </div>
                  <span>{hud().contacts.find((t) => t.id === u().id)?.hp}%</span>
                </button>
              )}
            </For>
          </div>
          <div class="bc-group">
            <strong>{groupName()}</strong>
            <Show when={selected().some((u) => u.deck && !u.returning) && (!props.fighters || selectedFighters())}>
              <button onClick={() => c().recall('selected')}>Recall craft</button>
            </Show>
            <button disabled={props.fighters ? !ready() : !selected().length} onClick={() => c().issue({ kind: 'Auto' })}>
              Auto
            </button>
          </div>
        </aside>
        <main>
          <div class="bc-heading">
            <button class="bc-mobile" onClick={() => changePanel('Allies')}>
              {props.fighters ? 'Fighters' : 'Allies'} {listed().length}
            </button>
            <button title="Center on flagship" onClick={() => aim(c().game()!.flag.id)}>
              <Glyph name="focus" size={15} />
              {picture().center.name}
            </button>
            <button class="bc-mobile" onClick={() => changePanel('Threats')}>
              Threats {enemies().length}
            </button>
          </div>
          <div class="bc-plot">
            <canvas
              ref={canvas}
              aria-label="Bearing lines from selected ally"
              onClick={(e) => {
                const rect = canvas.getBoundingClientRect();
                const p = scopeHit(hits, e.clientX - rect.left, e.clientY - rect.top);
                if (p) aim(p.id);
              }}
              onWheel={(e) => {
                e.preventDefault();
                scopeZoom(e.deltaY < 0 ? 1.25 : 0.8);
              }}
            />
            <div class="bc-zooms">
              <button aria-label="Zoom scope in" onClick={() => scopeZoom(1.5)}>
                +
              </button>
              <button aria-pressed={manual() === undefined ? 'true' : 'false'} onClick={() => setManual(undefined)}>Fit</button>
              <button aria-label="Zoom scope out" onClick={() => scopeZoom(1 / 1.5)}>
                −
              </button>
            </div>
            <div class="bc-axis">
              000° +X　090° +Y
              <br />
              {c().distance(reach())} radius
            </div>
          </div>
          <Show when={mark()}>
            {(t) => (
              <div class="bc-detail">
                <div>
                  <small>
                    {sources[t().source]} · {t().kind}
                    {t().hull !== undefined ? ' · ' + t().hull + '%' : ''}
                  </small>
                  <strong>{t().name}</strong>
                </div>
                <div>
                  <small>Bearing</small>
                  {degrees(t().azimuth)}
                </div>
                <div>
                  <small>Elev</small>
                  {t().elevation >= 0 ? '+' : ''}
                  {t().elevation.toFixed(1)}°
                </div>
                <div>
                  <small>Range</small>
                  {t().lost || t().rough ? 'Est. ' : ''}
                  {c().distance(t().range)}
                </div>
                <div>
                  <small>Closure</small>
                  {/* A direction alone does not say how fast she comes. */}
                  {t().rough ? 'Unknown' : metresPerSecond(t().closure)}
                </div>
              </div>
            )}
          </Show>
        </main>
        <aside data-open={panel() === 'Threats'} aria-label="Hostile contacts">
          <h3>
            Threats <span>{enemies().length}</span>
          </h3>
          <div class="bc-priority">
            <For each={priorities}>
              {(k) => (
                <button aria-pressed={filter() === k ? 'true' : 'false'} onClick={() => setFilter(k)}>
                  {k === 'Ordnance' ? 'Rounds' : k}
                </button>
              )}
            </For>
          </div>
          <div class="bc-list" data-hostile>
            <For each={shown()} keyed={false} fallback={<p>No tracks in this class.</p>}>
              {(t) => (
                <button aria-pressed={mark()?.id === t().id ? 'true' : 'false'} onClick={() => aim(t().id)}>
                  <BattleIcon model={t().model} hostile size={34} />
                  <div>
                    <strong>{t().name}</strong>
                    <small>
                      {t().lost ? 'Estimated' : t().rough ? 'Bearing only' : t().target ? '→ ' + t().target : contactClass(t())} · {c().distance(t().range)}
                    </small>
                  </div>
                  <span data-near={props.fighters && fighterReach(t()) === 'Gun range'}>
                    {props.fighters ? fighterReach(t()) : degrees(t().azimuth)}
                  </span>
                </button>
              )}
            </For>
          </div>
          <button
            class="bc-attack"
            disabled={!!block()}
            onClick={() => {
              const t = mark();
              if (t && c().issue({ kind: 'Attack', target: t.id })) setPanel(undefined);
            }}
          >
            {block() || 'Attack ' + (mark()?.name ?? '')}
          </button>
        </aside>
      </div>
      <div class="bc-log" role="status">
        <span>{hud().fleet?.warning || c().notice() || hud().message}</span>
        <button class="bc-mobile" onClick={() => setPanel(undefined)} hidden={!panel()}>
          Back to plot
        </button>
      </div>
      <Show when={props.fighters}>
        <footer class="bc-flight-bar">
          <button
            class="bc-brief"
            disabled={!orderPilot()}
            onClick={() => {
              setPanel(undefined);
              if (lead() && ready()) c().briefFighter(lead()!.id, inspect());
              else if (orderPilot()) aim(orderPilot()!.id);
            }}
          >
            <BattleIcon model={orderPilot()?.model ?? 'unknown'} size={30} />
            <div>
              <small>{ready() ? groupName() : 'Orders'}</small>
              {lead() && ready() ? 'Orders' : orderPilot()?.name ?? 'No fighters'}
            </div>
          </button>
          <nav aria-label="Scope radius">
            <For each={scopes}>
              {(level) => (
                <button aria-pressed={manual() === 1000 * level.km ? 'true' : 'false'} onClick={() => {
                  setManual(1000 * level.km);
                  setPanel(undefined);
                }}>
                  {level.name}
                  <small>{c().distance(1000 * level.km)}</small>
                </button>
              )}
            </For>
          </nav>
          <button
            class="bc-launch"
            disabled={!hud().ammo.Wing || hud().ready.Wing > hud().time || !!hud().blocked.Wing}
            onClick={launch}
          >
            <Glyph name="rocket" size={16} />
            {hud().ready.Wing > hud().time ? Math.ceil(hud().ready.Wing - hud().time) + ' s' : 'Launch squadron · ' + hud().ammo.Wing}
          </button>
        </footer>
      </Show>
      <Show when={!props.fighters}>
        <footer>
          <button
            class="bc-lock"
            onClick={() => {
              c().nextTarget();
              setInspect(undefined);
            }}
          >
            <Glyph name="focus" size={18} />
            <div>
              <small>{hud().flagship} lock</small>
              {locked()?.name ?? 'None'} {locked()?.lost ? '· Est.' : locked()?.hull === undefined ? '' : '· ' + locked()!.hull + '%'}
            </div>
          </button>
          <For each={orders}>
            {(item) => {
              const remaining = () => hud().ready[item.action] - hud().time;
              const blocked = () => hud().blocked[item.action];
              return (
                <Show when={!hud().intercept || item.action !== 'Wing'}>
                  <button
                    title={blocked()}
                    aria-pressed={item.action === 'Evade' ? (hud().evading ? 'true' : 'false') : undefined}
                    disabled={!hud().ammo[item.action] || remaining() > 0 || !!blocked()}
                    onClick={() => c().order(item.action)}
                  >
                    <Glyph name={item.icon} size={16} />
                    {item.action === 'Wing' ? 'Squadron' : item.name}
                    <b>
                      {item.action === 'Evade'
                        ? hud().evading
                          ? 'On'
                          : 'Off'
                        : (blocked()?.split(' · ')[0] ??
                          (remaining() > 0 ? remaining().toFixed(1) + 's' : hud().ammo[item.action]))}
                    </b>
                  </button>
                </Show>
              );
            }}
          </For>
        </footer>
      </Show>
    </dialog>
  );
}
