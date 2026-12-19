/**
 * Lets a bottom sheet be dragged down by its handle to close it. The sheet is
 * the handle's closest `[data-sheet]` ancestor. It only follows the finger
 * while CSS lays it out as a bottom sheet (`--sheet: bottom`), so the same
 * markup stays an ordinary panel or dialog on larger screens.
 *
 * Use as a ref: `<header ref={swipeToClose(close)}>`.
 */
export function swipeToClose(close: () => void) {
  return (handle: HTMLElement) => {
    let sheet: HTMLElement | null = null;
    let startY = 0;
    let startTime = 0;
    let dy = 0;

    const release = (dismiss: boolean) => {
      const target = sheet;
      sheet = null;
      if (!target) return;
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!dismiss || still) {
        target.style.transition = still ? '' : 'transform 180ms ease-out';
        target.style.transform = '';
        target.addEventListener('transitionend', () => (target.style.transition = ''), { once: true });
        if (dismiss) close();
        return;
      }
      // Finish the swipe off screen, then close and put the sheet back for next time.
      target.style.transition = 'transform 160ms ease-in';
      target.style.transform = 'translateY(100%)';
      setTimeout(() => {
        target.style.transition = '';
        target.style.transform = '';
        close();
      }, 160);
    };

    handle.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || (e.target as Element).closest('button, a, input, select, textarea')) return;
      const target = handle.closest<HTMLElement>('[data-sheet]');
      if (!target || getComputedStyle(target).getPropertyValue('--sheet').trim() !== 'bottom') return;
      sheet = target;
      startY = e.clientY;
      startTime = e.timeStamp;
      dy = 0;
      sheet.style.transition = 'none';
      handle.setPointerCapture(e.pointerId);
    });
    handle.addEventListener('pointermove', (e) => {
      if (!sheet) return;
      dy = Math.max(0, e.clientY - startY);
      sheet.style.transform = dy ? `translateY(${dy}px)` : '';
    });
    handle.addEventListener('pointerup', (e) => {
      if (!sheet) return;
      const speed = dy / Math.max(1, e.timeStamp - startTime);
      release(dy > Math.min(140, sheet.offsetHeight / 3) || (dy > 24 && speed > 0.5));
    });
    handle.addEventListener('pointercancel', () => release(false));
  };
}
