import { For, Show, createMemo, createSignal, onSettled } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { resourceReport } from '~/engine/admiral-operations';
import { interceptOptions, interceptTime, type Patrol } from '~/engine/fleet-intercepts';
import type { Capital } from '~/engine/capitals';
import type { ShipSession } from '~/engine/ship-session';
import type { OperationsLayer, SpaceMode } from '~/engine/space-operations';
import { duration } from '~/lib/astro/format';
import {
  materialIds,
  materials,
  orderIssue,
  pace,
  quote,
  recipeIds,
  recipes,
  type GatherOrder,
  type Gathering,
  type RecipeId,
} from '~/lib/flight/ship-industry';
import { standings, zones, type Watch } from '~/lib/vessel/security';
import './space-operations.css';

export type SpaceTab = SpaceMode | 'build';
const tabs = [
  ['resources', 'cube', 'Resources'],
  ['build', 'industry', 'Build'],
  ['threats', 'radar', 'Threats'],
] as const;
const kg = (n: number) => Math.round(n).toLocaleString('en-US') + ' kg';

function InterceptPicker(props: {
  status: ReturnType<ShipSession['snapshot']>;
  world: string;
  destination: string;
  target: string;
  back: () => void;
  dispatch: (hulls: string[]) => boolean;
}) {
  const [picked, setPicked] = createSignal<string[]>([]);
  const [failed, setFailed] = createSignal(false);
  const ships = createMemo(() =>
    interceptOptions(props.status).map((v) => ({
      ...v,
      eta: v.hold ? undefined : interceptTime(props.status, props.world, v.drive).seconds,
    })),
  );
  const available = () => ships().filter((v) => !v.hold);
  const selected = () => available().filter((v) => picked().includes(v.ship.hull));
  const all = () => available().length > 0 && selected().length === available().length;
  return (
    <div class="am-dispatch">
      <div class="am-field-row">
        <button aria-label="Back to threat" onClick={() => props.back()}>
          <Glyph name="left" size={18} />
          <strong>{props.target}</strong>
        </button>
        <span>Earth → {props.destination}</span>
      </div>
      <div class="am-responders" role="group" aria-label="Choose interceptors">
        <For each={ships()} keyed={false}>
          {(v) => (
            <button
              disabled={!!v().hold}
              title={v().hold ?? v().ship.kind}
              aria-pressed={picked().includes(v().ship.hull) ? 'true' : 'false'}
              onClick={() => {
                const id = v().ship.hull;
                setPicked((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
                setFailed(false);
              }}
            >
              {v().ship.name}
              <small>{v().hold ?? duration(v().eta!)}</small>
            </button>
          )}
        </For>
      </div>
      <div class="am-field-actions">
        <Show
          when={!failed() && available().length}
          fallback={<span role="status">{failed() ? 'Order changed' : 'No ship ready'}</span>}
        >
          <button onClick={() => setPicked(all() ? [] : available().map((v) => v.ship.hull))}>
            {all() ? 'Clear' : 'Select all'}
          </button>
        </Show>
        <button
          class="am-field-primary"
          disabled={!selected().length}
          onClick={() => {
            if (!props.dispatch(selected().map((v) => v.ship.hull))) setFailed(true);
          }}
        >
          <Glyph name="radar" size={16} /> Dispatch{' '}
          {selected().length === 1 ? selected()[0].ship.name : selected().length ? selected().length + ' ships' : ''}
        </button>
      </div>
    </div>
  );
}

export function SpaceOperations(props: {
  layer: OperationsLayer;
  tab: SpaceTab;
  status: ReturnType<ShipSession['snapshot']>;
  watch: Watch;
  // Raiders are on the board against her where she is.
  raided?: boolean;
  switchTo: (tab: SpaceTab) => void;
  pick: (id: string) => void;
  close: () => void;
  manage: () => void;
  report: () => void;
  // The bounty on a world's raiders, in a few words, and how to open its contract.
  bounty?: (world: string) => { text: string; open: () => void } | undefined;
  selectContact: (id: string, choosing: boolean) => void;
  dispatch: (hulls: string[]) => boolean;
  recall: (patrol: Patrol) => void;
  engage: (patrol: Patrol) => boolean;
  resume: boolean;
  run?: (patrol: Patrol) => void;
  running: boolean;
  track: (ship: Capital) => void;
  launchHold?: string;
  bayHold?: string;
  collect: (order: GatherOrder) => boolean;
  repeat: (run: Gathering) => boolean;
  build: (recipe: RecipeId) => boolean;
}) {
  const industry = () => props.status.industry;
  const stock = createMemo(() => resourceReport(industry()));
  const site = () => {
    const layer = props.layer;
    return layer.mode === 'resources' ? layer.current : undefined;
  };
  const threats = () => {
    const layer = props.layer;
    return layer.mode === 'threats' ? layer : undefined;
  };
  const threat = () => threats()?.current;
  const contact = () => threats()?.contact;
  const [chosenHull, setChosenHull] = createSignal('');
  const group = () => threats()?.group ?? [];
  const patrol = () => group().find((p) => p.order.hull === chosenHull()) ?? threats()?.patrol;
  const arrived = () => group().filter((p) => p.station);
  const inbound = () => group().filter((p) => p.phase === 'outbound');
  const last = (ships: Patrol[]) =>
    ships.reduce<Patrol | undefined>((last, p) => (!last || p.remaining > last.remaining ? p : last), undefined);
  const lastArrival = () => last(inbound());
  const runTarget = () => lastArrival() ?? (arrived().length ? patrol() : last(group()));
  const canSend = () =>
    !props.running && contact()?.detail !== 'Neutralized' && interceptOptions(props.status).some((o) => !o.hold);
  function progress(p: Patrol) {
    const result = p.order.returnLeg?.outcome;
    if (result) {
      const label = { cleared: 'Cleared', disabled: 'Under tow', escaped: 'Escaped' }[result];
      return label + ' · Home in ' + duration(p.remaining);
    }
    if (p.station) return 'In contact · ' + Math.round(p.station.separation).toLocaleString('en-US') + ' km';
    if (p.phase === 'shadowing') return 'Seeking contact';
    return (p.phase === 'returning' ? 'Home in ' : 'Contact in ') + duration(p.remaining);
  }
  const choosing = () => threats()?.choosing && !!contact();
  const [recipe, setRecipe] = createSignal<RecipeId>('missiles');
  const [notice, setNotice] = createSignal('');
  let timeout: ReturnType<typeof setTimeout>;
  function announce(text: string) {
    clearTimeout(timeout);
    setNotice(text);
    timeout = setTimeout(() => setNotice(''), 3000);
  }
  onSettled(() => () => clearTimeout(timeout));
  const price = createMemo(() => quote(industry(), recipe()));
  const buildIssue = () => props.bayHold ?? orderIssue(industry(), recipe());
  const working = () => industry().bays.filter(Boolean).length;
  const nextJob = createMemo(
    () =>
      industry()
        .bays.filter((job) => !!job)
        .sort((a, b) => a.left - b.left)[0],
  );
  const localRisk = () =>
    props.raided
      ? 'Under attack'
      : props.watch.standing
        ? standings[props.watch.standing].name
        : zones[props.watch.zone].watch;
  const heading = () =>
    props.tab === 'threats'
      ? 'Threat map'
      : props.tab === 'build'
        ? 'Fabrication'
        : (props.status.orbit?.host.name ?? 'Aurora');
  function rangeOrTime() {
    const target = site();
    if (!target) return threat()?.distance;
    return target.active ? duration(target.active.home) + ' left' : duration(target.time) + ' trip';
  }
  const activeColor = () => (props.tab === 'build' ? '#86efd6' : props.layer.current?.color);
  function send() {
    const target = site();
    if (!target) return;
    const ok = target.active
      ? props.repeat(target.active.run)
      : props.collect({ site: target.id, craft: target.craft });
    if (ok) props.pick(target.id);
    else announce('Order unavailable. Check the site again.');
  }
  function fabricate() {
    const ok = props.build(recipe());
    announce(ok ? recipes[recipe()].name + ' ordered' : 'Bay order unavailable');
  }
  function siteDetail() {
    const target = site();
    if (!target) return '';
    const { active, stored, reserve } = target;
    if (active)
      return [active.phase, active.run.kg ? kg(active.run.kg) : 'Survey', props.status.paused ? 'Clock held' : '']
        .filter(Boolean)
        .join(' · ');
    return (
      props.launchHold ??
      target.issue ??
      (stored === undefined || reserve === undefined
        ? 'Survey to reveal the deposit'
        : kg(stored) + ' aboard · ' + kg(reserve) + ' at site')
    );
  }
  function callToAction() {
    const target = site();
    if (!target) return '';
    if (!target.active) return 'Send ' + target.craft;
    if (target.craft === 'scout') return 'Survey active';
    return target.active.run.repeat ? 'Stop repeating' : 'Repeat run';
  }
  return (
    <div class="am-field-hud" style={{ '--accent': activeColor() }}>
      <header class="am-field-heading">
        <button aria-label="Return to space view" onClick={() => props.close()}>
          <Glyph name="left" size={20} />
        </button>
        <div>
          <small>
            {props.tab === 'threats'
              ? (props.status.orbit?.host.name ?? 'Here') + ' / ' + localRisk()
              : 'Aurora / ' + (props.tab === 'build' ? 'Bays' : 'Sites')}
          </small>
          <h2>{heading()}</h2>
        </div>
      </header>
      <section class="am-field-panel" aria-label="Space operations">
        <nav aria-label="Map controls">
          <For each={tabs}>
            {([tab, icon, name]) => (
              <button
                aria-pressed={props.tab === tab ? 'true' : 'false'}
                onClick={() => {
                  setNotice('');
                  props.switchTo(tab);
                }}
              >
                <Glyph name={icon} size={16} />
                {name}
              </button>
            )}
          </For>
          <button aria-label="Close space operations" onClick={() => props.close()}>
            <Glyph name="close" size={19} />
          </button>
        </nav>
        <Show when={props.tab === props.layer.mode && !choosing() && props.layer.current}>
          <div class="am-field-row">
            <label class="am-field-picker">
              <strong>{props.layer.current.name}</strong>
              <Glyph name="down" size={16} />
              <select
                aria-label={threat() ? 'Threat location' : 'Resource site'}
                value={props.layer.current.id}
                onChange={(event) => {
                  setNotice('');
                  props.pick(event.currentTarget.value);
                }}
              >
                <For each={props.layer.items} keyed={false}>
                  {(item) => (
                    <option value={item().id}>
                      {item().name} · {threat() ? item().detail : item().title}
                      {threat() && props.status.patrols.some((p) => p.order.world === item().id) ? ' · Deployed' : ''}
                    </option>
                  )}
                </For>
              </select>
            </label>
            <span>{rangeOrTime()}</span>
          </div>
        </Show>
        <Show when={props.tab === 'resources'}>
          <p class="am-field-detail" role="status">
            {notice() || siteDetail() || 'Local gathering resumes in orbit.'}
          </p>
          <div class="am-field-meter">
            <For each={materialIds}>
              {(id) => (
                <i
                  style={{
                    width: (100 * industry().stores[id]) / stock().capacity + '%',
                    background: materials[id].color,
                  }}
                />
              )}
            </For>
            <i class="am-field-inbound" style={{ width: (100 * stock().inbound) / stock().capacity + '%' }} />
          </div>
          <div class="am-field-row am-field-stock">
            <span>{kg(stock().free)} free</span>
            <span>
              {stock().inbound
                ? kg(stock().inbound) + ' inbound'
                : 'Scouts ' + stock().scouts + ' · Harvesters ' + stock().harvesters}
            </span>
          </div>
          <div class="am-field-actions">
            <button onClick={() => props.manage()}>Manage all</button>
            <Show when={site()}>
              {(target) => (
                <button
                  class="am-field-primary"
                  onClick={send}
                  disabled={target().active ? target().craft === 'scout' : !!(props.launchHold || target().issue)}
                  aria-pressed={
                    target().active && target().craft === 'harvester'
                      ? target().active?.run.repeat
                        ? 'true'
                        : 'false'
                      : undefined
                  }
                >
                  <Glyph name={target().active ? 'clockwise' : 'rocket'} size={16} />
                  {callToAction()}
                </button>
              )}
            </Show>
          </div>
        </Show>
        <Show when={props.tab === 'build'}>
          <div class="am-field-row">
            <label class="am-field-picker">
              <strong>{recipes[recipe()].name}</strong>
              <Glyph name="down" size={16} />
              <select
                aria-label="Build item"
                value={recipe()}
                onChange={(e) => {
                  setRecipe(e.currentTarget.value as RecipeId);
                  setNotice('');
                }}
              >
                <For each={recipeIds}>{(id) => <option value={id}>{recipes[id].name}</option>}</For>
              </select>
            </label>
            <span>{duration(price().seconds / pace(industry()))}</span>
          </div>
          <div class="am-field-cost">
            <For each={materialIds}>
              {(id) => (
                <Show when={price().cost[id]}>
                  {(amount) => (
                    <span style={{ color: materials[id].color }} data-short={amount() > industry().stores[id]}>
                      {materials[id].name}{' '}
                      <b>
                        {amount()} / {industry().stores[id]} kg
                      </b>
                    </span>
                  )}
                </Show>
              )}
            </For>
          </div>
          <div class="am-field-row am-field-stock">
            <span role="status">
              {notice() ||
                buildIssue() ||
                (nextJob() ? 'Next in ' + duration(nextJob().left / pace(industry())) : 'Cost / aboard')}
            </span>
            <span>
              {working()}/{industry().bays.length} bays · {industry().queue.length} queued
            </span>
          </div>
          <div class="am-field-actions">
            <button onClick={() => props.manage()}>Bay orders</button>
            <button class="am-field-primary" disabled={!!buildIssue()} onClick={fabricate}>
              <Glyph name="industry" size={16} />
              Order build
            </button>
          </div>
        </Show>
        <Show when={props.tab === 'threats' && threat()}>
          {(world) => (
            <Show
              when={!choosing()}
              fallback={
                <InterceptPicker
                  status={props.status}
                  world={world().id}
                  destination={world().name}
                  target={contact()!.name}
                  back={() => props.selectContact(contact()!.id, false)}
                  dispatch={props.dispatch}
                />
              }
            >
              <Show
                when={patrol()}
                fallback={
                  <p class="am-field-detail">
                    <b>{world().state}</b> · {world().roster}
                    <Show when={props.bounty?.(world().id)}>
                      {(bounty) => (
                        <button class="am-bounty" title="Open the contract" onClick={() => bounty().open()}>
                          {bounty().text}
                        </button>
                      )}
                    </Show>
                  </p>
                }
              >
                {(mission) => (
                  <div class="am-mission" role="status">
                    <Show when={mission().station && canSend()}>
                      <button
                        class="am-track-ally"
                        aria-label="Track ally"
                        onClick={() => props.track({ ...mission().ship, id: world().id })}
                      >
                        <Glyph name="focus" size={16} />
                      </button>
                    </Show>
                    <Show when={group().length > 1} fallback={<b>{mission().ship.name}</b>}>
                      <label class="am-group">
                        {mission().ship.name} · {group().length} <Glyph name="down" size={12} />
                        <select
                          aria-label="Deployed ships"
                          value={mission().order.hull}
                          onChange={(e) => setChosenHull(e.currentTarget.value)}
                        >
                          <For each={group()} keyed={false}>
                            {(p) => (
                              <option value={p().order.hull}>
                                {p().ship.name} · {progress(p())}
                              </option>
                            )}
                          </For>
                        </select>
                      </label>
                    </Show>
                    <span>{progress(mission())}</span>
                    <i style={{ width: 100 * mission().progress + '%' }} />
                  </div>
                )}
              </Show>
              <Show when={contact()} fallback={<p>No current traffic fix</p>}>
                {(vessel) => (
                  <label class="am-field-picker am-field-contact">
                    <strong>
                      {vessel().name} · {vessel().detail}
                    </strong>
                    <Glyph name="down" size={15} />
                    <select
                      aria-label="Threat contact"
                      value={vessel().id}
                      onChange={(e) => props.selectContact(e.currentTarget.value, false)}
                    >
                      <For each={world().ships} keyed={false}>
                        {(v) => (
                          <option value={v().id}>
                            {v().name} · {v().detail}
                            {world().patrols.find((p) => p.order.target === v().id) ? ' · Assigned' : ''}
                          </option>
                        )}
                      </For>
                    </select>
                  </label>
                )}
              </Show>
              <div class="am-field-actions am-threat-actions">
                <Show
                  when={props.run && runTarget()?.remaining && (!arrived().length || props.running || !!lastArrival())}
                  fallback={
                    <>
                      <Show when={!patrol()?.station && !arrived().length}>
                        <button aria-label="Threat report" onClick={() => props.report()}>
                          Report
                        </button>
                      </Show>
                      <Show when={patrol()?.station && !canSend()}>
                        <button
                          aria-label="Track ally"
                          onClick={() => props.track({ ...patrol()!.ship, id: world().id })}
                        >
                          Track
                        </button>
                      </Show>
                      <Show when={!patrol()?.station && contact()?.ship}>
                        {(ship) => (
                          <button aria-label="Track ship" onClick={() => props.track(ship())}>
                            Track
                          </button>
                        )}
                      </Show>
                      <Show when={!patrol()?.station && !contact()?.ship}>
                        <button
                          aria-label="Build ammo"
                          onClick={() => {
                            setRecipe('missiles');
                            setNotice('');
                            props.switchTo('build');
                          }}
                        >
                          Ammo
                        </button>
                      </Show>
                    </>
                  }
                >
                  <button
                    class="am-field-primary"
                    title="Advance the voyage clock and pause on arrival"
                    onClick={() => props.run?.(runTarget()!)}
                  >
                    <Glyph name="clockwise" size={16} />
                    {props.running
                      ? 'Pause clock'
                      : runTarget()?.phase === 'returning'
                        ? 'Run home'
                        : group().length > 1
                          ? 'Rally fleet'
                          : 'Run to contact'}
                  </button>
                </Show>
                <Show when={arrived().length && !props.running}>
                  <button
                    class="am-field-primary am-engage"
                    onClick={() => {
                      if (!props.engage(patrol()?.station ? patrol()! : arrived()[0]))
                        announce('Contact changed. Check the current intercept.');
                    }}
                  >
                    <Glyph name="focus" size={16} /> {props.resume ? 'Resume' : 'Join battle'}
                    {arrived().length > 1 ? ' · ' + arrived().length : ''}
                  </button>
                </Show>
                <Show when={patrol() && canSend()}>
                  <button onClick={() => props.selectContact(contact()!.id, true)} aria-label="Send reinforcements">
                    + Ship
                  </button>
                </Show>
                <Show
                  when={patrol()}
                  fallback={
                    <button
                      class="am-field-primary"
                      disabled={!contact()}
                      onClick={() => props.selectContact(contact()!.id, true)}
                    >
                      <Glyph name="radar" size={16} /> Intercept
                    </button>
                  }
                >
                  {(mission) => (
                    <button
                      aria-label={mission().phase === 'returning' ? 'Returning' : 'Recall ' + mission().ship.name}
                      class="am-recall"
                      disabled={props.running || mission().phase === 'returning'}
                      onClick={() => props.recall(mission())}
                    >
                      {mission().phase === 'returning'
                        ? 'Returning'
                        : props.status.state.elapsed === mission().order.issued
                          ? 'Cancel'
                          : 'Recall'}
                    </button>
                  )}
                </Show>
              </div>
            </Show>
          )}
        </Show>
      </section>
    </div>
  );
}
