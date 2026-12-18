import { For, Show, createSignal } from 'solid-js';
import { Glyph, PauseIcon, PlayIcon } from '~/components/ui/icons';
import type { FlightControls, FlightSnapshot } from '~/engine/flight';
import { EVADE_DURATION, PD_RANGE, PD_RECOVERY } from '~/lib/flight/defense';
import { ENGINES, MISSILE_FUEL, MISSILE_G, MISSILE_RANGE, ordnance } from '~/lib/flight/missile';
import { formatNumber } from '~/lib/astro/format';
import { SalvoCountdown, SalvoPanel } from './SalvoPanel';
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
  const defense = () => combat().defense;
  const nearest = () => combat().nearest;
  const battery = () =>
    !defense().bursts
      ? 'Empty'
      : !defense().pd
        ? 'Hold'
        : defense().ready
          ? 'Auto'
          : props.duration(defense().cooldown);
  const maneuver = () => (defense().remaining > EVADE_DURATION / 2 ? 'Evading' : 'Returning');
  const [expanded, setExpanded] = createSignal(false);
  const target = () => s().hostiles.find((t) => t.number === combat().target);
  const danger = () => combat().missiles.filter((m) => m.incoming).length;
  const status = () => {
    const plan = s().salvo;
    if (!plan) return combat().blocked === 'Reloading' ? 'Reload ' + props.duration(combat().reload) : combat().blocked;
    if (plan.blocked) return plan.blocked;
    const times = plan.launches.map((m) => m.eta);
    return 'ETA ≈ ' + props.duration(Math.max(...times));
  };
  const incomingSalvo = () => combat().missiles.some((m) => m.incoming && m.salvo);
  const salvoHint = () => {
    const plan = s().salvo;
    if (!plan || plan.blocked) return 'Tap ships to group them. Each wave fires once per ship.';
    const times = plan.launches.map((m) => m.eta);
    const spread = Math.ceil(Math.max(...times) - Math.min(...times));
    return (
      plan.count +
      ' ships × ' +
      plan.waves +
      (plan.waves === 1 ? ' wave' : ' waves') +
      ' · Est. arrival spread ' +
      props.duration(spread)
    );
  };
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
          <For each={combat().orders} keyed={false}>
            {(order) => <SalvoCountdown order={order()} controls={props.controls} duration={props.duration} />}
          </For>
          <For each={combat().missiles} keyed={false}>
            {(m) => (
              <div class={['battle-event', { danger: m().incoming }]}>
                <span>
                  {m().incoming ? (m().salvo ? 'Enemy salvo' : 'Inbound') : m().salvo ? 'S' + m().salvo : 'Outbound'} M
                  {m().number} · {ordnance[m().kind]} · {ship(m().ship)}
                </span>
                <b>
                  {m().kind === 'mac' ? 'Ballistic' : m().thrust.toFixed(1) + ' G · ' + Math.ceil(m().fuel) + ' kg'}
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
            Salvo lets you pick ships on the map or in the strip. Each wave spends one missile per ship. Sync arrivals
            delays closer launches. Flight times are estimates. Cancel stops only unfired rounds.
          </p>
          <p>
            Point defense (PD) shoots down one incoming missile inside {formatNumber(PD_RANGE)} km, then needs{' '}
            {props.duration(PD_RECOVERY)} to recharge. A nearby fleetmate can cover a depleted or offline battery.
            Choose Protect fleetmates in Fleet to share your own battery.
          </p>
          <p>
            Auto evade spends a pack when PD cannot cover a threat. Evade now diverts the nearest incoming missile with
            a decoy while your ship sidesteps and returns to course. An early or late turn can still take a hit. Station
            service restores both reserves.
          </p>
          <p>
            Green missiles are friendly. Red missiles are incoming. Dotted lines project two minutes of flight with
            engines off.
          </p>
          <p>
            Launch on live contacts or a fresh scan within {formatNumber(MISSILE_RANGE)} km. A patrol can return fire. A
            standard hit deals 50 damage. Enemy missiles deal 35 damage before armor. Open Fight for your second weapon
            and silent running.
          </p>
        </div>
      </Show>
      <div class="battle-readings">
        <strong class={{ danger: combat().hull <= 35 }}>Hull {combat().hull}%</strong>
        <div class="battle-ammo" aria-label={combat().rounds + ' missiles remaining'}>
          <For each={Array.from({ length: combat().fit.magazine }, (_, i) => i)}>
            {(i) => <i class={{ loaded: combat().rounds > i }} />}
          </For>
        </div>
        <span>
          {combat().rounds}/{combat().fit.magazine}
        </span>
        <button
          type="button"
          class="salvo-toggle"
          aria-label="Salvo"
          aria-pressed={s().salvo ? 'true' : 'false'}
          onClick={() => {
            setExpanded(false);
            props.controls.editSalvo('toggle');
          }}
        >
          Salvo{s().salvo ? ' · ' + s().salvo!.count : combat().orders.length ? ' •' : ''}
        </button>
        <Show
          when={
            s().phase === 'arrived' &&
            !combat().active &&
            (combat().rounds < combat().fit.magazine ||
              combat().stock < combat().fit.gun.rounds ||
              combat().hull < 100 ||
              defense().depleted)
          }
        >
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
            {incomingSalvo()
              ? 'Enemy salvo · ' + danger()
              : danger()
                ? danger() + ' incoming'
                : (combat().events[0]?.message ?? 'Combat log')}
          </span>
          <Glyph name={expanded() ? 'down' : 'up'} size={14} />
        </button>
        <button class="sh-icon" type="button" aria-label="Return to navigation" onClick={() => props.onClose()}>
          <Glyph name="close" size={16} />
        </button>
      </div>
      <Show when={s().formation && !s().salvo}>
        <div class="formation-screen">
          <Glyph name="shield" size={14} />
          <strong>{s().formation!.name}</strong>
          <span>{s().cover.length ? 'Covered by ' + s().cover.map(ship).join(', ') : 'No escort in range'}</span>
        </div>
      </Show>
      <Show when={s().salvo}>
        {(plan) => <SalvoPanel plan={plan()} status={s()} controls={props.controls} duration={props.duration} />}
      </Show>
      <div class="battle-defense" hidden={!!s().salvo}>
        <button
          type="button"
          aria-label="Point defense"
          title="Toggle automatic interception"
          aria-pressed={defense().pd ? 'true' : 'false'}
          onClick={() => props.controls.toggleDefense('pd')}
        >
          <span>
            <Glyph name="shield" size={15} /> <span class="pd-full">Point defense</span>
            <span class="pd-short">PD</span>
          </span>
          <small>
            {battery()} · {defense().bursts}/{defense().maxBursts}
          </small>
        </button>
        <button
          type="button"
          aria-label="Auto evade"
          title="Dodge missiles that point defense cannot cover"
          aria-pressed={defense().evade ? 'true' : 'false'}
          onClick={() => props.controls.toggleDefense('evade')}
        >
          <span>
            <Glyph name="evade" size={15} /> Auto evade
          </span>
          <small>
            {!defense().packs ? 'Empty' : defense().evade ? 'Armed' : 'Off'} · {defense().packs}/{defense().maxPacks}
          </small>
        </button>
        <button
          type="button"
          aria-label="Evade now"
          class={['battle-dodge', { moving: !!defense().remaining }]}
          disabled={!nearest() || !defense().packs || !!defense().remaining}
          onClick={() => props.controls.evade()}
        >
          <span>{defense().remaining ? maneuver() : 'Evade now'}</span>
          <small>
            {defense().remaining
              ? Math.round(defense().offset) + ' km · ' + props.duration(defense().remaining)
              : !defense().packs
                ? 'No packs'
                : nearest()
                  ? 'M' + nearest()!.number + ' · ' + formatNumber(Math.round(nearest()!.distance)) + ' km'
                  : 'No threat'}
          </small>
        </button>
      </div>
      <div class={['battle-telemetry', { dense: combat().missiles.length > 4 }]}>
        <Show
          when={combat().missiles.length > 0}
          fallback={
            <span>
              {s().salvo && !combat().active
                ? salvoHint()
                : combat().active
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
              <span
                class={['battle-missile', { danger: m().incoming }]}
                title={ship(m().ship) + ' · ' + Math.ceil(m().fuel) + ' kg · ' + m().thrust.toFixed(1) + ' G'}
              >
                <b>
                  {m().incoming ? '↓' : '↑'} M{m().number}
                </b>
                <i>
                  <i style={{ width: (100 * m().fuel) / Math.max(1, ENGINES[m().kind].fuel) + '%' }} />
                </i>
                <span>
                  {m().kind === 'missile' ? Math.ceil(m().fuel) + ' kg' : ordnance[m().kind]} ·{' '}
                  {m().thrust >= 0.5 ? Math.round(m().thrust) + ' G' : m().thrust > 0 ? 'Trim' : 'Coast'}
                </span>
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
          <span>
            {status() ||
              (combat().targetEvading
                ? 'Evading'
                : combat().targetHull !== null
                  ? 'Hull ' + combat().targetHull + '%'
                  : 'Scan fix')}
          </span>
        </div>
        <button
          type="button"
          title="Firing alerts the patrol"
          class="battle-launch"
          aria-label={s().salvo ? 'Launch salvo' : 'Launch missile'}
          disabled={!!(s().salvo?.blocked ?? combat().blocked)}
          onClick={() => (s().salvo ? props.controls.launchSalvo() : props.controls.launchMissile())}
        >
          <Glyph name="rocket" size={16} />
          {s().salvo ? 'Launch salvo · ' + s().salvo!.count * s().salvo!.waves : 'Launch missile'}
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
