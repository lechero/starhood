import { For, Show, createEffect, createSignal, onSettled } from 'solid-js';
import { Glyph, PlayIcon, PauseIcon } from '~/components/ui/icons';
import type { FlightControls, FlightSnapshot } from '~/engine/flight';
import { bearing, drawScope, ranges } from '~/engine/scope';
import { formatNumber } from '~/lib/astro/format';
import { FLIGHT_RATES } from '~/lib/flight/controls';
import { subtract } from '~/lib/flight/propagator';
import { MISSILE_RANGE, ordnance } from '~/lib/flight/missile';
import { flightTime } from '~/lib/flight/salvo';
import { HULLS } from '~/lib/flight/shipyard';
import { HullDrawing } from './Shipyard';
import './fight.css';

const km = (distance: number) => formatNumber(Math.round(distance)) + ' km';

export function FightView(props: {
  status: FlightSnapshot;
  controls: FlightControls;
  duration: (t: number) => string;
  onExit: (chart?: boolean) => void;
  onRefit: () => void;
}) {
  const s = () => props.status;
  const c = () => s().combat;
  const fit = () => c().fit;
  const d = () => c().defense;
  const ship = () => s().ships.find((v) => v.id === s().selected)!;
  const target = () => s().hostiles.find((t) => t.number === c().target);
  const inbound = () => c().missiles.filter((m) => m.incoming && m.ship === s().selected);
  const shielded = () => s().solution?.obstacle;
  const maneuver = () => !!c().nearest && !!d().packs && !d().remaining;
  const estimate = (battery: boolean) => {
    const limit = battery ? fit().gun.range : MISSILE_RANGE;
    const distance = c().range;
    return distance === null || distance > limit
      ? 'Out of range'
      : '≈ ' + duration(flightTime(distance, battery ? fit().design.battery : 'missile'));
  };
  const [detail, setDetail] = createSignal(false);
  const [zoom, setZoom] = createSignal<number | null>(null);
  const level = () => zoom() ?? ranges.findIndex((r, i) => i === ranges.length - 1 || r >= (c().range ?? 26000) * 1.3);
  const radius = () => ranges[level()];
  const duration = (t: number) => props.duration(t);
  const time = () => s().fleetTime;
  const select = (n: number) => {
    setZoom(null);
    props.controls.targetHostile(n);
  };
  const readiness = (blocked: string, reload: number) =>
    blocked === 'Reloading'
      ? 'Reload ' + duration(reload)
      : blocked.startsWith('Contact lost')
        ? 'Lost contact'
        : blocked;
  let dialog!: HTMLDialogElement;
  let canvas!: HTMLCanvasElement;
  let hits: ReturnType<typeof drawScope> = [];
  const [size, resize] = createSignal(0);
  onSettled(() => {
    dialog.showModal();
    const observer = new ResizeObserver(() => resize((n) => n + 1));
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      dialog.close();
    };
  });
  createEffect(
    () => [s(), radius(), size()] as const,
    ([status, range]) => {
      hits = drawScope(canvas, status, range);
    },
  );
  return (
    <dialog
      class="fight"
      aria-label="Fight"
      ref={(el) => {
        dialog = el;
      }}
      onCancel={(e) => {
        e.preventDefault();
        if (detail()) setDetail(false);
        else props.onExit();
      }}
    >
      <div class="fight-top">
        <button type="button" aria-label="Leave fight" onClick={() => props.onExit()}>
          <Glyph name="left" />
          <span>Navigation</span>
        </button>
        <strong>
          <Glyph name="radar" size={19} /> Fire control
        </strong>
        <span class="fight-time">T + {duration(time())}</span>
        <button type="button" class="fight-chart" aria-label="Combat chart" onClick={() => props.onExit(true)}>
          <Glyph name="orbit" />
          Chart
        </button>
        <label class="fight-rate">
          {s().rate ? formatNumber(s().rate) + '×' : 'Auto'} <Glyph name="down" size={13} />
          <select
            aria-label="Fight speed"
            value={s().rate}
            onChange={(e) => {
              props.controls.setRate(Number(e.currentTarget.value));
              e.currentTarget.blur();
            }}
          >
            <option value="0">Auto · 45×</option>
            <For each={FLIGHT_RATES}>{(rate) => <option value={rate}>{formatNumber(rate)}×</option>}</For>
          </select>
        </label>
        <button
          type="button"
          class="fight-run"
          aria-label={s().paused ? 'Run fight' : 'Pause fight'}
          disabled={!c().hull || !!s().preview || s().appending}
          onClick={() => props.controls.watch(s().paused)}
        >
          {s().paused ? <PlayIcon /> : <PauseIcon />}
          {s().paused ? 'Run' : 'Pause'}
        </button>
      </div>
      <div class="fight-station">
        <div class="fight-ship">
          <div class="fight-id">
            <label>
              {ship().name} <span>{ship().shipClass}</span> <Glyph name="down" size={15} />
              <select
                aria-label="Command ship"
                value={s().selected}
                onChange={(e) => {
                  setZoom(null);
                  props.controls.selectShip(Number(e.currentTarget.value));
                  e.currentTarget.blur();
                }}
              >
                <For each={s().ships} keyed={false}>
                  {(v) => (
                    <option value={v().id} disabled={!v().hull}>
                      {v().name} · {v().shipClass}
                    </option>
                  )}
                </For>
              </select>
            </label>
            <b>Hull {c().hull}%</b>
            <button type="button" aria-label="Shipyard" onClick={() => props.onRefit()}>
              <Glyph name="layers" size={14} /> Shipyard
            </button>
          </div>
          <div class="fight-drawing">
            <HullDrawing design={fit().design} />
            <div>
              {HULLS[ship().shipClass].role}
              <span>{fit().design.module}</span>
            </div>
          </div>
          <div class="fight-meter">
            <i style={{ width: c().hull + '%' }} />
          </div>
          <div class="fight-readings">
            <span>
              Armor <b>{fit().armor}%</b>
            </span>
            <span>
              Escort cover <b>{s().cover.length}</b>
            </span>
            <span>
              Signature <b>{km(s().sensors.signature)}</b>
            </span>
          </div>
        </div>
        <div class="fight-scope">
          <div class="fight-head">
            <span>
              <i />{' '}
              {s().sensors.broadcasting
                ? 'Pulse exposed'
                : s().sensors.burn
                  ? 'Drive hot'
                  : c().exposure
                    ? 'Exposed · ' + duration(c().exposure)
                    : c().silent
                      ? 'Silent running'
                      : 'Passive array'}
            </span>
            <span class={{ danger: !!inbound().length }}>
              {inbound().length ? inbound().length + ' incoming' : s().hostiles.filter((t) => t.live).length + ' live'}
            </span>
          </div>
          <canvas
            ref={(el) => {
              canvas = el;
            }}
            aria-label="Bearing scope, positive Y up. Select a contact label to lock."
            onClick={(e) => {
              const rect = canvas.getBoundingClientRect();
              const x = e.clientX - rect.x - rect.width / 2,
                y = e.clientY - rect.y - rect.height / 2;
              const hit = hits.find((p) => Math.abs(p.x - x) < 21 && Math.abs(p.y - y) < 17);
              if (hit) select(hit.number);
            }}
          />
          <Show when={maneuver()}>
            <button type="button" class="fight-dodge" aria-label="Evade now" onClick={() => props.controls.evade()}>
              <Glyph name="evade" /> Evade now<span> · {km(c().nearest!.distance)}</span>
            </button>
          </Show>
          <div class="scope-range">
            <button
              type="button"
              aria-label="Zoom scope out"
              disabled={level() >= ranges.length - 1}
              onClick={() => setZoom(level() + 1)}
            >
              <Glyph name="minus" />
            </button>
            <button type="button" aria-label="Fit scope" onClick={() => setZoom(null)}>
              {km(radius())} {zoom() === null ? '· AUTO' : '· FIT'}
            </button>
            <button type="button" aria-label="Zoom scope in" disabled={!level()} onClick={() => setZoom(level() - 1)}>
              <Glyph name="plus" />
            </button>
          </div>
        </div>
        <div class="fight-defense">
          <h3>Countermeasures</h3>
          <button
            type="button"
            aria-label="Silent running"
            aria-pressed={c().silent ? 'true' : 'false'}
            onClick={() => props.controls.silent()}
          >
            <span>
              <Glyph name="moon" size={15} />
              Silent
            </span>
            <small>{c().silent ? km(s().sensors.signature) : 'Off'}</small>
          </button>
          <button
            type="button"
            aria-label="Pulse"
            disabled={!!s().sensors.cooldown || c().silent}
            onClick={() => props.controls.pulse()}
          >
            <span>
              <Glyph name="radar" size={15} />
              Pulse
            </span>
            <small>{c().silent ? 'Hold' : s().sensors.cooldown ? duration(s().sensors.cooldown) : 'Ready'}</small>
          </button>
          <button
            type="button"
            aria-label="Point defense"
            aria-pressed={d().pd ? 'true' : 'false'}
            onClick={() => props.controls.toggleDefense('pd')}
          >
            <span>
              <Glyph name="shield" size={15} />
              PD
            </span>
            <small>{!d().pd ? 'Hold' : d().cooldown ? duration(d().cooldown) : d().bursts + ' left'}</small>
          </button>
          <button
            type="button"
            aria-label="Auto evade"
            aria-pressed={d().evade ? 'true' : 'false'}
            onClick={() => props.controls.toggleDefense('evade')}
          >
            <span>
              <Glyph name="evade" size={15} />
              Evade
            </span>
            <small>
              {d().remaining ? duration(d().remaining) : d().evade ? 'Auto · ' + d().packs : 'Off · ' + d().packs}
            </small>
          </button>
          <p>
            {c().silent
              ? 'Weapons and pulse on hold. Burns still reveal you.'
              : 'Silent running cuts your signature while coasting. A pulse reveals your position.'}
          </p>
        </div>
        <div class="fight-contacts">
          <h3>
            Contact list <span>{s().hostiles.length}</span>
          </h3>
          <div>
            <Show when={!s().hostiles.length}>
              <p>No contacts. Pulse to search.</p>
            </Show>
            <For each={s().hostiles} keyed={false}>
              {(t) => (
                <button
                  type="button"
                  aria-label={'Lock H' + t().number}
                  aria-pressed={c().target === t().number ? 'true' : 'false'}
                  class={{ stale: !t().live }}
                  onClick={() => select(t().number)}
                >
                  <b>
                    {t().live ? '◆' : '◇'} H{t().number}
                  </b>
                  <span>{bearing(s().state.position, t().position)}</span>
                  <small>
                    {t().live
                      ? km(Math.hypot(...subtract(t().position, s().state.position)))
                      : t().time === time()
                        ? 'Fix'
                        : duration(time() - t().time) + ' ago'}
                  </small>
                </button>
              )}
            </For>
          </div>
          <Show when={s().solution}>
            {(solution) => (
              <aside class="fight-solution">
                <h3>
                  H{c().target} / {target()?.source} <span>{c().targetEvading ? 'Evading' : 'Live track'}</span>
                </h3>
                <span>
                  {solution().closing < 0 ? 'Opening' : 'Closing'}
                  <b>{Math.abs(solution().closing).toFixed(2)} km/s</b>
                </span>
                <span>
                  Missile flight <b>{estimate(false)}</b>
                </span>
                <span>
                  {fit().gun.name}
                  <b>{estimate(true)}</b>
                </span>
                <span>
                  Line of sight<b class={{ danger: !!shielded() }}>{shielded() || 'Clear'}</b>
                </span>
              </aside>
            )}
          </Show>
        </div>
        <div class="fight-weapons">
          <div class="fight-fix">
            <Show when={target()} fallback={<span>Select a contact to fire</span>}>
              {(t) => (
                <>
                  <b>
                    H{t().number} {c().targetClass}
                  </b>
                  <span>
                    {bearing(s().state.position, t().position)} · {km(c().range!)}
                  </span>
                  <span>{t().live ? c().targetHull + '% hull' : t().time === time() ? 'Fix' : 'Lost'}</span>
                </>
              )}
            </Show>
          </div>
          <button
            type="button"
            class="fight-fire"
            aria-label="Launch missile"
            disabled={!!c().blocked}
            onClick={() => props.controls.launchMissile()}
          >
            <span>
              <Glyph name="rocket" />
              Missile{' '}
              <b>
                {c().rounds}/{fit().magazine}
              </b>
            </span>
            <small>{readiness(c().blocked, c().reload) || '50 DMG · ' + km(MISSILE_RANGE)}</small>
          </button>
          <button
            type="button"
            class="fight-fire"
            aria-label={fit().gun.action}
            disabled={!!c().batteryBlock}
            onClick={() => props.controls.fireBattery()}
          >
            <span>
              <Glyph name="focus" />
              {fit().gun.name}
              <b>
                {c().stock}/{fit().gun.rounds}
              </b>
            </span>
            <small>
              {readiness(c().batteryBlock, c().batteryReload) ||
                (shielded()
                  ? shielded() + ' in path'
                  : (fit().gun.count > 1 ? '3×' : '') + fit().gun.damage + ' DMG · ' + km(fit().gun.range))}
            </small>
          </button>
          <p>{fit().gun.text}</p>
          <button
            class="fight-salvo"
            type="button"
            aria-label="Plan salvo"
            onClick={() => {
              if (!s().salvo) props.controls.editSalvo('toggle');
              props.onExit(true);
            }}
          >
            <Glyph name="dots" /> Plan salvo <Glyph name="right" />
          </button>
        </div>
      </div>
      <button
        type="button"
        class="fight-ticker"
        aria-label="Fight log"
        aria-expanded={detail() ? 'true' : 'false'}
        onClick={() => setDetail(!detail())}
      >
        <Glyph name="panel" size={15} />
        <b>Log</b>
        <span class={{ danger: c().events[0]?.danger }}>{c().events[0]?.message ?? 'Fire, then run.'}</span>
        <Glyph name={detail() ? 'down' : 'up'} size={15} />
      </button>
      <Show when={detail()}>
        <div class="fight-events">
          <button type="button" aria-label="Close fight log" onClick={() => setDetail(false)}>
            Engagement log <Glyph name="close" />
          </button>
          <Show when={s().solution}>
            {(solution) => (
              <div>
                {solution().closing < 0 ? 'Opening' : 'Closing'} at {Math.abs(solution().closing).toFixed(2)} km/s{' '}
                <span>
                  {fit().gun.name} {estimate(true)}
                </span>
              </div>
            )}
          </Show>
          <p>
            {c().silent
              ? 'Silent running holds weapons and active scans. A drive burn still reveals you.'
              : fit().gun.text}
          </p>
          <For each={c().missiles} keyed={false}>
            {(m) => (
              <div class={{ danger: m().incoming }}>
                {m().incoming ? 'Inbound' : 'Outbound'} · {ordnance[m().kind]} M{m().number}
                <span>{m().kind === 'mac' ? 'Ballistic' : Math.ceil(m().fuel) + ' kg'}</span>
              </div>
            )}
          </For>
          <For each={c().events} keyed={false}>
            {(e) => (
              <div class={{ danger: e().danger }}>
                {e().message}
                <span>{duration(time() - e().time)} ago</span>
              </div>
            )}
          </For>
        </div>
      </Show>
    </dialog>
  );
}
