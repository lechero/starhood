import { For, Show, createMemo, createSignal, onSettled } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { resourceReport } from '~/engine/admiral-operations';
import type { Capital } from '~/engine/capitals';
import type { ShipSession } from '~/engine/ship-session';
import type { OperationsLayer, SpaceMode } from '~/engine/space-operations';
import { duration } from '~/lib/astro/format';
import {
  bill,
  materialIds,
  materials,
  orderIssue,
  pace,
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

export function SpaceOperations(props: {
  layer: OperationsLayer;
  tab: SpaceTab;
  status: ReturnType<ShipSession['snapshot']>;
  watch: Watch;
  switchTo: (tab: SpaceTab) => void;
  pick: (id: string) => void;
  close: () => void;
  manage: () => void;
  report: () => void;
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
  const threat = () => {
    const layer = props.layer;
    return layer.mode === 'threats' ? layer.current : undefined;
  };
  const [recipe, setRecipe] = createSignal<RecipeId>('missiles');
  const [shipName, setShipName] = createSignal('');
  const [notice, setNotice] = createSignal('');
  let timeout: ReturnType<typeof setTimeout>;
  function announce(text: string) {
    clearTimeout(timeout);
    setNotice(text);
    timeout = setTimeout(() => setNotice(''), 3000);
  }
  onSettled(() => () => clearTimeout(timeout));
  const contact = createMemo(() => {
    const ships = threat()?.ships;
    return ships?.find((v) => v.name === shipName()) ?? ships?.[0];
  });
  const price = createMemo(() => bill(industry(), recipe()));
  const buildIssue = () => props.bayHold ?? orderIssue(industry(), recipe());
  const working = () => industry().bays.filter(Boolean).length;
  const nextJob = createMemo(
    () =>
      industry()
        .bays.filter((job) => !!job)
        .sort((a, b) => a.left - b.left)[0],
  );
  const localRisk = () => (props.watch.standing ? standings[props.watch.standing].name : zones[props.watch.zone].watch);
  const heading = () =>
    props.tab === 'threats'
      ? 'Threat board'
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
        <Show when={props.tab === props.layer.mode && props.layer.current}>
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
            <>
              <p class="am-field-detail">
                <b>{world().state}</b> · {world().roster}
              </p>
              <Show when={contact()} fallback={<p>No current traffic fix</p>}>
                {(vessel) => (
                  <label class="am-field-picker am-field-contact">
                    <strong>
                      {vessel().name} · {vessel().detail}
                    </strong>
                    <Glyph name="down" size={15} />
                    <select
                      aria-label="Threat contact"
                      value={vessel().name}
                      onChange={(e) => setShipName(e.currentTarget.value)}
                    >
                      <For each={world().ships} keyed={false}>
                        {(v) => (
                          <option value={v().name}>
                            {v().name} · {v().detail}
                          </option>
                        )}
                      </For>
                    </select>
                  </label>
                )}
              </Show>
              <div class="am-field-actions">
                <button onClick={() => props.report()}>Threat report</button>
                <Show
                  when={contact()?.ship}
                  fallback={
                    <button
                      class="am-field-primary"
                      onClick={() => {
                        setRecipe('missiles');
                        setNotice('');
                        props.switchTo('build');
                      }}
                    >
                      <Glyph name="industry" size={16} />
                      Build ammo
                    </button>
                  }
                >
                  {(ship) => (
                    <button class="am-field-primary" onClick={() => props.track(ship())}>
                      <Glyph name="focus" size={16} />
                      Track ship
                    </button>
                  )}
                </Show>
              </div>
            </>
          )}
        </Show>
      </section>
    </div>
  );
}
