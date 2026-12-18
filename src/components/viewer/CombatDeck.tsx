import { For, Show, createSignal } from 'solid-js';
import { Glyph, PauseIcon, PlayIcon } from '~/components/ui/icons';
import type { FlightControls, FlightSnapshot } from '~/engine/flight';
import { MAGAZINE } from '~/lib/flight/combat';
import { MISSILE_FUEL, MISSILE_G, MISSILE_RANGE } from '~/lib/flight/missile';
import { formatNumber } from '~/lib/astro/format';
import './combat.css';

export function CombatDeck(props: {
  status: FlightSnapshot;
  controls: FlightControls;
  duration: (t: number) => string;
  onClose: () => void;
  onRun: () => void;
  canRun: boolean;
}) {
  const s = () => props.status;
  const combat = () => s().combat;
  const [expanded, setExpanded] = createSignal(false);
  const target = () => s().hostiles.find((t) => t.number === combat().target);
  const danger = () => combat().missiles.filter((m) => m.incoming).length;
  const status = () =>
    combat().blocked === 'Reloading' ? 'Reload ' + props.duration(combat().reload) : combat().blocked;
  const ship = (id: number) => s().ships.find((v) => v.id === id)!.name;
  return (
    <section class="battle-dock panel" aria-label="Combat controls">
      <Show when={expanded()}>
        <div class="battle-log panel">
          <header>
            Combat log
            <button type="button" class="sh-icon" aria-label="Close combat log" onClick={() => setExpanded(false)}>
              <Glyph name="close" />
            </button>
          </header>
          <For each={combat().missiles} keyed={false}>
            {(m) => (
              <div class={['battle-event', { danger: m().incoming }]}>
                <span>
                  {m().incoming ? 'Inbound' : 'Outbound'} M{m().number} · {ship(m().ship)}
                </span>
                <b>
                  {m().thrust.toFixed(1)} G · {Math.ceil(m().fuel)} kg
                </b>
              </div>
            )}
          </For>
          <For each={combat().events} keyed={false}>
            {(event) => (
              <div class={['battle-event', { danger: event().danger }]}>
                <span>{event().message}</span>
                <b>{props.duration(s().fleetTime - event().time)} ago</b>
              </div>
            )}
          </For>
          <p>
            Green missiles are friendly. Red missiles are incoming. Dotted lines project two minutes of flight with
            engines off.
          </p>
          <p>
            Launch on live contacts or a fresh scan within {formatNumber(MISSILE_RANGE)} km. A patrol can return fire. A hit removes 50% of
            its hull. Enemy missiles deal 35% damage.
          </p>
        </div>
      </Show>
      <div class="battle-readings">
        <strong class={{ danger: combat().hull <= 35 }}>Hull {combat().hull}%</strong>
        <div class="battle-ammo" aria-label={combat().rounds + ' missiles remaining'}>
          <For each={Array.from({ length: MAGAZINE }, (_, i) => i)}>
            {(i) => <i class={{ loaded: combat().rounds > i }} />}
          </For>
        </div>
        <span>
          {combat().rounds}/{MAGAZINE}
        </span>
        <Show when={s().phase === 'arrived' && !combat().active && (combat().rounds < MAGAZINE || combat().hull < 100)}>
          <button
            type="button"
            class="battle-target"
            aria-label="Repair and rearm"
            onClick={() => props.controls.service()}
          >
            Service
          </button>
        </Show>
        <button
          type="button"
          class="battle-feed"
          aria-label="Combat log"
          aria-expanded={expanded() ? 'true' : 'false'}
          onClick={() => setExpanded(!expanded())}
        >
          <span class={{ danger: !!danger() }}>
            {danger() ? danger() + ' incoming' : (combat().events[0]?.message ?? 'Combat log')}
          </span>
          <Glyph name={expanded() ? 'down' : 'up'} size={14} />
        </button>
        <button class="sh-icon" type="button" aria-label="Return to navigation" onClick={() => props.onClose()}>
          <Glyph name="close" size={16} />
        </button>
      </div>
      <div class="battle-telemetry">
        <Show
          when={combat().missiles.length > 0}
          fallback={
            <span>
              {combat().active
                ? 'Tracking · waiting for a signal'
                : combat().target
                  ? `Missile drive · ${MISSILE_G} G · ${MISSILE_FUEL} kg propellant`
                  : s().hostiles.length
                    ? 'Select a hostile on the chart or in Sensors.'
                    : 'Pulse in Sensors to search for contacts.'}
            </span>
          }
        >
          <For each={combat().missiles} keyed={false}>
            {(m) => (
              <span class={['battle-missile', { danger: m().incoming }]}>
                <b>
                  {m().incoming ? '↓' : '↑'} M{m().number}
                </b>
                <i>
                  <i style={{ width: (100 * m().fuel) / MISSILE_FUEL + '%' }} />
                </i>
                {Math.ceil(m().fuel)} kg · {m().thrust > 0 ? Math.round(m().thrust) + ' G' : 'Coast'}
              </span>
            )}
          </For>
        </Show>
      </div>
      <div class="battle-actions">
        <label class="sh-select battle-lock">
          {target() ? 'H' + combat().target : 'Target'}
          <Glyph name="down" size={14} />
          <select
            aria-label="Missile target"
            value={combat().target ?? 0}
            onChange={(e) => {
              props.controls.targetHostile(Number(e.currentTarget.value));
              e.currentTarget.blur();
            }}
          >
            <option value="0" disabled>
              Choose contact
            </option>
            <For each={s().hostiles} keyed={false}>
              {(t) => (
                <option value={t().number}>
                  H{t().number} · {t().live ? 'Live' : t().time === s().fleetTime ? 'Fix' : 'Lost'}
                </option>
              )}
            </For>
          </select>
        </label>
        <div class="battle-solution">
          <strong>{combat().range !== null ? formatNumber(Math.round(combat().range!)) + ' km' : 'No target'}</strong>
          <span>{status() || (combat().targetHull !== null ? 'Hull ' + combat().targetHull + '%' : 'Scan fix')}</span>
        </div>
        <button
          type="button"
          title="Firing alerts the patrol"
          class="battle-launch"
          aria-label="Launch missile"
          disabled={!!combat().blocked}
          onClick={() => props.controls.launchMissile()}
        >
          <Glyph name="rocket" size={16} />
          Launch missile
        </button>
        <button
          type="button"
          class="nav-action"
          aria-label={s().paused ? 'Run combat' : 'Pause combat'}
          disabled={!props.canRun}
          onClick={() => props.onRun()}
        >
          {s().paused ? <PlayIcon /> : <PauseIcon />}
          {s().paused ? 'Run' : 'Pause'}
        </button>
      </div>
    </section>
  );
}
