import { Show, Repeat, For, createMemo } from 'solid-js';
import { bearing, navigationContacts } from '~/engine/ship-navigation';
import type { DeckStatus } from '~/engine/ship-ports';
import { berthTrail } from '~/engine/ship-tracks';
import { rings } from '~/engine/ship-tactical';
import { planetMap } from '~/lib/astro/planet-map';
import { AU_KM } from '~/lib/astro/constants';
import { formatDistance, formatPeriod } from '~/lib/astro/format';
import { motionAt, speedBodyName } from '~/engine/ship-speed';

export function NavigationTelemetry(props: { status: DeckStatus; tactical?: boolean }) {
  const s = () => props.status;
  const contact = createMemo(() => navigationContacts(s())[0]);
  const motion = createMemo(() => (contact().target && s().destination) || motionAt(s(), contact().id));
  const host = () => s().motion.trackFrame;
  const velocity = createMemo(() => motionAt(s(), host()).velocity);
  const elevation = () => Math.round((contact().elevation * 180) / Math.PI);
  const bands = [...rings].reverse();
  return (
    <>
      <div class="sn-heading">
        <small>Ecliptic bearings</small>
        <span>Bow {bearing(s().heading)}</span>
        <b>Track {bearing(Math.atan2(velocity()[1], velocity()[0]))}</b>
        <em>vs {speedBodyName(host())}</em>
      </div>
      <div class="sn-contact">
        <small>
          {contact().target ? s().destination?.port.name : contact().name} · EL {elevation() > 0 ? '+' : ''}
          {elevation()}°
        </small>
        <span>
          {bearing(contact().yaw)} <i>/</i> {formatDistance(contact().range / AU_KM)}
        </span>
        <b>
          {Math.abs(motion().radial) < 0.005 ? 'Steady' : motion().radial < 0 ? 'Closing' : 'Opening'}{' '}
          {Math.abs(motion().radial).toFixed(2)} km/s
        </b>
        <Show when={props.tactical !== false}>
          <div class="sn-bands" role="group" aria-label="Target within equipment range">
            <For each={bands}>
              {(ring) => (
                <span
                  style={{ '--band': ring.color }}
                  data-in={contact().range <= ring.km}
                  aria-label={ring.label + (contact().range <= ring.km ? ' in range' : ' out of range')}
                >
                  {ring.short}
                </span>
              )}
            </For>
          </div>
        </Show>
      </div>
    </>
  );
}

export function StationOrbit(props: { status: DeckStatus }) {
  const s = () => props.status;
  const orbit = () => s().orbit!;
  const disc = () => (36 * orbit().host.radiusKm) / orbit().radius;
  const track = createMemo(() =>
    berthTrail(s())
      .map(([x, y]) => (x * 36) / orbit().radius + ',' + (-y * 36) / orbit().radius)
      .join(' '),
  );
  const slot = (i: number, axis: number) => (orbit().slots[i][axis] * (axis === 0 ? 36 : -36)) / orbit().radius;
  // A fixed overhead inset gives a stable reference as the pilot looks around.
  // Slots zero and two are a quarter turn apart on the same circular track.
  const ring = () => `matrix(${slot(0, 0)} ${slot(0, 1)} ${slot(2, 0)} ${slot(2, 1)} 0 0)`;
  const berth = (axis: number) => (-s().local!.towardBody[axis] * (axis === 0 ? 36 : -36)) / orbit().radius;
  return (
    <Show when={s().orbit && s().local}>
      <div class="sn-orbit">
        <svg viewBox="-45 -45 90 90" aria-label="Station orbit viewed from ecliptic north" role="img">
          <circle r="42" stroke="#90d5ff36" fill="#030b16b8" />
          <circle
            r="1"
            transform={ring()}
            stroke="#bce1ff90"
            stroke-width="1"
            vector-effect="non-scaling-stroke"
            fill="none"
          />
          <Show when={s().local?.port.slot === null}>
            <circle r="36" stroke="#74ffca" stroke-dasharray="3 4" fill="none" />
          </Show>
          <defs>
            <clipPath id="sn-disc">
              <circle r={disc()} />
            </clipPath>
          </defs>
          <circle r={disc()} fill={orbit().host.color} />
          <image
            href={planetMap(orbit().host.id, true)}
            x={-disc()}
            y={-disc()}
            width={2 * disc()}
            height={2 * disc()}
            preserveAspectRatio="xMidYMid slice"
            clip-path="url(#sn-disc)"
          />
          <path transform={'scale(' + disc() / 16 + ')'} d="M0 -16 A16 16 0 0 1 0 16 Q15 0 0 -16" fill="#010a1799" />
          <polyline points={track()} fill="none" stroke="#74ffca" stroke-width="1.7" />
          <Repeat count={8}>
            {(i) => <rect x={slot(i, 0) - 1.6} y={slot(i, 1) - 1.6} width="3.2" height="3.2" fill="#c1d9fa" />}
          </Repeat>
          <line x2={berth(0)} y2={berth(1)} stroke="#7affcc" stroke-width="1.2" />
          <circle cx={berth(0)} cy={berth(1)} r="5" fill="#051d1f" stroke="#71fac7" />
          <circle cx={berth(0)} cy={berth(1)} r="2.6" fill="#71fac7" />
        </svg>
        <div>
          <small>{s().local?.port.name}</small>
          <span>
            {orbit().host.name} · {formatPeriod(orbit().period / 86400)} orbit
          </span>
          <b>{orbit().speed.toFixed(2)} km/s</b>
        </div>
      </div>
    </Show>
  );
}
