import { createSignal, For, onSettled } from 'solid-js';

import { Glyph } from '~/components/ui/icons';
import { magpie } from '~/lib/uncharted/ship';
import { paths } from '~/router';
import { chapters, labels, LONGEST } from './film/chapters';
import { mayFilm } from './film/motion';
import { wind } from './film/winder';
import { Star } from './Masthead';

/** A line in words, so that they can come in one after another. */
function Words(props: { of: string }) {
  return (
    <For each={props.of.split(' ')}>
      {(word, i) => (
        <>
          <span class="vm-word" style={{ '--w': `${i()}` }}>
            {word}
          </span>{' '}
        </>
      )}
    </For>
  );
}

/**
 * The first voyage. With motion it is a film behind the page that the
 * scrollbar winds on, and the words stand still in front of it. Without
 * motion, or without WebGL, the same words are a page with pictures.
 */
export function Voyage(props: { curtain: () => HTMLElement }) {
  let stage!: HTMLDivElement,
    canvas!: HTMLCanvasElement,
    finale!: HTMLElement,
    bar!: HTMLElement,
    corp!: HTMLInputElement;
  const sections: HTMLElement[] = [],
    tags: HTMLElement[] = [];
  const [filming, setFilming] = createSignal(false);
  let reel: ReturnType<typeof wind> | undefined;

  onSettled(() => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    const home = stage.parentElement!;
    let failed = false;
    const start = () => {
      const on = mayFilm() && !failed;
      // Without the film the page is a lot shorter: stay with the chapter that was in view.
      const near =
        !on && home.classList.contains('vm-filming') && window.scrollY > window.innerHeight
          ? [...sections, finale].findLast((part) => part.getBoundingClientRect().top < window.innerHeight * 0.6)
          : undefined;
      home.classList.toggle('vm-filming', on);
      near?.scrollIntoView({ behavior: 'instant', block: 'center' });
      setFilming(on);
      if (on && !reel) {
        reel = wind({
          canvas,
          finale,
          bar,
          curtain: props.curtain(),
          chapters: sections,
          labels: tags,
          onFail() {
            failed = true;
            start();
          },
        });
        reel.write(corp.value);
      } else if (!on) {
        reel?.dispose();
        reel = undefined;
      }
    };
    calm.addEventListener('change', start);
    start();
    return () => {
      calm.removeEventListener('change', start);
      reel?.dispose();
    };
  });

  return (
    <>
      <div ref={stage} class="vm-stage" aria-hidden="true">
        <canvas ref={canvas} />
      </div>
      <div id="voyage" class="vm-voyage" role="region" aria-labelledby="voyage-title">
        <header>
          <p class="vm-kicker">Uncharted</p>
          <h2 id="voyage-title">From Earth to the Belt</h2>
        </header>
        <For each={chapters}>
          {(chapter, i) => (
            <section
              ref={(element: HTMLElement) => (sections[i()] = element)}
              class="vm-chapter"
              id={chapter.id}
              aria-labelledby={`${chapter.id}-title`}
            >
              <div class="vm-panel">
                <img
                  class="vm-view"
                  src={`/uncharted/${chapter.image}-small.webp`}
                  srcset={`/uncharted/${chapter.image}-small.webp ${chapter.widths[0]}w, /uncharted/${chapter.image}.webp ${chapter.widths[1]}w`}
                  sizes="(max-width: 760px) 92vw, 30rem"
                  alt={chapter.alt}
                  loading="lazy"
                />
                <div class="vm-story">
                  <p class="vm-kicker">{chapter.port}</p>
                  <h3 id={`${chapter.id}-title`}>
                    <Words of={chapter.title} />
                  </h3>
                  <p class="vm-tale">{chapter.story}</p>
                  {chapter.id === 'ceres' && (
                    <label class="vm-name">
                      <span>Name your corp</span>
                      <input
                        ref={corp}
                        type="text"
                        maxlength={LONGEST}
                        placeholder="Your corp"
                        autocomplete="off"
                        autocapitalize="characters"
                        spellcheck="false"
                        enterkeyhint="done"
                        disabled={!filming()}
                        onInput={(event) => reel?.write(event.currentTarget.value)}
                        onKeyDown={(event) => event.key === 'Enter' && !event.isComposing && event.currentTarget.blur()}
                      />
                    </label>
                  )}
                </div>
              </div>
              {chapter.id === 'earth' && (
                <ul class="vm-labels" aria-label={`${magpie.name} at a glance`}>
                  <For each={labels}>
                    {(label, k) => (
                      <li ref={(element: HTMLElement) => (tags[k()] = element)} class={`vm-label vm-at-${label.at}`}>
                        <span>
                          <b>{label.head}</b> {label.text}
                        </span>
                      </li>
                    )}
                  </For>
                </ul>
              )}
            </section>
          )}
        </For>
      </div>

      <section ref={finale} class="vm-finale" aria-labelledby="finale-title">
        <div class="vm-badge">
          <Star id="vm-flash-end" />
          <h2 id="finale-title">Where to, captain?</h2>
          <p>
            Every fortune out there started with one load. <span>{magpie.name} is waiting at Highport.</span>
          </p>
          <div class="vm-go">
            <a class="vm-play" href={paths.uncharted()}>
              Play Uncharted <Glyph name="right" size={22} />
            </a>
          </div>
          <a class="vm-credits" href="/worlds/credits.txt" target="_blank" rel="noopener">
            Map credits
          </a>
        </div>
      </section>

      <nav ref={bar} class="vm-bar" aria-label="The first voyage">
        <div class="vm-route">
          <For each={chapters}>
            {(chapter) => (
              <a href={`#${chapter.id}`}>
                <span class="vm-globe" aria-hidden="true">
                  <i style={{ 'background-image': `url(/worlds/${chapter.id}-small.webp)` }} />
                </span>
                {chapter.world}
              </a>
            )}
          </For>
          <div class="vm-courier" aria-hidden="true">
            <svg viewBox="-34 -12 60 24" width="44" height="18">
              <path class="vm-plume" d="M-15 -3.4 L-34 0 L-15 3.4Z" fill="#8BE4FF" />
              <path d="M-15 -5h5v-3h13v3h7l9 3.4v3.2L10 5H3v3h-13V5h-5Z" fill="#DCE5F2" />
              <path d="M-8 -8h9v16h-9Z" fill="#5E7894" />
              <path d="M11 -2.4l5 1.6v1.6l-5 1.6Z" fill="#0A1A2E" />
            </svg>
          </div>
        </div>
        <dl class="vm-log" aria-hidden="true">
          <div>
            <dt>From Earth</dt>
            <dd data-distance>400 km</dd>
          </div>
          <div>
            <dt>Signal home</dt>
            <dd data-delay>no delay</dd>
          </div>
        </dl>
        <a class="vm-board" href={paths.uncharted()}>
          <span>
            Play<i> Uncharted</i>
          </span>
          <Glyph name="right" size={18} />
        </a>
      </nav>
    </>
  );
}
