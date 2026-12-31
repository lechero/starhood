import { Title } from '@solidjs/meta';
import { Show, createSignal, onSettled } from 'solid-js';

import { LivingSol } from '~/components/living/LivingSol';

export default function Living() {
  // The career, its saves and the canvas belong to the browser: mount them once there.
  const [ready, setReady] = createSignal(false);
  onSettled(() => {
    setReady(true);
  });
  return (
    <>
      <Title>The living Sol · Void Mogul</Title>
      <Show
        when={ready()}
        fallback={
          <main class="sh-viewer absolute inset-0 grid place-items-center">
            <p class="tabular text-xs tracking-widest text-subtle uppercase">Finding your career…</p>
          </main>
        }
      >
        <LivingSol />
      </Show>
    </>
  );
}
