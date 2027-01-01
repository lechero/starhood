import { For, Show, createMemo, createSignal } from 'solid-js';
import type { CoursePickerProps } from '~/components/ship/deck-frame';
import { DeckIcon } from '~/components/ship/deck-icons';
import type { Stop, Trip, WorldRow } from '~/components/ship/Destinations';
import { Glyph, PlayIcon } from '~/components/ui/icons';
import { placeCount } from '~/engine/places';
import { duration } from '~/lib/astro/format';
import { fuelFor } from '~/lib/flight/fuel';
import { beltReach } from '~/lib/flight/belt-reaches';
import { darkAt, stopAt, type WayStation } from '~/lib/uncharted/anchorages';
import { destination } from '~/lib/uncharted/destinations';
import { pipPortrait } from '~/lib/uncharted/faces';
import { massOf } from '~/lib/uncharted/game';
import { openingCall } from '~/lib/uncharted/highport';
import { burnOf, leg } from '~/lib/uncharted/legs';
import { townOn } from '~/lib/uncharted/towns';
import { DAY, type Game } from '~/lib/uncharted/types';
import { sheet } from '~/lib/uncharted/upgrades';
import { Destination, openPlanner } from './CourseReview';
import { stationPicture } from './course';
import { Icon } from './icons';
import './course-picker.css';

const tonnes = (kg: number) => (kg / 1000).toFixed(1) + ' t';
/** The two figures that matter of a span of time. */
const span = (seconds: number) => duration(seconds).split(' ').slice(0, 2).join(' ');
const kinds = { All: 'All', Stations: 'Stations', Ships: 'Ships', Mining: 'Mining' } as const;
/** The way stations at the balance points have a list of their own. */
type Shown = CoursePickerProps['kind'] | 'Way';

interface Row {
  id: string;
  name: string;
  /** The world, where the row goes by its port. */
  world: string;
  /** The berth of that port. */
  port?: string;
  /** What is sold there, where it is a balance point. */
  way?: WayStation;
  /** A reach of the belt with no fuel: where it lies. */
  dark?: string;
  job: boolean;
  here?: boolean;
  trip?: Trip;
  /** Pip's reckoning while the planner is still at it. */
  rough?: Trip;
  /** Kilograms the trip takes, where she carries less. */
  short?: number;
  /** No clear way there, in the planner's words. */
  reason?: string;
  stops: Stop[];
}

/** Where to go: every port and world with the days and the tonnes it takes. The pick is worked out on the burn planner. */
export function CoursePicker(props: CoursePickerProps) {
  const game = () => props.deck.played() as Game;
  const status = () => props.deck.status();
  const aboard = createMemo(() => status().liveFuel);
  const stores = createMemo(() => sheet(game()).provisionsDays);
  const tank = createMemo(() => sheet(game()).tankKg);
  const mass = createMemo(() => massOf(game()));
  const day = createMemo(() => Math.floor(status().voyage.epoch + status().now / DAY));
  const rough = (world: string): Trip => {
    const { days, deltaV } = leg(status().reference, world, day());
    return { seconds: days * DAY, fuelKg: burnOf(deltaV, mass(), aboard()) };
  };
  const named = (id: string, name: string, solved: Partial<WorldRow> & { short?: number; reason?: string }): Row => {
    const town = townOn(id);
    return {
      id,
      name: town?.name ?? name,
      world: town ? name : '',
      port: town && destination(town.id)?.stop,
      way: stopAt(game(), id),
      dark: darkAt(game(), id) ? beltReach(id)!.designation : undefined,
      job: game().jobs.some((job) => !!town && job.to === town.id),
      here: solved.here,
      trip: solved.trip,
      rough: solved.here ? undefined : rough(id),
      short: solved.short,
      reason: solved.reason,
      stops: solved.stops ?? [],
    };
  };
  const [ways, setWays] = createSignal(false);
  const kind = (): Shown => (ways() ? 'Way' : props.kind);
  const rows = createMemo(() => {
    const want = (stop: Stop) =>
      props.kind === 'Stations' ? stop.kind === 'station' : props.kind === 'Ships' ? stop.kind === 'ship' : true;
    const all = [
      ...props.worlds.map((row) => named(row.id, row.name, row)),
      ...(props.waiting ?? []).map(({ id, name }) => named(id, name, {})),
      ...props.blocked.map(({ id, name, needed, reason }) =>
        named(id!, name, needed ? { short: Math.ceil(fuelFor(needed, mass(), 1) / 100) * 100 } : { reason })),
    ].map((row) => ({ ...row, stops: row.stops.filter(want) }));
    // Work first, then the ports, then the worlds nobody trades at. Each by how far it is, which never changes as the planner fills in.
    const rank = (row: Row) => (row.here ? 0 : row.job ? 1 : row.port ? 2 : row.way ? 3 : 4);
    return all
      .filter((row) => kind() === 'Way' ? row.way || row.dark : kind() === 'All' || row.stops.length)
      .sort((a, b) => rank(a) - rank(b) || (a.rough?.seconds ?? 0) - (b.rough?.seconds ?? 0));
  });
  // A row opens to its stations and ships where the pick is one of them, or on a second press.
  const [turned, setTurned] = createSignal<{ id: string; open: boolean }>();
  const picked = (row: Row) => row.id === props.world;
  const shown = (row: Row) => {
    if (!row.stops.length) return false;
    const by = turned();
    if (by?.id === row.id) return by.open;
    return props.kind !== 'All' || (picked(row) && !!props.stop && props.stop !== row.port);
  };
  const press = (row: Row) => {
    if (row.here || picked(row)) return setTurned({ id: row.id, open: !shown(row) });
    setTurned(undefined);
    if (row.port) props.chooseStop(row.id, row.port);
    else props.chooseWorld(row.id);
  };
  const stop = createMemo(() => props.worlds.flatMap((row) => row.stops).find((s) => s.to === props.stop));
  const trouble = () => {
    const { needed, drive } = status();
    if (!needed) return props.pick?.error;
    return 'It takes ' + tonnes(Math.ceil(fuelFor(needed, mass(), drive) / 100) * 100) + ' at ' + drive + ' G. We have ' +
      (Math.floor(aboard() / 100) / 10).toFixed(1) + ' t aboard.';
  };
  const plot = () => {
    // The captain's first course is Junia's. She shows it before its controls.
    if (!openingCall(game())) openPlanner();
    props.pick?.review();
  };
  return (
    <aside class="sd-nav ds uc-picker" data-open={props.open} aria-label="Destinations">
      <header>
        <Glyph name="compass" size={22} />
        <h2>Destinations</h2>
        <span class="uc-tank" title="Fuel aboard" style={{ '--full': (100 * aboard()) / tank() + '%' }}>
          <DeckIcon name="fuel" size={15} />{tonnes(aboard())}
        </span>
        <button aria-label="Close destinations" title="Close" onClick={() => props.close()}><Glyph name="close" size={18} /></button>
      </header>
      <div class="uc-picker-kinds" role="group" aria-label="Show">
        <For each={props.kinds ?? []}>{(kind) => (
          <button aria-pressed={!ways() && props.kind === kind ? 'true' : 'false'} onClick={() => { setWays(false); props.turn(kind); }}>
            <Glyph name={kind === 'All' ? 'orbit' : kind === 'Stations' ? 'station' : 'ship'} size={16} />{kinds[kind]}
          </button>
        )}</For>
        <button aria-pressed={ways() ? 'true' : 'false'} title="Way stations at the Lagrange points" onClick={() => { setWays(true); props.turn('All'); }}>
          <DeckIcon name="fuel" size={15} />Lagrange
        </button>
      </div>
      <ul class="uc-picker-rows">
        <For each={rows()} keyed={(row) => row.id}>{(row) => (
          <li data-picked={picked(row()) && !row().here} data-job={row().job} data-short={!!row().short || !!row().reason}>
            <button class="uc-place" aria-pressed={picked(row()) ? 'true' : 'false'}
              aria-expanded={row().stops.length ? (shown(row()) ? 'true' : 'false') : undefined}
              onClick={() => press(row())}>
              <Destination mark={{ world: row().id, stop: row().port }} />
              <span class="uc-place-name">
                <b>{row().here ? 'Near us' : row().name}</b>
                <small>
                  <Show when={row().job}><em><Icon name="jobs" size={13} />Job</em></Show>
                  <span>{row().here ? placeCount(row().stops) : row().way ? wayNote(row().way!) : row().dark ? 'No fuel · ' + row().dark : row().world || (row().stops.length ? placeCount(row().stops) : 'No port')}</span>
                </small>
              </span>
              <Show when={!row().here} fallback={<Glyph name={shown(row()) ? 'up' : 'down'} size={16} />}>
                <Cost row={row()} tank={tank()} aboard={aboard()} stores={stores()} />
              </Show>
            </button>
            <Show when={shown(row())}>
              <Stops row={row()} picked={props.stop} choose={(to) => props.chooseStop(row().id, to)} />
            </Show>
          </li>
        )}</For>
      </ul>
      <Show when={props.pick}>{(pick) => (
        <footer aria-label="Course to the destination picked">
          <div class="uc-picker-pick" aria-live="polite">
            <b>{pick().title}</b>
            <Show when={!pick().error} fallback={<p data-error>{trouble()}</p>}>
              <Show when={pick().trip} fallback={<p class="uc-working">Pip is working it out…</p>}>{(trip) => (
                <p>
                  <span><Glyph name="clock" size={14} />{span(trip().seconds)}</span>
                  <span><DeckIcon name="fuel" size={15} />{tonnes(trip().fuelKg)}</span>
                  <span><Glyph name="calendar" size={14} />{pick().arrival}</span>
                </p>
              )}</Show>
            </Show>
            <Show when={!pick().error && pick().warning}><p data-warning role="status">{pick().warning}</p></Show>
            <Show when={!pick().error && props.onward}><p>{pick().via}</p></Show>
          </div>
          <div class="uc-picker-keys">
            <Show when={stop()}>{(at) => (
              <button aria-label={'Look at ' + at().name} title={'Look at ' + at().name} onClick={() => props.look(at())}><Glyph name="focus" size={18} /></button>
            )}</Show>
            <button aria-label="Preview the flight" title="Preview the flight" disabled={!pick().ready} onClick={() => pick().preview()}><PlayIcon /></button>
            <Show when={status().needed} fallback={
              <button class="uc-plot" disabled={!pick().ready} onClick={plot}>
                <Glyph name="route" size={19} />Plot course<Glyph name="right" size={18} />
              </button>
            }>
              <button class="uc-plot" onClick={() => pick().review()}>
                <img src={pipPortrait} alt="" width="30" height="30" />Ask Pip for a way<Glyph name="right" size={18} />
              </button>
            </Show>
          </div>
        </footer>
      )}</Show>
    </aside>
  );
}

/** What a way station is, and what its fuel costs. */
const wayNote = ({ point, role, fuelPerTonne }: WayStation) =>
  (point.point ? 'L' + point.point : point.designation.replace(' of Ceres', '').replace(' Ceres', '')) + ' · ' + role + ' · ' + fuelPerTonne + ' cr/t';

/** Days and tonnes, with the tank it comes out of. */
function Cost(props: { row: Row; tank: number; aboard: number; stores: number }) {
  const trip = () => props.row.trip ?? props.row.rough;
  const pending = () => !props.row.trip && !props.row.short && !props.row.reason;
  const beyond = () => (trip()?.seconds ?? 0) / DAY > props.stores;
  return (
    <span class="uc-cost" data-pending={pending()} data-beyond={beyond()} data-noway={!!props.row.reason}>
      <Show when={!props.row.reason} fallback={<><b>No way</b><small>{props.row.reason}</small></>}>
        <Show when={trip()}>{(t) => <b>{span(t().seconds)}</b>}</Show>
        <small>
          <Show when={beyond()} fallback={
            <Show when={props.row.short} fallback={<>
              <i aria-hidden="true" style={{ '--burn': Math.min(100, (100 * trip()!.fuelKg) / props.tank) + '%', '--full': (100 * props.aboard) / props.tank + '%' }} />
              {tonnes(trip()!.fuelKg)}
            </>}>{(kg) => <>needs {tonnes(kg())}</>}</Show>
          }>beyond our stores</Show>
        </small>
      </Show>
    </span>
  );
}

/** The stations and the ships of one world. */
function Stops(props: { row: Row; picked?: string; choose: (to: string) => void }) {
  return (
    <div class="uc-stops" role="group" aria-label={'Stations and ships at ' + (props.row.world || props.row.name)}>
      <For each={props.row.stops} keyed={(stop) => stop.to}>{(stop) => (
        <button aria-pressed={props.picked === stop().to ? 'true' : 'false'} disabled={!!stop().hold} data-hostile={stop().hostile}
          title={stop().hold ?? stop().name + ' · ' + stop().about} onClick={() => props.choose(stop().to)}>
          <i aria-hidden="true">
            <Glyph name={stop().kind === 'ship' ? 'ship' : 'station'} size={17} />
            <Show when={stationPicture(stop().to)} keyed>{(src) => <img src={src} alt="" loading="lazy" />}</Show>
          </i>
          <span>
            <b>{stop().name}</b>
            <small>{stop().hold ? 'Out of reach' : stop().trip ? span(stop().trip!.seconds) + ' · ' + tonnes(stop().trip!.fuelKg) : stop().note}</small>
          </span>
        </button>
      )}</For>
    </div>
  );
}
