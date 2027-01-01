import type { JSX } from '@solidjs/web';
import { Show, createMemo } from 'solid-js';
import { deedPaper, type HandedBack } from '~/lib/uncharted/deed-paper';
import { markup, type Drawing } from '~/lib/uncharted/drawing';
import { DAY, type Deed as DeedOfClaim, type Game } from '~/lib/uncharted/types';
import { Paper } from './Paper';
import papersCss from './papers.css?inline';

// A deed of claim on the page: the card, and under it what can be done with
// it. `Print` puts the card alone on one page.

/** Print one drawing on a page of its own, without the page round it. */
export function printPaper(drawing: Drawing) {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  frame.srcdoc =
    '<!doctype html><html><head><meta charset="utf-8"><title>' +
    drawing.name.replace(/[<&]/g, ' ') +
    '</title><style>@page{margin:14mm}html,body{margin:0;background:#fff}svg{display:block;width:100%;max-width:180mm;height:auto;margin:0 auto}</style></head><body>' +
    markup(drawing, papersCss) +
    '</body></html>';
  frame.addEventListener('load', () => {
    const view = frame.contentWindow;
    if (!view) return;
    view.focus();
    view.print();
    // The print sheet reads the frame while it is open, so it is cleared away later.
    setTimeout(() => frame.remove(), 60_000);
  });
  document.body.append(frame);
}

export function Deed(props: {
  game: Game;
  deed: DeedOfClaim;
  /** Set when the office has taken the deed back: what it paid, and when. */
  back?: Omit<HandedBack, 'deed'>;
  /** Lay a course to the site's world and show it on the chart. */
  onChart?: () => void;
  children?: JSX.Element;
}) {
  // Drawn again only when what is written on it changes, not at every tick of the clock.
  const facts = createMemo(() =>
    // The clock counts only while the day of an old deed may still be running.
    JSON.stringify({ name: props.game.name, epoch: props.game.epoch, at: Math.min(props.game.at, (props.deed.day + 1) * DAY), assay: props.game.assays[props.deed.site], deed: props.deed, back: props.back }),
  );
  const drawing = createMemo(() => {
    const f = JSON.parse(facts()) as { name: string; epoch?: number; at: number; assay?: Game['assays'][string]; deed: DeedOfClaim; back?: Omit<HandedBack, 'deed'> };
    return deedPaper({ name: f.name, epoch: f.epoch, at: f.at, assays: f.assay ? { [f.deed.site]: f.assay } : {} }, f.deed, f.back);
  });
  return (
    <figure class="pp-deed-card">
      <Paper drawing={drawing()} />
      <div class="pp-acts">
        <Show when={props.onChart}>
          <button class="pp-act" onClick={() => props.onChart?.()}>
            Show on the chart
          </button>
        </Show>
        <button class="pp-act" onClick={() => printPaper(drawing())}>
          Print
        </button>
        {props.children}
      </div>
    </figure>
  );
}
