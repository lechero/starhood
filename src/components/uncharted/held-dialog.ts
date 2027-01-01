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
