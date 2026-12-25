import { createMemo, createSignal, For, Show } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { oddsOf } from '~/lib/story/operations';
import { OPERATION_SHIPS, skillNames } from '~/lib/story/postings';
import type { ForceId } from '~/lib/story/script';
import { span, type StoryView } from '~/lib/story/story';
import type { StoryDoes } from './StoryBoard';
import { Pips } from './StoryFleet';

type Work = StoryView['work'];
export const percent = (share: number) => Math.round(share * 100) + '%';
const names = (list: string[]) => (list.length > 1 ? list.slice(0, -1).join(', ') + ' and ' + list.at(-1) : list[0]);

/** Somebody is waiting for an answer: what they say, and what each answer is worth. */
export function SignalCard(props: { signal: StoryView['signals'][number]; does: StoryDoes }) {
  return (
    <div class="sw-signal">
      <small>
        {props.signal.from} · {props.signal.title}
      </small>
      <b>“{props.signal.text}”</b>
      <span class="sw-left">
        <i>
          <u style={{ width: percent(props.signal.left / props.signal.window) }} />
        </i>
        <em>{span(props.signal.left)} to answer</em>
      </span>
      <ul>
        <For each={props.signal.answers} keyed={false}>
          {(answer) => (
            <li>
              <button onClick={() => props.does.order({ kind: 'answer', to: props.signal.to, answer: answer().id })}>
                <span>
                  <b>{answer().word}</b>
                  <Show when={answer().odds !== undefined} fallback={<code>Certain</code>}>
                    <code>{percent(answer().odds!)}</code>
                  </Show>
                </span>
                <p>{answer().note}</p>
                <Show when={answer().gain.length}>
                  <small data-gain={answer().odds !== undefined}>{answer().gain.join(' · ')}</small>
                </Show>
                <Show when={answer().loss.length}>
                  <small data-loss>If it goes wrong: {answer().loss.join(' · ')}</small>
                </Show>
              </button>
            </li>
          )}
        </For>
      </ul>
      <Show when={props.signal.answers.find((answer) => answer.fallback)}>
        {(answer) => <p class="sb-fine">Without an answer: {answer().word.toLowerCase()}.</p>}
      </Show>
    </div>
  );
}

function PostingCard(props: { posting: Work['postings'][number]; view: StoryView; does: StoryDoes }) {
  const [chosen, setChosen] = createSignal<ForceId[]>([]);
  const ships = () => props.view.fleet.ships.filter((ship) => ship.state === 'joined');
  // A ship sent elsewhere meanwhile drops out of the choice.
  const going = createMemo(() =>
    chosen().filter((id) => !props.view.work.hold[id] && ships().some((ship) => ship.id === id)),
  );
  const odds = () => oddsOf(props.posting.kind, going());
  const free = () => ships().some((ship) => !props.view.work.hold[ship.id]);
  function toggle(id: ForceId) {
    const now = going();
    setChosen(now.includes(id) ? now.filter((other) => other !== id) : [...now, id].slice(-OPERATION_SHIPS));
  }
  return (
    <li>
      <div class="sw-head">
        <b>{props.posting.name}</b>
        <code>{props.posting.hours} h</code>
      </div>
      <p>{props.posting.brief}</p>
      <small>Up to {props.posting.gain.join(' · ')}</small>
      <div class="sw-ships" role="group" aria-label={'Ships for ' + props.posting.name}>
        <For each={ships()} keyed={false}>
          {(ship) => (
            <button
              aria-pressed={going().includes(ship().id) ? 'true' : 'false'}
              disabled={!!props.view.work.hold[ship().id]}
              title={props.view.work.hold[ship().id]}
              onClick={() => toggle(ship().id)}
            >
              {ship().name}
              <Pips of={ship().skills[props.posting.skill]} word={skillNames[props.posting.skill]} />
            </button>
          )}
        </For>
      </div>
      <div class="sw-send">
        <span>
          <Show
            when={going().length}
            fallback={
              <>
                {free() ? skillNames[props.posting.skill] + ' ' + props.posting.need + ' wanted' : 'No ship is free'} ·
                open for {span(props.posting.left)}
              </>
            }
          >
            <b>{percent(odds().steady)}</b> steady · <b>{percent(odds().bold)}</b> bold
          </Show>
        </span>
        <button
          class="sb-do"
          disabled={!going().length || !!props.view.work.shut}
          title={props.view.work.shut ?? (going().length ? undefined : 'Choose a ship')}
          onClick={() => props.does.order({ kind: 'send', posting: props.posting.n, ships: going() })}
        >
          <Glyph name="rocket" size={13} /> Send
        </button>
      </div>
    </li>
  );
}

const stateWords = { out: 'Under way', waiting: 'Waiting for an answer', answered: 'Carrying on' } as const;

/** The Assignments page of the story: what is asked for, and what is under way. */
export function StoryWork(props: { view: StoryView; does: StoryDoes }) {
  return (
    <>
      <Show when={props.view.work.under.length}>
        <section class="sb-part">
          <h3>Under way</h3>
          <ul class="sw-under">
            <For each={props.view.work.under} keyed={false}>
              {(op) => (
                <li data-waiting={op().state === 'waiting'}>
                  <div class="sw-head">
                    <b>{op().name}</b>
                    <code>{span(op().left)}</code>
                  </div>
                  <small>
                    {names(op().ships)} · {op().claim}
                  </small>
                  <span class="sb-meter">
                    <i>
                      <u style={{ width: percent(op().share) }} />
                    </i>
                    <code>
                      {stateWords[op().state]} · {percent(op().odds)}
                    </code>
                  </span>
                </li>
              )}
            </For>
          </ul>
        </section>
      </Show>
      <section class="sb-part">
        <h3>
          Asked for
          <Show when={props.view.work.tally.run}>
            <code>
              {props.view.work.tally.made} of {props.view.work.tally.run} came off
            </code>
          </Show>
        </h3>
        <Show
          when={props.view.work.postings.length}
          fallback={
            <p class="sb-fine">
              {props.view.complete
                ? 'The companies can look after themselves now.'
                : props.view.workOpen
                  ? 'Nothing is asked for just now. The companies will call again.'
                  : 'The companies ask for ships once a claim at Ceres has its stores.'}
            </p>
          }
        >
          <ul class="sw-postings">
            <For each={props.view.work.postings} keyed={(posting) => posting.n}>
              {(posting) => <PostingCard posting={posting()} view={props.view} does={props.does} />}
            </For>
          </ul>
          <Show when={props.view.work.shut}>{(shut) => <p class="sb-fine">{shut()}.</p>}</Show>
          <p class="sb-fine">
            Ships that are away are not beside Aurora in a raid. Partway through, a captain signals for a decision.
          </p>
        </Show>
      </section>
    </>
  );
}
