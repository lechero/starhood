import { For, Show, createMemo } from 'solid-js';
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
import { counterPage, deskPage, deskRow, deskSigns, isDesk, type Aboard, type DeskKey, type RingKey, type RingPage } from './ring-options';
import { podHost } from './station-pods';

export interface RingPort {
  town: Town;
  station?: StationScene;
  owner: StationOwner;
  guests: readonly Guest[];
}

/** One station of the fan, opened: who keeps it in the middle, and what it has to offer round about. */
export function StationRing(props: {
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
  const view = createMemo<RingPage | undefined>(() => {
    const at = props.station;
    if (!at) return;
    if (isDesk(at)) return deskPage(props.game, at, props.aboard);
    return props.port && counterPage(props.game, at, { ...props.port, fuel: props.aboard.fuel, offers: props.offers });
  });
  const doors = createMemo<Door[]>(() => props.port ? [...props.port.town.places, 'office', ...(props.port.station ? ['lounge' as const] : [])] : []);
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

/** Who keeps the station, before the room itself. */
function Crown(props: { page: RingKey; port?: RingPort; game: Game; ships: readonly string[] }) {
  const desk = (): DeskKey | undefined => (isDesk(props.page) ? props.page : undefined);
  const door = (): Door | undefined => (isDesk(props.page) ? undefined : props.page);
  const room = () => {
    const at = door(), own = desk();
    if (own) return roomAt(pagesOf[own][0]);
    if (!at || !props.port || at === 'lounge') return;
    return roomOf(dressOf[props.port.town.id], at === 'office' ? representative(props.port.owner) : at).small;
  };
  const host = () => {
    const at = door(), own = desk();
    // Who has the desk. The quarters and the ships outside have company instead.
    const officer = own && own !== 'crew' && own !== 'near' ? speakerAt(props.game, pagesOf[own][0]).id : undefined;
    if (officer) return { src: cutOut(officer), standing: false, officer: true };
    if (!at || at === 'lounge' || !props.port) return;
    const { town, station } = props.port, actor = station && conversation(station, at);
    return actor ? { src: actor.portrait, standing: actor.standing, officer: false } : hostOf(podHost(town, station, at));
  };
  /** Whoever is there to talk to, two of them at most. */
  const company = () => (desk() === 'crew' ? facesAt(props.game, 'crew').map((id) => cutOut(id))
    : desk() === 'near' ? props.ships.flatMap((to) => captainOf(to)?.portrait ?? [])
    : door() === 'lounge' ? (props.port?.guests ?? []).map(({ visitor }) => captainPicture(visitor)) : []).slice(0, 2);
  return (
    <div class="uc-ring-crown" aria-hidden="true">
      <Show when={room()} keyed>{(src) => <img class="uc-ring-room" src={src} alt="" draggable="false" />}</Show>
      <Show when={host()}>{(who) => <img class="uc-ring-host" data-standing={who().standing} data-officer={who().officer} src={who().src} alt="" draggable="false" />}</Show>
      <Show when={company().length}>
        <div class="uc-ring-company" data-count={company().length}><For each={company()}>{(src) => <img src={src} alt="" draggable="false" />}</For></div>
      </Show>
    </div>
  );
}
const hostOf = (host?: { portrait: string; standing: boolean }) => host && { src: host.portrait, standing: host.standing, officer: false };
