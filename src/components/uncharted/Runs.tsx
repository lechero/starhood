import { For, Show, createMemo } from 'solid-js';
import { pipPortrait } from '~/lib/uncharted/faces';
import { freePods, goodsNames } from '~/lib/uncharted/goods';
import { portPictures } from '~/lib/uncharted/pictures';
import { freightOf } from '~/lib/uncharted/port-kit';
import { beltWord, halfway, loadCost, loadWords, runsFrom, windowTo, windowWords, type Load, type Run } from '~/lib/uncharted/straight-run';
import { towns } from '~/lib/uncharted/towns';
import { cr, daysOf, type Game, type TownId } from '~/lib/uncharted/types';
import { Icon } from './icons';
import './runs.css';

/** Why a run cannot be flown today, for the key that would load it. */
const held = { stores: 'Longer than our stores last', tank: 'Farther than our tanks reach', purse: 'No credits left for cargo' } as const;
/** Ten trips in ten is the story's own raider. */
const trail = (risk: number) => (risk === 1 ? 'Expect a raider' : 'Raider: ' + Math.max(1, Math.round(risk * 10)) + ' trips in 10');

const worldOf = (town: TownId) => towns[town].worldName.replace(/^the /, '');

/** What a run with our own cargo leaves, port by port. The belt by way of Mars is a run of its own. */
export function Runs(props: { game: Game; town: TownId; fuel: number; pick?: boolean; onLoad: (load: Load[]) => void }) {
  const runs = createMemo(() => runsFrom(props.game, props.town, props.fuel));
  const word = createMemo(() => beltWord(props.game, props.town, props.fuel));
  // Pip's pick, or the better of the two ways to the belt where there are two.
  const better = (run: Run) => !!word()?.best && run.to === 'occator' && !run.via === (word()!.best === 'straight');
  return (
    <>
      <Show when={word()}>{(say) => (
        <p class="uc-run-word"><img src={pipPortrait} alt="Pip" width="40" height="40" /><span>{say().text}</span></p>
      )}</Show>
      <p class="uc-counter-note">What a run with our own cargo leaves after fuel, food, wages and fees. Jobs come on top.</p>
      <div class="uc-runs">
        <For each={runs()} keyed={false}>{(run) => (
          <RunCard game={props.game} run={run()} better={better(run())} pick={!!props.pick && better(run())} onLoad={props.onLoad} />
        )}</For>
      </div>
    </>
  );
}

function RunCard(props: { game: Game; run: Run; better: boolean; pick: boolean; onLoad: (load: Load[]) => void }) {
  const to = () => towns[props.run.to];
  const window = createMemo(() => windowTo(props.game, props.run.from, props.run.via ?? props.run.to));
  const pods = () => props.run.load.reduce((n, row) => n + row.pods, 0);
  const way = () => {
    const world = worldOf(props.run.to), via = halfway(props.run.from, props.run.to);
    if (props.run.via) return world + ' by way of ' + worldOf(props.run.via);
    return via && via !== props.run.from ? 'Straight to ' + world : world;
  };
  const costs = () => { const { fuel, wages, stores, fees } = props.run.costs; return fuel + wages + stores + fees; };
  const off = () => (props.run.hold ? held[props.run.hold] : pods() ? undefined
    : !freePods(props.game) ? props.run.aboard.length ? 'Cargo is aboard' : 'Hold full' : props.run.aboard.length ? 'Nothing more to load' : 'Nothing here pays there');
  return (
    <article class="uc-run" data-pick={props.pick} data-better={props.better} aria-label={to().name + ' · ' + way()}>
      <header>
        <img src={portPictures[props.run.to].small} alt="" />
        <div><strong>{to().name}</strong><small>{way()}</small></div>
        <b title="Days under way">{Math.round(props.run.days)} d</b>
      </header>
      <Show when={window()}>{(w) => (
        <p class="uc-run-window" data-open={w().open}>
          <Icon name="clock" size={15} />
          {(props.run.via ? worldOf(props.run.via) + ': ' : '') + windowWords(props.game, w())}
          <Show when={w().turn !== 'steady'}><span>{'· ' + w().turn + ' every week'}</span></Show>
        </p>
      )}</Show>
      <ul class="uc-run-load" aria-label="Cargo for the run">
        <For each={props.run.load}>{(row) => (
          <li><img src={freightOf(row.goods).small} alt="" />{row.pods} {goodsNames[row.goods].toLowerCase()}</li>
        )}</For>
        <Show when={props.run.aboard.length}><li data-aboard><Icon name="pod" size={16} />{loadWords(props.run.aboard)} aboard</li></Show>
      </ul>
      <p class="uc-run-sum">
        <span>Cargo earns <b>{cr(props.run.made)}</b></span>
        <span>The way costs <b>{cr(costs())}</b></span>
        <Show when={props.run.risk}><span data-raider title="Past 1.9 AU there are no patrols">{trail(props.run.risk)}</span></Show>
      </p>
      <p class="uc-run-left" data-loss={props.run.left <= 0}>
        <b>{props.run.left > 0 ? 'Leaves ' + cr(props.run.left) : 'Loses ' + cr(-props.run.left)}</b>
        <span title={'Over ' + daysOf(Math.round(props.run.span)) + ', with a day in each port'}>{Math.round(props.run.aDay)} a day</span>
      </p>
      <button class="uc-counter-action" disabled={!!off()} onClick={() => props.onLoad(props.run.load)}>
        <Show when={off()} fallback={<><span>Load {pods()} pods</span><b>{cr(loadCost(props.run.load))}</b></>}>{(why) => <span>{why()}</span>}</Show>
      </button>
    </article>
  );
}
