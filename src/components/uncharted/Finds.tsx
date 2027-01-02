import { For, Show, createMemo } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { Glyph } from '~/components/ui/icons';
import { knownRange } from '~/lib/uncharted/claims';
import { goodsNames } from '~/lib/uncharted/goods';
import { short } from '~/lib/uncharted/money';
import { file, fileFee, fileHold, findsAt } from '~/lib/uncharted/prospecting';
import { classes, sizeWords } from '~/lib/uncharted/rocks';
import { cr } from '~/lib/uncharted/types';
import { Icon } from './icons';
import { RockFace } from './RockDrawing';
import { usePlay, type Ui } from './play';
import './belt.css';

/** The filing desk: rocks her own crew found, with the fee to put each on paper. */
export function Finds(props: { deck: DeckFrame; ui: Ui; pick?: string; onFiled: (id: string) => void; onBrowse: () => void }) {
  const { game, act } = usePlay(() => props.deck, () => props.ui);
  const finds = createMemo(() => findsAt(game()).filter((find) => !find.filed && !(find.cored && !find.rock.site)));
  return (
    <div class="uc-finds-shelf">
      <p class="uc-counter-note">Bring a core of a rock nobody owns, and the office puts it on paper in your name. The fee is a fifth of what a listed claim costs.</p>
      <div class="uc-office-grid">
        <For each={finds()} keyed={(find) => find.id} fallback={
          <div class="uc-job-empty">
            <Icon name="claim" size={32} /> Nothing on the plot. Survey a region from the Belt board.
            <button onClick={() => props.onBrowse()}>Browse the cabinet <Glyph name="right" /></button>
          </div>
        }>{(find) => {
          const rock = () => find().rock;
          const fee = () => fileFee(rock());
          const hold = () => fileHold(game(), find().id) ?? (short(game(), fee()) ? cr(short(game(), fee())) + ' short' : undefined);
          return (
            <article class="uc-office-card uc-contract uc-site" data-pick={props.pick === find().id} aria-label={rock().name}>
              <div class="uc-job-preview">
                <RockFace rock={rock()} size={64} />
                <div class="uc-job-pay"><Show when={find().cored}><b>{cr(fee())}</b></Show><small>{classes[rock().cls].name}</small></div>
              </div>
              <div class="uc-job-name">
                <strong>{rock().name}</strong>
                <span>{find().region.name} · {sizeWords(rock().metres)}</span>
              </div>
              <Show when={find().cored && rock().site} fallback={<p class="uc-counter-note">The office wants to see a core first.</p>}>{(site) =>
                <div class="uc-site-yield">
                  <span>{goodsNames[site().ore]}</span>
                  <b>{knownRange(game(), site()).join('–')} pods</b>
                  <small data-risk={rock().solid ? 'quiet' : 'watched'}>{rock().solid ? 'Solid. Takes a base' : 'Rubble. Takes a rig only'}</small>
                </div>
              }</Show>
              <Show when={find().cored}>
                <button class="uc-counter-action" disabled={!!hold()} onClick={() => {
                  const id = find().id;
                  if (act((g) => file(g, id))) props.onFiled(id);
                }}>
                  <span>File it</span>
                  <Show when={hold()}>{(why) => <small>{why()}</small>}</Show>
                </button>
              </Show>
            </article>
          );
        }}</For>
      </div>
    </div>
  );
}
