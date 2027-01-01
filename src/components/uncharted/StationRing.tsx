import { For, Show, createMemo } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { captainOf } from '~/lib/uncharted/captains';
import { faces, pipPortrait } from '~/lib/uncharted/faces';
import type { Guest } from '~/lib/uncharted/lounge';
import type { StationOwner } from '~/lib/uncharted/owners';
import { dressOf, freightOf, roomOf } from '~/lib/uncharted/port-kit';
import { LOUNGE, conversation, representative, type Door, type StationScene } from '~/lib/uncharted/stations';
import { placeName, type Town } from '~/lib/uncharted/towns';
import type { Game } from '~/lib/uncharted/types';
import { captainPicture } from './captain-art';
import { podSigns } from './PodArt';
import { RingMenu, type RingSide } from './RingMenu';
import { counterPage, deskPage, isDesk, shipPicture, type DeskKey, type RingKey, type RingPage } from './ring-options';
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
  fuel: number;
  port?: RingPort;
  offers: number;
  work: boolean;
  belt: boolean;
  ships: readonly string[];
  calling?: string;
  /** To the station beside this one, without a walk back to the fan. */
  turn: (station: RingKey) => void;
  enter: (door: Door, part?: string) => void;
  board: (key: string) => void;
}) {
  const view = createMemo<RingPage | undefined>(() => {
    const at = props.station;
    if (!at) return;
    if (isDesk(at)) return deskPage(props.game, at, { work: props.work, belt: props.belt, ships: props.ships, calling: props.calling });
    return props.port && counterPage(props.game, at, { ...props.port, fuel: props.fuel, offers: props.offers });
  });
  const doors = createMemo<Door[]>(() => props.port ? [...props.port.town.places, 'office', ...(props.port.station ? ['lounge' as const] : [])] : []);
  const sides = createMemo((): RingSide[] => {
    const at = props.station, all = doors();
    const here = all.findIndex((door) => door === at);
    if (here < 0 || all.length < 3) return [];
    const beside = (step: number, side: 'left' | 'right'): RingSide => {
      const door = all[(here + step + all.length) % all.length];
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
          <Crown page={page().page} port={props.port} game={props.game} ships={props.ships} />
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
    const at = door();
    if (!at || !props.port || at === 'lounge') return;
    return roomOf(dressOf[props.port.town.id], at === 'office' ? representative(props.port.owner) : at).small;
  };
  const host = () => {
    const at = door();
    if (!at || at === 'lounge' || !props.port) return;
    const { town, station } = props.port, actor = station && conversation(station, at);
    return actor ? { src: actor.portrait, standing: actor.standing } : hostOf(podHost(town, station, at));
  };
  /** Whoever is there to talk to, two of them at most. */
  const company = () => (desk() === 'crew' ? props.game.crew.flatMap((mate) => faces[mate.id]?.file ?? [])
    : desk() === 'near' ? props.ships.flatMap((to) => captainOf(to)?.portrait ?? [])
    : door() === 'lounge' ? (props.port?.guests ?? []).map(({ visitor }) => captainPicture(visitor)) : []).slice(0, 2);
  const thing = () => (desk() === 'log' ? pipPortrait : desk() === 'ledger' ? freightOf('pgm').file : undefined);
  return (
    <div class="uc-ring-crown" aria-hidden="true">
      <Show when={room()} keyed>{(src) => <img class="uc-ring-room" src={src} alt="" draggable="false" />}</Show>
      <Show when={host()}>{(who) => <img class="uc-ring-host" data-standing={who().standing} src={who().src} alt="" draggable="false" />}</Show>
      <Show when={company().length}>
        <div class="uc-ring-company" data-count={company().length}><For each={company()}>{(src) => <img src={src} alt="" draggable="false" />}</For></div>
      </Show>
      <Show when={thing()} keyed>{(src) => <img class="uc-ring-thing" src={src} alt="" draggable="false" />}</Show>
      <Show when={desk() === 'ship'}><img class="uc-ring-ship" src={shipPicture} alt="" draggable="false" /></Show>
    </div>
  );
}
const hostOf = (host?: { portrait: string; standing: boolean }) => host && { src: host.portrait, standing: host.standing };
