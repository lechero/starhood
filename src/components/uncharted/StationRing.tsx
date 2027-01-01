import { For, Show, createEffect, createMemo } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { captainOf } from '~/lib/uncharted/captains';
import { cutOut } from '~/lib/uncharted/faces';
import type { Guest } from '~/lib/uncharted/lounge';
import type { StationOwner } from '~/lib/uncharted/owners';
import { dressOf, roomOf } from '~/lib/uncharted/port-kit';
import { deskNames, facesAt, pagesOf, roomAt, speakerAt } from '~/lib/uncharted/ship-desks';
import { LOUNGE, conversation, representative, type Door, type StationScene } from '~/lib/uncharted/stations';
import { placeName, type Town } from '~/lib/uncharted/towns';
import type { Game } from '~/lib/uncharted/types';
import { captainPicture } from './captain-art';
import { podSigns } from './PodArt';
import { RingMenu, type RingSide } from './RingMenu';
import { counterPage, deskPage, deskRow, deskSigns, isDesk, type Aboard, type RingKey, type RingPage } from './ring-options';
import { podHost } from './station-pods';

export interface RingPort {
  town: Town;
  station?: StationScene;
  owner: StationOwner;
  guests: readonly Guest[];
}

/** One station of the fan, opened: who keeps it in the middle, and what it has to offer round about. */
export function StationRing(props: {
  /** The fan is open: one of its rings is next. */
  ready: boolean;
  /** The station picked on the fan. */
  station: RingKey | undefined;
  game: Game;
  /** How she stands, for the desks of the crew. */
  aboard: Aboard;
  port?: RingPort;
  offers: number;
  /** To the station beside this one, without a walk back to the fan. */
  turn: (station: RingKey) => void;
  enter: (door: Door, part?: string) => void;
  board: (key: string) => void;
}) {
  const pageOf = (at: RingKey, game: Game, aboard: Aboard, offers: number, port?: RingPort) => isDesk(at) ? deskPage(game, at, aboard)
    : port && counterPage(game, at, { ...port, fuel: aboard.fuel, offers });
  const view = createMemo<RingPage | undefined>(() => props.station && pageOf(props.station, props.game, props.aboard, props.offers, props.port));
  const doors = createMemo<Door[]>(() => props.port ? [...props.port.town.places, 'office', ...(props.port.station ? ['lounge' as const] : [])] : []);
  // With the fan open its rings fetch their pictures, one after the other while nothing moves, so none opens on an empty pod.
  createEffect(
    () => props.ready && { game: props.game, aboard: props.aboard, offers: props.offers, port: props.port, keys: [...doors(), ...deskRow] },
    (next) => {
      if (!next) return;
      const { game, aboard, offers, port, keys } = next, todo = [...keys];
      const one = () => {
        const at = todo.shift();
        if (!at) return;
        fetchPictures([...crownOf(at, game, aboard.ships, port), ...(pageOf(at, game, aboard, offers, port)?.items ?? []).flatMap((item) => [item.thing, item.scene, ...(item.faces ?? [])])]);
        late = setTimeout(one, 60);
      };
      let late = setTimeout(one, 480);
      return () => clearTimeout(late);
    },
  );
  const sides = createMemo((): RingSide[] => {
    const at = props.station, all: readonly RingKey[] = isDesk(at) ? deskRow : doors();
    const here = all.findIndex((one) => one === at);
    if (here < 0 || all.length < 3) return [];
    const beside = (step: number, side: 'left' | 'right'): RingSide => {
      const door = all[(here + step + all.length) % all.length];
      if (isDesk(door)) return { key: door, side, label: '', title: 'Go to ' + deskNames[door], icon: deskSigns[door][1], ink: deskSigns[door][0] };
      const name = door === 'office' ? 'Owner' : door === 'lounge' ? LOUNGE : placeName(props.port!.town, door);
      return { key: door, side, label: '', title: 'Go to ' + name, icon: door === 'office' ? 'reputation' : podSigns[door][1], ink: door === 'office' ? props.port!.owner.ink : podSigns[door][0] };
    };
    return [beside(-1, 'left'), beside(1, 'right')];
  });
  const pick = (key: string) => {
    const at = props.station;
    if (at && !isDesk(at)) return props.enter(at, key);
    props.board(key);
  };
  return (
    <RingMenu view={view()} label={view()?.title ?? 'Station'} pick={pick} sides={sides()} turn={(key) => props.turn(key as RingKey)}>
      {(page) => (
        <div class="uc-ring-head" data-page={page().page} style={{ '--lamp': page().lamp }}>
          <Crown page={page().page} port={props.port} game={props.game} ships={props.aboard.ships} />
          <div class="uc-ring-say">
            <h2>{page().title}</h2>
            <p>{page().sub}</p>
            <button class="uc-ring-go" onClick={() => {
              const at = page().page;
              if (isDesk(at)) props.board(at + '/');
              else props.enter(at);
            }}>{page().word}<Glyph name="right" size={16} /></button>
          </div>
        </div>
      )}
    </RingMenu>
  );
}

const fetched = new Set<string>();
/** Fetched and decoded once, and then there when a ring opens. */
function fetchPictures(files: readonly (string | undefined)[]) {
  for (const file of files) {
    if (!file || fetched.has(file)) continue;
    fetched.add(file);
    const picture = new Image();
    picture.src = file;
    picture.decode().catch(() => fetched.delete(file));
  }
}

interface Host { src: string; standing: boolean; officer: boolean }
const hostOf = (host?: { portrait: string; standing: boolean }): Host | undefined => host && { src: host.portrait, standing: host.standing, officer: false };
/** The room of a station, small, as it lies behind whoever keeps it. */
function roomBehind(page: RingKey, port?: RingPort) {
  if (isDesk(page)) return roomAt(pagesOf[page][0]);
  if (!port || page === 'lounge') return;
  return roomOf(dressOf[port.town.id], page === 'office' ? representative(port.owner) : page).small;
}
/** Who has the desk, or keeps the counter. The quarters, the lounge and the ships outside have company instead. */
function hostAt(page: RingKey, game: Game, port?: RingPort): Host | undefined {
  if (isDesk(page)) {
    const officer = page !== 'crew' && page !== 'near' ? speakerAt(game, pagesOf[page][0]).id : undefined;
    return officer ? { src: cutOut(officer), standing: false, officer: true } : undefined;
  }
  if (page === 'lounge' || !port) return;
  const { town, station } = port, actor = station && conversation(station, page);
  return actor ? { src: actor.portrait, standing: actor.standing, officer: false } : hostOf(podHost(town, station, page));
}
/** Whoever is there to talk to, two of them at most. */
const companyIn = (page: RingKey, game: Game, ships: readonly string[], port?: RingPort) =>
  (page === 'crew' ? facesAt(game, 'crew').map((id) => cutOut(id))
    : page === 'near' ? ships.flatMap((to) => captainOf(to)?.portrait ?? [])
    : page === 'lounge' ? (port?.guests ?? []).map(({ visitor }) => captainPicture(visitor)) : []).slice(0, 2);
const crownOf = (page: RingKey, game: Game, ships: readonly string[], port?: RingPort) =>
  [roomBehind(page, port), hostAt(page, game, port)?.src, ...companyIn(page, game, ships, port)];

/** Who keeps the station, before the room itself. */
function Crown(props: { page: RingKey; port?: RingPort; game: Game; ships: readonly string[] }) {
  const company = () => companyIn(props.page, props.game, props.ships, props.port);
  return (
    <div class="uc-ring-crown" aria-hidden="true">
      <Show when={roomBehind(props.page, props.port)} keyed>{(src) => <img class="uc-ring-room" src={src} alt="" draggable="false" />}</Show>
      <Show when={hostAt(props.page, props.game, props.port)}>{(who) => <img class="uc-ring-host" data-standing={who().standing} data-officer={who().officer} src={who().src} alt="" draggable="false" />}</Show>
      <Show when={company().length}>
        <div class="uc-ring-company" data-count={company().length}><For each={company()}>{(src) => <img src={src} alt="" draggable="false" />}</For></div>
      </Show>
    </div>
  );
}
