import { Title } from '@solidjs/meta';
import { Show, createSignal, onSettled } from 'solid-js';
import { FleetCommand } from '~/components/command/FleetCommand';

export default function Command() {
  // Initialize the simulation and its canvas together, once in the browser.
  const [ready, setReady] = createSignal(false);
  onSettled(() => {
    setReady(true);
  });
  return (
    <>
      <Title>Nightwatch · Fleet command · Void Mogul</Title>
      <Show
        when={ready()}
        fallback={
          <main class="fleet-command">
            <p role="status">Preparing Nightwatch…</p>
          </main>
        }
      >
        <FleetCommand />
      </Show>
    </>
  );
}
