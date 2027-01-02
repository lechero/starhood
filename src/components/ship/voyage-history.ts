import { createSignal, onSettled } from 'solid-js';

// A stop holds the view and a way to reopen a panel. Never capture the
// simulation itself. The same browser entry can outlive a deck after reload.
let sequence = 0;
const nextKey = () => Date.now() + '-' + ++sequence;
type Stop = { name: string; returnTo: () => void; key: string };
export function voyageHistory() {
  const [last, setLast] = createSignal<string>();
  const trail: Stop[] = [];
  let restoring = false;
  function back(browser = false) {
    const stop = trail.pop();
    if (!stop) return false;
    restoring = true;
    try {
      if (!browser && history.state?.voyageStop === stop.key) history.back();
      stop.returnTo();
      setLast(trail.at(-1)?.name);
    } finally {
      queueMicrotask(() => { restoring = false; });
    }
    return true;
  }
  function keep(name: string, returnTo: () => void) {
    if (restoring) return;
    const key = nextKey();
    trail.push({ name, returnTo, key });
    if (trail.length > 12) trail.shift();
    setLast(name);
    if (history.state?.voyageDialog) {
      // The job dialog hands its step to the course plot.
      history.replaceState({ ...history.state, voyageDialog: undefined, voyageStop: key }, '');
    } else history.pushState({ ...history.state, voyageStop: key }, '');
  }
  onSettled(() => {
    const pop = () => {
      if (!trail.length || history.state?.voyageStop === trail.at(-1)?.key) return;
      if (document.querySelector('dialog[open]')) return;
      back(true);
    };
    window.addEventListener('popstate', pop);
    return () => window.removeEventListener('popstate', pop);
  });
  return { keep, last, back, clear() { trail.length = 0; setLast(undefined); } };
}

// Back on a touch device dismisses the top dialog before its parent.
// The browser's own Escape/cancel continues to use the same close path.
const dialogs: HTMLDialogElement[] = [];
const handled = new WeakSet<PopStateEvent>();
// The step of a dialog that has just closed, until this turn is over.
let leaving: string | undefined;
export function modalBack(dialog: HTMLDialogElement, dismiss: () => void) {
  const key = nextKey();
  const state = { ...history.state, voyageDialog: key };
  // One dialog can hand over to another, as the battle views do. The new one then takes the
  // old one's step: going back for the old and forward for the new would close both.
  if (leaving && history.state?.voyageDialog === leaving) history.replaceState(state, '');
  else history.pushState(state, '');
  leaving = undefined;
  dialogs.push(dialog);
  const pop = (event: PopStateEvent) => {
    if (handled.has(event) || history.state?.voyageDialog === key || !dialog.open || dialogs.at(-1) !== dialog) return;
    handled.add(event);
    dismiss();
  };
  window.addEventListener('popstate', pop);
  return () => {
    window.removeEventListener('popstate', pop);
    dialogs.splice(dialogs.indexOf(dialog), 1);
    if (history.state?.voyageDialog !== key) return;
    leaving = key;
    queueMicrotask(() => {
      if (leaving !== key) return;
      leaving = undefined;
      if (history.state?.voyageDialog === key) history.back();
    });
  };
}
