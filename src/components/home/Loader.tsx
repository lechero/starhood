import { onSettled } from 'solid-js';

import type { Arrival } from './arrival';
import { LOCKED } from './film/motion';

/** A small orbit that closes while the film comes in. It stands where the way down will be. */
export function Loader(props: { arrival: Arrival }) {
  let loader!: HTMLDivElement, number!: HTMLSpanElement;
  onSettled(() => {
    const deaf = props.arrival.hear((share) => {
      const percent = String(Math.round(share * 100));
      loader.style.setProperty('--share', share.toFixed(3));
      // The style sheet counts up to it.
      number.style.setProperty('--pct', percent);
      loader.setAttribute('aria-valuenow', percent);
    });
    // Somebody pulls at the page already: show them what it waits for.
    let pulled = 0;
    const pull = (event: Event) => {
      if (!document.documentElement.classList.contains(LOCKED) || event.timeStamp - pulled < 900) return;
      pulled = event.timeStamp;
      loader.animate([{ scale: 1 }, { scale: 1.09, filter: 'brightness(1.5)' }, { scale: 1 }], {
        duration: 520,
        easing: 'ease-out',
      });
    };
    window.addEventListener('wheel', pull, { passive: true });
    window.addEventListener('touchmove', pull, { passive: true });
    return () => {
      deaf();
      window.removeEventListener('wheel', pull);
      window.removeEventListener('touchmove', pull);
    };
  });
  return (
    <div ref={loader} class="vm-loader" role="progressbar" aria-label="Loading the voyage">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9.5" />
        <circle class="vm-loaded" cx="12" cy="12" r="9.5" pathLength="1" />
        <circle class="vm-moonlet" cx="21.5" cy="12" r="2" />
      </svg>
      <span aria-hidden="true">Loading the voyage</span>
      <span ref={number} class="vm-share" aria-hidden="true" />
    </div>
  );
}
