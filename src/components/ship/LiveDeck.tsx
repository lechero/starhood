import { For, Show, createSignal } from 'solid-js';
import { flightRates } from '~/engine/aurora/flight-physics';
import type { Craft, Flight, Flights } from '~/engine/aurora/sortie';
import './live-deck.css';

const groups = ['eagles', 'petrels'] as const;
const label = { eagles: 'Fighters', petrels: 'Shuttles' };
export function LiveDeck(props: {
  flights: Flights;
  escort?: string;
  rate: number;
  setRate: (rate: number) => void;
  follow: (name?: string) => void;
  change: (craft: Craft, f: Flight) => void;
  tracks?: boolean;
  toggleTracks: () => void;
  dispatch: (craft: Craft) => void;
  departing?: string;
  cancel: () => void;
}) {
  const [picked, setPicked] = createSignal<Craft>();
  const [collapsed, setCollapsed] = createSignal(false);
  const group = () =>
    groups.find((c) => props.flights[c].live?.members.some((u) => u.name === props.escort)) ??
    groups.find((c) => c === picked() && props.flights[c].live) ??
    groups.find((c) => props.flights[c].live) ??
    'eagles';
  const flight = () => props.flights[group()];
  const units = () => flight().live?.members ?? [];
  const member = () => units().find((u) => u.name === props.escort) ?? units().find((u) => !u.done) ?? units()[0];
  const ready = () => units().every((u) => u.done);
  return (
    <aside class="live-deck" aria-label="Flight operations">
      <button class="ld-title" aria-expanded={collapsed() ? 'false' : 'true'} onClick={() => setCollapsed((v) => !v)}>
        <span>
          {label[group()]} ·{' '}
          {ready() ? 'On station' : flight().paused ? 'Paused' : flight().outbound ? 'Launch' : 'Recovery'}
        </span>
        <span>
          {Math.floor(flight().live?.elapsed ?? 0)} s {collapsed() ? '▾' : '▴'}
        </span>
      </button>
      <Show when={!collapsed()}>
        <Show when={props.flights.eagles.live && props.flights.petrels.live}>
          <div class="ld-row">
            <For each={groups}>
              {(c) => (
                <button
                  aria-pressed={group() === c ? 'true' : 'false'}
                  onClick={() => {
                    setPicked(c);
                    props.follow();
                  }}
                >
                  {label[c]}
                </button>
              )}
            </For>
          </div>
        </Show>
        <label class="ld-row">
          Follow
          <select
            aria-label="Follow craft"
            value={props.escort ?? ''}
            onChange={(e) => props.follow(e.currentTarget.value || undefined)}
          >
            <option value="" selected={!props.escort}>
              Aurora
            </option>
            <For each={units().map((u) => u.name)}>
              {(name) => (
                <option value={name} selected={name === props.escort}>
                  {name}
                </option>
              )}
            </For>
          </select>
        </label>
        <Show when={member()}>
          <div class="ld-row">
            <span>{member().name}</span>
            <strong>
              {member().stage}
              {member().stage === 'Catapult'
                ? ' · ' + (member().second ? 'B' : 'A') + (member().side < 0 ? '1' : '2')
                : ''}
            </strong>
          </div>
          <div class="ld-row ld-data">
            <span>{Math.round(Math.hypot(...member().velocity))} m/s</span>
            <span>{member().load.toFixed(1)} g</span>
            <span>Δv {Math.floor(member().deltaV)} m/s</span>
          </div>
        </Show>
        <div class="ld-row">
          <Show
            when={props.departing}
            fallback={
              <Show
                when={ready()}
                fallback={
                  <button onClick={() => props.change(group(), { ...flight(), paused: !flight().paused })}>
                    {flight().paused ? 'Resume flight' : 'Pause flight'}
                  </button>
                }
              >
                <button onClick={() => props.dispatch(group())}>Recall {label[group()].toLowerCase()}</button>
              </Show>
            }
          >
            <button onClick={() => props.cancel()}>Cancel departure</button>
          </Show>
          <select
            aria-label="Flight speed"
            value={String(props.rate)}
            onChange={(e) => props.setRate(Number(e.currentTarget.value))}
          >
            <For each={flightRates}>
              {(rate) => <option value={String(rate)}>{rate === 1 ? '1× real time' : rate + '×'}</option>}
            </For>
          </select>
        </div>
        <Show when={props.tracks !== undefined}>
          <div class="ld-row">
            <button aria-pressed={props.tracks ? 'true' : 'false'} onClick={() => props.toggleTracks()}>
              Flight tracks
            </button>
          </div>
        </Show>
      </Show>
    </aside>
  );
}
