import { createEffect, createMemo, createSignal, For, Show } from 'solid-js';
import {
  advance,
  buy,
  blocked,
  cancel,
  launch,
  ports,
  quote,
  sell,
  shipmentOrder,
  fuelRemaining,
  type Run,
} from '~/lib/economy/delivery';
import { type Merchant, registry } from '~/lib/flight/registry';
import { advanceCourse } from '~/lib/flight/playback';
import { phaseAt } from '~/lib/flight/simulation';
import type { Result } from '~/lib/flight/navigation';
import { num } from './ShipSpecs';
import { Glyph } from '../ui/icons';

const duration = (t: number) => Math.floor(t / 3600) + 'h ' + Math.floor((t % 3600) / 60) + 'm';
export function Delivery(props: {
  hull: Merchant;
  run: Run;
  tonnes: number;
  setRun: (r: Run) => void;
  setTonnes: (n: number) => void;
  close: () => void;
}) {
  const [drive, setDrive] = createSignal(1);
  const [paused, setPaused] = createSignal(false);
  const [fast, setFast] = createSignal(false);
  const [plan, setPlan] = createSignal<Result | null>(null);
  const run = () => props.run;
  const offer = createMemo(() => run().job ?? quote(run(), props.hull, props.tonnes));
  const route = () => run().course;
  const docked = () => !!route() && run().time === route()!.arrival;
  const proposal = () => {
    const p = plan();
    return p && 'course' in p ? p.course : null;
  };
  const error = () => {
    const p = plan();
    return p && 'error' in p ? p.error : '';
  };
  const last = () => run().ledger[0];
  const complete = () => !run().job && last()?.action === 'Delivered';
  const [next, setNext] = createSignal(true);
  const receipt = () => complete() && !next();
  const max = () =>
    Math.min(registry[props.hull].hold, run().stock[run().berth], Math.floor(run().credits / ports[run().berth].unit));
  createEffect(
    () => (!route() && !receipt() ? { order: shipmentOrder(offer(), run().time, drive()) } : null),
    (request) => {
      setPlan(null);
      if (!request) return;
      // Terminating the old worker makes a late solution ineligible after
      // a load, a drive change or a new leg.
      const worker = new Worker(new URL('../../lib/flight/navigation.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (e: MessageEvent<Result>) => {
        setPlan(e.data);
        worker.terminate();
      };
      worker.onerror = () => {
        setPlan({ error: 'Planner unavailable. Try another drive setting.' });
        worker.terminate();
      };
      worker.postMessage(request.order);
      return () => worker.terminate();
    },
  );
  createEffect(
    () => (!paused() && !docked() ? route() : null),
    (c) => {
      if (!c) return;
      let id = 0,
        previous = performance.now();
      const step = (now: number) => {
        const dt = Math.max(0, Math.min(0.15, (now - previous) / 1000));
        previous = now;
        const r = run();
        if (r.course !== c || paused()) return;
        const state = advance(r, advanceCourse(c, r.time, dt * (fast() ? 10 : 1)));
        props.setRun(state);
        if (state.time < c.arrival) id = requestAnimationFrame(step);
      };
      id = requestAnimationFrame(step);
      return () => cancelAnimationFrame(id);
    },
  );
  const course = () => route() ?? proposal();
  const percent = () => {
    const c = route();
    return c ? (run().time - c.samples[0].elapsed) / (c.arrival - c.samples[0].elapsed) : 0;
  };
  return (
    <section class="shipment">
      <Show
        when={!receipt()}
        fallback={
          <div class="delivery-receipt">
            <span class="economy-overline">Receipt #{String(last().id).padStart(4, '0')}</span>
            <h2>Delivery complete</h2>
            <p>
              {last().tonnes} t of {last().goods.toLowerCase()} delivered to {ports[run().berth].name}. The hold is
              empty and the tank is full.
            </p>
            <dl class="ship-facts">
              <div>
                <dt>Proceeds</dt>
                <dd>{num(last().amount)} cr</dd>
              </div>
              <div>
                <dt>Profit</dt>
                <dd>+{num(last().amount + run().ledger[1].amount)} cr</dd>
              </div>
              <div>
                <dt>Balance</dt>
                <dd>{num(run().credits)} cr</dd>
              </div>
            </dl>
            <button
              type="button"
              class="ship-action"
              onClick={() => {
                props.setTonnes(1);
                setNext(true);
              }}
            >
              Plan return <Glyph name="reverse" />
            </button>
          </div>
        }
      >
        <small class="economy-overline">
          {docked() ? 'Docked' : route() ? 'Underway' : run().job ? 'Cargo secured' : 'Local delivery'}
        </small>
        <h2>
          {ports[offer().origin].name} → {ports[offer().destination].name}
        </h2>
        <Show when={!run().job}>
          <p>
            Buy {offer().goods.toLowerCase()} at {ports[offer().origin].name}. Your sale price locks when you load. Fuel
            is included.
          </p>
          <label class="cargo-gauge">
            {offer().goods} <b>{offer().tonnes} t</b>
            <input
              type="range"
              min="1"
              max={max()}
              value={offer().tonnes}
              aria-label="Buy tonnes"
              onInput={(e) => props.setTonnes(e.currentTarget.valueAsNumber)}
            />
            <span>
              {max()} t affordable <b>{run().stock[run().berth]} t in stock</b>
            </span>
          </label>
        </Show>
        <dl class="ship-facts">
          <div>
            <dt>
              {offer().goods} · {offer().tonnes} t
            </dt>
            <dd>{registry[props.hull].hold - offer().tonnes} t free</dd>
          </div>
          <div>
            <dt>Purchase</dt>
            <dd>−{num(offer().cost)} cr</dd>
          </div>
          <div>
            <dt>Delivery</dt>
            <dd>+{num(offer().proceeds)} cr</dd>
          </div>
          <div>
            <dt>Profit · no fees</dt>
            <dd>+{num(offer().profit)} cr</dd>
          </div>
        </dl>
        <Show when={!route()}>
          <div class="ship-choices" role="group" aria-label="Drive limit">
            <For each={[1, 2, 3]}>
              {(g) => (
                <button type="button" aria-pressed={drive() === g ? 'true' : 'false'} onClick={() => setDrive(g)}>
                  {g} G
                </button>
              )}
            </For>
          </div>
        </Show>
        <Show when={course()} fallback={<p role="status">{error() || 'Plotting both burns…'}</p>}>
          {(c) => (
            <div class="trip-readout">
              <div>
                <strong>{route() ? (docked() ? 'Docked' : phaseAt(c(), run().time)) : 'Forecast'}</strong>
                <b>{duration(c().arrival - run().time)}</b>
              </div>
              <progress max={1} value={percent()} />
              <span>
                {num(c().deltaV)} km/s Δv · {num(Math.ceil(c().fuelUsed))} kg fuel
              </span>
              <Show when={route()}>
                <span>{num(Math.floor(fuelRemaining(run())))} kg left</span>
              </Show>
            </div>
          )}
        </Show>
        <Show when={!run().job}>
          <button
            class="ship-action"
            type="button"
            disabled={!proposal() || !!blocked(run(), offer())}
            onClick={() => {
              setNext(false);
              props.setRun(buy(run(), offer()));
            }}
          >
            {blocked(run(), offer()) || 'Buy and load'} <Glyph name="right" />
          </button>
        </Show>
        <Show when={run().job && !route()}>
          <button
            type="button"
            class="ship-action"
            disabled={!proposal()}
            onClick={() => {
              const c = proposal();
              if (c) {
                setPaused(false);
                props.setRun(launch(run(), offer().id, c));
              }
            }}
          >
            Launch delivery <Glyph name="rocket" />
          </button>
          <button type="button" class="shipment-secondary" onClick={() => props.setRun(cancel(run(), offer().id))}>
            Unload and refund
          </button>
        </Show>
        <Show when={route() && !docked()}>
          <div class="ship-choices">
            <button type="button" onClick={() => setPaused(!paused())}>
              {paused() ? 'Resume' : 'Pause'}
            </button>
            <button type="button" aria-pressed={fast() ? 'true' : 'false'} onClick={() => setFast(!fast())}>
              10× speed
            </button>
          </div>
        </Show>
        <Show when={docked()}>
          <button type="button" class="ship-action" onClick={() => props.setRun(sell(run(), offer().id))}>
            Hand over · {num(offer().proceeds)} cr
          </button>
        </Show>
      </Show>
      <Show when={!run().job}>
        <button type="button" class="shipment-secondary" onClick={() => props.close()}>
          Back to ship card
        </button>
      </Show>
      <Show when={run().ledger.length}>
        <details>
          <summary>Transactions · {run().ledger.length}</summary>
          <For each={run().ledger}>
            {(entry) => (
              <div class="trade-entry">
                #{entry.id} {entry.action} {entry.tonnes} t{' '}
                <b>
                  {entry.amount > 0 ? '+' : ''}
                  {entry.amount} cr
                </b>
              </div>
            )}
          </For>
        </details>
      </Show>
    </section>
  );
}
