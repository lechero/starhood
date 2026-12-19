import { For, Show, createSignal } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { HullIcon } from './HullView';
import { TANK_CAPACITY } from '~/lib/flight/fuel';
import type { FlightControls, FlightSnapshot } from '~/engine/flight';
import { FormationEditor, Shapes } from './FormationEditor';
import { RadarShip } from './Radar';
import './formation.css';

type Ship = FlightSnapshot['ships'][number];

export function FleetPanel(props: {
  status: FlightSnapshot;
  open: boolean;
  radar: boolean;
  command: boolean;
  onMulti: () => void;
  onToggle: () => void;
  onSelect: (id: number) => void;
  onRestart: (id: number) => void;
  onAdd: (site: string) => void;
  onForm: FlightControls['form'];
  onReshape: FlightControls['reshape'];
  onSplit: FlightControls['split'];
  onCover: () => void;
  onRefit: () => void;
  onCard: () => void;
  onCommand: () => void;
  duration: (t: number) => string;
}) {
  const [site, setSite] = createSignal('');
  const [editing, setEditing] = createSignal(false);
  const choosing = () => props.command && !!props.status.salvo;
  const included = (id: number) =>
    choosing()
      ? !!props.status.salvo?.members.some((ship) => ship.id === id && ship.included)
      : props.status.selected === id;
  const current = () => props.status.ships.find((s) => s.id === props.status.selected)!;
  const body = (id: string) => props.status.bodies.find((item) => item.body.id === id)!.body.name;
  const launch = () => site() || props.status.reference;
  const label = (ship: Ship) => {
    if (!ship.hull) return 'Disabled · Restore';
    if (ship.course?.intercept)
      return 'Intercept H' + ship.course.intercept.number + ' · ' + props.duration(ship.remaining);
    if (ship.draft) return 'Planning · ' + body(ship.target);
    if (ship.queued) return 'Queued · ' + body(ship.target);
    if (ship.phase === 'parked') return body(ship.reference) + ' orbit';
    if (ship.phase === 'arrived') return 'At ' + body(ship.reference);
    return body(ship.target) + ' · ' + props.duration(ship.remaining);
  };

  return (
    <aside class={['nav-fleet panel', { 'is-open': props.open }]} aria-label="Fleet">
      <button
        class="fleet-toggle"
        type="button"
        aria-label="Fleet"
        aria-expanded={props.open ? 'true' : 'false'}
        onClick={() => {
          setEditing(false);
          props.onToggle();
        }}
      >
        <Glyph name="rocket" size={16} /> Fleet <b>{props.status.ships.length}</b>
        <Glyph name={props.open ? 'up' : 'down'} size={14} />
      </button>
      <Show when={props.open}>
        <Show when={editing()}>
          <FormationEditor status={props.status} onClose={() => setEditing(false)} onForm={props.onForm} />
        </Show>
        <Show when={!editing()}>
          <Show when={props.status.formation}>
            {(formation) => (
              <section class="formation-card">
                <strong>
                  {formation().name} · {formation().count}
                </strong>
                <small>
                  {props.status.assembling
                    ? 'Rendezvous · ' + props.duration(props.status.assembling)
                    : formation().shape + ' · ' + props.status.cover.length + ' covering ' + current().name}
                </small>
                <Shapes
                  current={formation().shape}
                  onChoose={props.onReshape}
                  disabled={!!props.status.assembling || props.status.planning || props.status.combat.active}
                />
                <button
                  type="button"
                  class="formation-cover"
                  aria-label="Protect fleetmates"
                  aria-pressed={current().pd.cover ? 'true' : 'false'}
                  disabled={!!props.status.preview || props.status.appending}
                  onClick={props.onCover}
                >
                  <Glyph name="shield" size={14} />
                  {current().pd.cover ? 'Protect fleetmates' : 'Self defense only'}
                </button>
              </section>
            )}
          </Show>
          <Show when={props.command}>
            <section class="radar-ship command-readiness" aria-label="Fleet readiness">
              <strong>
                Operational
                <span>
                  {props.status.ships.filter((s) => s.hull).length} / {props.status.ships.length}
                </span>
              </strong>
              <span>
                Point defense ready<b>{props.status.ships.filter((s) => s.hull && s.pd.ready).length}</b>
              </span>
              <span>
                Under way<b>{props.status.underway}</b>
              </span>
              <button
                type="button"
                class="formation-new"
                aria-pressed={choosing() ? 'true' : 'false'}
                onClick={() => props.onMulti()}
              >
                <Glyph name="dots" size={15} />
                {choosing() ? 'Salvo group · ' + props.status.salvo!.count : 'Select ships for salvo'}
              </button>
            </section>
          </Show>
          <Show when={props.radar}>
            <RadarShip status={props.status} />
          </Show>
          <div class="fleet-list">
            <For each={props.status.ships} keyed={false}>
              {(ship) => (
                <button
                  type="button"
                  class="fleet-item"
                  aria-label={(ship().hull ? (choosing() ? 'Toggle ' : 'Command ') : 'Restore ') + ship().name}
                  aria-pressed={included(ship().id) ? 'true' : 'false'}
                  onClick={() => (ship().hull ? props.onSelect(ship().id) : props.onRestart(ship().id))}
                  style={{ '--ship': ship().colour }}
                >
                  <HullIcon class="fleet-hull" design={ship().design} accent={ship().colour} />
                  <span>
                    <strong>
                      {ship().name}{' '}
                      <Show when={ship().fleetName}>
                        <span class="fleet-badge">
                          {ship().lead ? '★ ' : ''}
                          {ship().fleetName}
                        </span>
                      </Show>
                      <Show when={ship().hull < 100}>
                        <em>{ship().hull}% hull</em>
                      </Show>
                    </strong>
                    <small>
                      {ship().shipClass} · {label(ship())}
                      {ship().route.length > 1 ? ' · ' + (ship().legIndex + 1) + '/' + ship().route.length : ''}
                    </small>
                    <Show when={ship().fleet}>
                      <small class="fleet-battery">
                        PD ·{' '}
                        {!ship().pd.pd
                          ? 'Hold'
                          : !ship().pd.bursts
                            ? 'Empty'
                            : ship().pd.cooldown
                              ? props.duration(ship().pd.cooldown)
                              : ship().pd.cover
                                ? 'Cover'
                                : 'Self'}
                        {' · '}
                        {ship().pd.bursts} left
                      </small>
                    </Show>
                  </span>
                  <b class="fleet-reserve" title="Remaining fuel">
                    <i style={{ width: Math.round((100 * ship().fuel) / TANK_CAPACITY) + '%' }} />
                    {Math.round((100 * ship().fuel) / TANK_CAPACITY)}%
                  </b>
                </button>
              )}
            </For>
          </div>
          <div class="fleet-tools">
            <button
              type="button"
              class="formation-new fleet-shipyard"
              aria-label="Ship card"
              title="Inspect selected ship"
              onClick={() => props.onCard()}
            >
              <Glyph name="info" size={15} />
            </button>
            <button
              type="button"
              class="formation-new fleet-shipyard"
              aria-label="Shipyard"
              onClick={() => props.onRefit()}
            >
              <Glyph name="layers" size={15} /> Shipyard
            </button>
            <button
              type="button"
              class="formation-new fleet-shipyard"
              title="Command the Nightwatch task groups"
              aria-label="Fleet command"
              onClick={() => props.onCommand()}
            >
              <Glyph name="shield" size={15} /> {props.command ? 'Nightwatch' : 'Fleet command'}
            </button>
          </div>
          <Show
            when={props.status.formation}
            fallback={
              <button
                type="button"
                class="formation-new"
                disabled={!!current().joinBlock}
                aria-label="Form fleet"
                onClick={() => setEditing(true)}
              >
                <Glyph name="dots" size={15} /> Form fleet{current().joinBlock ? ' · ' + current().joinBlock : ''}
              </button>
            }
          >
            <Show
              when={
                !current().joinBlock &&
                !props.status.assembling &&
                props.status.ships.some((s) => !s.fleet && !s.joinBlock)
              }
            >
              <button type="button" class="formation-new" onClick={() => setEditing(true)}>
                <Glyph name="plus" size={14} /> Add escorts
              </button>
            </Show>
            <div class="formation-actions">
              <Show when={(props.status.formation?.count ?? 0) > 2}>
                <button
                  type="button"
                  disabled={!!props.status.assembling || !!props.status.preview || props.status.appending}
                  onClick={() => props.onSplit(false)}
                >
                  Leave fleet
                </button>
              </Show>
              <button
                type="button"
                disabled={!!props.status.assembling || !!props.status.preview || props.status.appending}
                onClick={() => props.onSplit(true)}
              >
                Disband
              </button>
            </div>
          </Show>
          <div class="fleet-add">
            <label class="sh-select">
              {body(launch())}
              <Glyph name="down" size={13} />
              <select
                aria-label="New ship launch site"
                value={launch()}
                onChange={(event) => setSite(event.currentTarget.value)}
              >
                <For each={props.status.bodies} keyed={false}>
                  {(item) => <option value={item().body.id}>{item().body.name}</option>}
                </For>
              </select>
            </label>
            <button
              type="button"
              title={'Add a ship in ' + body(launch()) + ' orbit'}
              onClick={() => props.onAdd(launch())}
            >
              <Glyph name="plus" size={14} /> Add ship
            </button>
          </div>
        </Show>
      </Show>
    </aside>
  );
}
