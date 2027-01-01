// Where the keyboard goes when something opens or closes. To take a key away while it has the focus, or to give the
// focus to one that was only just made, the browser first has to work out the style of the whole deck. In a tap that is
// done twice over. So the pressed key lets go before its room changes, and the focus moves on with the next picture.

const rooms = '.uc-fan,.uc-circle,.uc-town,.uc-board';

/** Before a room or a board changes: the key that was pressed in it lets the keyboard go. The ship's own key stays. */
export function letGo() {
  if (typeof document === 'undefined') return;
  const held = document.activeElement;
  if (held instanceof HTMLElement && held.closest(rooms) && !held.matches('.am-ship')) held.blur();
}

/** True when nobody has the keyboard: the key that had it is gone, or has folded away. */
export const lostFocus = () => {
  const held = document.activeElement;
  return !held || held === document.body || !!held.closest('[inert]');
};

/** Give the keyboard to what `find` comes up with, once that is on the page. */
export function focusNext(find: () => Element | null | undefined) {
  const next = requestAnimationFrame(() => (find() as HTMLElement | null | undefined)?.focus({ preventScroll: true }));
  return () => cancelAnimationFrame(next);
}
