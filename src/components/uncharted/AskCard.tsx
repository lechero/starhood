import type { JSX } from '@solidjs/web';
import { For, onSettled } from 'solid-js';
import { useDeckWord } from '~/components/ship/deck-words';
import { Glyph } from '~/components/ui/icons';
import { holdDialog } from './held-dialog';
import { Pip } from './Pip';

/** A question that holds the game: a low sheet, with the ship in view above it. It keeps the focus until it is answered.
    Where one answer changes nothing, `leave` gives it on Escape too. */
export function AskCard(props: { label: string; topic: JSX.Element; title: string; alert?: boolean; leave?: () => void; children: JSX.Element }) {
  let dialog!: HTMLDialogElement;
  useDeckWord('page');
  onSettled(() => holdDialog(dialog));
  return (
    <dialog ref={dialog} class="uc-veil" role={props.alert ? 'alertdialog' : undefined} aria-label={props.label}
      onCancel={(event) => {
        event.preventDefault();
        props.leave?.();
      }} onKeyDown={(event) => event.stopPropagation()}>
      <article class="uc-card uc-story" data-page data-alert={props.alert} tabindex="-1" autofocus>
        <header><Pip /><small>{props.topic}</small></header>
        <h2>{props.title}</h2>
        {props.children}
      </article>
    </dialog>
  );
}

export interface Way {
  key: string;
  icon: () => JSX.Element;
  title: string;
  /** What it brings and what it costs, in one line. */
  note: string;
  run: () => void;
}

/** The answers, one key each. The first is the one Pip would give, and the only lit one. */
export function Ways(props: { ways: readonly Way[] }) {
  return (
    <div class="uc-ways">
      <For each={props.ways} keyed={way => way.key}>{(way, i) => (
        <button class="uc-go" data-way={way().key} data-quiet={i() > 0} onClick={() => way().run()}>
          <i aria-hidden="true">{way().icon()}</i><b>{way().title}</b><Glyph name="right" size={16} /><small>{way().note}</small>
        </button>
      )}</For>
    </div>
  );
}
