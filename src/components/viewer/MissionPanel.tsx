import { For, Show, createSignal } from 'solid-js';
import { HullIcon } from './HullView';
import { Glyph } from '~/components/ui/icons';
import type { FlightControls, FlightSnapshot } from '~/engine/flight';
import { formatNumber } from '~/lib/astro/format';
import { TANK_CAPACITY } from '~/lib/flight/fuel';
import { afterStop, reserve } from '~/lib/flight/route';
import { BROADCAST_RANGE, PULSE_RANGE } from '~/lib/flight/sensors';

const percent = (fuel: number) => Math.round((100 * fuel) / TANK_CAPACITY) + '%';
const km = (distance: number) => formatNumber(Math.round(distance)) + ' km';

export function MissionPanel(props: {
  status: FlightSnapshot;
  controls: FlightControls;
  mode: 'route' | 'sensors';
  duration: (seconds: number) => string;
  onClose: () => void;
  inspected: number | null;
  onLocate: (number: number) => void;
  onTarget: (number: number) => void;
  onLaunch: () => void;
  onRadar: () => void;
  onAppend: () => void;
  onOverview: () => void;
}) {
  const s = () => props.status;
  const [message, setMessage] = createSignal('');
  const body = (id: string) => s().bodies.find((item) => item.body.id === id)!.body.name;
  const ship = (id: number) => s().ships.find((item) => item.id === id)!;
  const last = () => s().route.at(-1)!;
  const canEdit = () => !s().planning && s().phase !== 'arrived';
  const sensors = () => s().sensors;
  const preview = () => !!s().preview || s().appending;
  return (
    <section class="mission-panel panel" aria-label={props.mode === 'route' ? 'Ship itinerary' : 'Sensor console'}>
      <header>
        {ship(s().selected).name} · {props.mode === 'route' ? 'Itinerary' : 'Sensors'}
        <button class="sh-icon" type="button" aria-label="Close panel" onClick={() => props.onClose()}>
          <Glyph name="close" />
        </button>
      </header>
      <Show when={props.mode === 'route' && s().route.length > 0}>
        <div class="mission-data">
          <span>
            {s().route.length} {s().route.length === 1 ? 'leg' : 'legs'} from {body(s().route[0].course.origin)}
          </span>
          <b>
            {last().course.arrival > s().fleetTime
              ? props.duration(last().course.arrival - s().fleetTime) + ' left'
              : 'Complete'}
          </b>
        </div>
        <ol class="route-legs">
          <For each={s().route} keyed={false}>
            {(leg, i) => {
              const course = () => leg().course;
              const done = () => course().arrival <= s().fleetTime;
              const toggle = () => {
                const ok = props.controls.setRefuel(i, !leg().refuel);
                setMessage(ok ? '' : 'A later leg needs this refill. Remove that leg first.');
              };
              return (
                <li class={{ done: done(), current: i === s().legIndex && !done(), refill: leg().refuel }}>
                  <b>{i + 1}</b>
                  <div>
                    <strong>{body(course().target)}</strong>{' '}
                    <small>
                      {done()
                        ? 'Arrived'
                        : s().appending && i === s().legIndex
                          ? 'Draft'
                          : '+' + props.duration(course().arrival - s().fleetTime)}
                    </small>
                    <span>
                      {course().drive} G · {percent(reserve(course()))} left{leg().refuel ? ' → 100%' : ''}
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label={'Refuel at stop ' + (i + 1) + ' ' + body(course().target)}
                    aria-pressed={leg().refuel ? 'true' : 'false'}
                    disabled={done() || !canEdit()}
                    onClick={toggle}
                  >
                    {leg().refuel ? '✓ Refuel' : '+ Refuel'}
                  </button>
                </li>
              );
            }}
          </For>
        </ol>
        <div class="mission-data">
          <span>Final tank</span>
          <b>{percent(afterStop(last()))}</b>
        </div>
        <Show when={message()}>
          <p role="status">{message()}</p>
        </Show>
        <Show when={s().planning}>
          <p>
            {s().appending ? 'Queue the new leg to save this route.' : 'Finish planning to edit your confirmed route.'}
          </p>
        </Show>
        <Show when={canEdit() && !s().paused}>
          <p>Editing a stop pauses the fleet.</p>
        </Show>
        <div class="mission-actions">
          <Show when={s().route.length > 1 && (!s().planning || s().appending)}>
            <button type="button" onClick={() => props.onOverview()}>
              Show route
            </button>
          </Show>
          <Show when={canEdit() && s().route.length - 1 > s().legIndex}>
            <button
              type="button"
              onClick={() => {
                props.controls.removeLast();
                setMessage('');
              }}
            >
              Remove last
            </button>
          </Show>
          <Show when={canEdit()}>
            <button type="button" class="mission-accent" onClick={() => props.onAppend()}>
              + Add leg
            </button>
          </Show>
        </div>
      </Show>
      <Show when={props.mode === 'sensors'}>
        <div class="mission-data">
          <span>Passive sensors</span>
          <b>Listening</b>
        </div>
        <div class="mission-data">
          <span>Drive signature</span>
          <b>
            {sensors().burn ? sensors().burn.toFixed(2) + ' G' : 'Quiet'} · {km(sensors().signature)}
          </b>
        </div>
        <h3>Hostile contacts · Fleet</h3>
        <Show when={!s().hostiles.length}>
          <p>No contacts reported. Pulse to search beyond passive range.</p>
        </Show>
        <For each={s().hostiles} keyed={false}>
          {(track) => {
            const age = () => s().fleetTime - track().time;
            const state = () =>
              track().live ? 'Live' : age() === 0 ? 'Position fix' : 'Last seen ' + props.duration(age()) + ' ago';
            return (
              <div class="battle-contact">
                <button
                  type="button"
                  class={['hostile-report', { live: track().live, inspected: props.inspected === track().number }]}
                  aria-label={'Locate hostile H' + track().number}
                  title="Center the reported position on the chart"
                  disabled={preview() || s().camera !== 'map'}
                  onClick={() => props.onLocate(track().number)}
                >
                  <strong>
                    <Show when={s().observations.find((o) => o.number === track().number)?.hull}>
                      {(hull) => <HullIcon design={{ hull: hull() }} accent="#ff737c" />}
                    </Show>
                    H{track().number}
                  </strong>
                  <span>
                    {state()}
                    <small>
                      {track().source} · {ship(track().observer).name} · {km(track().range)}
                    </small>
                  </span>
                  <Glyph name="focus" size={15} />
                </button>
                <button
                  type="button"
                  class="battle-target"
                  disabled={preview() || (!track().live && age() !== 0)}
                  aria-label={'Target H' + track().number}
                  onClick={() => props.onTarget(track().number)}
                >
                  Target
                </button>
              </div>
            );
          }}
        </For>
        <button class="nav-action sensor-radar" type="button" disabled={preview()} onClick={() => props.onRadar()}>
          <Glyph name="radar" size={16} /> Open radar
        </button>
        <Show when={s().combat.target && !preview()}>
          <button
            type="button"
            class="battle-launch"
            aria-label={'Fire at H' + s().combat.target}
            disabled={!!s().combat.blocked}
            onClick={() => props.onLaunch()}
          >
            {s().combat.blocked || 'Launch missile · H' + s().combat.target}
          </button>
        </Show>
        <p>Ranges are measured at detection. Amber marks the last known position. Tap a report to center it.</p>
        <h3>Friendly signals · {sensors().contacts.length}</h3>
        <For each={sensors().contacts} keyed={false}>
          {(contact) => (
            <div class="mission-data contact">
              <strong style={{ color: ship(contact().id).colour }}>{ship(contact().id).name}</strong>
              <span>
                {contact().source}
                {contact().age > 0 ? ' · ' + props.duration(contact().age) + ' ago' : ''}
              </span>
              <b>{km(contact().distance)}</b>
            </div>
          )}
        </For>
        <h3>Active scan</h3>
        <p>
          Scan out to {km(PULSE_RANGE)}. Enemy patrols within {km(BROADCAST_RANGE)} can pick up your pulse. Recharge
          takes 6h.
        </p>
        <Show when={sensors().cooldown > 0}>
          <div class="mission-data" role="status">
            <span>
              {sensors().echoCount} {sensors().echoCount === 1 ? 'echo' : 'echoes'}
            </span>
            <b>{sensors().broadcasting ? 'Pulse exposed' : 'Recharging'}</b>
          </div>
        </Show>
        <Show when={preview()}>
          <p>Preview hides enemy markers. Return to the live ship to locate contacts or pulse.</p>
        </Show>
        <button
          class="nav-primary"
          type="button"
          aria-label="Emit active pulse"
          disabled={preview() || s().combat.silent || sensors().cooldown > 0}
          onClick={() => props.controls.pulse()}
        >
          <Glyph name="radar" size={17} />
          {s().combat.silent
            ? 'Silent running'
            : sensors().cooldown
              ? 'Ready in ' + props.duration(sensors().cooldown)
              : 'Emit active pulse'}
        </button>
      </Show>
    </section>
  );
}
