import { For, Show, createMemo, createSignal } from 'solid-js';
import { goodsNames } from '~/lib/uncharted/goods';
import { hullClasses, hullPicture, madeInto } from '~/lib/uncharted/old-hulls';
import { spoken } from '~/lib/uncharted/readings';
import { layHull, planHull, planLight, slipAt, type Draft } from '~/lib/uncharted/slip';
import { daysOf, type Deed, type Game } from '~/lib/uncharted/types';
import { Icon } from './icons';
import type { PageProps } from './ShipPages';
import { ShipTrim } from './ShipTrim';
import './company.css';
import './fab.css';
import './company-fleet.css';

/** A hull on the slip. Of the two that nobody finds at a dealer's there is a picture with the scaffolding still up. */
const onSlip = ({ hull, use }: Draft) => hullPicture(hull, hull === 'abacus' || hull === 'windjammer' ? undefined : use);

/** The slip: which ship is built next, what she takes, her name, and how far she is. */
export function Slip(props: { game: () => Game; deed: Deed } & Pick<PageProps, 'run'>) {
  const slip = createMemo(() => slipAt(props.game(), props.deed));
  const [name, setName] = createSignal('');
  return (
    <Show when={slip()}>{(slip) => {
      const draft = () => slip().draft, kind = () => hullClasses[draft().hull];
      return (
        <section class="uc-co-part uc-co-slip">
          <h4>{slip().hull ? slip().hull!.name + ' is on the slip' : 'A hull of our own'}<span>{slip().hull ? kind().name : ''}</span></h4>
          <Show when={slip().hull} fallback={<>
            <div class="uc-co-drafts" role="group" aria-label="What the slip builds next">
              <For each={slip().choice} keyed={(one) => one.hull}>{(one) =>
                <button aria-pressed={draft().hull === one().hull ? 'true' : 'false'} disabled={!!one().wait} title={one().wait ? 'For ' + one().wait!.toLowerCase() : undefined}
                  onClick={() => { const at = props.deed.site, { hull } = one(); props.run((game) => planHull(game, at, hull)); }}>
                  <img src={hullPicture(one().hull, one().use)} alt="" />
                  <b>{one().name}</b><small>{one().wait ?? daysOf(one().days)}</small>
                </button>
              }</For>
            </div>
            <p><b>{kind().name}</b>, {kind().was}, {kind().metres} m. {kind().suits} She leaves the slip as {madeInto(draft().use)}, with nothing worn, {daysOf(draft().days)} after her keel is laid.</p>
            <Show when={slip().canLight}>
              <div class="uc-fix"><button class="uc-counter-action" data-quiet={!slip().light} aria-pressed={slip().light ? 'true' : 'false'} onClick={() => { const at = props.deed.site, on = !slip().light; props.run((game) => planLight(game, at, on)); }}>Frames of titanium</button><small>A tenth faster, a fifth less fuel and a little more room, for titanium in place of most of the metal.</small></div>
            </Show>
            <ShipTrim ship={{ ...draft(), light: slip().light }} />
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
            <img src={onSlip(draft())} alt={kind().name + ' on the slip'} />
            <div class="uc-level" role="meter" aria-label={hull().name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(100 * slip().share)}><i style={{ width: 100 * slip().share + '%' }} /></div>
            <p>She flies in {spoken(hull().ready - props.game().at)}.</p>
          </>}</Show>
        </section>
      );
    }}</Show>
  );
}
