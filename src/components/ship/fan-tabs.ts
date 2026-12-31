/** Where Tab goes from `at` while a fan is open. View's key stands in the top
 * bar, and its rings are built inside the zoom rail, a dozen stops behind it.
 * These rules put the rings where the eye finds them, right after the key.
 * - `to`: go there and nowhere else.
 * - `from`: let the browser take its own step, starting there.
 * - `over`: let the browser take its own step past the fan. */
export function fanStep<Stop>(at: Stop, back: boolean, key: Stop, after: Stop, fan: readonly Stop[]): { to?: Stop; from?: Stop; over?: boolean } {
  if (!fan.length) return {};
  const first = fan[0], last = fan[fan.length - 1];
  if (at === key && !back) return { to: first };
  if (at === after && back) return { to: last };
  if (at === first && back) return { to: key };
  if (at === last && !back) return { from: key };
  // Met again in the rail, the fan would send Tab back to the key, round and round.
  return fan.includes(at) ? {} : { over: true };
}

export function tabThroughFan(event: KeyboardEvent, key?: HTMLElement | null, fan?: HTMLElement | null) {
  if (!key || !fan || event.ctrlKey || event.metaKey) return;
  // A busy page can run the timer below late, after the next Tab.
  fan.inert = false;
  const stops = [...fan.querySelectorAll<HTMLElement>('button,select')]
    .filter(stop => !stop.matches(':disabled,[inert] *') && stop.checkVisibility({ visibilityProperty: true }));
  const at = document.activeElement as HTMLElement | null;
  const step = fanStep(at, event.shiftKey, key, key.nextElementSibling as HTMLElement | null, stops);
  if (step.to) event.preventDefault();
  (step.to ?? step.from)?.focus();
  if (step.over) {
    // Closed to the keyboard for this one step, which the browser takes right after the event.
    fan.inert = true;
    setTimeout(() => { fan.inert = false; });
  }
}
