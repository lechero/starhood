import { Title } from '@solidjs/meta';

import { HighportDock } from '~/components/home/HighportDock';
import { Star, Wordmark } from '~/components/home/Masthead';
import { Voyage } from '~/components/home/Voyage';
import { Glyph } from '~/components/ui/icons';
import { paths } from '~/router';
import '../home.css';

export default function Home() {
  return (
    <main class="vm-home">
      <Title>Void Mogul · A space trading game</Title>
      <section class="vm-sky" aria-label="Void Mogul">
        <HighportDock />
        <div class="vm-launch">
          <Star />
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
          <a href="#voyage">
            The first voyage <Glyph name="down" />
          </a>
        </div>
      </section>
      <Voyage />
    </main>
  );
}
