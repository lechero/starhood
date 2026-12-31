import { Title } from '@solidjs/meta';
import { onSettled } from 'solid-js';

import { EARLY, mayFilm } from '~/components/home/film/motion';
import { HighportDock } from '~/components/home/HighportDock';
import { readyToLaunch } from '~/components/home/launch';
import { Star, Wordmark } from '~/components/home/Masthead';
import { Voyage } from '~/components/home/Voyage';
import { Greeting } from '~/components/uncharted/Greeting';
import { Glyph } from '~/components/ui/icons';
import { paths } from '~/router';
import '../home.css';

export default function Home() {
  let curtain!: HTMLDivElement, cover!: HTMLDivElement;
  onSettled(() => readyToLaunch(paths.uncharted(), cover));
  return (
    <main ref={(main) => mayFilm() && main.classList.add('vm-filming')} class="vm-home">
      <script>{EARLY}</script>
      <Title>Void Mogul · A space trading game</Title>
      <section class="vm-sky" aria-label="Void Mogul">
        <div ref={curtain} class="vm-curtain">
          <HighportDock />
          <div class="vm-launch">
            <Star id="vm-flash" />
            <Wordmark />
            <p>
              The Moon pays the bills. <span>The Belt makes fortunes.</span>
            </p>
            <div class="vm-go">
              <a class="vm-play" href={paths.uncharted()}>
                Play Uncharted <Glyph name="right" size={22} />
              </a>
            </div>
          </div>
          <div class="vm-horizon">
            <span>
              <Glyph name="orbit" /> Highport · Earth orbit
            </span>
            <a href="#earth">
              The first voyage <Glyph name="down" />
            </a>
          </div>
        </div>
      </section>
      <Voyage curtain={() => curtain} />
      <div ref={cover} class="uc-boot vm-cover" aria-hidden="true">
        <Greeting later />
      </div>
    </main>
  );
}
