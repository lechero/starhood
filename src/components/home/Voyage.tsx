import { createSignal, For, Show } from 'solid-js';

import { Glyph } from '~/components/ui/icons';
import { OPENING_PURSE } from '~/lib/uncharted/money';
import { magpie } from '~/lib/uncharted/ship';
import { paths } from '~/router';

const ports = [
  {
    world: 'Earth',
    port: 'Highport',
    image: 'rooms/core-jobs',
    small: '-small',
    widths: [640, 1280],
    alt: 'The job board at Highport overlooking the docks',
    title: 'Your name is on the papers.',
    story: `You own ${magpie.name}, a ${magpie.class}-class freighter. You’ve got four officers and ${OPENING_PURSE.toLocaleString('en-US')} credits. A survey team needs passage to the Moon. Can you fit their gear alongside a load of machinery?`,
  },
  {
    world: 'Moon',
    port: 'Shackleton Port',
    image: 'stations/moon-day',
    small: '-small',
    widths: [624, 1248],
    alt: 'Fuel tanks and gantries above the lunar surface',
    title: 'Get paid both ways.',
    story:
      'Unload the machinery, settle the crew’s wages and check the price of metals. A full hold on the way back to Earth might pay for a faster drive.',
  },
  {
    world: 'Mars',
    port: 'Phobos Yard',
    image: 'grounds/phobos-yard-wide',
    small: '-small',
    widths: [960, 1920],
    alt: 'The red disk of Mars beyond the yard’s glass roof',
    title: 'How much is a day worth?',
    story:
      'A slower burn saves fuel, but your crew eats and draws wages every day. Plot a course to Ceres and decide how long you can afford to spend beyond the patrol line.',
  },
  {
    world: 'Ceres',
    port: 'Occator Exchange',
    image: 'rooms/frontier-claims',
    small: '-small',
    widths: [640, 1280],
    alt: 'A holographic survey of asteroids at the claims office',
    title: 'Put your name on a rock.',
    story:
      'Buy a claim, send your shuttle out to drill and find a market for the ore. For once, the cargo coming through the airlock is yours from the start.',
  },
];

/** The first voyage, port by port. A freighter flies the way on the map: she
 * burns, turns over half way and brakes with her drive ahead of her. */
export function Voyage() {
  const [stop, setStop] = createSignal(0);
  const [leg, setLeg] = createSignal({ count: 0, back: false });
  const here = () => ports[stop()];
  const go = (to: number) => {
    if (to === stop()) return;
    setLeg({ count: leg().count + 1, back: to < stop() });
    setStop(to);
  };

  return (
    <section id="voyage" class="vm-voyage" aria-labelledby="voyage-title">
      <header>
        <p class="vm-kicker">Uncharted</p>
        <h2 id="voyage-title">From Earth to the Belt</h2>
      </header>
      <div class="vm-route" role="group" aria-label="Preview a port" style={{ '--stop': `${stop()}` }}>
        <For each={ports}>
          {(port, i) => (
            <button type="button" aria-pressed={i() === stop() ? 'true' : 'false'} onClick={() => go(i())}>
              <span class="vm-globe" aria-hidden="true">
                <i style={{ 'background-image': `url(/worlds/${port.world.toLowerCase()}-small.webp)` }} />
              </span>
              {port.world}
            </button>
          )}
        </For>
        {/* Two names for one flight, so that the next one starts from the top. */}
        <div
          class={[
            'vm-courier',
            {
              'vm-back': leg().back,
              'vm-odd': leg().count % 2 === 1,
              'vm-even': leg().count > 0 && leg().count % 2 === 0,
            },
          ]}
          aria-hidden="true"
        >
          <svg viewBox="-34 -12 60 24" width="80" height="32">
            <path class="vm-plume" d="M-15 -3.4 L-34 0 L-15 3.4Z" fill="#8BE4FF" />
            <path d="M-15 -5h5v-3h13v3h7l9 3.4v3.2L10 5H3v3h-13V5h-5Z" fill="#DCE5F2" />
            <path d="M-8 -8h9v16h-9Z" fill="#5E7894" />
            <path d="M11 -2.4l5 1.6v1.6l-5 1.6Z" fill="#0A1A2E" />
          </svg>
        </div>
      </div>
      <div class="vm-stop">
        <div class="vm-view">
          <For each={ports}>
            {(port, i) => (
              <img
                class={{ 'vm-shown': i() === stop() }}
                src={`/uncharted/${port.image}${port.small}.webp`}
                srcset={`/uncharted/${port.image}${port.small}.webp ${port.widths[0]}w, /uncharted/${port.image}.webp ${port.widths[1]}w`}
                sizes="(max-width: 760px) 92vw, 60vw"
                alt={port.alt}
                aria-hidden={i() === stop() ? undefined : 'true'}
                loading="lazy"
              />
            )}
          </For>
        </div>
        <div class="vm-story" aria-live="polite">
          <Show when={here()} keyed>
            {(port) => (
              <div>
                <p class="vm-kicker">{port.port}</p>
                <h3>{port.title}</h3>
                <p>{port.story}</p>
              </div>
            )}
          </Show>
          <a href={paths.uncharted()}>
            Take command of {magpie.name} <Glyph name="right" />
          </a>
        </div>
      </div>
      <a class="vm-credits" href="/worlds/credits.txt" target="_blank" rel="noopener">
        Map credits
      </a>
    </section>
  );
}
