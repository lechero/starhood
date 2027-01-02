import { For, Show, createEffect, createSignal, onSettled } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { airFilm, airPicture } from '~/engine/cac/picture';
import type { FlightCamera, Label, Picture } from '~/engine/cac/camera/scene';
import { boxOf } from '~/engine/cac/camera/labels';
import type { CameraId, ShotId } from '~/engine/cac/camera/shots';
import { metresPerSecond } from '~/engine/vessel-battle';
import type { CacDesk } from './desk';

const cameras: readonly { id: CameraId; name: string; says: string }[] = [
  { id: 'Auto', name: 'Auto', says: 'Cut to what matters next' },
  { id: 'Beside', name: 'Beside', says: 'Beside the flight in hand' },
  { id: 'Gun', name: 'Gun', says: 'Over her nose, at whom she is after' },
  { id: 'Target', name: 'Target', says: 'From beside the one she is after' },
  { id: 'Deck', name: 'Deck', says: 'The carrier, with every launch and landing' },
];
const shotNames: Record<ShotId, string> = {
  Beside: 'Beside her',
  Lead: 'Ahead of her',
  Gun: 'Gun camera',
  Target: 'From the target',
  Bay: 'Weapons bay',
  Launch: 'Launch',
  Landing: 'Landing',
  Deck: 'Carrier',
  Wreck: 'Lost',
};
const narrow = '(max-width:900px)';

/** Whether the camera is open, how large it is and which one is chosen. A phone has a tab for it, and a desktop a corner. */
export function createFilm(tab: () => string) {
  const query = typeof matchMedia === 'undefined' ? undefined : matchMedia(narrow);
  const [phone, setPhone] = createSignal(query?.matches ?? false);
  const [open, setOpen] = createSignal(true);
  const [full, setFull] = createSignal(false);
  const [camera, setCamera] = createSignal<CameraId>('Auto');
  onSettled(() => {
    const turn = (event: MediaQueryListEvent) => setPhone(event.matches);
    query?.addEventListener('change', turn);
    return () => query?.removeEventListener('change', turn);
  });
  const shown = () => (phone() ? tab() === 'Camera' : open());
  return {
    phone,
    camera,
    setCamera,
    shown,
    size: () => (!shown() ? 'off' : full() ? 'full' : 'small'),
    grow: (large: boolean) => {
      setFull(large);
    },
    show: (on: boolean) => {
      setOpen(on);
      if (!on) setFull(false);
    },
    /** Steps back from the full stage. Says whether there was anything to step back from. */
    back() {
      if (!shown() || !full()) return false;
      setFull(false);
      return true;
    },
  };
}
export type Film = ReturnType<typeof createFilm>;

/** The live picture from a camera beside the flight in hand, in a corner of the plot or over the whole stage. */
export function CameraWindow(props: { desk: CacDesk; film: Film }) {
  // A phone that is short of memory takes the picture away. It comes back on a new canvas, but not for ever.
  const [turn, setTurn] = createSignal(1);
  return (
    <Show
      when={props.film.shown() && turn()}
      keyed
      fallback={
        <Show when={!props.film.phone()}>
          <button class="cac-camera-open" data-over-plot="" onClick={() => props.film.show(true)}>
            <Glyph name="camera" size={17} /> Camera
          </button>
        </Show>
      }
    >
      {(turn) => (
        <Stage
          desk={props.desk}
          film={props.film}
          again={() => {
            if (turn < 4) setTurn(turn + 1);
            return turn < 4;
          }}
        />
      )}
    </Show>
  );
}

type Facts = Pick<Picture, 'weapon'> & {
  shot: string;
  kill: boolean;
  name: string;
  speed?: string;
  target?: string;
  range?: string;
  nearer: boolean;
};
const small = 1000 / 31;

function Stage(props: { desk: CacDesk; film: Film; again: () => boolean }) {
  let canvas!: HTMLCanvasElement, marks!: HTMLDivElement, foot!: HTMLDivElement;
  const [state, setState] = createSignal<'coming' | 'live' | 'none'>('coming');
  const [facts, setFacts] = createSignal<Facts>();
  let wake = () => {};

  // Names on the picture move with every frame, so they are no signals.
  const pool: HTMLElement[] = [];
  /** Where the facts begin, in pixels from the top. A name does not go through them. */
  let floor = Infinity;
  function name(labels: readonly Label[], width: number, height: number) {
    while (pool.length < labels.length) {
      const mark = document.createElement('i');
      const words = document.createElement('span');
      words.append('');
      mark.append(document.createElement('b'), words);
      marks.append(mark);
      pool.push(mark);
    }
    pool.forEach((mark, i) => {
      const label = labels[i];
      mark.hidden = !label;
      if (!label) return;
      const { x, y, size, kind, target } = label,
        { from, top } = label.words;
      mark.dataset.kind = kind;
      (mark.lastElementChild as HTMLElement).hidden = top + 15 > floor;
      mark.dataset.target = target ? 'yes' : 'no';
      mark.style.transform = `translate(${(x * width).toFixed(1)}px,${(y * height).toFixed(1)}px)`;
      mark.style.setProperty('--box', boxOf(size, height).toFixed(0) + 'px');
      mark.style.setProperty('--words', `${(from - x * width).toFixed(0)}px ${(top - y * height).toFixed(0)}px`);
      const words = `${label.name} · ${props.desk.distance(label.metres)}`;
      // Only the letters change. A new text node would have a phone style the whole page again.
      const text = mark.lastElementChild!.firstChild as Text;
      if (text.data !== words) text.data = words;
    });
  }

  onSettled(() => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches,
      phone = matchMedia(narrow).matches || navigator.maxTouchPoints > 1;
    let scene: FlightCamera | undefined,
      gone = false,
      frame = 0,
      last = 0,
      ran = false,
      told = 0,
      slow = 0,
      size: [number, number] = [canvas.clientWidth, canvas.clientHeight];
    const paint = (now: number) => {
      frame = 0;
      if (!scene || document.hidden) return;
      const { desk, film } = props;
      // A corner is good with thirty pictures a second, and so is a phone that is short of breath.
      const gap = film.size() === 'full' && slow < 11 ? 0 : small;
      if (now - last < gap - 1) return wake();
      const running = desk.controls().running(),
        // Also with few pictures a second the camera keeps up with the battle.
        dt = running && ran ? Math.min(1, (now - last) / 1000) : 0;
      ran = running;
      last = now;
      const game = desk.game(),
        air = airPicture(game);
      scene.resize(size[0], size[1]);
      const began = performance.now();
      const picture = scene.draw({
        air,
        film: airFilm(game),
        camera: film.camera(),
        flight: desk.flight()?.id,
        mark: desk.track()?.id,
        dt,
        calm,
      });
      slow += (performance.now() - began - slow) * 0.05;
      const { take, labels, ready, moving } = picture;
      if (ready) setState('live');
      name(
        film.size() === 'full' ? labels : labels.filter((l) => l.target || l.kind === 'theirs').slice(0, 2),
        ...size,
      );
      if (now - told > 200 || take.fresh) {
        told = now;
        const { hero, target, cut, middle } = take,
          lost = cut.why === 'Loss';
        setFacts({
          shot: shotNames[cut.shot],
          kill: cut.why === 'Kill',
          name: take.deck && cut.shot === 'Deck' ? air.carrier.name : (hero?.name ?? air.carrier.name),
          speed: hero && !lost && cut.shot !== 'Deck' ? metresPerSecond(Math.hypot(...hero.velocity)) : undefined,
          target: lost ? undefined : target?.name,
          range:
            hero && target && !lost ? desk.distance(Math.hypot(...target.at.map((v, i) => v - hero.at[i]))) : undefined,
          weapon: lost || take.deck ? undefined : picture.weapon,
          nearer: labels.some((l) => l.short) || (!!target && target !== middle && take.away(target).short),
        });
      }
      // While the clock is held and nothing moves, the camera costs nothing.
      if (running || (moving && state() !== 'live')) wake();
    };
    wake = () => {
      frame ||= requestAnimationFrame(paint);
    };
    const observer = new ResizeObserver(() => {
      size = [canvas.clientWidth, canvas.clientHeight];
      // Above the words in it there is only shade.
      floor = foot.offsetTop + parseFloat(getComputedStyle(foot).paddingTop);
      last = 0;
      wake();
    });
    observer.observe(canvas);
    observer.observe(foot);
    const seen = () => wake();
    document.addEventListener('visibilitychange', seen);
    const lost = () => {
      if (gone || props.again()) return;
      scene?.dispose();
      scene = undefined;
      setState('none');
    };
    canvas.addEventListener('webglcontextlost', lost);
    // The scene is a large piece of code, and only this window needs it.
    import('~/engine/cac/camera/scene').then(
      ({ flightCamera }) => {
        if (gone) return;
        try {
          scene = flightCamera(canvas, () => wake(), { phone });
          wake();
        } catch {
          setState('none');
        }
      },
      () => {
        if (!gone) setState('none');
      },
    );
    return () => {
      gone = true;
      wake = () => {};
      observer.disconnect();
      document.removeEventListener('visibilitychange', seen);
      canvas.removeEventListener('webglcontextlost', lost);
      cancelAnimationFrame(frame);
      scene?.dispose();
    };
  });
  createEffect(
    () => [
      props.desk.air(),
      props.desk.flight(),
      props.desk.track(),
      props.desk.controls().running(),
      props.film.camera(),
      props.film.size(),
    ],
    () => wake(),
  );

  const full = () => props.film.size() === 'full';
  return (
    <section
      class="cac-camera"
      data-over-plot=""
      data-state={state()}
      aria-label="Flight camera"
      onKeyDown={(event) => {
        // Left and right go through the cameras while one of them has the focus.
        const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
        const button = event.target instanceof HTMLElement && event.target.closest<HTMLElement>('.cac-cameras button');
        if (!step || !button) return;
        event.stopPropagation();
        const other = (step > 0 ? button.nextElementSibling : button.previousElementSibling) as HTMLElement | null;
        other?.focus();
        other?.click();
      }}
    >
      <canvas ref={canvas} aria-hidden="true" onClick={() => props.film.grow(!full())} />
      <div class="cac-marks" ref={marks} aria-hidden="true" />
      <Show when={state() !== 'live'}>
        <p class="cac-camera-wait" role="status">
          {state() === 'none' ? 'This device cannot show the camera.' : 'The camera is coming up.'}
        </p>
      </Show>
      <div class="cac-camera-top">
        <strong data-kill={facts()?.kill ? 'yes' : 'no'}>{facts()?.kill ? 'Kill' : (facts()?.shot ?? 'Camera')}</strong>
        <Show when={full()}>
          <select
            aria-label="Flight in the picture"
            value={props.desk.flight()?.id ?? ''}
            onChange={(event) => props.desk.choose(event.currentTarget.value || undefined)}
          >
            <option value="">Whole wing</option>
            <For each={props.desk.air().flights} keyed={false}>
              {(flight) => (
                <option value={flight().id} selected={flight().id === props.desk.flight()?.id}>
                  {flight().name}
                </option>
              )}
            </For>
          </select>
        </Show>
        <button aria-label={full() ? 'Back to the plot' : 'Fill the stage'} onClick={() => props.film.grow(!full())}>
          <Glyph name={full() ? 'collapse' : 'expand'} size={17} />
        </button>
        <Show when={!props.film.phone()}>
          <button aria-label="Close the camera" onClick={() => props.film.show(false)}>
            <Glyph name="close" size={17} />
          </button>
        </Show>
      </div>
      <div class="cac-camera-foot" ref={foot}>
        <Show when={facts()}>
          {(now) => (
            <p>
              <strong>{now().name}</strong>
              <Show when={now().speed}>
                <span>{now().speed}</span>
              </Show>
              <Show when={now().target}>
                <span data-target="yes">
                  {now().target} · {now().range}
                </span>
              </Show>
              <Show when={now().weapon}>
                <span>{now().weapon}</span>
              </Show>
              <Show when={now().nearer}>
                <small>Far craft are drawn nearer. Ranges are real.</small>
              </Show>
            </p>
          )}
        </Show>
        <div class="cac-cameras" role="group" aria-label="Camera">
          <For each={cameras}>
            {({ id, name, says }) => (
              <button
                title={says}
                aria-pressed={props.film.camera() === id ? 'true' : 'false'}
                onClick={() => props.film.setCamera(id)}
              >
                {name}
              </button>
            )}
          </For>
        </div>
      </div>
      <Show when={full()}>
        <button class="cac-camera-plot" aria-label="Back to the plot" onClick={() => props.film.grow(false)} />
      </Show>
    </section>
  );
}
