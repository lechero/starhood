import { For, Show } from 'solid-js';
import type { FlightSnapshot } from '~/engine/flight';
import { predict } from '~/lib/flight/prediction';
import { bearing } from '~/engine/scope';
import { formatNumber } from '~/lib/astro/format';
import { subtract } from '~/lib/flight/propagator';
import { MISSILE_RANGE } from '~/lib/flight/missile';
import { flightTime } from '~/lib/flight/salvo';
import { HULLS } from '~/lib/flight/shipyard';
import { HullDrawing, HullIcon } from './HullView';

const km = (distance: number) => formatNumber(Math.round(distance)) + ' km';

export function sensorMode(s: FlightSnapshot) {
  if (s.sensors.broadcasting) return 'Pulse exposed';
  if (s.sensors.burn) return 'Drive hot';
  if (s.combat.exposure) return 'Exposed';
  if (s.combat.silent) return 'Silent running';
  return 'Passive array';
}

type RadarProps = { status: FlightSnapshot; duration: (seconds: number) => string };

export function RadarShip(props: { status: FlightSnapshot }) {
  const fit = () => props.status.combat.fit;
  return (
    <section class="radar-ship" aria-label="Command ship systems">
      <div>
        <HullDrawing
          design={fit().design}
          accent={props.status.ships.find((s) => s.id === props.status.selected)?.colour}
        />
      </div>
      <strong>
        {HULLS[fit().design.hull].role}
        <span>{fit().design.module}</span>
      </strong>
      <span>
        Armor <b>{fit().armor}%</b>
      </span>
      <span>
        Escort cover <b>{props.status.cover.length}</b>
      </span>
      <span>
        Signature <b>{km(props.status.sensors.signature)}</b>
      </span>
    </section>
  );
}

export function FireSolution(props: RadarProps) {
  const s = () => props.status;
  const c = () => s().combat;
  const lock = () => s().hostiles.find((t) => t.number === c().target);
  const estimate = (battery: boolean) => {
    const limit = battery ? c().fit.gun.range : MISSILE_RANGE;
    const distance = c().range;
    return distance === null || distance > limit
      ? 'Out of range'
      : '≈ ' + props.duration(flightTime(distance, battery ? c().fit.design.battery : 'missile'));
  };
  return (
    <Show when={lock()}>
      {(t) => (
        <div class="radar-solution">
          <strong>
            H{t().number} · {c().targetClass || t().source}
            <span>
              {t().live
                ? c().targetEvading
                  ? 'Evading'
                  : c().targetHull + '% hull'
                : t().time === s().fleetTime
                  ? 'Fix'
                  : 'Last known'}
            </span>
          </strong>
          <Show when={s().solution}>
            {(solution) => (
              <>
                <span>
                  {solution().closing < 0 ? 'Opening' : 'Closing'}
                  <b>{Math.abs(solution().closing).toFixed(2)} km/s</b>
                </span>
                <Show when={s().prediction}>
                  {(motion) => (
                    <span>
                      Est. heading
                      <b>
                        {bearing(motion().position, predict(motion(), 1))} · {motion().speed.toFixed(1)} km/s
                      </b>
                    </span>
                  )}
                </Show>
                <span>
                  Missile flight<b>{estimate(false)}</b>
                </span>
                <span>
                  {c().fit.gun.name}
                  <b>{estimate(true)}</b>
                </span>
                <span>
                  Line of sight<b class={{ danger: !!solution().obstacle }}>{solution().obstacle || 'Clear'}</b>
                </span>
              </>
            )}
          </Show>
        </div>
      )}
    </Show>
  );
}

export function RadarContacts(props: RadarProps & { onLock: (number: number) => void }) {
  const s = () => props.status;
  return (
    <aside class="radar-contacts panel" aria-label="Radar contacts">
      <header>
        Contacts <b>{s().hostiles.filter((t) => t.live).length} live</b>
      </header>
      <div class="radar-tracks">
        <Show when={!s().hostiles.length}>
          <p>No reports. Pulse to search.</p>
        </Show>
        <For each={s().hostiles} keyed={false}>
          {(t) => (
            <button
              type="button"
              aria-label={'Lock H' + t().number}
              class={{ stale: !t().live }}
              aria-pressed={s().combat.target === t().number ? 'true' : 'false'}
              onClick={() => props.onLock(t().number)}
            >
              <b>
                <Show when={s().observations.find((report) => report.number === t().number)?.hull} fallback="◇">
                  {(hull) => <HullIcon design={{ hull: hull() }} accent="#ff737c" />}
                </Show>{' '}
                H{t().number}
              </b>
              <span>{bearing(s().state.position, t().position)}</span>
              <span>
                {t().live
                  ? km(Math.hypot(...subtract(t().position, s().state.position)))
                  : t().time === s().fleetTime
                    ? 'Fix'
                    : props.duration(s().fleetTime - t().time) + ' ago'}
              </span>
            </button>
          )}
        </For>
      </div>
      <FireSolution status={s()} duration={props.duration} />
    </aside>
  );
}
