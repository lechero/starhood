import { Show } from 'solid-js';
import { EntryLink } from '~/components/ui/EntryLink';
import { Glyph } from '~/components/ui/icons';
import { useDeckWord } from './deck-words';
import { DeckIcon } from './deck-icons';
import { frontiersPage } from '~/engine/encyclopedia-links';
import type { FleetObserver } from '~/engine/fleet-observer';
import { authorityFor, authorityNames } from '~/engine/vessel-roster';
import { AU_KM } from '~/lib/astro/constants';
import { formatDistance } from '~/lib/astro/format';
import type { Vec3 } from '~/lib/astro/kepler';
import { type Report, sourceInk } from '~/lib/flight/orbit-sensors';
import { norm } from '~/lib/flight/navigation';
import { subtract } from '~/lib/flight/propagator';

const km = (value: number) => Math.round(value).toLocaleString('en-US');

// The ship picked on the Admiral's chart: who she is, how far off she is, and
// what can be done about her. The chart itself stays where it is.
export function ShipCard(props: {
  contact: FleetObserver;
  report?: Report;
  // Where Aurora is, for the range.
  from: Vec3;
  // Aurora's own flight to her, if she is on one.
  passage?: 'flying' | 'keeping';
  intercept?: { assigned: boolean; ready?: boolean };
  openIntercept: () => void;
  navigate: () => void;
  follow: () => void;
  lookAt?: () => void;
  move?: () => void;
  close: () => void;
}) {
  const ship = () => props.contact.ship;
  const range = () => norm(subtract(props.contact.status.state.position, props.from));
  useDeckWord('pick');
  useDeckWord('intercept', () => props.move || props.intercept);
  return (
    <section
      class="am-pick"
      aria-label={'Picked ship · ' + ship().name}
      style={{ '--ship': '#' + ship().color.toString(16).padStart(6, '0') }}
    >
      <header>
        <div>
          <small>
            {props.report && authorityFor(ship()) === 'command' ? 'Fleet contact' : authorityNames[authorityFor(ship())]} <b>/</b>{' '}
            <Show when={frontiersPage(ship().faction)} fallback={ship().faction}>
              {(page) => (
                <EntryLink id={page()} about={ship().faction}>
                  {ship().faction}
                </EntryLink>
              )}
            </Show>
          </small>
          <h2>{ship().name}</h2>
          <p>
            <EntryLink id={ship().hull} about={'the ' + ship().kind.toLowerCase()}>
              {ship().kind}
            </EntryLink>
          </p>
        </div>
        <button class="am-pick-close" aria-label={'Let go of ' + ship().name} title="Let go (Esc)" onClick={() => props.close()}>
          <Glyph name="close" size={15} />
        </button>
      </header>
      <Show when={props.report}>{report =>
        <div class="uc-source" style={{ '--source': sourceInk[report().source] }}>
          <strong>{report().source === 'IFF' ? 'Network only' : report().source === 'Drone' ? 'Sensor drone' : 'Onboard · ' + report().source}</strong>
          <span>{report().via ? 'IFF via ' + report().via : 'No network ID'}</span>
          <Show when={report().blockedBy}>{name => <span>{name()} blocks direct sight</span>}</Show>
        </div>
      }</Show>
      <dl>
        <div>
          <dt>Range</dt>
          <dd>
            <Show when={range() < 1e6} fallback={formatDistance(range() / AU_KM)}>
              {range() < 100 ? range().toFixed(1) : km(range())} <em>km</em>
            </Show>
          </dd>
        </div>
        <div>
          <dt>Altitude</dt>
          <dd>
            {km(props.contact.altitude)} <em>km</em>
          </dd>
        </div>
        <div>
          <dt>Speed</dt>
          <dd>
            {props.contact.speed.toFixed(2)} <em>km/s</em>
          </dd>
        </div>
      </dl>
      <div class="am-pick-does" data-intercept={props.intercept ? 'true' : undefined}>
        <Show when={props.move}>
          <button class="am-pick-intercept" onClick={() => props.move?.()}>
            <Glyph name="cube" size={15} /> Move
          </button>
        </Show>
        <Show when={props.intercept}>
          {(intercept) => (
            <button class="am-pick-intercept" onClick={() => props.openIntercept()}>
              {intercept().ready ? 'Join battle' : intercept().assigned ? 'Orders' : 'Intercept'}
            </button>
          )}
        </Show>
        <Show
          when={props.passage ?? props.contact.doing}
          fallback={
            <button
              class="am-pick-go"
              title={'See what the flight to ' + ship().name + ' would take, and fly it'}
              onClick={() => props.navigate()}
            >
              <Glyph name="rocket" size={15} /> Navigate
            </button>
          }
        >
          <span class="am-pick-go">
            {props.passage ? (props.passage === 'keeping' ? 'In company' : 'Under way to her') : props.contact.doing}
          </span>
        </Show>
        <button title={'Centre the chart on ' + ship().name} onClick={() => props.follow()}>
          <Glyph name="focus" size={15} /> Follow
        </button>
        <Show when={props.lookAt}>
          <button title={'Turn the view towards ' + ship().name} onClick={() => props.lookAt?.()}>
            <DeckIcon name="look" size={17} /> Look at
          </button>
        </Show>
      </div>
    </section>
  );
}

export function PlaceCard(props: {
  name: string;
  detail: string;
  orbit: () => void;
  jobs?: () => void;
  inspect?: () => void;
  plot?: () => void;
  economy?: () => void;
  lookFrom?: () => void;
  lookAt?: () => void;
  close: () => void;
}) {
  useDeckWord('pick');
  return (
    <section class="am-pick" aria-label={'Selected ' + props.name} style={{ '--ship': '#dad7d0' }}>
      <header>
        <div>
          <small>{props.detail}</small>
          <h2>{props.name}</h2>
        </div>
        <button class="am-pick-close" aria-label={'Close ' + props.name} onClick={() => props.close()}>
          <Glyph name="close" size={16} />
        </button>
      </header>
      <div class="am-pick-does am-place">
        <Show when={props.plot}>
          <button class="am-pick-go" onClick={() => props.plot?.()}><Glyph name="route" /> Plot course</button>
        </Show>
        <Show when={props.jobs}>
          <button onClick={() => props.jobs?.()}><Glyph name="jobs" /> Jobs</button>
        </Show>
        <Show when={props.inspect}>
          <button onClick={() => props.inspect?.()}><Glyph name="station" /> Inspect</button>
        </Show>
        <button onClick={() => props.orbit()}><Glyph name="orbit" /> Orbit</button>
        <Show when={props.economy}>
          <button onClick={() => props.economy?.()}><Glyph name="trends" /> Economy</button>
        </Show>
        <Show when={props.lookFrom}>
          <button title={'Put ' + props.name + ' in the middle and look out from there'} onClick={() => props.lookFrom?.()}>
            <DeckIcon name="look" size={18} /> Look from
          </button>
        </Show>
        <Show when={props.lookAt}>
          <button title={'Turn the view towards ' + props.name} onClick={() => props.lookAt?.()}>
            <DeckIcon name="look" size={18} /> Look at
          </button>
        </Show>
      </div>
    </section>
  );
}
