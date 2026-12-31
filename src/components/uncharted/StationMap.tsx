import { For, Show } from 'solid-js';
import { LOUNGE, isStationDoor, moduleArt, type Bay, type Door, type StationScene } from '~/lib/uncharted/stations';
import { officeName } from '~/lib/uncharted/owners';
import { keepers, placeName, type Town } from '~/lib/uncharted/towns';
import { placeLines } from '~/lib/uncharted/words';
import './station.css';

const number = (floor: number) => String(floor).padStart(2, '0');

export function StationMap(props: {
  station: StationScene;
  town: Town;
  floor: number;
  select: (floor: number) => void;
  waits: (service: Door) => boolean;
  notice: (service: Door) => string;
  visit: (service: Door) => void;
  aboard: () => void;
}) {
  const name = (bay: Bay) => bay === 'airlock' ? 'Shuttle' : bay === 'lounge' ? LOUNGE : bay === 'office' ? officeName(props.station.owner) : placeName(props.town, bay);
  const host = (bay: Bay) => bay === 'airlock' ? 'Back aboard' : bay === 'lounge' ? 'Captains in port' : bay === 'office' ? props.station.owner.name : keepers[props.town.keepers[bay]!].name;
  const detail = (bay: Bay) => bay === 'airlock' ? 'Return to your ship' : isStationDoor(bay) ? props.notice(bay) : placeLines[bay];
  const waiting = (bay: Bay) => bay !== 'airlock' && props.waits(bay);
  const shortcut = (bay: Bay) => bay === 'airlock' ? undefined : bay === 'office' ? '7' : bay === 'lounge' ? '8' : String(props.town.places.indexOf(bay) + 1);

  return (
    <div class="uc-orbit" data-station={props.station.key} data-focus={props.floor || undefined}>
      <picture>
        <source media="(max-width: 960px), (max-height: 540px)" srcset={props.station.vista.small} />
        <img class="uc-orbit-sky" alt="" src={props.station.vista.file} />
      </picture>
      <nav class="uc-cutaway" aria-label="Station rooms">
        <div class="uc-stack" style={{ '--rows': props.station.floors.length }}>
          <For each={props.station.floors}>
            {(floor) => (
              <div class="uc-tier" hidden={!!props.floor && floor.number !== props.floor}
                data-deck={floor.number} data-side={floor.rooms.length === 1 ? floor.right ? 'right' : 'left' : undefined}>
                <button class="uc-lift" aria-label={'Go to deck ' + floor.number}
                  onClick={() => props.select(floor.number)}>
                  <span>{number(floor.number)}</span>
                </button>
                <For each={floor.rooms}>
                  {(bay) => (
                    <button class="uc-module" data-room={bay} data-waits={waiting(bay) || undefined}
                      aria-label={name(bay) + ' · ' + host(bay) + ' · Deck ' + floor.number + (waiting(bay) ? ' · Something waits here' : '')}
                      aria-description={detail(bay)} aria-keyshortcuts={shortcut(bay)}
                      title={host(bay) + ' · ' + detail(bay)}
                      onClick={() => bay === 'airlock' ? props.aboard() : props.visit(bay)}>
                      <img src={moduleArt(props.station, bay)} width="480" height="300" alt="" draggable="false"
                        onError={(event) => { event.currentTarget.style.visibility = 'hidden'; }} />
                      <span>
                        <Show when={shortcut(bay)}>{key => <kbd>{key()}</kbd>}</Show>
                        {bay === 'office' && !props.floor ? (props.station.owner.kind === 'government' ? 'Gov. office' : 'Corp. office') : name(bay)}
                      </span>
                      <Show when={props.floor}>
                        <strong>{host(bay)}</strong>
                        <small>{bay === 'airlock' ? detail(bay) : props.notice(bay)}</small>
                      </Show>
                    </button>
                  )}
                </For>
              </div>
            )}
          </For>
        </div>
      </nav>
      <nav class="uc-switch" aria-label="Station decks">
        <button aria-pressed={props.floor ? 'false' : 'true'} onClick={() => props.select(0)}>All decks</button>
        <For each={props.station.floors}>
          {(floor) => (
            <button aria-pressed={props.floor === floor.number ? 'true' : 'false'} onClick={() => props.select(floor.number)}
              aria-label={'Deck ' + floor.number}>
              <span>Deck </span>{number(floor.number)}
            </button>
          )}
        </For>
      </nav>
    </div>
  );
}
