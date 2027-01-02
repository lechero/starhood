import { For, Show } from 'solid-js';
import { BattleIcon } from '~/components/ship/BattleIcon';
import { Glyph } from '~/components/ui/icons';
import { clock } from '~/engine/vessel-battle';
import type { Duty, FlightState } from '~/engine/cac/tasking';
import type { AirFlight } from '~/engine/cac/types';
import type { CacDesk } from './desk';

// A shape for every duty, so that nobody has to tell them by colour.
const shapes: Record<Duty, string> = {
  Launching: 'M5 1 L9.5 9 H.5 Z',
  Attack: 'M5 0 L10 5 L5 10 L0 5 Z',
  Station: 'M2.5 .7 H7.5 L10 5 L7.5 9.3 H2.5 L0 5 Z',
  Guard: 'M.8 1 H9.2 V5 Q9.2 8.5 5 10 Q.8 8.5 .8 5 Z',
  Move: 'M1 .5 L9.5 5 L1 9.5 L3 5 Z',
  Free: 'M5 .8 A4.2 4.2 0 1 1 4.99 .8 Z M5 3.2 A1.8 1.8 0 1 0 5.01 3.2 Z',
  Home: 'M5 9 L9.5 1 H.5 Z',
};
/** A long time in hours, a short one in minutes and seconds. */
export const spell = (seconds: number) =>
  seconds >= 3600
    ? Math.floor(seconds / 3600) + ' h ' + String(Math.floor(seconds / 60) % 60).padStart(2, '0')
    : clock(seconds);
function told(state: FlightState) {
  if (state.trend) return state.trend;
  if (state.fighting) return 'Firing';
  if (state.seconds !== undefined && state.seconds >= 1) return spell(state.seconds);
  if (state.at === 'guns' && state.seconds === undefined) return 'Too far';
  return state.hold !== undefined ? spell(state.hold) : '';
}
/** What the large figure on a strip counts. */
function counts(state: FlightState) {
  if (state.fighting) return state.trend && state.seconds !== undefined ? 'about ' + clock(state.seconds) : '';
  if (state.seconds === undefined || state.seconds < 1) return state.hold === undefined ? '' : 'can hold';
  if (state.duty === 'Home') return 'to deck';
  return state.at === 'guns' ? 'to guns' : 'to go';
}
export const DutyMark = (props: { duty: Duty }) => (
  <svg class="cac-duty" viewBox="-1 -1 12 12" width="13" height="13" aria-hidden="true">
    <path d={shapes[props.duty]} fill-rule="evenodd" />
  </svg>
);

/** Our flights in the air: who, what they are doing, and how much is left in the tank. */
export function FlightRail(props: { desk: CacDesk }) {
  const desk = () => props.desk;
  const air = () => desk().air();
  const state = (f: AirFlight) => desk().brief().states.get(f.id);
  const inHand = (f: AirFlight) =>
    desk()
      .hand()
      .some((other) => other.id === f.id);
  const ids = (flights: AirFlight[]) => flights.flatMap((f) => f.members.map((t) => t.id));
  const away = () =>
    desk()
      .hand()
      .filter((f) => f.status !== 'Returning');
  const home = () => away().filter((f) => f.berth);
  const ordered = () => away().filter((f) => f.order);
  return (
    <section class="cac-card" aria-label="Flights">
      <h3>
        Flights <span>{air().flights.length}</span>
        <Show when={air().flights.length > 1}>
          <button class="cac-all" onClick={() => desk().chooseAll()}>
            {desk().hand().length > 1 ? 'None' : 'All'}
          </button>
        </Show>
      </h3>
      <div class="cac-strips">
        <For
          each={air().flights}
          keyed={false}
          fallback={<p>No fighters in the air. Launch a squadron from the deck.</p>}
        >
          {(flight) => (
            <div
              class="cac-strip"
              data-duty={state(flight())?.duty}
              data-trend={state(flight())?.trend}
              data-low={!!state(flight())?.low}
              data-picked={inHand(flight())}
            >
              <button
                class="cac-pick"
                aria-pressed={inHand(flight()) ? 'true' : 'false'}
                onClick={(event) => {
                  if (event.shiftKey) return desk().toggle(flight().id);
                  desk().choose(flight().id);
                  desk().look.follow(flight().lead.id);
                }}
              >
                <BattleIcon model={flight().lead.model} size={28} />
                <span>
                  <strong>{flight().name}</strong>
                  <small>
                    <DutyMark duty={state(flight())?.duty ?? 'Free'} />
                    {state(flight())?.line}
                  </small>
                </span>
                <em>
                  <b>{state(flight()) && told(state(flight())!)}</b>
                  <small>{state(flight()) && counts(state(flight())!)}</small>
                </em>
                <i class="cac-seats" aria-label={flight().members.length + ' of ' + flight().seats}>
                  <For
                    each={Array.from({ length: flight().seats }, (_, i) => i < flight().members.length)}
                    keyed={false}
                  >
                    {(there) => <i data-gone={!there()} />}
                  </For>
                </i>
                <i
                  class="cac-fuel"
                  data-low={flight().spare < 400}
                  style={{ '--fuel': flight().fuel }}
                  title={'Fuel ' + Math.round(100 * flight().fuel) + '%'}
                />
              </button>
              <Show when={air().flights.length > 1 && flight().status !== 'Returning'}>
                <button
                  class="cac-add"
                  aria-label={(inHand(flight()) ? 'Let go of ' : 'Also take ') + flight().name}
                  aria-pressed={inHand(flight()) ? 'true' : 'false'}
                  onClick={() => desk().toggle(flight().id)}
                >
                  <Glyph name={inHand(flight()) ? 'minus' : 'plus'} size={15} />
                </button>
              </Show>
            </div>
          )}
        </For>
      </div>
      <Show when={desk().bestFor()}>
        {(best) => (
          <button
            class="cac-deed cac-wide"
            data-warn={!!best().deed.warning}
            onClick={() => desk().carryOut(best().deed)}
          >
            <strong>
              {best().deed.who} · Attack {best().group.name}
            </strong>
            <small>
              Guns {best().deed.seconds! < 1 ? 'bear now' : 'in ' + spell(best().deed.seconds!)} ·{' '}
              {best().deed.warning ?? best().deed.why}
            </small>
          </button>
        )}
      </Show>
      <Show when={desk().flight()}>
        {(flight) => (
          <div class="cac-keys">
            <button disabled={!home().length} onClick={() => desk().command(ids(home()), 'Recall')}>
              Recall
            </button>
            <button
              title="Let her choose for herself again"
              disabled={!ordered().length}
              onClick={() => desk().command(ids(ordered()), { kind: 'Auto' })}
            >
              Free
            </button>
            <button
              title="Send the lead alone, a pair or the squadron"
              disabled={!!flight().lead.returning || desk().hand().length > 1}
              onClick={() => desk().controls().briefFighter(flight().lead.id, desk().track()?.id)}
            >
              Split
            </button>
            <button
              title="Fly beside the lead"
              disabled={!!flight().lead.returning || desk().hand().length > 1}
              onClick={() => desk().chase(flight())}
            >
              Chase
            </button>
          </div>
        )}
      </Show>
    </section>
  );
}
/** When it would come to something. */
export const timed = ({ seconds }: { seconds?: number }) =>
  seconds === undefined ? '' : seconds < 1 ? '· now' : '· ' + spell(seconds);
