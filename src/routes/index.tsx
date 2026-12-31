import { Title } from '@solidjs/meta';
import { createSignal, For } from 'solid-js';

import { Glyph } from '~/components/ui/icons';
import { OPENING_PURSE } from '~/lib/uncharted/money';
import { magpie } from '~/lib/uncharted/ship';
import { paths } from '~/router';
import '../home.css';

const ports = [
  {
    world: 'Earth', port: 'Highport', image: 'rooms/core-jobs-small',
    alt: 'The job board at Highport overlooking the docks',
    title: 'Your name is on the papers.',
    story: `You own ${magpie.name}, a ${magpie.class}-class freighter. You’ve got four officers and ${OPENING_PURSE.toLocaleString('en-US')} credits. A survey team needs passage to the Moon. Can you fit their gear alongside a load of machinery?`,
  },
  {
    world: 'Moon', port: 'Shackleton Port', image: 'stations/moon-day',
    alt: 'Fuel tanks and gantries above the lunar surface',
    title: 'Get paid both ways.',
    story: 'Unload the machinery, settle the crew’s wages and check the price of metals. A full hold on the way back to Earth might pay for a faster drive.',
  },
  {
    world: 'Mars', port: 'Phobos Yard', image: 'grounds/phobos-yard-wide-small',
    alt: 'The red disk of Mars beyond the yard’s glass roof',
    title: 'How much is a day worth?',
    story: 'A slower burn saves fuel, but your crew eats and draws wages every day. Plot a course to Ceres and decide how long you can afford to spend beyond the patrol line.',
  },
  {
    world: 'Ceres', port: 'Occator Exchange', image: 'rooms/frontier-claims-small',
    alt: 'A holographic survey of asteroids at the claims office',
    title: 'Put your name on a rock.',
    story: 'Buy a claim, send your shuttle out to drill and find a market for the ore. For once, the cargo coming through the airlock is yours from the start.',
  },
];

export default function Home() {
  const [stop, setStop] = createSignal(0);
  const here = () => ports[stop()];

  return (
    <main class="vm-home">
      <Title>Void Mogul · A space trading game</Title>
      <section class="vm-sky" aria-label="Void Mogul">
        <img class="vm-highport" src="/highport.webp" alt="" fetchpriority="high" />
        <div class="vm-launch">
          <img class="vm-star" src="/void-mogul.svg" alt="" />
          <h1><img src="/void-mogul-type.svg" alt="Void Mogul" /></h1>
          <p>The Moon pays the bills. <span>The Belt makes fortunes.</span></p>
          <a class="vm-play" href={paths.uncharted()}>
            Play Uncharted <Glyph name="right" size={22} />
          </a>
        </div>
        <div class="vm-horizon">
          <span><Glyph name="orbit" /> Highport · Earth orbit</span>
          <a href="#voyage">The first voyage <Glyph name="down" /></a>
        </div>
      </section>

      <section id="voyage" class="vm-voyage" aria-labelledby="voyage-title">
        <p class="vm-kicker">Uncharted</p>
        <h2 id="voyage-title">From Earth to the Belt</h2>
        <div class="vm-route" role="group" aria-label="Preview a port">
          <For each={ports}>
            {(port, i) => (
              <button type="button" aria-pressed={i() === stop() ? 'true' : 'false'} onClick={() => setStop(i())}>
                {port.world}
              </button>
            )}
          </For>
        </div>
        <div class="vm-stop" aria-live="polite">
          <img src={`/uncharted/${here().image}.webp`} alt={here().alt} loading="lazy" />
          <div>
            <p class="vm-kicker">{here().port}</p>
            <h3>{here().title}</h3>
            <p>{here().story}</p>
            <a href={paths.uncharted()}>Take command of {magpie.name} <Glyph name="right" /></a>
          </div>
        </div>
      </section>
    </main>
  );
}
