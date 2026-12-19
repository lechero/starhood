import { createMemo, createSignal, For, Show } from 'solid-js';
import { haulStatus } from '~/lib/world/outposts';
import { YardReadout } from './IndustryDesk';
import { Glyph } from '../ui/icons';
import { HullDrawing, HullIcon } from '../viewer/HullView';
import { registry } from '~/lib/flight/registry';
import {
  HULLS,
  FLEET_LIMIT,
  defaultRoute,
  hasYard,
  terminalIndex,
  hullPrice,
  optionsFor,
  routeIssue,
  type Hull,
  type Schedule,
  type Stop,
} from '~/lib/world/fleet';
import { PORTS, PORT_IDS, type PortId } from '~/lib/world/ports';
import { type Career, formatDays } from '~/lib/world/career';
import { loadTonnes, marketsFor, type Command } from '~/lib/world/trading';
import { bestHaul } from '~/lib/world/haul';

export type FleetView = 'fleet' | 'yard' | 'route';
const credits = (n: number) => n.toLocaleString('en-US') + ' cr';
const duration = (t: number) => formatDays(Math.max(0, t) / 86400);
const yards = PORT_IDS.filter(hasYard);

interface FleetProps {
  career: Career;
  index: number;
  view: FleetView;
  suggestion?: Schedule;
  performance: () => void;
  yard: PortId | null;
  time: number;
  busy: string;
  message: string;
  choose: (index: number) => void;
  navigate: (view: FleetView) => void;
  pilot: () => void;
  track: () => void;
  close: () => void;
  submit: (order: Command) => void;
}

function Shipyard(props: FleetProps) {
  const [hull, select] = createSignal<Hull>('Courier');
  const [name, rename] = createSignal('');
  const [chosen, dock] = createSignal<PortId | null>(null);
  const port = () =>
    chosen() ?? props.yard ?? props.career.ships.find((s) => s.dockedAt && hasYard(s.dockedAt))?.dockedAt ?? yards[0];
  const spec = () => registry[hull()];
  const availability = () => props.career.trade!.yards.find((y) => y.port === port())!;
  const supplies = createMemo(() => marketsFor(props.career.trade!)[terminalIndex(port())]);
  const price = () => hullPrice(hull());
  const balance = () => props.career.credits - price();
  const proposed = () => hull() + ' ' + String(props.career.ships.length + 1).padStart(2, '0');
  const callsign = () => name().trim() || proposed();
  const issue = () => {
    if (!props.career.ships.some((s) => s.dockedAt === port())) return 'Dock one of your ships here to buy.';
    if (availability().queue.includes(hull())) return 'No ready ' + hull() + ' at this yard.';
    if (props.career.ships.length >= FLEET_LIMIT) return 'Fleet capacity reached.';
    if (props.career.ships.some((s) => s.name.toLowerCase() === callsign().toLowerCase()))
      return 'Name already in use.';
    if (balance() < 0) return credits(-balance()) + ' more needed.';
    return '';
  };
  return (
    <>
      <select
        class="lv-route-select"
        aria-label="Shipyard station"
        value={port()}
        onChange={(e) => dock(e.currentTarget.value as PortId)}
      >
        <For each={yards}>{(p) => <option value={p}>{PORTS[p].name}</option>}</For>
      </select>
      <div class="yard-model" style={{ '--hull': spec().paint }}>
        <span>{spec().code} / 3 G</span>
        <HullDrawing design={{ hull: hull(), load: 0 }} accent={spec().paint} interactive />
      </div>
      <div class="yard-specs">
        <strong>{hull()}</strong>
        <span>
          {spec().hold} t hold · {spec().tank} t fuel
        </span>
      </div>
      <div class="yard-catalog">
        <For each={HULLS}>
          {(h) => (
            <button type="button" aria-pressed={hull() === h ? 'true' : 'false'} onClick={() => select(h)}>
              <HullIcon design={{ hull: h }} accent={registry[h].paint} />
              <span>{h}</span>
              <b>{availability().queue.includes(h) ? 'Sold out' : credits(hullPrice(h))}</b>
            </button>
          )}
        </For>
      </div>
      <YardReadout
        yard={availability()}
        bins={supplies()}
        hull={hull()}
        tick={props.career.trade!.production}
        time={props.time}
      />
      <label class="yard-name">
        Ship name
        <input maxlength={32} placeholder={proposed()} value={name()} onInput={(e) => rename(e.currentTarget.value)} />
      </label>
      <Show
        when={issue()}
        fallback={
          <div class="lv-net">
            <span>After purchase</span>
            <b>{credits(balance())}</b>
          </div>
        }
      >
        <p class="lv-warning">{issue()}</p>
      </Show>
      <button
        type="button"
        class="lv-button lv-primary"
        disabled={!!props.busy || !!issue()}
        onClick={() => props.submit({ kind: 'purchase', port: port(), hull: hull(), name: callsign(), price: price() })}
      >
        Buy {hull()} · {credits(price())}
      </button>
    </>
  );
}

function RouteEditor(props: FleetProps) {
  const ship = () => props.career.ships[props.index];
  const state = () => props.career.trade!.fleet[props.index];
  const [changes, setDraft] = createSignal<Schedule | null>(null);
  const draft = createMemo<Schedule>(() => {
    const edited = changes();
    if (edited) return edited;
    const r = state().service;
    if (!r) return props.suggestion ?? defaultRoute(ship().dockedAt!, ship().class);
    return {
      drive: r.drive,
      limit: r.limit,
      reserve: r.reserve,
      stops: [...r.stops.slice(r.index), ...r.stops.slice(0, r.index)],
    };
  });
  const stops = () => draft().stops;
  const next = (i: number) => stops()[(i + 1) % stops().length].port;
  const setStops = (items: Stop[]) => {
    // Keep an explicit compatible load. When a port changes, both legs
    // touching it may need a different commodity or an empty return.
    const normalized = items.map((s, i): Stop => {
      const dest = items[(i + 1) % items.length].port;
      const before = stops().indexOf(s);
      if (before >= 0 && next(before) === dest) return s;
      const choices = optionsFor(s.port, dest);
      return {
        ...s,
        load: !choices.length
          ? 'empty'
          : s.load !== 'auto' && s.load !== 'empty' && choices.includes(s.load)
            ? s.load
            : 'auto',
      };
    });
    setDraft({ ...draft(), stops: normalized });
  };
  const changePort = (i: number, p: PortId) =>
    setStops(stops().map((s, k) => (k === i ? { port: p, load: 'auto' } : s)));
  const changeLoad = (i: number, load: Stop['load']) =>
    setDraft({ ...draft(), stops: stops().map((s, k) => (k === i ? { ...s, load } : s)) });
  const append = () => {
    const last = stops().at(-1)!.port;
    const valid = PORT_IDS.filter((p) => p !== last && p !== stops()[0].port);
    const port =
      valid.find((p) => optionsFor(last, p).length && optionsFor(p, stops()[0].port).length) ??
      valid.find((p) => optionsFor(last, p).length) ??
      valid[0];
    setStops([...stops(), { port, load: 'auto' }]);
  };
  const issue = () => routeIssue(draft(), ship().class, ship().drive);
  const bins = createMemo(() => marketsFor(props.career.trade!));
  const preview = (i: number) => bestHaul(bins(), draft(), i, ship().class, props.career.credits);
  return (
    <>
      <div class="fleet-split">
        <span>Stops · repeat</span>
        <button type="button" class="lv-link" aria-label="Add stop" disabled={stops().length >= 6} onClick={append}>
          + Add stop
        </button>
      </div>
      <div class="route-stops">
        <For each={stops()} keyed={false}>
          {(stop, i) => (
            <div class="route-stop">
              <b>{String(i + 1).padStart(2, '0')}</b>
              <div>
                <select
                  aria-label={'Stop ' + (i + 1)}
                  value={stop().port}
                  disabled={i === 0}
                  onChange={(e) => changePort(i, e.currentTarget.value as PortId)}
                >
                  <For each={PORT_IDS}>{(p) => <option value={p}>{PORTS[p].name}</option>}</For>
                </select>
                <select
                  aria-label={'Load at stop ' + (i + 1)}
                  value={stop().load}
                  onChange={(e) => changeLoad(i, e.currentTarget.value as Stop['load'])}
                >
                  <Show when={optionsFor(stop().port, next(i)).length}>
                    <option value="auto">Auto · best margin</option>
                  </Show>
                  <For each={optionsFor(stop().port, next(i))}>{(g) => <option value={g}>{g}</option>}</For>
                  <option value="empty">Fly empty</option>
                </select>
                <small>→ {PORTS[next(i)].name}</small>
                <Show when={stop().load !== 'empty'}>
                  <Show when={preview(i)} fallback={<small>Wait for supply or demand</small>}>
                    {(p) => (
                      <small class="haul-estimate">
                        {p().tonnes} t {p().good} · +{credits(p().profit)}
                      </small>
                    )}
                  </Show>
                </Show>
              </div>
              <Show when={i > 0 && stops().length > 2}>
                <button
                  class="sh-icon"
                  type="button"
                  aria-label={'Remove stop ' + (i + 1)}
                  onClick={() => setStops(stops().filter((_, k) => k !== i))}
                >
                  <Glyph name="close" size={15} />
                </button>
              </Show>
            </div>
          )}
        </For>
      </div>
      <div class="route-limits">
        <label>
          Max load (t)
          <input
            type="number"
            min="1"
            max={registry[ship().class].hold}
            value={draft().limit}
            onInput={(e) => setDraft({ ...draft(), limit: e.currentTarget.valueAsNumber })}
          />
        </label>
        <label>
          Keep in cash (cr)
          <input
            type="number"
            min="0"
            value={draft().reserve}
            onInput={(e) => setDraft({ ...draft(), reserve: e.currentTarget.valueAsNumber })}
          />
        </label>
      </div>
      <div class="lv-drive">
        <For each={[1, 2, 3] as const}>
          {(n) => (
            <button
              type="button"
              aria-pressed={draft().drive === n ? 'true' : 'false'}
              onClick={() => setDraft({ ...draft(), drive: n })}
            >
              {n} G
            </button>
          )}
        </For>
      </div>
      <p class="lv-note">
        Estimates use current prices and inbound cargo. The crew waits for profitable loads, sells at docking and
        departs again after six hours.
      </p>
      <Show when={issue()}>
        <p class="lv-warning">{issue()}</p>
      </Show>
      <button
        type="button"
        class="lv-button lv-primary"
        disabled={!!props.busy || !!issue()}
        onClick={() => props.submit({ kind: 'assign', shipId: ship().id, schedule: draft() })}
      >
        {state().service ? 'Update and run' : 'Start route'}
      </button>
    </>
  );
}

export function FleetDesk(props: FleetProps) {
  const fleet = () => props.career.trade!.fleet;
  const ship = () => props.career.ships[props.index];
  const state = () => fleet()[props.index];
  const trip = () => state().trip;
  const mining = () => props.career.trade!.belt?.run?.shipId === ship().id;
  const service = () => state().service;
  const send = (kind: 'pause' | 'resume' | 'cancel') => props.submit({ kind, shipId: ship().id });
  return (
    <section class="panel lv-card lv-desk lv-fleet" aria-label="Trading fleet">
      <header class="lv-card-head">
        <div>
          <p class="lv-kicker">
            {props.view === 'route'
              ? ship().name
              : props.career.ships.length +
                ' owned · ' +
                fleet().filter((s) => s.service && !s.service.paused).length +
                ' automated'}
          </p>
          <h2>{props.view === 'yard' ? 'Shipyard' : props.view === 'route' ? 'Trade route' : 'Trading fleet'}</h2>
        </div>
        <button type="button" class="sh-icon" aria-label="Close fleet" onClick={() => props.close()}>
          <Glyph name="close" />
        </button>
      </header>
      <div class="lv-wallet">
        <strong>{credits(props.career.credits)}</strong>
        <span>Trade profit {credits(fleet().reduce((n, s) => n + s.profit, 0))}</span>
      </div>
      <div class="lv-tabs">
        <button
          type="button"
          aria-pressed={props.view === 'fleet' ? 'true' : 'false'}
          onClick={() => props.navigate('fleet')}
        >
          <Glyph name="layers" size={15} /> Ships
        </button>
        <button
          type="button"
          aria-pressed={props.view === 'yard' ? 'true' : 'false'}
          onClick={() => props.navigate('yard')}
        >
          <Glyph name="rocket" size={15} /> Shipyard
        </button>
      </div>
      <Show when={props.message || props.busy}>
        <p class="lv-result" role="status">
          {props.busy || props.message}
        </p>
      </Show>
      <Show when={props.view === 'yard'}>
        <Shipyard {...props} />
      </Show>
      <Show when={props.view === 'route'}>
        <Show
          when={ship().dockedAt}
          fallback={<p class="lv-note">Already underway. Pause the route before editing at the next dock.</p>}
        >
          <RouteEditor {...props} />
        </Show>
      </Show>
      <Show when={props.view === 'fleet'}>
        <button type="button" class="ti-launch" onClick={() => props.performance()}>
          <Glyph name="trends" />
          Fleet performance
          <Glyph name="right" />
        </button>
        <div class="fleet-roster">
          <For each={props.career.ships} keyed={(s) => s.id}>
            {(s, i) => (
              <button
                type="button"
                aria-pressed={props.index === i() ? 'true' : 'false'}
                onClick={() => props.choose(i())}
              >
                <HullIcon
                  design={{ hull: s().class, load: loadTonnes(fleet()[i()].cargo) }}
                  accent={registry[s().class].paint}
                />
                <span>
                  <strong>{s().name}</strong>
                  <small>
                    {s().class} ·{' '}
                    {fleet()[i()].shuttle
                      ? haulStatus(fleet()[i()].shuttle!)
                      : s().dockedAt
                        ? PORTS[s().dockedAt!].name
                        : fleet()[i()].trip
                          ? '→ ' + PORTS[fleet()[i()].trip!.to].name
                          : 'Belt run'}
                  </small>
                </span>
                <b>
                  {fleet()[i()].shuttle
                    ? 'Outpost'
                    : fleet()[i()].service
                      ? fleet()[i()].service!.paused
                        ? 'Paused'
                        : 'Auto'
                      : s().dockedAt
                        ? 'Docked'
                        : 'Flight'}
                </b>
              </button>
            )}
          </For>
        </div>
        <div class="fleet-split">
          <strong>{ship().name}</strong>
          <button type="button" class="lv-link" onClick={() => props.track()}>
            Locate ↗
          </button>
        </div>
        <dl class="lv-facts">
          <dt>Hold</dt>
          <dd>
            {mining() ? props.career.trade!.belt!.run!.tonnes : loadTonnes(state().cargo)} /{' '}
            {registry[ship().class].hold} t
          </dd>
          <dt>Delivered</dt>
          <dd>{state().delivered} t</dd>
          <dt>Trading profit</dt>
          <dd>{credits(state().profit)}</dd>
          <Show when={trip()}>
            {(t) => (
              <>
                <dt>Arrival</dt>
                <dd>
                  {duration(t().arrival - props.time)} · {PORTS[t().to].name}
                </dd>
              </>
            )}
          </Show>
        </dl>
        <Show
          when={!state().shuttle}
          fallback={
            <p class="lv-note">
              Automatic ore deliveries · {PORTS[state().shuttle!.buyer].name}. Release the ship at its outpost before
              trading.
            </p>
          }
        >
          <Show
            when={service()}
            fallback={
              <button
                type="button"
                class="lv-button lv-primary"
                disabled={!ship().dockedAt || !!state().cargo.length || !!props.busy}
                onClick={() => props.navigate('route')}
              >
                {mining()
                  ? 'Finish Belt run first'
                  : trip()
                    ? 'Dock to assign a route'
                    : state().cargo.length
                      ? 'Sell cargo to assign a route'
                      : 'Set up trade route'}
              </button>
            }
          >
            {(r) => (
              <>
                <div class="fleet-schedule">
                  <For each={r().stops} keyed={false}>
                    {(stop, i) => (
                      <div class={{ current: r().index === i }}>
                        <span>{PORTS[stop().port].name}</span>
                        <b>
                          {stop().load === 'auto'
                            ? optionsFor(stop().port, r().stops[(i + 1) % r().stops.length].port).join(' / ')
                            : stop().load}
                        </b>
                      </div>
                    )}
                  </For>
                  <p>
                    {r().paused
                      ? trip()
                        ? 'Pausing after this delivery'
                        : 'Route paused'
                      : trip()
                        ? 'In transit · ' + (state().cargo[0]?.good ?? 'Empty')
                        : r().reason + ' · ' + duration(r().next - props.time)}
                  </p>
                </div>
                <div class="fleet-actions">
                  <button
                    type="button"
                    class="lv-button"
                    disabled={!!props.busy}
                    onClick={() => send(r().paused ? 'resume' : 'pause')}
                  >
                    {r().paused ? 'Resume route' : 'Pause route'}
                  </button>
                  <button
                    type="button"
                    class="lv-button"
                    disabled={!!trip() || !!props.busy || !r().paused}
                    title="Pause at a dock to change stops"
                    onClick={() => props.navigate('route')}
                  >
                    Edit stops
                  </button>
                </div>
                <Show when={!r().paused || trip()}>
                  <p class="lv-note">Edit stops while paused at a dock.</p>
                </Show>
                <button type="button" class="lv-link" disabled={!!props.busy} onClick={() => send('cancel')}>
                  {trip() ? 'End route · sell manually' : 'Remove route'}
                </button>
              </>
            )}
          </Show>
        </Show>
        <button type="button" class="lv-button" onClick={() => props.pilot()}>
          {state().shuttle ? 'Manage outpost' : service() ? 'View ship' : 'Pilot ship'} <Glyph name="right" size={16} />
        </button>
      </Show>
    </section>
  );
}
