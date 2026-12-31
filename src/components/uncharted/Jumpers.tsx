import { For, Show, createMemo, createSignal } from 'solid-js';
import { DeckIcon } from '~/components/ship/deck-icons';
import { Glyph } from '~/components/ui/icons';
import { siteOf } from '~/lib/uncharted/claims';
import { inReach } from '~/lib/uncharted/outposts';
import { CAUGHT_HULL, LIMP_HULL, LOST_HULL, WON_HULL, answers, counsel, fight, payToll, run, type Answer } from '~/lib/uncharted/raiders';
import { cr, type Did, type Game } from '~/lib/uncharted/types';
import { AskCard, Ways, type Way } from './AskCard';
import { Icon } from './icons';

const percent = (odds: number) => Math.round(odds * 100) + '%';
const hull = (range: readonly [number, number]) => range[0] + ' to ' + range[1] + ' hull';

/** Raiders at a claim of ours. Three answers with what each costs, and the sums behind the odds on request. */
export function Jumpers(props: { game: Game; answer: (move: (game: Game) => Did) => void }) {
  const [drop, setDrop] = createSignal(0);
  const odds = createMemo(() => answers(props.game, drop()));
  const own = createMemo(() => props.game.hold.filter(lot => !lot.job).reduce((n, lot) => n + lot.pods, 0));
  const site = createMemo(() => siteOf(props.game.meeting?.site ?? ''));
  const stake = createMemo(() => {
    const deed = props.game.deeds.find(d => d.site === props.game.meeting?.site);
    return deed ? Math.floor(inReach(deed)) : 0;
  });
  const cargo = (share: string) => own() ? ' and ' + share + ' of our own cargo' : '';
  const ways = createMemo<Way[]>(() => {
    const a = odds();
    if (!a) return [];
    const dropped = drop();
    const all: Record<Answer, Way> = {
      pay: {
        key: 'pay', icon: () => <Icon name="purse" size={18} />, run: () => props.answer(payToll),
        title: a.canPay ? 'Pay ' + cr(a.toll) : 'Give up our ' + cr(props.game.purse),
        note: a.canPay ? 'They leave, and the bunker stays ours.'
          : 'They want ' + cr(a.toll) + '. They take all we have' + cargo('half') + ', and still raid the bunker.',
      },
      fight: {
        key: 'fight', icon: () => <DeckIcon name="fire" size={18} />, run: () => props.answer(fight),
        title: 'Fight · ' + percent(a.fight) + ' to win',
        note: 'Win: salvage and the bunker, for ' + hull(WON_HULL) + '. Lose: ' + hull(LOST_HULL) + cargo('half') + '.',
      },
      run: {
        key: 'run', icon: () => <Glyph name="rocket" size={18} />, run: () => props.answer(game => run(game, dropped)),
        title: 'Run · ' + percent(a.run) + ' to get clear',
        note: 'They raid the bunker either way. Caught: ' + hull(CAUGHT_HULL) + cargo('a third') + '.',
      },
    };
    return counsel(props.game, dropped).map(answer => all[answer]);
  });
  const word = createMemo(() => {
    const pods = stake();
    return pods ? 'They’re after the ' + (pods === 1 ? 'one pod' : pods + ' pods') + ' in our bunker, Captain. '
      : 'They’ve come for our bunker, Captain. ';
  });
  return (
    <Show when={odds()}>{a =>
      <AskCard alert label="Jumpers at our claim" topic={site()?.name} title={a().raider.name + ' is at our claim'}>
        <p>{word()}{counsel(props.game, drop())[0] === 'fight' ? 'I like our odds.' : counsel(props.game, drop())[0] === 'pay' ? 'I’d pay. We keep the ore and the paint.' : 'We can’t buy them off this time.'}</p>
        <Ways ways={ways()} />
        <details class="uc-odds">
          <summary>What makes the odds <Glyph name="down" size={16} /></summary>
          <p>{a().raider.word} Hull {a().raider.hull}, {a().raider.guns} guns.</p>
          <Show when={own()}>
            <label>
              <span>Drop our own cargo to run faster</span><b>{drop()} of {own()} pods</b>
              <input type="range" min="0" max={own()} value={drop()} onInput={event => setDrop(event.currentTarget.valueAsNumber)} />
            </label>
          </Show>
          <div>
            <Sums title="Fight" odds={a().fight} parts={a().fightParts} />
            <Sums title="Run" odds={a().run} parts={a().runParts} />
          </div>
          <p>We can’t lose the ship. At {LIMP_HULL} hull she limps into the next port.</p>
        </details>
      </AskCard>
    }</Show>
  );
}

function Sums(props: { title: string; odds: number; parts: readonly [string, number][] }) {
  return (
    <section>
      <h3>{props.title} <b>{percent(props.odds)}</b></h3>
      <ul><For each={props.parts}>{([what, points]) => <li><span>{what}</span><b>{points > 0 ? '+' : ''}{points}</b></li>}</For></ul>
    </section>
  );
}
