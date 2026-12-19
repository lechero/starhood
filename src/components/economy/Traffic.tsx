import { createSignal, createMemo, For, onSettled, Show } from 'solid-js';
import { SECONDS_PER_DAY as DAY } from '~/lib/astro/constants';
import { formatJd } from '~/lib/astro/format';
import { type Class, registry } from '~/lib/flight/registry';
import { fuelAt } from '~/lib/flight/fuel';
import { phaseAt } from '~/lib/flight/simulation';
import { sampleCourse } from '~/lib/flight/navigation';
import { terminals, price, shortage, flights } from '~/lib/economy/traffic';
import type { TradeSession } from '~/lib/economy/session';
import { TradeChart } from '~/engine/trade-chart';
import { ShipCard } from '../viewer/ShipCard';
import { HullDrawing } from '../viewer/HullView';
import { Glyph, PlayIcon, PauseIcon } from '../ui/icons';
import { num } from './ShipSpecs';

const duration = (t: number) =>
  t >= DAY
    ? Math.floor(t / DAY) + 'd ' + Math.floor((t % DAY) / 3600) + 'h'
    : Math.floor(t / 3600) + 'h ' + Math.floor((t % 3600) / 60) + 'm';

export function Traffic(props: { lanes: TradeSession; onClass?: (name: Class, payload: number) => void }) {
  const lanes = () => props.lanes;
  let canvas!: HTMLCanvasElement;
  let chart: TradeChart | undefined;
  const [card, showCard] = createSignal(false);
  const [selected, pick] = createSignal(() => lanes().selected);
  const [rate, setRate] = createSignal(() => lanes().rate);
  const [paused, setPaused] = createSignal(() => lanes().paused);
  const [query, search] = createSignal('');
  const [port, inspect] = createSignal<number | null>(null);
  const [clock, update] = createSignal(() => lanes().time);
  const [markets, syncMarkets] = createSignal(() => lanes().markets);
  const [last, record] = createSignal(() => lanes().last);
  const [status, notify] = createSignal('Plotting departures…');
  const [directory, refresh] = createSignal(() => lanes().ships.slice());
  const ship = createMemo(() => directory()[(selected() || 1) - 1]);
  const flying = createMemo(() => flights(directory()));
  const matches = createMemo(() =>
    [...flying(), ...directory().filter((s) => !s.course)].filter((s) =>
      [s.name, s.hull, s.operator, s.cargo, terminals[s.to].name]
        .join(' ')
        .toLowerCase()
        .includes(query().toLowerCase()),
    ),
  );
  const market = () => port() ?? ship().to;
  const bins = createMemo(() => markets()[market()]);
  const inbound = (good: string) => flying().find((s) => s.to === market() && s.cargo === good);
  const select = (id: number) => {
    lanes().selected = id;
    pick(id);
    inspect(null);
    chart?.center();
  };
  onSettled(() => {
    const session = lanes();
    session.start();
    chart = new TradeChart(canvas, session, select);
    let frame = 0,
      previous = performance.now(),
      report = -Infinity,
      known = session.markets,
      revision = session.revision;
    const step = (now: number) => {
      if (!card()) session.tick(Math.min(0.15, (now - previous) / 1000));
      previous = now;
      if (!card()) chart!.draw(now);
      if (now - report > 100 || known !== session.markets) {
        if (known !== session.markets) {
          known = session.markets;
          syncMarkets(known);
          record(session.last);
          if (revision !== session.revision) {
            revision = session.revision;
            refresh(session.ships.slice());
          }
          pick(session.selected);
        }
        update(session.time);
        notify(
          session.failed
            ? 'Flight planner unavailable. Reload to retry.'
            : session.horizon < 0
              ? 'Plotting departures · ' + session.preparing + ' in transit'
              : session.horizon === session.time && !session.paused
                ? 'Solving next departure…'
                : '',
        );
        report = now;
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      chart?.dispose();
    };
  });
  return (
    <div class="economy-grid traffic-grid">
      <aside class="ship-list">
        <div class="list-heading">
          <h2>Transponders</h2>
          <b>{matches().length}</b>
        </div>
        <input
          type="search"
          aria-label="Find transponder"
          placeholder="Search"
          value={query()}
          onInput={(e) => search(e.currentTarget.value)}
        />
        <div class="vessel-list" aria-label="Public transponders">
          <For each={matches()} keyed={(s) => s.id} fallback={<p>No matches</p>}>
            {(s) => (
              <button
                type="button"
                aria-pressed={selected() === s().id ? 'true' : 'false'}
                onClick={() => select(s().id)}
              >
                <i style={{ background: s().course ? registry[s().hull].paint : '#475976' }} />
                <span>
                  {s().name}
                  <small>
                    {s().hull} · {s().course ? '→ ' + terminals[s().to].name : s().patrol ? 'Patrol' : 'Docked'}
                  </small>
                </span>
              </button>
            )}
          </For>
        </div>
      </aside>
      <div class="lane-stage">
        <header>
          <span>
            <b>{flying().length} in transit</b> {formatJd(lanes().epoch + clock() / DAY).slice(0, 16)}
          </span>
          <button
            type="button"
            aria-label={paused() ? 'Resume traffic' : 'Pause traffic'}
            onClick={() => setPaused((lanes().paused = !paused()))}
          >
            {paused() ? <PlayIcon /> : <PauseIcon />}
          </button>
          <select
            aria-label="Days per second"
            value={rate()}
            onChange={(e) => setRate((lanes().rate = Number(e.currentTarget.value)))}
          >
            <For each={[0.05, 0.25, 1, 4]}>{(v) => <option value={v}>{v} d/s</option>}</For>
          </select>
        </header>
        <div class="trade-sky">
          <canvas
            ref={(el) => (canvas = el)}
            aria-label="Sol orbital traffic. Drag to pan, pinch or scroll to zoom, select a vessel to inspect its manifest."
          />
          <Show when={status()}>
            <div class="trade-status" role="status">
              {status()}
            </div>
          </Show>
          <div class="trade-tools">
            <button type="button" onClick={() => chart?.reset()}>
              <Glyph name="orbit" size={16} /> Sol
            </button>
            <button type="button" onClick={() => chart?.focus()}>
              <Glyph name="focus" size={16} /> Follow
            </button>
            <button type="button" aria-label="Zoom out" onClick={() => chart?.zoom(2)}>
              <Glyph name="minus" />
            </button>
            <button type="button" aria-label="Zoom in" onClick={() => chart?.zoom(0.5)}>
              <Glyph name="plus" />
            </button>
          </div>
        </div>
        <footer>
          <Show when={last()} fallback="Public signals · Select a ship to inspect">
            {(r) => (
              <button type="button" onClick={() => select(r().ship)}>
                <Glyph name="route" size={16} />
                {directory()[r().ship - 1].name} delivered {r().tonnes} t {r().cargo} to {terminals[r().to].name}
              </button>
            )}
          </Show>
        </footer>
      </div>
      <article class="ship-data">
        <div class="traffic-info">
          <span class="economy-overline">{ship().operator}</span>
          <h2>
            {ship().name} <small>{ship().hull}</small>
          </h2>
          <HullDrawing
            design={{ hull: ship().hull, load: ship().tonnes }}
            accent={registry[ship().hull].paint}
            interactive
          />
          <Show
            when={ship().course}
            fallback={
              <p class="berth-info">
                {ship().patrol ? 'On patrol' : 'Docked'} · {terminals[ship().from].name}
              </p>
            }
          >
            {(course) => (
              <>
                <div class="trade-route">
                  <strong>{terminals[ship().from].name}</strong>
                  <Glyph name="right" size={16} />
                  <strong>{terminals[ship().to].name}</strong>
                </div>
                <progress
                  aria-label="Trip progress"
                  value={clock() - course().departure}
                  max={course().arrival - course().departure}
                />
                <dl class="ship-facts">
                  <div>
                    <dt>Manifest</dt>
                    <dd>
                      {ship().tonnes} t · {ship().cargo}
                    </dd>
                  </div>
                  <div>
                    <dt>Arrival in</dt>
                    <dd>{duration(course().arrival - clock())}</dd>
                  </div>
                  <div>
                    <dt class="trade-phase">{phaseAt(course(), clock())}</dt>
                    <dd>{num(Math.hypot(...sampleCourse(course(), clock()).velocity))} km/s</dd>
                  </div>
                  <div>
                    <dt>Drive fuel</dt>
                    <dd>{num((100 * fuelAt(course(), clock())) / course().startFuel)}%</dd>
                  </div>
                </dl>
              </>
            )}
          </Show>
          <h3>Station market</h3>
          <select aria-label="Station market" value={market()} onChange={(e) => inspect(Number(e.currentTarget.value))}>
            <For each={terminals}>
              {(p, i) => (
                <option value={i()}>
                  {p.name} · {p.body[0].toUpperCase() + p.body.slice(1)}
                </option>
              )}
            </For>
          </select>
          <table class="goods">
            <thead>
              <tr>
                <th>Goods</th>
                <th>Stock</th>
                <th>Inbound</th>
                <th>cr/t</th>
              </tr>
            </thead>
            <tbody>
              <For each={bins()} keyed={(b) => b.good}>
                {(bin) => (
                  <tr class={{ manifest: bin().good === ship().cargo }}>
                    <td>
                      {bin().good}
                      <small>
                        {bin().rate > 0
                          ? 'Supply ' + Math.max(0, Math.floor(bin().stock - bin().target))
                          : 'Need ' + shortage(bin())}{' '}
                        t
                      </small>
                    </td>
                    <td>{num(bin().stock)}</td>
                    <td>
                      <Show when={inbound(bin().good)} fallback="–">
                        {(s) => (
                          <button
                            type="button"
                            class="incoming"
                            title={'Track ' + s().name}
                            aria-label={'Track incoming ' + bin().good + ' · ' + bin().inbound + ' tonnes'}
                            onClick={() => select(s().id)}
                          >
                            {bin().inbound} ↗
                          </button>
                        )}
                      </Show>
                    </td>
                    <td>{num(price(bin()))}</td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
          <button
            type="button"
            class="ship-action"
            onClick={() => (props.onClass ? props.onClass(ship().hull, ship().tonnes) : showCard(true))}
          >
            View ship card <Glyph name="right" />
          </button>
        </div>
      </article>
      <Show when={card()}>
        <ShipCard
          name={ship().name}
          operator={ship().operator}
          design={{ hull: ship().hull, load: ship().tonnes }}
          colour={registry[ship().hull].paint}
          fuel={ship().course ? fuelAt(ship().course!, clock()) : registry[ship().hull].tank * 1000}
          close={() => showCard(false)}
        />
      </Show>
    </div>
  );
}
