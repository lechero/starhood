import { For, Show, createSignal } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { TANK_CAPACITY } from '~/lib/flight/fuel';
import type { FlightSnapshot } from '~/engine/flight';

type Ship = FlightSnapshot['ships'][number];

export function FleetPanel(props: {
  status: FlightSnapshot;
  open: boolean;
  onToggle: () => void;
  onSelect: (id: number) => void;
  onRestart: (id: number) => void;
  onAdd: (site: string) => void;
  duration: (t: number) => string;
}) {
  const [site, setSite] = createSignal('');
  const body = (id: string) => props.status.bodies.find((item) => item.body.id === id)!.body.name;
  const launch = () => site() || props.status.reference;
  const label = (ship: Ship) => {
    if (!ship.hull) return 'Disabled · Restore';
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
        onClick={() => props.onToggle()}
      >
        <Glyph name="rocket" size={16} /> Fleet <b>{props.status.ships.length}</b>
        <Glyph name={props.open ? 'up' : 'down'} size={14} />
      </button>
      <Show when={props.open}>
        <div class="fleet-list">
          <For each={props.status.ships} keyed={false}>
            {(ship) => (
              <button
                type="button"
                class="fleet-item"
                aria-label={(ship().hull ? 'Command ' : 'Restore ') + ship().name}
                aria-pressed={props.status.selected === ship().id ? 'true' : 'false'}
                onClick={() => (ship().hull ? props.onSelect(ship().id) : props.onRestart(ship().id))}
                style={{ '--ship': ship().colour }}
              >
                <span class="fleet-symbol" />
                <span>
                  <strong>
                    {ship().name}{' '}
                    <Show when={ship().hull < 100}>
                      <em>{ship().hull}% hull</em>
                    </Show>
                  </strong>
                  <small>
                    {label(ship())}
                    {ship().route.length > 1 ? ' · ' + (ship().legIndex + 1) + '/' + ship().route.length : ''}
                  </small>
                </span>
                <b class="fleet-reserve" title="Remaining fuel">
                  {Math.round((100 * ship().fuel) / TANK_CAPACITY)}%
                </b>
              </button>
            )}
          </For>
        </div>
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
    </aside>
  );
}
