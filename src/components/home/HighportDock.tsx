import { createSignal, onSettled } from 'solid-js';

import type { Arrival } from './arrival';
import { LEAVING } from './launch';
import type { Dock } from './highport/dock-scene';
import { UPRIGHT } from './highport/plate';

/** The Highport painting, and over it the same dock at work. The still one
 * stands until the scene is ready, and stays for anyone who asked for less motion. */
export function HighportDock(props: { arrival: Arrival }) {
  let still!: HTMLImageElement, canvas!: HTMLCanvasElement;
  const [live, setLive] = createSignal(false);

  onSettled(() => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    let dock: Dock | undefined,
      asked = false,
      gone = false,
      near = true;
    const run = () => dock?.run(near && !document.hidden && !calm.matches);
    const load = () => {
      if (calm.matches) setLive(false);
      if (asked || calm.matches) return run();
      asked = true;
      import('./highport/dock-scene')
        .then(({ createDock }) =>
          createDock(canvas, {
            focus: () => {
              const [x, y] = getComputedStyle(still)
                .objectPosition.split(' ')
                .map((v) => parseFloat(v) / 100);
              return { x, y };
            },
            onHere: props.arrival.clear,
            onReady: () => {
              setLive(true);
              props.arrival.done('dock');
            },
            onLost: () => {
              setLive(false);
              props.arrival.done('dock');
            },
          }),
        )
        .then((made) => {
          if (gone) return made.dispose();
          dock = made;
          props.arrival.dock = made;
          if (import.meta.env.DEV) Object.assign(window, { highport: made });
          run();
          // Further down the page nobody sees it, and it does not run.
          if (!near || document.hidden) props.arrival.done('dock');
        })
        // No WebGL, or no picture: the painting is still there.
        .catch((error) => {
          setLive(false);
          props.arrival.done('dock');
          if (import.meta.env.DEV) console.warn('The dock scene did not start', error);
        });
    };
    const watch = new IntersectionObserver(([entry]) => {
      near = entry.isIntersecting;
      run();
    });
    const lean = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') dock?.lean((event.clientX / window.innerWidth) * 2 - 1);
    };
    watch.observe(canvas);
    const rest = () => dock?.run(false);
    document.addEventListener('visibilitychange', run);
    window.addEventListener(LEAVING, rest);
    window.addEventListener('pointermove', lean, { passive: true });
    calm.addEventListener('change', load);
    load();
    return () => {
      gone = true;
      watch.disconnect();
      document.removeEventListener('visibilitychange', run);
      window.removeEventListener(LEAVING, rest);
      window.removeEventListener('pointermove', lean);
      calm.removeEventListener('change', load);
      props.arrival.dock = undefined;
      dock?.dispose();
    };
  });

  return (
    <div class="vm-highport" aria-hidden="true">
      <picture>
        <source media={UPRIGHT} srcset="/highport-phone.webp" />
        <img ref={still} src="/highport.webp" alt="" fetchpriority="high" />
      </picture>
      <canvas ref={canvas} class={{ 'vm-live': live() }} />
    </div>
  );
}
