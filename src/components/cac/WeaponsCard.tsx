import { For, Show } from 'solid-js';
import { oddsWords, releases, tenths, type Release } from '~/engine/cac/weapons';
import { outbound } from '~/engine/cac/picture';
import type { AirSalvo, AirStore } from '~/engine/cac/types';
import type { CacDesk } from './desk';

const says: Record<Release, string> = {
  Hold: 'Guns, and what you launch',
  Tight: 'Your targets, and whoever shoots at us',
  Free: 'Pilots shoot when it is worth a round',
};
const unit: Record<string, string> = { 'bay-swarm': 'darts', 'bay-decoy': 'flares', 'bay-torpedo': 'torpedoes' };
const count = (s: AirStore) =>
  s.endless ? (s.shoots ? 'never runs dry' : 'on') : s.left + ' of ' + s.holds + ' ' + (unit[s.module] ?? 'missiles');

// How many targets the list has room for.
const shown = 6;
const sent = (s: AirSalvo) =>
  [
    s.missiles && s.missiles + (s.missiles > 1 ? ' rounds' : ' round'),
    s.darts && s.darts + ' darts',
    s.darts && !s.missiles ? Math.round(s.hits) + ' hit' : tenths(s.chance),
  ]
    .filter(Boolean)
    .join(' · ');

/** Release of weapons: how freely the pilots shoot, what is left in the bays, and a launch by hand. */
export function WeaponsCard(props: { desk: CacDesk }) {
  const desk = () => props.desk;
  const arms = () => props.desk.weapon;
  const air = () => props.desk.air();
  const salvos = () => outbound(air());
  const flying = () => air().tracks.filter((t) => t.shot && !t.shot.lured).length;
  return (
    <section class="cac-card cac-arms" aria-label="Weapons">
      <h3>
        Weapons <span>{flying() ? flying() + ' in the air' : says[air().release]}</span>
      </h3>
      <div class="cac-release" role="group" aria-label="Release for the whole wing">
        <b>Wing</b>
        <For each={releases}>
          {(rule) => (
            <button
              title={says[rule]}
              aria-pressed={air().release === rule ? 'true' : 'false'}
              onClick={() => arms().tell({ rule }, true)}
            >
              {rule}
            </button>
          )}
        </For>
      </div>
      <Show when={desk().flight()} fallback={<p>Pick a flight to see what is in her bays.</p>}>
        {(flight) => (
          <>
            <div
              class="cac-release"
              role="group"
              aria-label={'Release for ' + flight().name}
              data-apart={flight().apart}
            >
              <b>{flight().name}</b>
              <For each={releases}>
                {(rule) => (
                  <button
                    title={says[rule]}
                    aria-pressed={flight().release === rule ? 'true' : 'false'}
                    onClick={() => arms().tell({ rule })}
                  >
                    {rule}
                  </button>
                )}
              </For>
            </div>
            <div class="cac-stores">
              <For each={flight().stores} keyed={false} fallback={<p>Guns only. She has no weapons bays.</p>}>
                {(store) => (
                  <button
                    disabled={!store().shoots}
                    data-empty={!store().endless && !store().left}
                    aria-pressed={store().shoots && arms().store()?.module === store().module ? 'true' : 'false'}
                    onClick={() => arms().pick(store().module)}
                  >
                    <strong>{store().name}</strong>
                    <small>{count(store())}</small>
                    <i style={{ '--left': store().endless ? 1 : store().left / Math.max(1, store().holds) }} />
                  </button>
                )}
              </For>
            </div>
            <button
              class="cac-keep"
              role="switch"
              aria-checked={flight().keep ? 'true' : 'false'}
              title="Her pilots stop at half. You can still launch the rest."
              onClick={() => arms().tell({ keep: !flight().keep })}
            >
              Keep half back
            </button>
            <Show when={arms().store()}>
              {(store) => (
                <Show when={arms().shot()} fallback={<p>Mark a contact to launch at it.</p>}>
                  {(shot) => (
                    <div class="cac-shot" data-good={!shot().why && shot().chance >= 0.35}>
                      <Show
                        when={!shot().why}
                        fallback={
                          <p>
                            <strong>{shot().why}</strong>
                            <small>
                              {store().name} → {arms().prey()?.name}
                            </small>
                          </p>
                        }
                      >
                        <p>
                          <strong>{oddsWords(shot().chance, shot().darts).word}</strong>
                          <small>
                            {oddsWords(shot().chance, shot().darts).text} · {Math.ceil(shot().seconds)} s · {shot().by}
                          </small>
                        </p>
                      </Show>
                      <button class="cac-send" disabled={!!shot().why} onClick={() => arms().launch()}>
                        Launch
                      </button>
                    </div>
                  )}
                </Show>
              )}
            </Show>
            <Show when={arms().receipt()}>{(text) => <p role="status">{text()}</p>}</Show>
          </>
        )}
      </Show>
      <Show when={salvos().length}>
        <ul class="cac-rounds" aria-label="Our rounds in the air">
          <For each={salvos().slice(0, shown)} keyed={false}>
            {(salvo) => (
              <li>
                <span>→ {salvo().name}</span>
                <em>
                  {sent(salvo())} · {Math.ceil(salvo().due)} s
                </em>
              </li>
            )}
          </For>
          <Show when={salvos().length > shown}>
            <li>and {salvos().length - shown} more</li>
          </Show>
        </ul>
      </Show>
    </section>
  );
}
