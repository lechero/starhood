import { Show, createMemo, createSignal } from 'solid-js';
import type { CoursePickerProps } from '~/components/ship/deck-frame';
import { DeckIcon } from '~/components/ship/deck-icons';
import type { Stop, Trip, WorldRow } from '~/components/ship/Destinations';
import { Glyph, PlayIcon } from '~/components/ui/icons';
import { placeCount } from '~/engine/places';
import { fuelFor } from '~/lib/flight/fuel';
import { beltReach } from '~/lib/flight/belt-reaches';
import { darkAt, stopAt, wayPicture, type WayStation } from '~/lib/uncharted/anchorages';
import { captainOf } from '~/lib/uncharted/captains';
import { destination } from '~/lib/uncharted/destinations';
import { pipPortrait } from '~/lib/uncharted/faces';
import { massOf } from '~/lib/uncharted/game';
import { openingCall } from '~/lib/uncharted/highport';
import { burnOf, leg } from '~/lib/uncharted/legs';
import { portPictures } from '~/lib/uncharted/pictures';
import { detailOf } from '~/lib/uncharted/port-kit';
import { daysBy, halfway, windowOn, windowWords } from '~/lib/uncharted/straight-run';
import { isFarTown } from '~/lib/uncharted/far-ports';
import { townOn, towns } from '~/lib/uncharted/towns';
import { DAY, daysOf, type Game } from '~/lib/uncharted/types';
import { awaits } from '~/lib/uncharted/old-ships';
import { sheet } from '~/lib/uncharted/upgrades';
import { openPlanner } from './CourseReview';
import { stationPicture } from './course';
import type { RingItem } from './PodArt';
import { RingMenu, type RingSide, type RingView } from './RingMenu';
import { steady } from './ring-seats';
import { span, tonnes } from '~/lib/uncharted/readings';
import { storesReach } from '../../lib/uncharted/larder';
import './course-picker.css';

/** The two figures that matter of a span of time. */

/** The places, by what one goes there for. */
const groups = [
  { key: 'ports', side: 'left', label: 'Ports', title: 'The ports', icon: 'harbour', ink: '#ffd277' },
  { key: 'near', side: 'left', label: 'Near us', title: 'Stations and ships near us', icon: 'convoy', ink: '#d8d5cd' },
  { key: 'way', side: 'right', label: 'Stops', title: 'Way stations, and the reaches of the belt', icon: 'fuel', ink: '#ffb170' },
  { key: 'far', side: 'right', label: 'Worlds', title: 'Worlds without a port', icon: 'expand', ink: '#c3abff' },
] as const satisfies readonly RingSide[];
type Group = (typeof groups)[number]['key'];

/** Why we have to be there, in full. */
const waitsFor = { Job: 'We have a job there', Lab: 'An experiment of ours is for them', Ship: 'A ship of ours waits for an order' } as const;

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
  /** Why we have to be there: a job, an experiment for its laboratory, or a ship of ours that waits for an order. */
  job?: keyof typeof waitsFor;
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
const groupOf = (row: Row): Group => (row.here ? 'near' : row.port ? 'ports' : row.way || row.dark ? 'way' : 'far');

/** Where to go. The key of the fan folds it in, and out comes a ring with every port, and the days to it.
 * In the middle stands the course to the one picked. It is worked out on the burn planner. */
export function CoursePicker(props: CoursePickerProps) {
  const game = () => props.deck.played() as Game;
  const status = () => props.deck.status();
  const aboard = createMemo(() => status().liveFuel);
  const stores = createMemo(() => storesReach(game()));
  /** From a far port no way is too long for the food aboard. It is only a hungry one. */
  const sails = createMemo(() => isFarTown(townOn(game().world)?.id ?? ''));
  const tank = createMemo(() => sheet(game()).tankKg);
  const mass = createMemo(() => massOf(game()));
  const day = createMemo(() => Math.floor(status().voyage.epoch + status().now / DAY));
  const rough = (world: string): Trip => {
    const { days, deltaV } = leg(status().reference, world, day(), 1, mass().pace);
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
      job: game().jobs.some((job) => !!town && job.to === town.id) ? 'Job' : awaits(game(), id),
      here: solved.here,
      trip: solved.trip,
      rough: solved.here ? undefined : rough(id),
      short: solved.short,
      reason: solved.reason,
      stops: solved.stops ?? [],
    };
  };
  // By how far it is, which never changes as the planner fills in.
  const rows = createMemo(() => [
    ...props.worlds.map((row) => named(row.id, row.name, row)),
    ...(props.waiting ?? []).map(({ id, name }) => named(id, name, {})),
    ...props.blocked.map(({ id, name, needed, reason }) =>
      named(id!, name, needed ? { short: Math.ceil(fuelFor(needed, mass(), 1) / 100) * 100 } : { reason })),
  ].sort((a, b) => (a.rough?.seconds ?? 0) - (b.rough?.seconds ?? 0)));
  const picked = createMemo(() => rows().find((row) => row.id === props.world));
  const at = createMemo(() => { const row = picked(); return row ? groupOf(row) : 'ports'; });
  // The ring opens where the course leads. A world with stations of its own can be opened a turn further.
  const [group, setGroup] = createSignal<Group>(() => (props.open ? at() : 'ports'));
  const [inside, setInside] = createSignal<string | undefined>(() => (props.open && group() ? undefined : undefined));
  const beyond = (trip?: Trip) => (trip?.seconds ?? 0) / DAY > stores();

  const rowPod = (row: Row): RingItem => {
    const trip = row.trip ?? row.rough, hungry = beyond(trip) && sails(), far = beyond(trip) && !hungry;
    // Short of fuel, the days are still worth knowing: fuel can be bought.
    const needs = row.short && tonnes(row.short, 'up');
    const cost = row.reason ? 'No way' : needs ? (row.rough ? span(Math.round(row.rough.seconds / DAY) * DAY) + ' · ' : 'Needs ') + needs : far ? 'Too far' : trip ? (row.trip ? '' : '~') + span(trip.seconds) : '';
    return {
      key: row.id, label: row.world || row.name, note: cost,
      title: [row.name, row.world, row.way && row.way.role + ', ' + row.way.fuelPerTonne + ' cr a tonne', row.dark && row.dark + ', no fuel there', row.job && waitsFor[row.job], row.reason ?? (needs ? (row.rough ? 'About ' + daysOf(Math.round(row.rough.seconds / DAY)) + '. ' : '') + 'Needs ' + needs + ' of fuel' : cost), hungry && 'Short rations on the way'].filter(Boolean).join(' · '),
      icon: row.job === 'Ship' ? 'hull' : row.job === 'Lab' ? 'lab' : row.job ? 'jobs' : row.port ? 'harbour' : row.way ? 'fuel' : row.dark ? 'belt' : 'expand', lamp: row.way?.point.color ?? (row.port ? '#ffd277' : '#c3abff'),
      ...(row.way ? { scene: stationPicture(destination(row.id)?.stop) ?? wayPicture(row.id) } : row.dark ? { thing: detailOf('pallas-freehold').small } : { globe: row.id }),
      bare: !row.job, waits: !!row.job, dim: !!row.reason || !!row.short || far,
    };
  };
  const stopPod = (stop: Stop): RingItem => {
    const captain = captainOf(stop.to), ship = stop.kind === 'ship';
    return {
      key: stop.to, label: stop.name, note: stop.hold ? 'Out of reach' : stop.trip ? span(stop.trip.seconds) : stop.checking ? '…' : undefined,
      title: [stop.name, stop.about, stop.hold ?? (stop.trip && span(stop.trip.seconds) + ', ' + tonnes(stop.trip.fuelKg))].filter(Boolean).join(' · '),
      icon: ship ? 'wren' : 'docking', lamp: stop.hostile ? '#ff9a86' : ship ? '#ddd9d2' : '#ffd277',
      faces: captain && [captain.portrait], scene: captain ? undefined : stationPicture(stop.to), bare: true, off: !!stop.hold,
    };
  };
  const page = (): RingView => {
    const row = inside() ? rows().find((one) => one.id === inside()) : undefined;
    if (row) return { page: 'in ' + row.id, items: row.stops.map(stopPod) };
    if (group() === 'near') return { page: 'near', items: rows().filter((one) => one.here).flatMap((one) => one.stops.map(stopPod)) };
    const all = rows().filter((one) => groupOf(one) === group());
    // There are more way stations than the ring has seats: the ones that wait for us are on its first turn.
    return { page: group(), items: (group() === 'way' ? [...all].sort((a, b) => Number(!!b.job) - Number(!!a.job)) : all).map(rowPod) };
  };
  // The planner solves the flights one by one, and sorts them as they come in. A pod
  // that is shown stays where it stands, under the finger that is on its way to it.
  const view = createMemo<RingView | undefined>((last) => {
    if (!props.open) return;
    const next = page();
    if (last?.page !== next.page) return next;
    if (!next.items.length) return last;
    return { ...next, items: steady(last.items, next.items) };
  });
  const stop = createMemo(() => props.worlds.flatMap((row) => row.stops).find((one) => one.to === props.stop));
  /** The stop is the port itself, and goes by the name of the port. */
  const atPort = () => !!picked() && !picked()!.here && (!props.stop || props.stop === picked()!.port);
  const pick = (key: string) => {
    const row = rows().find((one) => one.id === key);
    if (!row) {
      const home = rows().find((one) => one.stops.some((place) => place.to === key));
      return home && props.chooseStop(home.id, key);
    }
    // Pressed again, a world opens to its stations and ships.
    if (row.id === props.world && row.stops.length) return setInside(row.id);
    if (row.port) props.chooseStop(row.id, row.port);
    else props.chooseWorld(row.id);
  };
  const turn = (key: string) => {
    setGroup(key as Group);
    setInside(undefined);
  };
  const sides = () => groups.filter(({ key }) => rows().some((row) => groupOf(row) === key)).map((one) => ({ ...one, pressed: group() === one.key }));

  const scene = () => {
    const row = picked();
    if (!row) return;
    if (!atPort()) return captainOf(props.stop)?.portrait ?? stationPicture(props.stop);
    const town = townOn(row.id);
    return town ? portPictures[town.id].small : row.way ? wayPicture(row.id) : undefined;
  };
  const title = () => (atPort() ? picked()!.name : stop()?.name ?? props.pick?.title ?? 'Where to, Captain?');
  const about = () => {
    const row = picked();
    if (!row) return 'Pick a place on the ring';
    if (!atPort()) return stop()?.about ?? (row.world || row.name);
    return [row.world || (row.way ? row.way.role : row.dark ? 'No fuel · ' + row.dark : 'No port'), row.job && waitsFor[row.job]].filter(Boolean).join(' · ');
  };
  /** How the worlds stand for the crossing that is picked, and what the way by Mars would take. */
  const season = createMemo(() => {
    const row = picked(), from = status().reference;
    if (!row || row.here || !atPort()) return;
    const window = windowOn(from, row.id, day());
    if (!window) return;
    const here = townOn(from), there = townOn(row.id), via = here && there && halfway(here.id, there.id);
    const round = via && via !== here.id && via !== there.id ? towns[via] : undefined;
    return { open: window.open, words: windowWords(game(), window), turn: window.turn,
      round: round && 'By way of ' + round.worldName + ' ' + daysOf(Math.round(daysBy(from, round.world, row.id, day()))) };
  });
  const trouble = () => {
    const { needed, drive } = status();
    if (!needed) return props.pick?.error;
    return 'It takes ' + tonnes(fuelFor(needed, mass(), drive), 'up') + ' at ' + drive + ' G. We have ' +
      tonnes(aboard(), 'down') + ' aboard.';
  };
  const needs = () => { const { needed, drive } = status(); return needed ? fuelFor(needed, mass(), drive) : props.pick?.trip?.fuelKg ?? 0; };
  const plot = () => {
    // The captain's first course is Junia's. She shows it before its controls.
    if (!openingCall(game())) openPlanner();
    props.pick?.review();
  };
  return (
    <aside class="uc-navigator" data-open={props.open} aria-label="Destinations">
      <RingMenu view={view()} label="Places to fly to" picked={inside() || group() === 'near' ? props.stop : props.world} pick={pick} sides={sides()} turn={turn}>
        {() => (
          <div class="uc-nav-core">
            <div class="uc-nav-scene" aria-hidden="true">
              <Show when={scene()} keyed fallback={<Show when={picked()}>{(row) => <i class="sd-planet" data-id={row().id} />}</Show>}>
                {(src) => <img src={src} alt="" draggable="false" />}
              </Show>
            </div>
            <Tank full={tank()} aboard={aboard()} takes={needs()} />
            <div class="uc-nav-pick" aria-live="polite">
              <h2>{title()}</h2>
              <p>{about()}</p>
              <Show when={season()}>{(s) => (
                <p class="uc-nav-window" data-open={s().open}>{s().words}<Show when={s().round}>{(round) => <span>{round()}</span>}</Show></p>
              )}</Show>
              <Show when={props.pick}>{(course) => (
                <Show when={!course().error} fallback={<p data-error>{trouble()}</p>}>
                  <Show when={course().trip} fallback={<p class="uc-working">Pip is working it out…</p>}>{(trip) => (
                    <p class="uc-nav-figures">
                      <span title="Time under way"><Glyph name="clock" size={14} />{span(trip().seconds)}</span>
                      <span title="Fuel it takes"><DeckIcon name="fuel" size={15} />{tonnes(trip().fuelKg)}</span>
                      <span title="Arrival"><Glyph name="calendar" size={14} />{course().arrival}</span>
                    </p>
                  )}</Show>
                  <Show when={course().warning ?? (props.onward ? course().via : undefined)}>{(word) => <p data-warning role="status">{word()}</p>}</Show>
                </Show>
              )}</Show>
            </div>
            <Show when={props.pick}>{(course) => (
              <div class="uc-nav-keys">
                <Show when={status().needed} fallback={
                  <button class="uc-ring-go uc-plot" disabled={!course().ready} onClick={plot}><Glyph name="route" size={18} />Plot course</button>
                }>
                  <button class="uc-ring-go uc-plot" onClick={() => course().review()}><img src={pipPortrait} alt="" width="28" height="28" />Ask Pip for a way</button>
                </Show>
                <div>
                  <button aria-label="Preview the flight" title="Preview the flight" disabled={!course().ready} onClick={() => course().preview()}><PlayIcon /></button>
                  <Show when={stop()}>{(place) => (
                    <button data-look aria-label={'Look at ' + place().name} title={'Look at ' + place().name} onClick={() => props.look(place())}><Glyph name="focus" size={17} /></button>
                  )}</Show>
                  <Show when={!inside() && !picked()?.here && picked()?.stops.length ? picked() : undefined}>{(row) => (
                    <button aria-label={placeCount(row().stops) + ' at ' + (row().world || row().name)} title={placeCount(row().stops) + ' at ' + (row().world || row().name)} onClick={() => setInside(row().id)}>
                      <Glyph name="station" size={17} /><b>{row().stops.length}</b>
                    </button>
                  )}</Show>
                </div>
              </div>
            )}</Show>
          </div>
        )}
      </RingMenu>
    </aside>
  );
}

/** The tank along the rim of the middle: silver is aboard, gold is what the trip burns, red is what we lack. */
function Tank(props: { full: number; aboard: number; takes: number }) {
  // The rim has a gap at its foot, where the keys stand.
  const long = 78;
  const part = (kg: number) => (long * Math.min(props.full, Math.max(0, kg))) / props.full;
  const arc = (from: number, to: number) => ({ 'stroke-dasharray': Math.max(0, part(to) - part(from)) + ' 200', 'stroke-dashoffset': -part(from) });
  return (
    <div class="uc-nav-tank" title={'Fuel aboard · ' + tonnes(props.aboard, 'down') + ' of ' + tonnes(props.full)}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <g transform="rotate(129.600 50 50)">
          <circle cx="50" cy="50" r="48" pathLength="100" {...arc(0, props.full)} />
          <circle cx="50" cy="50" r="48" pathLength="100" data-aboard {...arc(0, props.aboard)} />
          <Show when={props.takes > props.aboard} fallback={<circle cx="50" cy="50" r="48" pathLength="100" data-burn {...arc(props.aboard - props.takes, props.aboard)} />}>
            <circle cx="50" cy="50" r="48" pathLength="100" data-short {...arc(props.aboard, props.takes)} />
          </Show>
        </g>
      </svg>
      <span><DeckIcon name="fuel" size={13} />{tonnes(props.aboard, 'down')}</span>
    </div>
  );
}
