import { Link, Title } from '@solidjs/meta';
import { onSettled } from 'solid-js';

import { createArrival } from '~/components/home/arrival';
import { ALONE, EARLY, FIRST, LOCKED, mayFilm } from '~/components/home/film/motion';
import { UPRIGHT } from '~/components/home/highport/plate';
import { HighportDock } from '~/components/home/HighportDock';
import { readyToLaunch } from '~/components/home/launch';
import { Loader } from '~/components/home/Loader';
import { Star, Wordmark } from '~/components/home/Masthead';
import { Voyage } from '~/components/home/Voyage';
import { Greeting } from '~/components/uncharted/Greeting';
import { Glyph } from '~/components/ui/icons';
import { paths } from '~/router';
import '../home.css';

export default function Home() {
  let curtain!: HTMLDivElement, cover!: HTMLDivElement;
  const arrival = createArrival();
  onSettled(() => {
    const stop = readyToLaunch(paths.uncharted(), cover, arrival.open);
    return () => {
      stop();
      arrival.release();
      document.documentElement.classList.remove(LOCKED, FIRST, ALONE);
    };
  });
  return (
    <main ref={(main) => mayFilm() && main.classList.add('vm-filming')} class="vm-home">
      <script>{EARLY}</script>
      <Title>Void Mogul · A space trading game</Title>
      {/* The first screen has the line to itself: with these in its head, the server lets the scripts wait. */}
      <Link rel="preload" as="image" href="/highport-phone.webp" media={UPRIGHT} fetchpriority="high" />
      <Link rel="preload" as="image" href="/highport-sky-phone.webp" media={UPRIGHT} fetchpriority="high" />
      <Link rel="preload" as="image" href="/highport.webp" media={`not all and ${UPRIGHT}`} fetchpriority="high" />
      <section class="vm-sky" aria-label="Void Mogul">
        <div ref={curtain} class="vm-curtain">
          <i class="vm-above" aria-hidden="true" />
          <HighportDock arrival={arrival} />
          <i class="vm-below" aria-hidden="true" />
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
      <Voyage curtain={() => curtain} arrival={arrival} />
      <Loader arrival={arrival} />
      <div ref={cover} class="uc-boot vm-cover" aria-hidden="true">
        <Greeting later />
      </div>
    </main>
  );
}
