import { For, Show } from 'solid-js';
import { BattleIcon, contactClass } from '~/components/ship/BattleIcon';
import { metresPerSecond } from '~/engine/vessel-battle';
import { priorities } from '~/engine/fighter-command';
import { arcOf, salvo, stoppable } from '~/engine/cac/tasking';
import type { AirGroup, AirPlan } from '~/engine/cac/types';
import { heightOf, readBearing } from '~/engine/cac/view';
import { DutyMark, spell, timed } from './FlightRail';
import type { CacDesk, Mission } from './desk';

const missions: Mission[] = ['Attack', 'Station', 'Defend', 'Patrol'];

/** The hostile groups: who is on each, and one tap that sends the best flight. */
function GroupStrip(props: { desk: CacDesk; group: AirGroup }) {
  const desk = () => props.desk;
  const group = () => props.group;
  const cover = () => desk().brief().cover.get(group().id);
  const opens = () => desk().brief().opens.get(group().id);
  const on = () => [...(cover()?.on ?? []), ...(cover()?.watching ?? [])];
  const deed = () => desk().deed(group());
  const nobody = () => {
    if (group().kind === 'Ordnance' && !stoppable(group())) return 'No gun stops it';
    if (opens()) return 'In reach in ' + spell(opens()!);
    return opens() === 0 && deed() ? 'Nobody on it' : 'Out of reach';
  };
  return (
    <div class="cac-strip" data-open={cover()?.open} data-picked={desk().track()?.group === group().id}>
      <button
        class="cac-pick"
        aria-pressed={desk().track()?.group === group().id ? 'true' : 'false'}
        onClick={() => desk().mark(group().members[0].id)}
      >
        <BattleIcon model={group().members[0].model} hostile size={24} />
        <span>
          <strong>
            {group().name}
            <Show when={group().members.length > 1 && !/^\d|×/.test(group().name)}> ×{group().members.length}</Show>
          </strong>
          <small>
            {readBearing(group().at)} · {desk().distance(group().range)} · {group().closing > 1 ? 'hot' : 'cold'}
          </small>
          <small class="cac-on">
            <Show when={on().length} fallback={nobody()}>
              <For each={on().slice(0, 1)} keyed={false}>
                {(f) => (
                  <i
                    data-duty={desk().brief().states.get(f().id)?.duty}
                    data-trend={desk().brief().states.get(f().id)?.trend}
                  >
                    <DutyMark duty={desk().brief().states.get(f().id)?.duty ?? 'Attack'} />
                    {f().name}
                  </i>
                )}
              </For>
              <Show when={on().length > 1}>+{on().length - 1}</Show>
              <Show when={group().kind === 'Ordnance' && group().members.length >= salvo}>
                <b>
                  stops {Math.round(cover()?.stops ?? 0)} of {group().members.length}
                </b>
              </Show>
            </Show>
          </small>
        </span>
      </button>
      <Show when={deed()}>
        {(one) => (
          <button class="cac-deed" data-warn={!!one().warning} onClick={() => desk().carryOut(one())}>
            <small>
              {one().verb === 'Launch to screen' ? 'Screen' : one().verb} {timed(one())}
            </small>
            <strong>{one().who}</strong>
            <small>{one().warning ?? one().why}</small>
          </button>
        )}
      </Show>
    </div>
  );
}

/** What the order comes to, before it is given. */
function Quote(props: { desk: CacDesk; plan: AirPlan }) {
  const plan = () => props.plan;
  const rows = (): [string, string][] => {
    const { intercept, seconds, cost, spare, hold, at } = plan();
    const list: [string, string][] = [];
    if (seconds !== undefined) list.push([at ? 'There in' : 'Guns in', seconds < 1 ? 'Now' : spell(seconds)]);
    if (intercept?.meet) list.push(['Meets at', props.desk.distance(Math.hypot(...intercept.meet))]);
    if (at) {
      list.push(['Holds for', spell(hold ?? 0)]);
      list.push(['Covers', Math.round((arcOf(at).half * 360) / Math.PI) + '°']);
    }
    if (cost !== undefined && (at || seconds !== undefined)) list.push(['Burns', metresPerSecond(cost)]);
    if (spare !== undefined && (at || seconds !== undefined))
      list.push(['Left over', spare > 0 ? metresPerSecond(spare) : 'Nothing']);
    return list;
  };
  return (
    <Show when={rows().length}>
      <dl class="cac-facts">
        <For each={rows()} keyed={false}>
          {(row) => (
            <div>
              <dt>{row()[0]}</dt>
              <dd>{row()[1]}</dd>
            </div>
          )}
        </For>
      </dl>
    </Show>
  );
}

/** The contact in question, and the order that is about to be given. */
export function TrackCard(props: { desk: CacDesk }) {
  const desk = () => props.desk;
  const groups = () => desk().air().groups;
  const offers = () => desk().brief().offers.length;
  const axes = () => desk().openAxes().length;
  const plan = () => desk().plan();
  /** Flights of the hand that this order is for, and those it leaves out. */
  const going = () => (plan() ? [plan()!, ...(plan()!.also ?? [])].filter((p) => !p.blocked) : []);
  const left = () => (plan() ? 1 + (plan()!.also?.length ?? 0) - going().length : 0);
  const warning = () => {
    if (!plan() || plan()!.blocked) return plan()?.blocked;
    return going().find((p) => p.warning)?.warning ?? (left() ? left() + ' of them cannot go' : undefined);
  };
  const who = () => (going().length > 1 ? going().length + ' flights' : (desk().flight()?.name ?? ''));
  return (
    <section
      class="cac-card"
      aria-label="Contacts and orders"
      data-hand={!!desk().flight()}
      data-mission={desk().flight() && desk().mission()}
    >
      <h3>
        Contacts <span>{groups().length}</span>
      </h3>
      <Show when={!desk().air().result && (offers() > 1 || axes())}>
        <div class="cac-keys cac-everyone">
          <button
            disabled={!offers()}
            onClick={() => desk().sendAll()}
            title="Every open group gets the flight that suits it best"
          >
            Send all{offers() ? ' · ' + offers() : ''}
          </button>
          <button
            disabled={!axes()}
            onClick={() => desk().screenAll()}
            title="A flight on every axis that nobody screens"
          >
            Screen{axes() ? ' · ' + axes() + (axes() > 1 ? ' axes' : ' axis') : ''}
          </button>
        </div>
      </Show>
      <div class="cac-strips" data-hostile>
        <For each={groups()} keyed={false} fallback={<p>Nothing hostile on the plot.</p>}>
          {(group) => <GroupStrip desk={desk()} group={group()} />}
        </For>
      </div>
      <Show when={desk().track()}>
        {(track) => (
          <p class="cac-fix">
            <strong>{track().name}</strong> {track().lost ? 'Lost' : contactClass(track())} · {readBearing(track().at)}{' '}
            / {Math.round(heightOf(track().at))}° · {desk().distance(track().range)} · closing{' '}
            {metresPerSecond(track().closing)}
          </p>
        )}
      </Show>
      <Show when={desk().flight()} fallback={<p class="cac-hint">Pick a flight for an order of your own.</p>}>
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
            <Show when={plan()}>{(p) => <Quote desk={desk()} plan={p()} />}</Show>
            <Show when={warning()}>{(why) => <p class="cac-warning">{why()}</p>}</Show>
            <button class="cac-send" data-warn={!!warning()} disabled={!going().length} onClick={() => desk().send()}>
              {plan()
                ? who() + ' · ' + (plan()!.at ? 'Take station' : plan()!.kind + ' ' + desk().aim(plan()!))
                : flight().order
                  ? 'Under way · ' + (desk().brief().states.get(flight().id)?.line ?? flight().action)
                  : flight().status === 'Returning'
                    ? 'On her way home'
                    : 'Pick a contact'}
            </button>
            <Show when={desk().mission() === 'Station'}>
              <p class="cac-hint">Tap the plot or drag the mark to move the station.</p>
            </Show>
          </div>
        )}
      </Show>
      <Show when={desk().receipt()}>
        {(text) => (
          <p class="cac-receipt" role="status">
            {text()}
          </p>
        )}
      </Show>
    </section>
  );
}
