import { Show, createMemo, createSignal } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { Glyph } from '~/components/ui/icons';

import { goodsNames } from '~/lib/uncharted/goods';
import { answerHail, channels, finishHail, incomingHail, plateBonus, replyHold, supplyDeal, type IncomingHail } from '~/lib/uncharted/hails';
import { loadHours } from '~/lib/uncharted/jobs';
import { standing } from '~/lib/uncharted/reputation';
import { HOUR, cr, type Did, type Game } from '~/lib/uncharted/types';
import { CourseKey } from './CourseKey';
import { usePlay, type Ui } from './play';
import { left, span } from '~/lib/uncharted/readings';
import './hails.css';

type Frame = { deck: DeckFrame; ui: Ui };

export function Radio(props: { call: IncomingHail; open: () => void }) {
  return (
    <button class="uc-radio" data-kind={props.call.kind} onClick={() => props.open()} aria-live="polite">
      <img src={props.call.captain.portrait} alt="" />
      <span>
        <small><Glyph name="signal" size={14} /> {props.call.accepted ? 'In progress' : 'Incoming hail'}</small>
        <b>{props.call.captain.name} · {channels[props.call.kind].title}</b>
      </span>
      <i aria-hidden="true">›</i>
    </button>
  );
}

export function HailCard(props: Frame) {
  const { game, act, last, now } = usePlay(() => props.deck, () => props.ui);
  const call = createMemo(() => incomingHail(game()));
  const deal = () => {
    const current = call();
    return current?.kind === 'trade' ? current : undefined;
  };
  const [error, setError] = createSignal('');
  const respond = (c: IncomingHail, yes: boolean) => {
    let finish = 0;
    const made = act((g) => {
      const result = answerHail(g, c.id, yes);
      if ('game' in result && yes && c.kind === 'urgent') finish = result.game.busy!.until;
      return result;
    }, true);
    if (!made) return setError(last());
    setError('');
    if (!yes) props.deck.tell(last());
    if (finish) {
      props.deck.wait(finish - props.deck.session().ship.clock.elapsed);
      props.ui.setBoard('jobs');
    }
  };
  const buy = (id: string) => {
    const made = act((g) => supplyDeal(g, id), true);
    setError(made ? '' : last());
    if (made) props.deck.tell(last());
  };
  const hold = () => props.deck.preview() ? 'Leave preview to answer.' : replyHold(game(), call()!);
  const label = (c: IncomingHail) => c.kind === 'distress' ? 'I’m on my way' : c.kind === 'trade'
    ? 'Reserve deal' : 'Accept & load · ' + span(loadHours(game(), c.job) * HOUR);
  return (
    <Show when={call()}>
      {(c) => (
        <article class="uc-hail" data-kind={c().kind} aria-label={channels[c().kind].title}>
          <div class="uc-hail-line">
            <span><Glyph name="signal" size={16} /> {channels[c().kind].title}</span>
            <time>{left(c().until - now())} left</time>
          </div>
          <div class="uc-hail-person">
            <img src={c().captain.portrait} alt="" />
            <div>
              <b>Captain {c().captain.name}</b>
              <small>{c().ship} · {standing(game(), c().captain).rank.name}</small>
            </div>
          </div>
          <p>“{c().words}”</p>
          <div class="uc-hail-line">
            <strong>{cr(c().pay)}</strong>
            <span>{c().kind === 'distress' ? span(90 * 60) + ' · +3 trust' : c().kind === 'urgent' ? '3 pods · 1 day to deliver' : '2 pods · fixed bid'}</span>
          </div>
          <Show when={c().accepted} fallback={<>
            <Show when={hold()}>{(reason) => <small>{reason()}</small>}</Show>
            <div class="uc-hail-actions">
              <button onClick={() => respond(c(), false)}>Pass</button>
              <button class="uc-go" disabled={!!hold()} onClick={() => respond(c(), true)}><Glyph name={c().kind === 'distress' ? 'rocket' : c().kind === 'trade' ? 'trends' : 'jobs'} size={17} />{label(c())}</button>
            </div>
          </>}>
            <Show when={deal()}>
              {(order) => <>
                <small>{goodsNames[order().goods]} · {order().have} of your own aboard</small>
                <Show when={order().cost}>
                  <button class="uc-go" disabled={!!props.deck.preview()} onClick={() => buy(order().id)}>
                    Buy {order().need} at exchange · {cr(order().cost!)}
                  </button>
                </Show>
              </>}
            </Show>
            <small>Hard dock with {c().ship} before the call closes.</small>
            <CourseKey target={c().captain.to} deck={props.deck} ui={props.ui} />
            <button class="uc-end-hail" onClick={() => respond(c(), false)}>Cancel agreement</button>
          </Show>
          <Show when={error()}><small role="alert">{error()}</small></Show>
        </article>
      )}
    </Show>
  );
}

export function HailWork(props: { call: IncomingHail; game: Game; deck: DeckFrame; run: (move: (g: Game) => Did) => void }) {
  const finish = (plate = false) => {
    const passage = props.deck.status().passage;
    const id = props.call.id;
    props.run((game) => finishHail(game, id, passage, plate));
  };
  return (
    <section class="uc-offer uc-incoming uc-assist" data-kind={props.call.kind}>
      <strong>{channels[props.call.kind].title} · {left(props.call.until - props.game.at)} left</strong>
      <Show when={props.call.kind === 'distress'}>
        <button class="uc-go" onClick={() => finish()}>Send crew · {span(90 * 60)} · {cr(props.call.pay)}</button>
        <Show when={props.game.bench.patches}>
          <button class="uc-go" onClick={() => finish(true)}>Use 1 plate · {span(15 * 60)} · {cr(props.call.pay + plateBonus)}</button>
        </Show>
      </Show>
      <Show when={props.call.kind === 'trade' && props.call}>
        {(deal) => <>
          <span>{goodsNames[deal().goods]} · {deal().have} of your own aboard</span>
          <button class="uc-go" disabled={!!deal().need} onClick={() => finish()}>
            {deal().need ? 'Bring ' + deal().need + ' more from the exchange' : 'Sell 2 pods · ' + cr(deal().pay)}
          </button>
        </>}
      </Show>
    </section>
  );
}
