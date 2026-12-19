import type { MiningPreview, previewRun } from '~/lib/world/mining';
import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';
import { Glyph } from '../ui/icons';
import { SECONDS_PER_DAY as DAY } from '~/lib/astro/constants';
import {
  BASE,
  BUYERS,
  BUILD_PRICE,
  keyOf,
  siteId,
  type OutpostCommand,
  HOLD,
  PER_TONNE,
  STAKE,
  TANK,
  deposit,
  estimate,
  positionKm,
  protectedAt,
  scanPeriod,
  type BeltCommand,
  type Buyer,
} from '~/lib/world/belt';
import { buildIssue, findSite } from '~/lib/world/outposts';
import { CAREER_RATES, type Career } from '~/lib/world/career';
import { PORTS } from '~/lib/world/ports';
import { marketsFor, terminalIndex, totalPrice, expectedStock } from '~/lib/world/trading';
import { flightSeconds } from '~/lib/world/forces';
import { BELT_BODIES } from '~/lib/world/system';
import { PULSE_COOLDOWN } from '~/lib/flight/sensors';
import { fuelAt } from '~/lib/flight/fuel';
import { subtract } from '~/lib/flight/propagator';
import type { Course } from '~/lib/flight/navigation';
import './belt.css';

const span = (t: number) =>
  t >= DAY ? (t / DAY).toFixed(1) + ' d' : Math.floor(t / 3600) + 'h ' + Math.floor((t / 60) % 60) + 'm';
const money = (cr: number) => cr.toLocaleString('en-US') + ' cr';
const vesta = BELT_BODIES.find((b) => b.id === 'vesta')!;

export function BeltDesk(props: {
  career: Career;
  course: Course | null;
  time: number;
  selected: number;
  choose: (index: number) => void;
  busy: string;
  message: string;
  submit: (command: BeltCommand | OutpostCommand) => void;
  manage: (id: string) => void;
  close: () => void;
  rate: (index: number) => void;
  shipyard: () => void;
  intel: (port: Buyer) => void;
  inspect: (port: Buyer) => void;
}) {
  const trade = () => props.career.trade!;
  const belt = () => trade().belt;
  const run = () => belt()?.run;
  const sites = () => belt()?.outposts ?? [];
  const installed = () => belt() && findSite(belt()!);
  const issue = () => buildIssue(belt()!, props.time, props.career.credits);
  const [more, expand] = createSignal(false);
  const [pilot, select] = createSignal('');
  const [goal, target] = createSignal(6);
  const [buyer, dock] = createSignal<Buyer>('terminator');
  const idle = createMemo(() =>
    props.career.ships.filter(
      (s, i) =>
        s.class === 'Prospector' && s.dockedAt === BASE && !trade().fleet[i].service && !trade().fleet[i].cargo.length,
    ),
  );
  const ship = () => idle().find((s) => s.id === pilot()) ?? (belt()?.loanUsed ? idle()[0] : undefined);
  const choices = createMemo(() => {
    const b = belt();
    if (!b) return [];
    const jd = trade().epoch + trade().time / DAY;
    const origin = positionKm(vesta, jd);
    return b.claims.map((r) => {
      const { body, error } = deposit(props.career.id, trade().epoch, b.batch, r.index);
      const distance = Math.hypot(...subtract(positionKm(body, jd), origin));
      return { rock: r, name: body.name, reserve: estimate(r, error), distance };
    });
  });
  const selected = () => choices().find((c) => c.rock.index === (run()?.index ?? props.selected)) ?? choices()[0];
  const cooldown = () => (belt()?.pulse ?? -Infinity) + PULSE_COOLDOWN - props.time;
  const left = () => selected()?.rock.left ?? 0;
  const load = () => run()?.tonnes ?? 0;
  const limit = () => Math.min(HOLD, load() + left());
  const amount = () => Math.min(limit(), Math.max(load() + 1, goal()));
  const working = () => run()?.cutAt != null;
  const port = (): Buyer =>
    run()?.port === 'shackleton' ? 'shackleton' : run()?.port === 'terminator' ? 'terminator' : buyer();
  const bins = createMemo(() => marketsFor(trade()));
  const ore = (id: Buyer) => bins()[terminalIndex(id)].find((b) => b.good === 'Ore')!;
  const quote = (id: Buyer) => totalPrice(ore(id), 'sell', load() || Math.min(6, left()));
  const room = () => Math.floor(2 * ore(port()).target - ore(port()).stock - ore(port()).inbound);
  const forecast = createMemo(() => {
    const r = run();
    if (!r?.flight || r.phase !== 'haul' || !r.tonnes) return 0;
    const bin = ore(port());
    return totalPrice({ ...bin, stock: expectedStock(trade(), port(), bin, r.flight.arrival) }, 'sell', r.tonnes);
  });
  const fuel = () => (props.course ? fuelAt(props.course, props.time) : (run()?.fuel ?? TANK));
  const fast = () => props.career.clock.rateIndex === CAREER_RATES.length - 1;
  const [leg, quoteLeg] = createSignal<ReturnType<typeof previewRun>>();
  const epoch = createMemo(() => trade().epoch);
  const batch = createMemo(() => belt()?.batch);
  const docked = createMemo(() => run()?.phase ?? 'survey');
  const index = createMemo(() => selected()?.rock.index);
  const currentFuel = createMemo(() => run()?.fuel ?? null);
  const planningCuts = () =>
    run()?.phase === 'alongside' &&
    selected()?.rock.staked != null &&
    !working() &&
    limit() > load() &&
    (!load() || more());
  const cargo = createMemo(() => (planningCuts() ? amount() : load() || Math.min(6, left())));
  const previewPort = createMemo(() => (load() ? port() : 'terminator'));
  // Refresh on exchange events, without restarting a solver on every animation frame.
  const windowStart = createMemo(() => trade().time);
  const captain = createMemo(() => props.career.id);
  const cut = createMemo(() => cargo() - load());
  createEffect(
    () => {
      if (working() || (docked() !== 'survey' && docked() !== 'alongside') || index() === undefined || !cargo())
        return null;
      return {
        id: captain(),
        epoch: epoch(),
        batch: batch()!,
        index: index()!,
        at: windowStart(),
        fuel: currentFuel(),
        tonnes: cargo(),
        cut: cut(),
        port: previewPort(),
      } satisfies MiningPreview;
    },
    (request) => {
      quoteLeg(undefined);
      if (!request) return;
      // Changing a selection cancels even a long failed trajectory search.
      let worker: Worker | undefined;
      const timer = setTimeout(() => {
        worker = new Worker(new URL('../../lib/world/mining.worker.ts', import.meta.url), { type: 'module' });
        worker.onmessage = ({ data }) => {
          quoteLeg(data);
          worker?.terminate();
        };
        worker.onerror = () => quoteLeg(null);
        worker.postMessage(request);
      }, 180);
      return () => {
        clearTimeout(timer);
        worker?.terminate();
      };
    },
  );
  const preview = () => (
    <Show when={cargo() && !working()}>
      <div class="belt-plan">
        <Show when={!load() || planningCuts()}>
          <span>
            {PORTS[previewPort()].name} · {cargo()} t · {money(totalPrice(ore(previewPort()), 'sell', cargo()))} now
          </span>
        </Show>
        <Show when={leg()} fallback={<span>{leg() === null ? 'No solution this window' : 'Plotting delivery…'}</span>}>
          {(l) => (
            <b>
              ≈ {span(l().seconds)} flight · {Math.round(l().fuel / 100) / 10} t fuel left
            </b>
          )}
        </Show>
      </div>
    </Show>
  );
  const primary = (label: string, order: () => BeltCommand, disabled = false) => (
    <button
      class="lv-button lv-primary"
      type="button"
      disabled={disabled || !!props.busy}
      onClick={() => props.submit(order())}
    >
      {label}
    </button>
  );
  const warp = () => (
    <button type="button" class="lv-button belt-warp" onClick={() => props.rate(fast() ? 2 : CAREER_RATES.length - 1)}>
      <Glyph name="trends" size={15} />
      {fast() ? 'Slow to 1 h/s' : 'Fast forward · 7 d/s'}
    </button>
  );
  return (
    <section
      class={[
        'panel lv-card lv-desk belt-desk',
        { 'belt-active-rig': working() || more(), 'belt-loaded': !!load() && run()?.phase === 'alongside' },
      ]}
      aria-label="Belt frontier"
    >
      <header class="lv-card-head">
        <div>
          <p class="lv-kicker">Halden Ore · Vesta</p>
          <h2>
            {run()?.phase === 'sale'
              ? 'Ore exchange'
              : run()
                ? selected()?.name +
                  ' · ' +
                  (run()?.phase === 'approach'
                    ? 'Approach'
                    : run()?.phase === 'haul'
                      ? 'Delivery'
                      : working()
                        ? 'Mining'
                        : 'Alongside')
                : 'Belt frontier'}
          </h2>
        </div>
        <button type="button" class="sh-icon" aria-label="Close Belt frontier" onClick={() => props.close()}>
          <Glyph name="close" />
        </button>
      </header>
      <Show when={!belt() || !!run()?.flight || (!!belt()?.receipt && !run())}>
        <img class="belt-hero" src="/belt-prospector.jpg" alt="Halden Prospector approaching an ore body" />
      </Show>
      <div class="lv-wallet">
        <strong>{money(props.career.credits)}</strong>
        <span>
          {load()} / {HOLD} t Ore
        </span>
        <span>{Math.round((fuel() / TANK) * 100)}% fuel</span>
      </div>
      <Show when={props.busy || props.message}>
        <p class="lv-result" role="status">
          {props.busy || props.message}
        </p>
      </Show>
      <Show when={sites().length}>
        <button type="button" class="site-link" onClick={() => props.manage(keyOf(installed() ?? sites().at(-1)!))}>
          <Glyph name="industry" size={18} />
          <strong>Outposts · {sites().length}</strong>
          <span>{sites().reduce((n, s) => n + s.stock, 0)} t stored ↗</span>
        </button>
      </Show>
      <Show when={!run()}>
        <Show when={belt()?.receipt}>
          {(sale) => (
            <button type="button" class="belt-receipt" onClick={() => props.inspect(sale().port)}>
              <strong>+{money(sale().revenue)}</strong>
              <span>
                {sale().tonnes} t delivered to {PORTS[sale().port].name}
              </span>
              <span>Inspect station production ↗</span>
            </button>
          )}
        </Show>
        <Show when={!belt()}>
          <p class="belt-lead">
            Borrow a Prospector at Rheasilvia Works for one run. Return it at the buyer and keep the proceeds.
          </p>
          <div class="belt-steps">
            <span>Survey</span>→<span>Stake</span>→<span>Mine</span>→<span>Sell</span>
          </div>
        </Show>
        <Show when={belt()}>
          {(b) => (
            <>
              <div class="lv-net">
                <span>{choices().length} radar returns</span>
                <span>{b().listeners} listeners</span>
              </div>
              <div class="belt-claims">
                <For each={choices()} keyed={false}>
                  {(c) => (
                    <button
                      type="button"
                      aria-pressed={selected()?.rock.index === c().rock.index ? 'true' : 'false'}
                      onClick={() => props.choose(c().rock.index)}
                    >
                      <b>{c().name}</b>
                      <span>{(c().distance / 1e6).toFixed(2)} M km</span>
                      <small>
                        {sites().some((s) => keyOf(s) === siteId(b().batch, c().rock.index))
                          ? 'Outpost'
                          : c().rock.left
                            ? c().reserve
                            : 'Depleted'}
                      </small>
                    </button>
                  )}
                </For>
              </div>
              <Show
                when={!b().loanUsed || idle().length}
                fallback={
                  <>
                    <p class="lv-note">
                      Loan complete. For another run, dock an empty Prospector at Rheasilvia Works and remove any trade
                      route.
                    </p>
                    <button type="button" class="lv-button" onClick={() => props.shipyard()}>
                      Open shipyard ↗
                    </button>
                  </>
                }
              >
                <Show when={idle().length}>
                  <select
                    class="lv-route-select"
                    aria-label="Mining ship"
                    value={ship()?.id ?? ''}
                    onChange={(e) => select(e.currentTarget.value)}
                  >
                    <Show when={!b().loanUsed}>
                      <option value="">Halden loan · one run</option>
                    </Show>
                    <For each={idle()}>{(s) => <option value={s.id}>{s.name} · Owned</option>}</For>
                  </select>
                </Show>
                <Show when={selected()}>
                  {(c) => (
                    <>
                      <p class="lv-note">
                        Approach ≈ {span(flightSeconds(c().distance, 1) * (c().distance < 1e6 ? 1.5 : 2))} · 48 h stake
                        · 3 t/day
                      </p>
                      {preview()}
                      {primary(
                        (ship()?.name ?? 'Borrow Prospector') + ' · Intercept ' + c().name,
                        () => ({
                          kind: 'belt',
                          action: 'approach',
                          shipId: ship()?.id ?? null,
                          index: c().rock.index,
                          batch: b().batch,
                        }),
                        !left(),
                      )}
                    </>
                  )}
                </Show>
              </Show>
              <Show when={!choices().some((c) => c.rock.left) && scanPeriod(props.time) === b().batch}>
                <p class="lv-note">Next survey field in {span((b().batch + 1) * 30 * DAY - props.time)}.</p>
              </Show>
            </>
          )}
        </Show>
        <p class="belt-risk">
          Scan 3 million km. Ships within 6 million km hear you and attract rival miners. Recharge in 6 h.
        </p>
        <button
          type="button"
          class={['lv-button', { 'lv-primary': !belt() }]}
          disabled={!!props.busy || cooldown() > 0}
          onClick={() => props.submit({ kind: 'belt', action: 'scan' })}
        >
          <Glyph name="radar" size={17} />
          {!belt() ? 'Scan for asteroids' : cooldown() > 0 ? 'Recharging · ' + span(cooldown()) : 'Scan again'}
        </button>
      </Show>
      <Show when={run()}>
        {(r) => (
          <>
            <Show when={r().flight}>
              {(f) => (
                <>
                  <div class="lv-net">
                    <span>
                      {f().drive} G · {r().port ? PORTS[r().port!].name : 'Rendezvous'}
                    </span>
                    <b>{span(f().arrival - props.time)}</b>
                  </div>
                  <progress aria-label="Transfer progress" value={props.time - f().at} max={f().arrival - f().at} />
                  <Show when={forecast()}>
                    <p class="lv-note">
                      Estimated sale on arrival · {money(forecast())}. Other deliveries can change the price.
                    </p>
                  </Show>
                  {warp()}
                </>
              )}
            </Show>
            <Show when={r().phase === 'alongside'}>
              <Show when={selected()}>
                {(c) => (
                  <>
                    <div class="lv-net">
                      <span>Ore reserve</span>
                      <b>{installed() ? 'Transferred to outpost' : c().reserve}</b>
                    </div>
                    <Show
                      when={c().rock.staked !== null}
                      fallback={
                        <Show when={left()}>
                          {preview()}
                          <p class="lv-note">
                            Survey up close to narrow uncertainty to ±5%. Stake now to keep rivals out for 48 hours.
                          </p>
                          {primary('Survey & stake claim', () => ({ kind: 'belt', action: 'stake' }))}
                        </Show>
                      }
                    >
                      <div class="belt-rights">
                        {installed()
                          ? 'Outpost secured · permanent claim'
                          : protectedAt(c().rock, props.time)
                            ? 'Exclusive · ' + span(c().rock.staked! + STAKE - props.time) + ' left'
                            : 'Open claim · rivals can mine'}
                      </div>
                      <Show when={!installed() && left() && !working() && protectedAt(c().rock, props.time)}>
                        <div class="belt-build">
                          <strong>Automate this claim</strong>
                          <small>
                            Build in 12 h. Secure the remaining ore, drill 2 t/day into 12 t of storage and assign
                            haulers. This replaces manual mining here.
                          </small>
                          <button
                            type="button"
                            class="lv-button"
                            disabled={!!props.busy || !!issue()}
                            onClick={() =>
                              props.submit({ kind: 'outpost', action: 'build', index: r().index, batch: belt()!.batch })
                            }
                          >
                            Build outpost · {money(BUILD_PRICE)}
                          </button>
                          <Show when={issue()}>
                            <small>{issue()}</small>
                          </Show>
                        </div>
                      </Show>
                      <Show
                        when={working()}
                        fallback={
                          <Show when={limit() > load()}>
                            <Show when={load() > 0}>
                              <button class="lv-link" type="button" onClick={() => expand(!more())}>
                                {more() ? 'Hide rig controls' : 'Mine more ore'}
                              </button>
                            </Show>
                            <Show when={!load() || more()}>
                              <label class="belt-goal">
                                Load to {amount()} t · {span((amount() - load()) * PER_TONNE)}
                                <input
                                  type="range"
                                  min={load() + 1}
                                  max={limit()}
                                  value={amount()}
                                  onInput={(e) => target(Number(e.currentTarget.value))}
                                />
                              </label>
                              <p class="lv-note">
                                3 t/day. After protection ends, rivals can take 1 t/day. Heavy loads may limit flight
                                options.
                              </p>
                              {preview()}
                              {primary('Mine to ' + amount() + ' t', () => ({
                                kind: 'belt',
                                action: 'mine',
                                goal: amount(),
                              }))}
                            </Show>
                          </Show>
                        }
                      >
                        <div class="lv-net">
                          <span>Next tonne · {span(r().cutAt! - props.time)}</span>
                          <b>
                            {load()} / {r().goal} t
                          </b>
                        </div>
                        <progress
                          aria-label="Mining progress"
                          value={load() + 1 - (r().cutAt! - props.time) / PER_TONNE}
                          max={r().goal}
                        />
                        <div class="belt-actions">
                          {warp()}
                          <button
                            type="button"
                            class="lv-button"
                            disabled={!!props.busy}
                            onClick={() => props.submit({ kind: 'belt', action: 'stop' })}
                          >
                            Stop rig
                          </button>
                        </div>
                      </Show>
                    </Show>
                    <Show when={installed()}>
                      <p class="lv-note">
                        The outpost runs independently. Return this Prospector or deliver any ore already on board.
                      </p>
                    </Show>
                    <Show when={!left() && !installed()}>
                      <p class="lv-note">Deposit exhausted.</p>
                    </Show>
                    <Show
                      when={load() > 0}
                      fallback={
                        <Show when={!working()}>
                          <button
                            type="button"
                            class="lv-link"
                            onClick={() => props.submit({ kind: 'belt', action: 'haul', port: BASE })}
                          >
                            Return empty to Vesta{r().shipId ? '' : ' · end loan'}
                          </button>
                        </Show>
                      }
                    >
                      <h3>Ore buyers · current bids</h3>
                      <div class="belt-buyers">
                        <For each={BUYERS}>
                          {(id) => (
                            <button
                              type="button"
                              aria-pressed={port() === id ? 'true' : 'false'}
                              onClick={() => dock(id)}
                            >
                              <span>{PORTS[id].name}</span>
                              <b>{money(quote(id))}</b>
                            </button>
                          )}
                        </For>
                      </div>
                      <Show when={!planningCuts()}>{preview()}</Show>
                      {primary((working() ? 'Stop & fly' : 'Fly') + ' to ' + PORTS[port()].name, () => ({
                        kind: 'belt',
                        action: 'haul',
                        port: port(),
                      }))}
                    </Show>
                  </>
                )}
              </Show>
            </Show>
            <Show when={r().phase === 'sale'}>
              <h3>{PORTS[port()].name}</h3>
              <div class="lv-net">
                <span>Ore on hand</span>
                <span>{ore(port()).stock} t</span>
              </div>
              <div class="lv-net">
                <span>After delivery</span>
                <span>{ore(port()).stock + load()} t</span>
              </div>
              <Show when={port() === 'terminator'}>
                <p class="lv-note">
                  Every six hours the foundry turns 1 t of ore and 0.25 t of food into 1 t of metals, provided storage
                  is available.
                </p>
              </Show>
              <Show when={room() < load()}>
                <p class="belt-risk">Waiting for the buyer to clear storage.</p>
              </Show>
              {primary(
                'Sell ' + load() + ' t ore · ' + money(quote(port())),
                () => ({ kind: 'belt', action: 'sell', tonnes: load(), total: quote(port()) }),
                room() < load(),
              )}
            </Show>
            <Show when={load()}>
              <button type="button" class="lv-link" onClick={() => props.intel(port())}>
                View buyer forecast ↗
              </button>
            </Show>
          </>
        )}
      </Show>
    </section>
  );
}
