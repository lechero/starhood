import type { JSX } from '@solidjs/web';
import { For, Show, createMemo } from 'solid-js';
import { useDeckWord } from '~/components/ship/deck-words';
import { Glyph } from '~/components/ui/icons';
import { cutOut } from '~/lib/uncharted/faces';
import { companyAt, deskNames, deskOf, roomAt, speakerAt, type PageId } from '~/lib/uncharted/ship-desks';
import type { Game } from '~/lib/uncharted/types';
import { apart } from '~/lib/uncharted/words';
import { ContactArt } from './art';
import { boardFaces } from './BoardHead';
import { Icon } from './icons';
import './ship-desk.css';

/** One leaf on the row of tabs: what it is called comes from `boardFaces`. */
export interface DeskTab { id: PageId; count?: number; alarm?: boolean }

export function Pips(props: { n: number; of: number; label?: string }) {
  return (
    <span class="uc-pips" role="img" aria-label={(props.label ? props.label + ' ' : '') + props.n + ' of ' + props.of}>
      <For each={Array.from({ length: props.of }, (_, i) => i)}>{(i) => <i data-on={i < props.n} />}</For>
    </span>
  );
}

/** One of our own desks, built as a counter ashore is: the room with whoever
 * works there, the way back and the way out, what they say, and the pages. */
export function ShipDesk(props: {
  game: Game;
  page: PageId;
  tabs: readonly DeskTab[];
  /** What they say of the page, and what they answer to what was just asked of them. */
  word: string;
  said: string;
  /** A desk that lies outside the ship has its own name and picture. */
  title?: string;
  place?: string;
  room?: string;
  open: (page: PageId) => void;
  /** To the ring it was opened from. Opened from the deck there is only the way out. */
  back?: () => void;
  close: () => void;
  children: JSX.Element;
}) {
  const desk = createMemo(() => deskOf(props.page));
  const who = createMemo(() => speakerAt(props.game, props.page));
  const company = createMemo(() => companyAt(props.game, props.page).join(' '));
  const title = () => props.title ?? deskNames[desk()];
  const said = createMemo(() => apart(props.said || props.word));
  useDeckWord('board');
  useDeckWord('own');
  return (
    <section class="am-board uc-board uc-own" aria-label={title()} tabindex="-1" data-desk={desk()} data-page={props.page} data-empty={!who().id} data-back={!!props.back}>
      <header class="uc-own-head">
        <div class="uc-own-art">
          <ContactArt name={who().name} room={title()} contact={{
            portrait: who().id ? cutOut(who().id!) : '', background: props.room ?? roomAt(props.page),
            company: company().split(' ').filter(Boolean).map((id) => cutOut(id)),
          }} />
        </div>
        <div class="uc-own-title">
          <h2>{title()}</h2>
          <small>{props.place ? props.place + ' · ' : ''}{who().name}<Show when={who().role !== title()}><span> · {who().role}</span></Show></small>
        </div>
        <Show when={!!props.back}>
          <button class="uc-own-back" aria-label="Back to the ring" title="Back to the ring · Esc" onClick={() => props.back?.()}><Glyph name="left" size={20} /></button>
        </Show>
        <button class="uc-own-close" aria-label="Close" title={props.back ? 'Close' : 'Close · Esc'} onClick={() => props.close()}><Glyph name="close" size={17} /></button>
      </header>
      <div class="uc-own-word" aria-live="polite" data-said={!!props.said}>
        <Show when={who().skill}>{(n) => <Pips n={n()} of={5} label="Skill" />}</Show>
        <p>{who().id ? '“' + (said().words || said().figure) + '”' : said().words || said().figure}</p>
        <Show when={said().words && said().figure}><p class="uc-figure">{said().figure}</p></Show>
      </div>
      <Show when={props.tabs.length > 1}>
        <nav class="uc-own-tabs" aria-label={title() + ' pages'}>
          <For each={props.tabs} keyed={false}>
            {(tab) => (
              <button aria-pressed={tab().id === props.page ? 'true' : 'false'} data-page={tab().id} data-alarm={tab().alarm} onClick={() => props.open(tab().id)}>
                <Icon name={boardFaces[tab().id].icon} size={18} />
                <span>{boardFaces[tab().id].name}</span>
                <Show when={tab().count}>{(n) => <em>{n()}</em>}</Show>
              </button>
            )}
          </For>
        </nav>
      </Show>
      {props.children}
    </section>
  );
}
