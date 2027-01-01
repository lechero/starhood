import { describe, expect, it } from 'vitest';
import { holdDialog } from './held-dialog';

/** As much of a dialog as the helper touches. */
class Dialog extends EventTarget {
  open = false;
  isConnected = true;
  showModal() {
    if (this.open) throw new Error('already open');
    this.open = true;
  }
  close() {
    if (!this.open) return;
    this.open = false;
    this.dispatchEvent(new Event('close'));
  }
}
const held = () => {
  const dialog = new Dialog();
  return { dialog, letGo: holdDialog(dialog as unknown as HTMLDialogElement) };
};

describe('a question that holds the game', () => {
  it('opens again when the browser closes it unanswered', () => {
    const { dialog } = held();
    for (let i = 0; i < 3; i++) dialog.close();
    expect(dialog.open).toBe(true);
  });
  it('stays closed once it is answered', () => {
    const { dialog, letGo } = held();
    letGo();
    expect(dialog.open).toBe(false);
  });
  it('does not open again when the page has already let go of it', () => {
    const { dialog } = held();
    dialog.isConnected = false;
    dialog.close();
    expect(dialog.open).toBe(false);
  });
});
