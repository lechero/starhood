import { meetCaptain } from '~/lib/uncharted/captain';

// From the homepage to the ship: the game is fetched while the visitor looks
// round, and the tap is answered at once, before any of it has run.

/** Said once somebody is on the way to the game: the scenes here can rest. */
export const LEAVING = 'vm:leaving';

/** Puts the files of a page into the browser's store, without running any. */
async function fetchPage(address: string, stopped: () => boolean) {
  const quietly = (url: string) => fetch(url, { priority: 'low' }).then((answer) => answer.arrayBuffer());
  const sent = new DOMParser().parseFromString(await (await fetch(address, { priority: 'low' })).text(), 'text/html');
  const files = [
    ...[
      ...sent.querySelectorAll<HTMLLinkElement>('link[rel=stylesheet], link[rel=modulepreload], link[rel=later]'),
    ].map((link) => link.getAttribute('href')),
    ...[...sent.querySelectorAll('img')].map((picture) => picture.getAttribute('src')),
  ].filter(
    (url): url is string =>
      !!url && url.startsWith('/') && !document.querySelector(`link[href="${url}"], img[src="${url}"]`),
  );
  // A few at a time, so that the picture on this page never waits for them.
  const next = async (): Promise<void> => {
    const url = files.shift();
    if (!url || stopped()) return;
    await quietly(url).catch(() => {});
    return next();
  };
  await Promise.all([next(), next(), next(), next()]);
}

/** Not on a connection its owner pays for by the megabyte, or on one that is busy enough. */
const roomy = () => {
  const line = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !line?.saveData && !/2g/.test(line?.effectiveType ?? '');
};

export function readyToLaunch(address: string, cover: HTMLElement, open: Promise<void>) {
  let gone = false;
  const idle = (run: () => void) =>
    'requestIdleCallback' in window ? requestIdleCallback(run, { timeout: 4000 }) : setTimeout(run, 400);
  // The dock and the film come first.
  let later = 0;
  const fetchAhead = () =>
    idle(() => {
      if (gone || document.hidden || !roomy()) return;
      fetchPage(address, () => gone)
        .then(still)
        .then(() => (gone ? undefined : import('~/engine/uncharted/ahead')))
        .catch(() => {});
    });
  void open.then(() => {
    if (!gone) later = window.setTimeout(fetchAhead, 900);
  });
  // Unpacking the game takes a phone a moment, and nobody should feel that under a finger that scrolls.
  let scrolled = 0;
  const onScroll = () => (scrolled = performance.now());
  window.addEventListener('scroll', onScroll, { passive: true });
  const still = async () => {
    while (!gone && performance.now() - scrolled < 1500) await new Promise((go) => setTimeout(go, 400));
  };
  let back = 0;
  const leave = (event: MouseEvent) => {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href]');
    if (!link || link.target || link.pathname !== address || link.origin !== location.origin) return;
    meetCaptain();
    cover.toggleAttribute('data-on', true);
    window.dispatchEvent(new Event(LEAVING));
    // The page is still here after all that time: the game did not come.
    back = window.setTimeout(() => cover.removeAttribute('data-on'), 20_000);
  };
  document.addEventListener('click', leave, true);
  return () => {
    gone = true;
    window.removeEventListener('scroll', onScroll);
    clearTimeout(later);
    clearTimeout(back);
    document.removeEventListener('click', leave, true);
  };
}
