import { Title } from '@solidjs/meta';
import { Show, createSignal, onSettled } from 'solid-js';
import { Game } from '~/components/game/Game';

export default function GamePage() {
  // Mount the HUD alongside the local checkpoint and WebGL canvas.
  const [mounted, setMounted] = createSignal(false);
  onSettled(() => {
    setMounted(true);
  });
  return (
    <>
      <Title>Void Mogul · Courier</Title>
      <Show
        when={mounted()}
        fallback={
          <main class="gm">
            <p class="gm-standby" role="status">
              Launching Aurora…
            </p>
          </main>
        }
      >
        <Game />
      </Show>
    </>
  );
}
