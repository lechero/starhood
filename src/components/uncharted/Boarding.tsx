import { Show, createEffect, createSignal } from 'solid-js';
import type { Shot } from '~/engine/ship-shot';
import { meetCaptain, NEW, UNCHARTED_KEY } from '~/lib/uncharted/captain';
import { newGame } from '~/lib/uncharted/game';
import { unread } from '~/lib/uncharted/story';
import { shots } from '~/lib/uncharted/shots';
import { HEARD, press } from './first-tap';
import { Greeting } from './Greeting';
import { StoryPage } from './Pip';

// What a captain sees between the tap that starts the game and the first
// picture of her ship. The server sends it, so Pip speaks while the game is
// still on its way. A new captain reads the opening card from here: the same
// card, in the same place, that the deck puts up once it stands.

/** Runs while the page comes in, before anything is drawn. (No ampersands: the server escapes them.) */
const EARLY = `{const p=document.documentElement;try{const s=localStorage.getItem('${UNCHARTED_KEY}');p.dataset.captain=s?${NEW}.test(s)?'new':'back':'new'}catch{}
p.dataset.heard=p.dataset.served=1;document.addEventListener('click',(e)=>{if(e.target.closest('.uc-boot-card .uc-go'))${HEARD}})}`;

/** The same questions, for a page that was opened from another one: no script of ours ran there. */
function greet() {
  const page = document.documentElement.dataset;
  if (!page.heard) {
    page.heard = '1';
    document.addEventListener('click', (event) => (event.target as Element).closest('.uc-boot-card .uc-go') && press());
  }
  meetCaptain();
}

export function Boarding(props: {
  /** The game stands. */
  ready: boolean;
  /** Her ship is on the screen. */
  seen: boolean;
  /** Films her, and lets go of her again. */
  film: (shot?: Shot) => void;
  /** The view is the captain's own from here. */
  opened: () => void;
}) {
  const [gone, setGone] = createSignal(false);
  const opening = newGame(1);
  const card = unread(opening)!;
  createEffect(
    () => props.seen,
    (seen) => {
      if (!seen) return;
      // A new captain sees her ship once she has taken command.
      const reading = document.querySelector('dialog.uc-veil[open] .uc-go');
      props.film(reading ? shots.welcome : shots.back);
      if (!reading) props.opened();
      reading?.addEventListener('click', () => {
        props.film();
        props.opened();
      }, { once: true });
      // As long as it takes to fade, and a little.
      const done = setTimeout(() => {
        setGone(true);
        delete document.documentElement.dataset.captain;
      }, 700);
      return () => clearTimeout(done);
    },
  );
  return (
    <Show when={!gone()}>
      <div ref={greet} class="uc-boot" role="status" data-ready={props.ready ? '' : undefined} data-seen={props.seen ? '' : undefined}>
        <script>{EARLY}</script>
        <Greeting />
      </div>
      <Show when={!props.ready}>
        <div class="uc-veil uc-boot-card">
          <StoryPage game={opening} card={card} onContinue={() => {}} />
        </div>
      </Show>
    </Show>
  );
}
