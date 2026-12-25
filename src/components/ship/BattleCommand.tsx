import { For, Show, createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import type { Instruction } from '~/engine/fleet-orders';
import {
  type fighterGroups,
  flightTargets,
  priorities,
  stationDistance,
  threatClass,
  type Priority,
} from '~/engine/fighter-command';
import { FIGHTER_RANGE, SORTIE_RANGE } from '~/lib/flight/ranges';
import { isRound, metresPerSecond } from '~/engine/vessel-battle';
import { battlePicture, paintScope, degrees, type ScopeHit } from '~/engine/battle-scope';
import { BattleClock, battleDistance, NextEvent, orders, sources, type createBattleControls } from './VesselBattle';
import './battle-command.css';

type Controls = ReturnType<typeof createBattleControls>;
type Flight = NonNullable<ReturnType<typeof fighterGroups>>;
type Mission = 'Attack' | 'Defend' | 'Patrol';

function useModal() {
  let dialog!: HTMLDialogElement;
  onSettled(() => {
    dialog.showModal();
    return () => dialog.close();
  });
  return (element: HTMLDialogElement) => {
    dialog = element;
  };
}

export function FighterOrders(props: { controls: Controls; flight: Flight }) {
  const modal = useModal();
  const c = () => props.controls;
  const hud = () => c().hud();
  const [size, setSize] = createSignal<keyof Flight>('solo');
  const picture = createMemo(() => battlePicture(c().game()!, props.flight.solo[0].id));
  // Most raids are seen long before a fighter can reach them. Until then she
  // has the ship to look after.
  const near = () => picture().tracks.some((t) => !t.friendly && !isRound(t) && t.range < 1000 * SORTIE_RANGE);
  const [picked, pickMission] = createSignal<Mission>();
  const mission = createMemo<Mission>(() => picked() ?? (near() ? 'Attack' : 'Defend'));
  const [priority, setPriority] = createSignal<Priority>('Any');
  const ids = createMemo(() => props.flight[size()].map((u) => u.id));
  const attack = () => mission() === 'Attack';
  const [chosen, setTarget] = createSignal<number>();
  const targets = createMemo(() =>
    flightTargets(
      picture().tracks,
      ids(),
      mission(),
      priority(),
      chosen(),
      attack() ? hud().target?.id : c().game()?.flag.id,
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
  function send() {
    if (order()) c().assignFlight(ids(), order());
  }
  return (
    <dialog ref={modal} class="bc bc-flight" aria-label="Fighter orders" onCancel={() => c().dismissFlight()}>
      <header>
        <div>
          <small>Flight control · Clock held</small>
          <h2>{props.flight.solo[0].name}</h2>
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
                  {{ solo: 'Fighter only', pair: 'With wingman', squadron: 'Squadron' }[key]}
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
              ? 'Pursue one contact up to ' + battleDistance(1000 * SORTIE_RANGE) + ' away and fire within ' + battleDistance(1000 * FIGHTER_RANGE) + '.'
              : mission() === 'Patrol'
                ? 'Circle ' + battleDistance(stationDistance.Patrol) + ' beyond the hull and pursue nearby threats.'
                : 'Stay ' + battleDistance(stationDistance.Defend) + ' off the hull and engage threats within gun range.'}
          </p>
        </div>
        <div>
          <h3>03　{attack() ? 'Hostile target' : 'Protect an ally'}</h3>
          <div class="bc-priority" role="group" aria-label={attack() ? 'Filter targets' : 'Engage only'}>
            <For each={priorities}>
              {(kind) => (
                <button aria-pressed={priority() === kind ? 'true' : 'false'} onClick={() => setPriority(kind)}>
                  {kind === 'Ordnance' ? 'Missiles / Torps' : kind}
                </button>
              )}
            </For>
          </div>
          <Show when={!attack()}>
            <p>
              {priority() === 'Any'
                ? 'Prioritize incoming rounds, then other threats.'
                : 'Engage only ' +
                  (priority() === 'Ordnance' ? 'missiles and torpedoes' : priority().toLowerCase()) +
                  '.'}
            </p>
          </Show>
          <div class="bc-targets" data-hostile={attack()}>
            <For each={targets().options} fallback={<p>No contacts in this class.</p>}>
              {(t) => (
                <button aria-pressed={t.id === marked()?.id ? 'true' : 'false'} onClick={() => setTarget(t.id)}>
                  <Glyph name={isRound(t) ? 'rocket' : t.kind === 'Ship' ? 'flag' : 'ship'} size={15} />
                  <strong>{t.name}</strong>
                  <span>
                    {t.lost || t.rough ? 'Est. ' : ''}
                    {degrees(t.azimuth)} · {battleDistance(t.range)}
                  </span>
                </button>
              )}
            </For>
          </div>
          <Show when={refusal()}>
            <p role="alert">{refusal()}</p>
          </Show>
        </div>
      </section>
      <footer>
        <button onClick={() => c().assignFlight(ids())}>Select only</button>
        <button class="bc-primary" disabled={!order() || !!refusal()} onClick={send}>
          {marked() ? mission() + ' ' + marked()!.name : attack() ? 'No target' : 'Choose another ally'} · {ids().length}
        </button>
      </footer>
    </dialog>
  );
}

export function BattleScope(props: {
  controls: Controls;
  projection: (mode: 'Fleet' | 'Grid') => void;
  close: () => void;
}) {
  const modal = useModal();
  const c = () => props.controls;
  const hud = () => c().hud();
  const roster = () => hud().fleet!.roster;
  const selected = createMemo(() => roster().filter((u) => u.selected));
  const [pin, setPin] = createSignal<number>();
  const [inspect, setInspect] = createSignal<number>();
  const [panel, setPanel] = createSignal<'Allies' | 'Threats'>();
  const [filter, setFilter] = createSignal<Priority>('Any');
  const [zoom, setZoom] = createSignal(1);
  const picture = createMemo(() => {
    const current = hud();
    return battlePicture(c().game()!, pin() ?? selected()[0]?.id ?? current.focus.id);
  });
  const enemies = createMemo(() => picture().tracks.filter((t) => !t.friendly));
  const shown = createMemo(() => enemies().filter((t) => filter() === 'Any' || threatClass(t) === filter()));
  const locked = () => enemies().find((t) => t.id === hud().target?.id);
  const mark = () =>
    enemies().find((t) => t.id === inspect()) ?? locked() ?? enemies()[0];
  const aim = (id: number) => {
    const contact = hud().contacts.find((t) => t.id === id);
    if (!contact) return;
    setPanel(undefined);
    if (contact.friendly) {
      if (isRound(contact)) return;
      setPin(id);
      setZoom(1);
      c().select([id]);
    } else {
      setInspect(id);
      if (!isRound(contact)) c().lock(id);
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
    () => ({ scene: picture(), marked: mark()?.id, size: bounds(), magnification: zoom() }),
    ({ scene, marked, size, magnification }) => {
      hits = paintScope(canvas, size, scene, marked, magnification);
    },
  );
  const selectedFighters = () => selected().length > 0 && selected().every((u) => u.kind === 'Fighter');
  const available = () => selected().length > 0 && !selected().some((u) => u.returning || u.kind === 'Shuttle');
  const groupName = () => (selected().length === 1 ? selected()[0].name : selected().length + ' selected');
  const scopeZoom = (factor: number) => setZoom((z) => Math.max(1, Math.min(4096, z * factor)));
  const changePanel = (name: 'Allies' | 'Threats') => setPanel((v) => (v === name ? undefined : name));
  return (
    <dialog ref={modal} class="bc bc-scope" aria-label="Circular battle view" onCancel={() => props.close()}>
      <header>
        <div class="bc-brand">
          <Glyph name="radar" size={23} />
          <div>
            <small>Admiral / Battle</small>
            <strong>Circular</strong>
          </div>
        </div>
        <nav>
          <button onClick={() => props.projection('Fleet')}>Fleet</button>
          <Show when={!hud().intercept}>
            <button onClick={() => props.projection('Grid')}>Grid</button>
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
            Allies <span>{roster().length}</span>
          </h3>
          <div class="bc-list">
            <For each={roster()} keyed={false}>
              {(u) => (
                <button
                  aria-label={'Command ' + u().name}
                  aria-pressed={u().selected ? 'true' : 'false'}
                  onClick={() => aim(u().id)}
                >
                  <Glyph name={u().kind === 'Ship' ? 'flag' : 'ship'} size={17} />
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
            <Show when={selected().some((u) => u.deck && !u.returning)}>
              <button onClick={() => c().recall('selected')}>Recall craft</button>
            </Show>
            <button disabled={!selected().length} onClick={() => c().issue({ kind: 'Auto' })}>
              Auto
            </button>
          </div>
        </aside>
        <main>
          <div class="bc-heading">
            <button class="bc-mobile" onClick={() => changePanel('Allies')}>
              Allies {roster().length}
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
                const p = hits.findLast(
                  (h) => Math.hypot(e.clientX - rect.left - h.x, e.clientY - rect.top - h.y) < 14,
                );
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
              <button onClick={() => setZoom(1)}>Fit</button>
              <button aria-label="Zoom scope out" onClick={() => scopeZoom(1 / 1.5)}>
                −
              </button>
            </div>
            <div class="bc-axis">
              000° +X　090° +Y
              <br />
              {battleDistance(picture().radius / zoom())} radius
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
                  {battleDistance(t().range)}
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
                  <Glyph name={isRound(t()) ? 'rocket' : t().kind === 'Ship' ? 'focus' : 'ship'} size={16} />
                  <div>
                    <strong>{t().name}</strong>
                    <small>
                      {t().lost ? 'Estimated' : t().rough ? 'Bearing only' : t().target ? '→ ' + t().target : t().kind} · {battleDistance(t().range)}
                    </small>
                  </div>
                  <span>{degrees(t().azimuth)}</span>
                </button>
              )}
            </For>
          </div>
          <button
            class="bc-attack"
            disabled={!mark() || !available() || (isRound(mark()!) && !selectedFighters())}
            onClick={() => {
              if (mark()) c().issue({ kind: 'Attack', target: mark()!.id });
              setPanel(undefined);
            }}
          >
            {mark() && isRound(mark()!) && !selectedFighters()
              ? 'Select fighters to intercept'
              : 'Attack ' + (mark()?.name ?? '')}
          </button>
        </aside>
      </div>
      <div class="bc-log" role="status">
        <span>{hud().fleet?.warning || c().notice() || hud().message}</span>
        <button class="bc-mobile" onClick={() => setPanel(undefined)} hidden={!panel()}>
          Back to plot
        </button>
      </div>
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
    </dialog>
  );
}
