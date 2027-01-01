import type { JSX } from '@solidjs/web';
import { createMemo, createSignal, For, Show } from 'solid-js';
import { EntryLink } from '~/components/ui/EntryLink';
import { Glyph } from '~/components/ui/icons';
import { placeCount, type Place } from '~/engine/places';
import { useDeckWord } from './deck-words';
import './destinations.css';

// Where Aurora can go: every world as a row that opens to the stations and
// the ships there. A world picked is a course plotted. One of its stations or
// ships picked is where that course ends.

/** A flight in plain figures: seconds from now to the berth, and kilograms burned. */
export interface Trip {
  seconds: number;
  fuelKg: number;
}
/** A station or a ship, with the flight to it where that is known. */
export interface Stop extends Place {
  trip?: Trip;
  time?: string;
  fuel?: string;
  // More than one leg round this world.
  legs?: number;
  // Why she cannot be flown to.
  hold?: string;
  checking?: boolean;
}
export interface WorldRow {
  id: string;
  name: string;
  // The world she circles. Its stations and ships are a short flight away.
  here?: boolean;
  // Its ore, or the berth the course ends at.
  note: string;
  mine: boolean;
  mission: boolean;
  time?: string;
  fuel?: string;
  trip?: Trip;
  stops: Stop[];
}
export interface CoursePick {
  // What is picked, and the numbers of the flight there.
  title: string;
  via?: string;
  time?: string;
  arrival?: string;
  fuel?: string;
  error?: string;
  // What the captain should hear before flying it, though it may be flown.
  warning?: string;
  ready: boolean;
  review: () => void;
  preview: () => void;
  execute: () => void;
  word: string;
  trip?: Trip & { left: number };
  // Fills the tanks, where want of fuel is all that is in the way.
  refuel?: { word: string; run: () => void };
}
export const placeKinds = ['All', 'Stations', 'Ships', 'Mining'] as const;
export type PlaceKind = (typeof placeKinds)[number];

const ofKind = (kind: PlaceKind) => (stop: Stop) =>
  kind === 'Stations' ? stop.kind === 'station' : kind === 'Ships' ? stop.kind === 'ship' : true;

export interface DestinationsProps {
  worlds: WorldRow[];
  checking: number;
  // The worlds not solved yet.
  waiting?: { id: string; name: string }[];
  // `needed` is the Δv in km/s, where want of fuel is the reason.
  blocked: { id?: string; name: string; reason: string; needed?: number }[];
  // The world a course is plotted to, and the station or ship picked there.
  world?: string;
  stop?: string;
  // Whether that is reached by a last leg from the berth she docks at.
  onward: boolean;
  kind: PlaceKind;
  turn: (kind: PlaceKind) => void;
  // Whether the stations and the ships of a world can be picked.
  deep: boolean;
  // The kinds of place this ship can ask for. Without it, the ones there always were.
  kinds?: readonly PlaceKind[];
  open: boolean;
  chooseWorld: (id: string) => void;
  chooseStop: (world: string, to: string) => void;
  look: (stop: Stop) => void;
  close: () => void;
  settings: JSX.Element;
  pick?: CoursePick;
}

export function Destinations(props: DestinationsProps) {
  // Rows the player has opened or shut. One not touched is open while it is
  // where the course ends, or while only one kind of place is asked for.
  const [turned, setTurned] = createSignal<Record<string, boolean | undefined>>({});
  const rows = createMemo(() =>
    props.worlds
      .filter((row) => (props.kind === 'Mining' ? row.mine && !row.here : true))
      .map((row) => ({ ...row, stops: row.stops.filter(ofKind(props.kind)) }))
      .filter((row) => (row.here || props.kind === 'Stations' || props.kind === 'Ships' ? row.stops.length > 0 : true)),
  );
  const sorted = () => props.kind === 'Stations' || props.kind === 'Ships';
  const shown = (row: WorldRow) =>
    row.stops.length > 0 &&
    (turned()[row.id] ??
      (row.here ? sorted() || !!row.stops.find((s) => s.to === props.stop) : row.id === props.world && !!props.stop));
  const flip = (id: string, to: boolean) => setTurned((all) => ({ ...all, [id]: to }));
  function press(row: WorldRow) {
    if (row.here || row.id === props.world) return flip(row.id, !shown(row));
    // One world is open at a time, beside the one she is at.
    setTurned((all) => ({
      ...Object.fromEntries(props.worlds.filter((other) => other.here).map(({ id }) => [id, all[id]])),
      [row.id]: true,
    }));
    props.chooseWorld(row.id);
  }
  // A world opened low in the list comes up, so its stations and ships are in sight.
  function bring(button: HTMLElement) {
    requestAnimationFrame(() => {
      const world = button.closest('.ds-world');
      const list = button.closest('.sd-sites');
      if (!list || !world?.hasAttribute('data-open')) return;
      const top = world.getBoundingClientRect().top - list.getBoundingClientRect().top;
      if (world.getBoundingClientRect().bottom <= list.getBoundingClientRect().bottom && top >= 0) return;
      const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
      list.scrollBy({ top, behavior: calm ? 'auto' : 'smooth' });
    });
  }
  const picked = (row: WorldRow) => row.id === props.world;
  useDeckWord('places', () => props.open);
  return (
    <aside class="sd-nav ds" data-open={props.open} data-deep={props.deep} aria-label="Destinations">
      <div class="sd-nav-head">
        <Glyph name="radar" size={23} />
        <h2>Destinations</h2>
        <Show when={props.worlds.filter((row) => !row.here).length}>{(n) => <span>{n()}</span>}</Show>
        <button aria-label="Close navigation" title="Close the destinations" onClick={() => props.close()}>
          <Glyph name="close" />
        </button>
      </div>
      <div class="sd-filters">
        <For each={props.kinds ?? (props.deep ? placeKinds : (['All', 'Mining'] as const))}>
          {(kind) => (
            <button aria-pressed={props.kind === kind ? 'true' : 'false'} onClick={() => props.turn(kind)}>
              {kind}
            </button>
          )}
        </For>
        <a href="/worlds/credits.txt" target="_blank" rel="noopener" title="Map credits">
          Credits ↗
        </a>
      </div>
      <div class="sd-columns">
        <small>Destination</small>
        <small>Travel time</small>
        <small>Fuel</small>
      </div>
      <div class="sd-sites">
        <For each={rows()} keyed={(row) => row.id}>
          {(row) => (
            <div class="ds-world" data-open={shown(row())} data-here={row().here}>
              <button
                class="sd-site"
                data-mine={row().mine}
                data-mission={row().mission}
                aria-pressed={picked(row()) ? 'true' : 'false'}
                aria-expanded={props.deep && row().stops.length ? (shown(row()) ? 'true' : 'false') : undefined}
                onClick={(e) => {
                  press(row());
                  bring(e.currentTarget);
                }}
              >
                <strong>
                  <i class="sd-planet" data-id={row().id} aria-hidden="true" />
                  <span class="sd-site-name">
                    {row().here ? 'Around ' + row().name : row().name}
                    <Show when={row().mission}>
                      <Glyph name="jobs" size={14} />
                      <span class="jb-sr">Mission destination</span>
                    </Show>
                    <small>
                      {row().here ? '' : row().note}
                      <Show when={props.deep && row().stops.length}>
                        <em data-first={!!row().here}>{placeCount(row().stops)}</em>
                      </Show>
                    </small>
                  </span>
                </strong>
                <span>{row().time ?? (row().here ? 'Here' : '')}</span>
                <span>{row().fuel}</span>
                <Show when={props.deep && row().stops.length}>
                  <u class="ds-turn">
                    <Glyph name={shown(row()) ? 'up' : 'down'} size={14} />
                  </u>
                </Show>
              </button>
              <Show when={props.deep && shown(row())}>
                <div class="ds-stops" role="group" aria-label={'Stations and ships at ' + row().name}>
                  <Show when={!row().here}>
                    <div class="ds-stop" data-picked={picked(row()) && !props.stop}>
                      <button
                        class="ds-row"
                        aria-pressed={picked(row()) && !props.stop ? 'true' : 'false'}
                        onClick={() => props.chooseStop(row().id, '')}
                      >
                        <i class="sd-craft" aria-hidden="true">
                          <Glyph name="orbit" size={15} />
                        </i>
                        <span>
                          <b>Nearest berth</b>
                          <small>Whichever station lies closest when she arrives</small>
                        </span>
                      </button>
                    </div>
                  </Show>
                  <For each={['station', 'ship'] as const}>
                    {(kind) => (
                      <Show when={row().stops.some((stop) => stop.kind === kind)}>
                        <h3 class="ds-kind">
                          {kind === 'station' ? 'Stations' : 'Ships'}
                          <span>{row().stops.filter((stop) => stop.kind === kind).length}</span>
                        </h3>
                        <For each={row().stops.filter((stop) => stop.kind === kind)} keyed={(stop) => stop.to}>
                          {(stop) => (
                            <StopRow
                              stop={stop()}
                              here={!!row().here}
                              world={row().name}
                              picked={props.stop === stop().to}
                              onward={props.onward}
                              choose={() => props.chooseStop(row().id, stop().to)}
                              look={() => props.look(stop())}
                            />
                          )}
                        </For>
                      </Show>
                    )}
                  </For>
                </div>
              </Show>
            </div>
          )}
        </For>
        <Show when={props.checking}>
          <p class="sd-pending" role="status">
            Checking {props.checking} more…
          </p>
        </Show>
        <Show when={!rows().length && !props.checking}>
          <p class="sd-pending">Nothing in reach. Try a different drive setting or a long coast.</p>
        </Show>
        <Show when={props.blocked.length}>
          <details class="sd-blocked">
            <summary>Out of reach ({props.blocked.length})</summary>
            <For each={props.blocked} keyed={(row) => row.name}>
              {(row) => (
                <p>
                  <b>{row().name}</b> {row().reason}
                </p>
              )}
            </For>
          </details>
        </Show>
      </div>
      <div class="sd-settings">{props.settings}</div>
      <Show when={props.pick}>
        {(pick) => (
          <footer class="ds-pick" aria-label="Course to the destination picked">
            <div aria-live="polite">
              <small>Course to</small>
              <b>{pick().title}</b>
              <Show when={!pick().error} fallback={<p class="ds-error">{pick().error}</p>}>
                <p>
                  <Show when={pick().ready} fallback="Working out the course…">
                    {pick().time} · arrives {pick().arrival} · {pick().fuel} left
                  </Show>
                </p>
              </Show>
              <Show when={pick().warning && !pick().error}>
                <p class="ds-via ds-warning" role="status">{pick().warning}</p>
              </Show>
              <Show when={pick().via && !pick().error}>
                <p class="ds-via">{pick().via}</p>
              </Show>
            </div>
            <button class="ds-review" onClick={() => pick().review()}>
              Review course <Glyph name="right" size={14} />
            </button>
            <div class="ds-does">
              <button class="sd-secondary" disabled={!pick().ready} onClick={() => pick().preview()}>
                Preview
              </button>
              <Show
                when={!pick().ready && pick().refuel}
                fallback={
                  <button class="sd-primary" disabled={!pick().ready} onClick={() => pick().execute()}>
                    {pick().word} <Glyph name="right" />
                  </button>
                }
              >
                {(tanks) => (
                  <button class="sd-primary" onClick={() => tanks().run()}>
                    {tanks().word} <Glyph name="flame" />
                  </button>
                )}
              </Show>
            </div>
          </footer>
        )}
      </Show>
    </aside>
  );
}

function StopRow(props: {
  stop: Stop;
  here: boolean;
  world: string;
  picked: boolean;
  onward: boolean;
  choose: () => void;
  look: () => void;
}) {
  // How the flight ends, for the one picked.
  const ending = () => {
    const { stop } = props;
    if (props.here) return stop.kind === 'ship' ? 'She closes with her and keeps company.' : '';
    if (!props.onward) return 'Her course ends at this berth.';
    return (
      'She docks at the nearest berth at ' +
      props.world +
      ' first. The last leg to ' +
      stop.name +
      ' is plotted from there.'
    );
  };
  return (
    <div class="ds-stop" data-picked={props.picked} data-hostile={props.stop.hostile}>
      <button
        class="ds-row"
        disabled={!!props.stop.hold}
        aria-pressed={props.picked ? 'true' : 'false'}
        title={props.stop.hold ?? 'Set course for ' + props.stop.name}
        onClick={() => props.choose()}
      >
        <i
          class="sd-craft"
          aria-hidden="true"
          style={{ '--tint': '#' + props.stop.color.toString(16).padStart(6, '0') }}
        >
          <Glyph name={props.stop.kind} size={15} />
        </i>
        <span>
          <b>{props.stop.name}</b>
          <small>
            {props.stop.hold ??
              (props.stop.hostile ? 'Hostile · ' : '') +
                props.stop.note +
                ((props.stop.legs ?? 1) > 1 ? ' · ' + props.stop.legs + ' legs' : '')}
          </small>
        </span>
        <Show
          when={props.here}
          fallback={<code>{props.stop.direct ? 'Dock' : props.stop.kind === 'ship' ? 'Meet' : 'Last leg'}</code>}
        >
          <Show when={!props.stop.hold}>
            <code>
              {props.stop.checking ? '…' : props.stop.time}
              <small>{props.stop.fuel}</small>
            </code>
          </Show>
        </Show>
      </button>
      <button
        class="ds-look"
        aria-label={'Look at ' + props.stop.name}
        title={'Look at ' + props.stop.name}
        onClick={() => props.look()}
      >
        <Glyph name="focus" size={15} />
      </button>
      <Show when={props.picked}>
        <div class="ds-about">
          <p>{props.stop.about}</p>
          <Show when={ending()}>
            <p>{ending()}</p>
          </Show>
          <Show when={props.stop.ship}>
            {(ship) => (
              <EntryLink id={ship().hull} about={'the ' + ship().kind.toLowerCase()}>
                Read about her class
              </EntryLink>
            )}
          </Show>
        </div>
      </Show>
    </div>
  );
}
