import { Show, createMemo } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { type Fleet } from '~/lib/flight/ship-dispatch';
import { marketAt } from '~/lib/flight/ship-economy';
import { suppliers } from '~/lib/flight/ship-freight';
import { type Hub, incident, manifest, rescued, cycleAt, trafficClock } from '~/lib/flight/ship-traffic';
import { stopName } from '~/engine/outposts/route';
import { cr, countdown } from './FreightPanel';
import './traffic.css';

export function TrafficPanel(props: {
  hub: Hub;
  fleet: Fleet;
  now: number;
  assigned?: number;
  signal: () => void;
  market: () => void;
  inspect: (slot: number) => void;
  visible: boolean;
  toggle: () => void;
}) {
  const hub = () => props.hub;
  const exchange = createMemo(() => props.fleet.exchange);
  const clock = () => trafficClock(exchange(), props.now);
  const active = () => props.assigned !== undefined;
  const clear = () => !active() && rescued(exchange(), hub().port);
  const alert = () => incident(hub().port, props.assigned ?? cycleAt(exchange()));
  const inbound = () => manifest(hub().port, exchange().shift);
  const price = () => marketAt(props.fleet, inbound().source, hub().port);
  return (
    <aside class="lt-panel" aria-label="Local traffic">
      <header>
        <span>
          <i />
          Live traffic
        </span>
        <button
          aria-pressed={props.visible ? 'true' : 'false'}
          onClick={() => props.toggle()}
          aria-label="Show traffic on dial"
        >
          <Glyph name="layers" size={15} />
          {props.visible ? 'On' : 'Off'}
        </button>
      </header>
      <button
        class="lt-call"
        data-clear={clear()}
        data-assigned={active()}
        onClick={() => props.signal()}
        aria-label={clear() ? 'Inspect rescue station' : active() ? 'Track distress response' : 'Open distress call'}
      >
        <span>
          <Glyph name="signal" size={16} />
          {clear() ? 'All clear' : active() ? 'Assigned' : 'SOS'}{' '}
          <time>{active() ? 'Locked' : countdown(clock().callSeconds)}</time>
        </span>
        <strong>{clear() ? hub().rescue : alert().title}</strong>
        <small>{clear() ? 'Response completed' : hub().rescue + ' · ' + cr(alert().reward)}</small>
        <Show when={!clear()}>
          <p>
            {alert().kg} kg · {suppliers[alert().source].goods}
          </p>
        </Show>
      </button>
      <button class="lt-freight" onClick={() => props.market()} aria-label="Inspect incoming freight">
        <span>
          <Glyph name="ship" size={15} />
          {hub().line} <time>{countdown(clock().seconds)}</time>
        </span>
        <strong>
          {suppliers[inbound().source].goods} · {inbound().kg} kg
        </strong>
        <small>
          {stopName(hub().port)} · {price().bid} cr/kg
        </small>
        <div>
          <i style={{ width: 100 * clock().progress + '%' }} />
        </div>
      </button>
      <footer>
        <button onClick={() => props.inspect(hub().slot)}>
          <Glyph name="station" size={15} />
          {hub().rescue}
          <Glyph name="right" size={14} />
        </button>
        <button onClick={() => props.inspect(hub().slot + 1)}>
          <Glyph name="station" size={15} />
          {hub().pier}
          <Glyph name="right" size={14} />
        </button>
      </footer>
    </aside>
  );
}
