/** Seconds until a lost picture is asked for again. After the last of them it waits for the line to come back. */
const waits = [1, 3, 7, 15, 30, 60];

/** What the care needs of the page and its clock. */
export interface PicturePage {
  addEventListener(type: string, listener: (event: Event) => void, capture?: boolean): void;
  removeEventListener(type: string, listener: (event: Event) => void, capture?: boolean): void;
  images: Iterable<HTMLImageElement>;
}

/** A picture can fail to arrive: a phone loses its signal, or the site is being renewed and is away for a few seconds.
    The game goes on without it, and the browser would keep a torn picture there until the page is loaded again.
    So a lost picture is hidden, with whatever is drawn under it in view, and asked for again until it comes. */
export function mindPictures(page: PicturePage = document, line: EventTarget = window) {
  const lost = new Map<HTMLImageElement, { src: string; tries: number; timer?: ReturnType<typeof setTimeout> }>();
  const forget = (img: HTMLImageElement) => {
    clearTimeout(lost.get(img)?.timer);
    lost.delete(img);
  };
  const ask = (img: HTMLImageElement) => {
    // Its card was closed, or it shows another picture by now.
    if (!img.isConnected || img.getAttribute('src') !== lost.get(img)?.src) return forget(img);
    img.setAttribute('src', lost.get(img)!.src);
  };
  const miss = (img: HTMLImageElement) => {
    const src = img.getAttribute('src');
    if (!src || src.startsWith('data:')) return;
    img.setAttribute('data-lost', '');
    const before = lost.get(img);
    const tries = before?.src === src ? before.tries + 1 : 0;
    clearTimeout(before?.timer);
    const wait = waits[tries];
    lost.set(img, { src, tries, timer: wait === undefined ? undefined : setTimeout(ask, wait * 1000, img) });
  };
  const failed = (event: Event) => {
    if ((event.target as Element)?.tagName === 'IMG') miss(event.target as HTMLImageElement);
  };
  const came = (event: Event) => {
    const img = event.target as HTMLImageElement;
    if (img?.tagName !== 'IMG') return;
    img.removeAttribute('data-lost');
    forget(img);
  };
  const back = () => {
    for (const [img, one] of lost) {
      clearTimeout(one.timer);
      one.tries = 0;
      ask(img);
    }
  };
  // Neither event bubbles. On the way down they pass here.
  page.addEventListener('error', failed, true);
  page.addEventListener('load', came, true);
  line.addEventListener('online', back);
  // The page came with pictures in it, and some may have failed before anybody listened.
  for (const img of page.images) if (img.complete && !img.naturalWidth) miss(img);
  return () => {
    page.removeEventListener('error', failed, true);
    page.removeEventListener('load', came, true);
    line.removeEventListener('online', back);
    for (const img of lost.keys()) forget(img);
  };
}
