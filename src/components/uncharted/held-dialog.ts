/** Opens a question that holds the game until it is answered, and returns the way to close it.
    A browser lets a page refuse Escape, or the back gesture, only once. After that it closes the dialog by itself,
    and the game would wait behind nothing. So a question that was not answered opens again. */
export function holdDialog(dialog: HTMLDialogElement) {
  const again = () => dialog.isConnected && dialog.showModal();
  dialog.addEventListener('close', again);
  dialog.showModal();
  return () => {
    dialog.removeEventListener('close', again);
    dialog.close();
  };
}

/** Whether a click on an open dialog fell beside it, on the dimmed page. Its own padding answers to the same name,
    so the place decides. Every desk that holds nothing up closes on such a tap. */
export function beside(dialog: HTMLDialogElement, click: MouseEvent) {
  if (click.target !== dialog) return false;
  const { left, right, top, bottom } = dialog.getBoundingClientRect();
  return click.clientX < left || click.clientX > right || click.clientY < top || click.clientY > bottom;
}
