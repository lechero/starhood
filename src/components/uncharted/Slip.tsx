import { For, Show, createMemo, createSignal } from 'solid-js';
import { goodsNames } from '~/lib/uncharted/goods';
import { spoken } from '~/lib/uncharted/readings';
import { HULL_DAYS, layHull, slipAt } from '~/lib/uncharted/slip';
import { daysOf, type Deed, type Game } from '~/lib/uncharted/types';
import { Icon } from './icons';
import type { PageProps } from './ShipPages';
import './company.css';

/** The slip: what a hull takes, her name, and how far she is. */
export function Slip(props: { game: () => Game; deed: Deed } & Pick<PageProps, 'run'>) {
  const slip = createMemo(() => slipAt(props.game(), props.deed));
  const [name, setName] = createSignal('');
  return (
    <Show when={slip()}>{(slip) =>
      <section class="uc-co-part uc-co-slip">
        <h4>{slip().hull ? slip().hull!.name + ' is on the slip' : 'A hull of our own'}</h4>
        <img src="/uncharted/way/hull-ox-freighter.webp" alt="" />
        <Show when={slip().hull} fallback={<>
          <p>An Ox to the old drawings, with nothing worn. She carries 200 pods, and takes {daysOf(HULL_DAYS)} to build.</p>
          <ul class="uc-co-kit">
            <For each={slip().parts} keyed={(part) => part.goods}>{(part) => <li data-done={part().have >= part().want}><span>{goodsNames[part().goods]}</span><b>{part().have} / {part().want}</b></li>}</For>
          </ul>
          <Show when={!slip().hold} fallback={<p class="uc-hint">{slip().hold}</p>}>
            <form class="uc-co-name" onSubmit={(event) => { event.preventDefault(); const title = name(), at = props.deed.site; props.run((game) => layHull(game, at, title)); }}>
              <label><span>What shall she be called?</span><input value={name()} maxlength="24" placeholder="Firstborn" autocomplete="off" enterkeyhint="done" onInput={(event) => setName(event.currentTarget.value)} /></label>
              <button class="uc-go"><Icon name="hull" size={18} />Lay her keel</button>
            </form>
          </Show>
        </>}>{(hull) => <>
          <div class="uc-level" role="meter" aria-label={hull().name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(100 * slip().share)}><i style={{ width: 100 * slip().share + '%' }} /></div>
          <p>She flies in {spoken(hull().ready - props.game().at)}.</p>
        </>}</Show>
      </section>
    }</Show>
  );
}
