/** Longest the pieces may keep the page to themselves, in ms. A tap answered within three frames feels answered at once. */
const TURN_MS = 12;
/** Lets the page breathe between two pieces of work. */
export const nextTurn = () => new Promise<void>((go) => setTimeout(go));

/** Does a piece of work in turns with whatever the page has to do. Nobody waits for a page that is not on screen. */
export async function inTurns(work: Generator<void>, stopped: () => boolean) {
  let from = performance.now();
  while (!work.next().done) {
    if (stopped()) return;
    if (document.hidden || performance.now() - from < TURN_MS) continue;
    await nextTurn();
    from = performance.now();
  }
}

/** The next picture is on the screen. */
export const drawn = () =>
  document.hidden
    ? Promise.resolve()
    : new Promise<void>((go) => {
        // A page can be hidden while it waits, and then no frame comes.
        const late = setTimeout(go, 400);
        requestAnimationFrame(() => {
          clearTimeout(late);
          setTimeout(go);
        });
      });

/** A phone or a tablet: it runs on its battery, and gets warm in the hand. */
export const handheld = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

/** Whether something lies over a picture nearly everywhere, so that nobody sees it move. */
export function covered(picture: HTMLElement) {
  const { left, top, width, height } = picture.getBoundingClientRect();
  return [
    [0.5, 0.3],
    [0.2, 0.5],
    [0.8, 0.5],
    [0.5, 0.7],
  ].every(([x, y]) => !(document.elementFromPoint(left + width * x, top + height * y) instanceof HTMLCanvasElement));
}
