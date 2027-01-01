import { LEAVING } from '../launch';
import type { Arrival } from '../arrival';
import type { Film } from './film-scene';
import {
  beatAt,
  FADED,
  follow,
  homeward,
  LAST,
  outsetIn,
  OVER,
  paced,
  sayDelay,
  sayDistance,
  smooth,
  type Anchor,
} from './flight-plan';
import { chapters, labels } from './chapters';
import { fetchStores } from './stores';

/** The outer world of the badge, from its star, in units of the artwork. */
const GRAIN = { x: 74.2, y: -67.3 };
const STAR = { x: 122 / 244, y: 86 / 172 };
/** Where the courier on the flight bar is, from port to port. */
const LEGS = [
  [3, 0],
  [4.15, 1],
  [5, 1],
  [6.15, 2],
  [7, 2],
  [8.1, 3],
] as const;

/** How stiff the spring between the scrollbar and the film is. The film is about 2 / STIFF seconds behind. */
const STIFF = 13;

export interface Reel {
  canvas: HTMLCanvasElement;
  curtain: HTMLElement;
  chapters: HTMLElement[];
  finale: HTMLElement;
  bar: HTMLElement;
  labels: HTMLElement[];
  /** What the page still waits for. */
  arrival: Arrival;
  /** Film loading failed, or the machine lost it. */
  onFail: () => void;
}

/** Winds the film with the page: reads the scrollbar, and sets the picture and the words to it. */
export function wind(reel: Reel) {
  const root = reel.curtain.parentElement!.parentElement!;
  // The texts themselves: a new one in its place would have the browser look over the whole page.
  const distance = reel.bar.querySelector('[data-distance]')!.firstChild as Text,
    delay = reel.bar.querySelector('[data-delay]')!.firstChild as Text,
    stops = [...reel.bar.querySelectorAll('a[href^="#"]')],
    star = reel.finale.querySelector('.vm-star')!,
    berth = reel.finale.querySelector('.vm-berth')!,
    play = reel.finale.querySelector('.vm-play')!;
  let film: Film | undefined,
    asked = false,
    gone = false,
    leaving = false,
    // Every shot has been drawn once, and now it may be seen.
    ready = false,
    frame = 0,
    last = 0,
    anchors: Anchor[] = [],
    beat = -1,
    boxed = -1,
    speed = 0,
    stop = -1,
    // Where the film has her when she comes out of the dock.
    outset = outsetIn(1, 1);

  // Everything that moves on its own gets its own values. One on the whole chapter would have the
  // browser work out every word in it again for every picture, and a phone has no time for that.
  const pages = reel.chapters.map((chapter) => {
    const part = (name: string) => chapter.querySelector<HTMLElement>(name)!;
    return {
      chapter,
      shade: part('.vm-shade'),
      view: part('.vm-view'),
      story: part('.vm-story'),
      kicker: part('.vm-kicker'),
      tale: part('.vm-tale'),
      words: [...chapter.querySelectorAll<HTMLElement>('.vm-word')],
    };
  });
  const highport = reel.curtain.querySelector<HTMLElement>('.vm-highport')!;
  const lifted = [
    reel.curtain,
    ...reel.curtain.querySelectorAll<HTMLElement>('.vm-highport, .vm-horizon, .vm-star, .vm-launch > *, .vm-letter'),
  ];
  const sailed = reel.bar.querySelector<HTMLElement>('.vm-sailed')!,
    courier = reel.bar.querySelector<HTMLElement>('.vm-courier')!,
    plume = reel.bar.querySelector<SVGElement>('.vm-plume')!;
  const part = (x: number) => Math.min(1, Math.max(0, x));

  // Styles are only written when they change.
  const written = new Map<HTMLElement | SVGElement, Record<string, string>>();
  const put = (element: HTMLElement | SVGElement, name: string, value: number | string) => {
    const known = written.get(element) ?? {};
    written.set(element, known);
    const text = typeof value === 'number' ? value.toFixed(4) : value;
    if (known[name] === text) return;
    known[name] = text;
    element.style.setProperty(name, text);
  };

  function measure() {
    const top = (element: Element) => element.getBoundingClientRect().top + window.scrollY;
    // The window as it is without the bars of a phone's browser. Those come and go, and the film must not jump.
    const view = reel.canvas.clientHeight || window.innerHeight,
      hero = reel.curtain.parentElement!;
    const next: Anchor[] = [
      [0, 0],
      [Math.max(1, hero.offsetHeight - view), 1],
    ];
    reel.chapters.forEach((chapter, i) => {
      const y = top(chapter);
      next.push([y, chapters[i].beat], [y + chapter.offsetHeight - view, chapters[i].beat + 1]);
    });
    const end = top(reel.finale) + reel.finale.offsetHeight - view;
    // First the badge comes together, then she comes in. She lies still for a moment before the page ends.
    next.push([top(reel.finale) + (end - top(reel.finale)) * 0.44, 10], [end - view * 0.3, LAST]);
    boxed = -1;
    anchors = paced(next);
    outset = outsetIn(reel.canvas.clientWidth || window.innerWidth, view);
    film?.resize();
    wake();
  }

  function words(moment: number) {
    const lift = smooth(0, 1, beat) * 0.5 + part(beat) * 0.5;
    for (const piece of lifted) put(piece, '--lift', lift);
    // The dock fades away round her while the film has her in the same place. Without the film she stays where she is.
    const shown = film && ready;
    put(highport, 'opacity', shown ? 1 - smooth(OVER + 0.01, FADED, beat) : 1);
    highport.classList.toggle('vm-gone', !!shown && beat >= FADED);
    if (shown && beat > 0 && beat < FADED) film!.stow(reel.arrival.dock?.deck());
    reel.arrival.dock?.depart(moment, shown && beat > 0 ? { beat, ...outset } : undefined);
    reel.curtain.classList.toggle('vm-lifting', beat > 0 && beat <= 0.45);
    reel.curtain.classList.toggle('vm-away', beat > 0.45);
    reel.curtain.classList.toggle('vm-gone', beat > 1.02);
    pages.forEach(({ chapter, shade, view, story, kicker, tale, words }, i) => {
      const from = chapters[i].beat;
      const on = smooth(from - 0.22, from + 0.2, beat),
        off = smooth(from + 0.88, from + 1.06, beat);
      chapter.classList.toggle('vm-here', on > 0.3 && off < 0.6);
      // What moves lies on a sheet of its own for as long as it does.
      chapter.classList.toggle('vm-moving', (on > 0 && on < 1) || (off > 0 && off < 1));
      put(shade, 'opacity', part(on * 1.6 - 0.4) * (1 - off));
      put(kicker, '--k', part(on * 2.4 - 0.2));
      words.forEach((word, n) => put(word, '--k', part(on * 2.6 - n * 0.2 - 0.3)));
      put(tale, '--k', part(on * 2.4 - 1.2));
      put(view, '--open', part(on * 2 - 0.7));
      put(view, '--part', on && off < 1 ? part(beat - from) : 0);
      for (const piece of [view, story]) {
        put(piece, 'opacity', 1 - off);
        put(piece, 'translate', `0 ${(off * -9).toFixed(3)}svh`);
      }
    });
    const at = follow(LEGS, beat);
    put(sailed, 'transform', `scaleX(${(at / 3).toFixed(4)})`);
    put(courier, 'transform', `translateX(${(at * 100).toFixed(2)}%)`);
    put(plume, '--burn', Math.min(1, 4 * Math.abs(at - Math.round(at))));
    reel.bar.classList.toggle('vm-turned', at % 1 > 0.5);
    reel.bar.classList.toggle('vm-shown', beat > 1.5 && beat < 9.3);
    const km = homeward(beat);
    const said = sayDistance(km),
      late = sayDelay(km);
    if (distance.data !== said) distance.data = said;
    if (delay.data !== late) delay.data = late;
    const now = Math.round(at);
    if (now !== stop) {
      stop = now;
      stops.forEach((link, i) =>
        i === now ? link.setAttribute('aria-current', 'step') : link.removeAttribute('aria-current'),
      );
    }
    reel.finale.classList.toggle('vm-landed', beat > 9.8);
  }

  /** Where the last picture has its badge, and room for the ship. */
  function setStage(above = 0) {
    const box = star.getBoundingClientRect(),
      room = berth.getBoundingClientRect(),
      x = reel.canvas.clientWidth / 2,
      y = reel.canvas.clientHeight / 2 + above;
    film?.stage({
      star: {
        x: box.left + box.width * STAR.x - x,
        y: box.top + box.height * STAR.y - y,
        scale: box.width / 244,
      },
      berth: {
        x: room.left + room.width / 2 - x,
        y: room.top + room.height / 2 - y,
        wide: room.width,
        high: room.height,
      },
    });
  }

  function badge() {
    if (!film) return;
    if (beat > 9.4 && boxed !== window.scrollY) {
      boxed = window.scrollY;
      setStage();
    }
    const show = smooth(9.04, 9.26, beat) * (1 - smooth(9.93, 9.99, beat));
    if (!show) return film.orbits(0, 0, 1, 0, 1);
    // From one grain of the Belt back to the whole badge.
    const box = star.getBoundingClientRect(),
      small = box.width / 244,
      e = smooth(9, 9.9, beat),
      scale = small * 90 ** (1 - e);
    const rock = film.claim();
    const home = { x: box.left + box.width * STAR.x, y: box.top + box.height * STAR.y };
    const x = rock.x + (home.x + GRAIN.x * small - rock.x) * e * e,
      y = rock.y + (home.y + GRAIN.y * small - rock.y) * e * e;
    film.orbits(x - GRAIN.x * scale, y - GRAIN.y * scale, scale, show, smooth(9.02, 9.72, beat));
  }

  function pointAt() {
    const on = smooth(2.36, 2.48, beat) * (1 - smooth(2.86, 2.96, beat));
    reel.labels.forEach((label, i) => {
      put(label, '--seen', film ? smooth(i * 0.16, i * 0.16 + 0.5, on) : 0);
      if (!film || !on) return;
      const at = film.point(film.points[labels[i].at]);
      if (at) label.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)`;
    });
  }

  // Slow frames make the picture coarser, unless that turns out not to help.
  let frames = 0,
    spent = 0,
    before = 0,
    grade = 1,
    settled = false;
  function pace(ms: number) {
    if (settled || ms > 160 || !film) return;
    spent += ms;
    if (++frames < 40) return;
    const mean = spent / frames;
    frames = spent = 0;
    if (before && mean > before * 0.9) {
      grade = Math.min(1, grade / 0.62);
      settled = true;
    } else if (mean > 25 && grade > 0.3) {
      before = mean;
      grade *= 0.62;
    } else {
      before = 0;
      return;
    }
    film.grade(grade);
  }

  function tick(now: number) {
    frame = 0;
    if (gone) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    if (last) pace(now - last);
    last = now;
    const wanted = beatAt(anchors, window.scrollY);
    // The film hangs from the scrollbar by a spring: it sets off and comes to rest without a jolt.
    if (beat < 0) beat = wanted;
    else {
      const off = beat - wanted,
        pull = (speed + STIFF * off) * dt,
        left = Math.exp(-STIFF * dt);
      beat = wanted + (off + pull) * left;
      speed = (speed - STIFF * pull) * left;
    }
    if (Math.abs(wanted - beat) < 0.0003 && Math.abs(speed) < 0.004) {
      beat = wanted;
      speed = 0;
    }
    words(now);
    const seen = beat > 0.015;
    if (film && ready) {
      put(reel.canvas, '--seen', smooth(0.015, 0.2, beat));
      if (seen) {
        badge();
        film.frame(beat, dt);
        pointAt();
      }
    }
    if ((seen && film && ready) || beat !== wanted) frame = requestAnimationFrame(tick);
    else last = 0;
  }
  function wake() {
    if (!frame && !gone && !document.hidden) frame = requestAnimationFrame(tick);
  }

  /** The photographs of the chapters, which would otherwise wait until they are nearly in view. */
  async function pictures() {
    // A phone shows the words alone.
    const all = [...root.querySelectorAll<HTMLImageElement>('.vm-view')].filter(
      (picture) => getComputedStyle(picture).display !== 'none',
    );
    for (const picture of all) picture.loading = 'eager';
    await Promise.allSettled(all.map((picture) => picture.decode()));
  }

  async function load() {
    if (asked || gone || leaving) return;
    asked = true;
    const { arrival } = reel,
      stopped = () => gone || leaving;
    try {
      const small = Math.min(window.screen.width, window.screen.height) < 700,
        few = (navigator.hardwareConcurrency ?? 8) <= 4,
        light = small || few;
      // The dock's own files go first. Then all of the film is sent for at once, and put together when the dock moves.
      await arrival.free;
      if (stopped()) return void (asked = false);
      const stores = fetchStores(light, arrival.done),
        code = import('./film-scene');
      void pictures().then(() => arrival.done('pictures'));
      const { createFilm } = await code;
      arrival.done('code');
      await arrival.alive;
      if (stopped()) return void (asked = false);
      const made = await createFilm(reel.canvas, { light, stores, stopped, onLost: reel.onFail });
      film = made;
      await Promise.race([made.dressed, arrival.open]);
      // Not under somebody who scrolls already, because the line was too slow to wait for.
      if (!arrival.isOpen()) {
        setStage(reel.finale.querySelector('.vm-badge')!.getBoundingClientRect().top);
        await made.rehearse();
        boxed = -1;
      }
      if (gone) return;
      ready = true;
      if (import.meta.env.DEV) Object.assign(window, { film: made, beatOf: (y: number) => beatAt(anchors, y) });
      measure();
      // In the middle of the page it would be there from one moment to the next.
      if (window.scrollY > 0) reel.canvas.animate([{ opacity: 0 }, {}], { duration: 700, easing: 'ease-out' });
      arrival.done('film');
    } catch (error) {
      if (stopped()) {
        film = undefined;
        return void (asked = false);
      }
      if (import.meta.env.DEV) console.warn('The film did not start', error);
      reel.onFail();
    }
  }

  const onScroll = () => {
    void load();
    wake();
  };
  const onLean = (event: PointerEvent) => {
    if (event.pointerType === 'mouse')
      film?.lean((event.clientX / window.innerWidth) * 2 - 1, (event.clientY / window.innerHeight) * 2 - 1);
  };
  // The keyboard can reach a part of the page whose shot is still to come: wind on to it.
  const onFocus = (event: FocusEvent) => {
    const to = event.target as Element;
    if (!to.matches(':focus-visible')) return;
    const i = reel.chapters.findIndex((chapter) => chapter.contains(to));
    if (i >= 0 && !reel.chapters[i].classList.contains('vm-here'))
      window.scrollTo(0, (anchors[2 + i * 2][0] + anchors[3 + i * 2][0]) / 2);
    else if (reel.finale.contains(to) && !reel.finale.classList.contains('vm-landed'))
      window.scrollTo(0, anchors[anchors.length - 1][0] + 2);
  };
  const onEager = (event: Event) => film?.eager(event.type === 'pointerenter' || event.type === 'focus');
  const EAGER = ['pointerenter', 'pointerleave', 'focus', 'blur'];
  for (const type of EAGER) play.addEventListener(type, onEager);
  const onHide = () => {
    last = 0;
    wake();
  };
  const sizes = new ResizeObserver(measure);
  sizes.observe(root);
  sizes.observe(reel.canvas);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', measure);
  window.addEventListener('pointermove', onLean, { passive: true });
  root.addEventListener('focusin', onFocus);
  document.addEventListener('visibilitychange', onHide);
  const rest = () => {
    leaving = true;
    reel.arrival.release();
    cancelAnimationFrame(frame);
    frame = 0;
  };
  // Back from the game, with the page as it was left.
  const back = (event: PageTransitionEvent) => {
    if (!event.persisted) return;
    leaving = false;
    void load();
    wake();
  };
  window.addEventListener(LEAVING, rest);
  window.addEventListener('pageshow', back);
  measure();
  void load();

  return {
    dispose() {
      gone = true;
      cancelAnimationFrame(frame);
      sizes.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', measure);
      window.removeEventListener('pointermove', onLean);
      root.removeEventListener('focusin', onFocus);
      for (const type of EAGER) play.removeEventListener(type, onEager);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener(LEAVING, rest);
      window.removeEventListener('pageshow', back);
      for (const [element, known] of written) for (const name in known) element.style.removeProperty(name);
      film?.dispose();
    },
  };
}
