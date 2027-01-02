import { For, Show } from 'solid-js';
import { BattleIcon } from '~/components/ship/BattleIcon';
import type { CacDesk } from './desk';

/** Our flights in the air: who, what they are doing, and how much is left in the tank. */
export function FlightRail(props: { desk: CacDesk }) {
  const air = () => props.desk.air();
  return (
    <section class="cac-card" aria-label="Flights">
      <h3>
        Flights <span>{air().flights.length}</span>
      </h3>
      <div class="cac-strips">
        <For
          each={air().flights}
          keyed={false}
          fallback={<p>No fighters in the air. Launch a squadron from the deck.</p>}
        >
          {(flight) => (
            <button
              class="cac-strip"
              data-status={flight().status}
              aria-pressed={props.desk.flight()?.id === flight().id ? 'true' : 'false'}
              onClick={() => {
                props.desk.choose(flight().id);
                props.desk.look.follow(flight().lead.id);
              }}
            >
              <BattleIcon model={flight().lead.model} size={30} />
              <span>
                <strong>{flight().name}</strong>
                <small>{flight().action}</small>
              </span>
              <em>×{flight().members.length}</em>
              <i
                class="cac-fuel"
                data-low={flight().spare < 400}
                style={{ '--fuel': flight().fuel }}
                title={'Fuel ' + Math.round(100 * flight().fuel) + '%'}
              />
            </button>
          )}
        </For>
      </div>
      <Show when={props.desk.flight()}>
        {(flight) => (
          <div class="cac-keys">
            <button
              disabled={!flight().berth || flight().status === 'Returning'}
              onClick={() =>
                props.desk.command(
                  flight().members.map((t) => t.id),
                  'Recall',
                )
              }
            >
              Recall
            </button>
            <button
              disabled={!flight().order}
              onClick={() =>
                props.desk.command(
                  flight().members.map((t) => t.id),
                  { kind: 'Auto' },
                )
              }
            >
              Free
            </button>
            <button
              title="Send the lead alone, a pair or the squadron"
              disabled={!!flight().lead.returning}
              onClick={() => props.desk.controls().briefFighter(flight().lead.id, props.desk.track()?.id)}
            >
              Split
            </button>
            <button
              title="Fly beside the lead"
              disabled={!!flight().lead.returning}
              onClick={() => props.desk.chase(flight())}
            >
              Chase
            </button>
          </div>
        )}
      </Show>
    </section>
  );
}
