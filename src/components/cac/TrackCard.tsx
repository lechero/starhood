import { For, Show } from 'solid-js';
import { BattleIcon, contactClass } from '~/components/ship/BattleIcon';
import { metresPerSecond } from '~/engine/vessel-battle';
import { priorities } from '~/engine/fighter-command';
import { heightOf, readBearing } from '~/engine/cac/view';
import type { CacDesk, Mission } from './desk';

const missions: Mission[] = ['Attack', 'Defend', 'Patrol'];

/** The contact in question, and the order that is about to be given. */
export function TrackCard(props: { desk: CacDesk }) {
  const desk = () => props.desk;
  const groups = () => desk().air().groups;
  return (
    <section class="cac-card" aria-label="Contacts and orders">
      <h3>
        Contacts <span>{groups().length}</span>
      </h3>
      <div class="cac-strips" data-hostile>
        <For each={groups()} keyed={false} fallback={<p>Nothing hostile on the plot.</p>}>
          {(group) => (
            <button
              class="cac-strip"
              aria-pressed={desk().track()?.group === group().id ? 'true' : 'false'}
              onClick={() => desk().mark(group().members[0].id)}
            >
              <BattleIcon model={group().members[0].model} hostile size={26} />
              <span>
                <strong>{group().name}</strong>
                <small>
                  {readBearing(group().at)} · {desk().distance(group().range)} · {group().closing > 1 ? 'hot' : 'cold'}
                </small>
              </span>
              <em>×{group().members.length}</em>
            </button>
          )}
        </For>
      </div>
      <Show when={desk().track()}>
        {(track) => (
          <dl class="cac-facts">
            <div>
              <dt>{track().name}</dt>
              <dd>{track().lost ? 'Lost' : contactClass(track())}</dd>
            </div>
            <div>
              <dt>Bearing</dt>
              <dd>
                {readBearing(track().at)} / {Math.round(heightOf(track().at))}°
              </dd>
            </div>
            <div>
              <dt>Range</dt>
              <dd>{desk().distance(track().range)}</dd>
            </div>
            <div>
              <dt>Closing</dt>
              <dd>{metresPerSecond(track().closing)}</dd>
            </div>
          </dl>
        )}
      </Show>
      <Show when={desk().flight()} fallback={<p>Pick a flight, then a contact.</p>}>
        {(flight) => (
          <div class="cac-order">
            <div class="cac-keys" role="group" aria-label="Mission">
              <For each={missions}>
                {(kind) => (
                  <button
                    aria-pressed={desk().mission() === kind ? 'true' : 'false'}
                    onClick={() => desk().setMission(kind)}
                  >
                    {kind}
                  </button>
                )}
              </For>
            </div>
            <Show when={desk().mission() !== 'Attack'}>
              <div class="cac-keys" role="group" aria-label="Go after first">
                <For each={priorities}>
                  {(kind) => (
                    <button
                      aria-pressed={desk().priority() === kind ? 'true' : 'false'}
                      onClick={() => desk().setPriority(kind)}
                    >
                      {kind === 'Ordnance' ? 'Rounds' : kind}
                    </button>
                  )}
                </For>
              </div>
            </Show>
            <button
              class="cac-send"
              disabled={!desk().plan() || !!desk().plan()!.blocked}
              onClick={() => desk().send()}
            >
              {desk().plan()
                ? flight().name + ' · ' + desk().plan()!.kind + ' ' + desk().nameOf(desk().plan()!.target)
                : flight().order
                  ? 'Under way · ' + flight().action
                  : 'Pick a contact'}
            </button>
            <Show when={desk().plan()?.blocked ?? desk().receipt()}>{(why) => <p role="status">{why()}</p>}</Show>
          </div>
        )}
      </Show>
    </section>
  );
}
