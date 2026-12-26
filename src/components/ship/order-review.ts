import { createMemo, createSignal } from 'solid-js';

type Press = Pick<MouseEvent, 'timeStamp' | 'detail' | 'clientX' | 'clientY'>;

// The bottom sheet can put Confirm under the original finger. Mobile
// WebKit reports detail=1 for both taps. Allow keys and a distinct tap.
export function repeatedPress(first: Press, next: Press) {
  if (!first.detail || !next.detail) return false;
  return next.detail > 1 || (
    next.timeStamp - first.timeStamp < 450 &&
    Math.hypot(next.clientX - first.clientX, next.clientY - first.clientY) < 32
  );
}

// A new reading of the same order keeps its review. Changing the destination,
// action or draft (even away and back) requires another explicit review.
export function createOrderReview(identity: () => string | undefined, issue: () => void) {
  const key = createMemo(identity);
  const [opening, setOpening] = createSignal<Press | undefined>(() => {
    key();
    return undefined;
  });
  const cancel = () => setOpening(undefined);
  function begin({ timeStamp, detail, clientX, clientY }: Press) {
    if (key()) setOpening({ timeStamp, detail, clientX, clientY });
  }
  function confirm(event: Press) {
    const first = opening();
    if (!first) return;
    if (repeatedPress(first, event)) {
      begin(event);
      return;
    }
    cancel();
    issue();
  }
  return { active: () => !!opening(), begin, cancel, confirm };
}
